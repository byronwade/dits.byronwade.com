//! Safe transitions between recorded trees in the working directory.
//!
//! Switching branches, merging, rebasing, resetting, and applying a stash all
//! come down to the same step: the working tree holds one recorded tree (plus
//! whatever the user is doing) and should hold another. This module is the only
//! place that performs that step, so its two guarantees apply everywhere:
//!
//! 1. **Nothing unrecorded is lost.** The complete set of changes is planned
//!    and checked before the first file is touched. If any affected path holds
//!    bytes that are not recorded, the whole transition is refused with a list
//!    of those paths, unless the caller explicitly asked to discard local
//!    changes.
//! 2. **Only differences are touched.** Files that are identical in both trees
//!    are neither read nor written, however large they are. The one exception
//!    is a tracked file that has disappeared: it is brought back, unless its
//!    deletion was staged.
//!
//! A multi-file transition runs in two phases: every replacement is staged and
//! verified into a synced temporary file before any tracked destination is
//! changed, then publication parks removals and backups so a mid-publication
//! failure rolls the working tree back automatically. An interrupted in-place
//! write keeps an undo journal and blocks new writers until recovery.

use std::{
    collections::{BTreeMap, BTreeSet},
    fmt,
    fs::{self, Metadata},
    io,
    path::{Path, PathBuf},
};

use rayon::prelude::*;
use serde::{Deserialize, Serialize};

use super::{
    atomic::{rename_with_retry, replace_file, sync_directory, temporary_path_in},
    materialize::{with_executable, PreparedFile},
    recipe::invalid,
    repository::{CheckoutResult, RepoError, Repository},
    stat_cache::StatCache,
};
use crate::{
    core::{FileMode, FileStatus, Hash, Index, IndexEntry, Manifest, ManifestEntry},
    util::{metadata_component, validate_repo_relative_path},
};

const CHECKOUT_JOURNAL_VERSION: u32 = 1;
const CHECKOUT_JOURNAL_FILE: &str = "checkout.tx.json";
const MAX_CHECKOUT_JOURNAL_BYTES: u64 = 16 * 1024 * 1024;

/// What to do about local changes that a transition would overwrite.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum OverwritePolicy {
    /// Refuse the whole transition and report every affected path.
    #[default]
    Preserve,
    /// Replace local changes to tracked files, and untracked files that are in
    /// the way, with the target version. Files unrelated to either tree and
    /// non-empty directories are still left alone.
    Discard,
}

/// The policy for individual paths while planning.
#[derive(Clone, Copy)]
pub(crate) enum Discard<'a> {
    Nothing,
    /// Staged versions, which the caller has recorded elsewhere. Edits in the
    /// working tree are still protected.
    Staged,
    Everything,
    /// Only these paths, all of which an interrupted operation wrote itself.
    Only(&'a BTreeSet<String>),
}

impl Discard<'_> {
    /// Whether an unrecorded file at `path` may be replaced.
    fn allows(self, path: &str) -> bool {
        match self {
            Self::Nothing | Self::Staged => false,
            Self::Everything => true,
            Self::Only(paths) => paths.contains(path),
        }
    }

    /// Whether the staged version of `path` may be dropped.
    fn allows_staged(self, path: &str) -> bool {
        matches!(self, Self::Staged) || self.allows(path)
    }
}

impl From<OverwritePolicy> for Discard<'_> {
    fn from(policy: OverwritePolicy) -> Self {
        match policy {
            OverwritePolicy::Preserve => Self::Nothing,
            OverwritePolicy::Discard => Self::Everything,
        }
    }
}

/// One change of the working tree from a recorded tree to another.
pub(crate) struct Transition<'a> {
    /// What the working tree holds now, apart from local changes.
    pub(crate) from:    &'a Manifest,
    /// What it should hold.
    pub(crate) to:      &'a Manifest,
    /// The commit `HEAD` will name afterwards, with its tree. Index entries are
    /// staged or unchanged relative to it.
    pub(crate) head:    (Option<Hash>, &'a Manifest),
    /// Local changes that may be replaced.
    pub(crate) discard: Discard<'a>,
    /// Paths that must not have local changes even if both trees agree on them,
    /// because the caller is about to write to them.
    pub(crate) inspect: &'a BTreeSet<String>,
}

/// Why a path cannot be replaced without losing something.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum OverwriteReason {
    /// A tracked file has uncommitted edits.
    Modified,
    /// A staged version differs from both the current and the target commit.
    Staged,
    /// An untracked file occupies the path.
    Untracked,
    /// A directory, symbolic link, or special file is in the way.
    Obstructed,
}

/// One path that blocks a transition.
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct OverwriteConflict {
    /// Repository-relative path.
    pub path:   String,
    /// What would be lost.
    pub reason: OverwriteReason,
}

/// Displays conflicts grouped by reason, listing a readable number of paths.
pub(crate) struct ConflictList<'a>(pub(crate) &'a [OverwriteConflict]);

impl fmt::Display for ConflictList<'_> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        const LISTED_PER_REASON: usize = 10;
        write!(f, "this would overwrite work that is not committed. Nothing was changed.")?;
        for (reason, heading) in [
            (OverwriteReason::Modified, "files with uncommitted edits"),
            (OverwriteReason::Staged, "files with staged changes"),
            (OverwriteReason::Untracked, "untracked files in the way"),
            (OverwriteReason::Obstructed, "paths blocked by a directory, link, or special file"),
        ] {
            let paths: Vec<_> = self
                .0
                .iter()
                .filter(|conflict| conflict.reason == reason)
                .collect();
            if paths.is_empty() {
                continue;
            }
            write!(f, "\n  {heading}:")?;
            for conflict in paths.iter().take(LISTED_PER_REASON) {
                write!(f, "\n    {}", conflict.path)?;
            }
            if paths.len() > LISTED_PER_REASON {
                write!(f, "\n    … and {} more", paths.len() - LISTED_PER_REASON)?;
            }
        }
        Ok(())
    }
}

/// How the working tree compares with a recorded version of one path.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PathState {
    /// Nothing exists at the path.
    Missing,
    /// Same bytes and same executable bit.
    Clean,
    /// Same bytes, different executable bit.
    ModeChanged,
    /// A regular file with different bytes.
    Modified,
    /// Something other than a regular file is at the path or above it.
    Obstructed,
}

/// The properties of a recorded file that are visible in the working tree.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Version {
    size:         u64,
    content_hash: Hash,
    executable:   bool,
}

impl From<&ManifestEntry> for Version {
    fn from(entry: &ManifestEntry) -> Self {
        Self {
            size:         entry.size,
            content_hash: entry.content_hash,
            executable:   entry.mode == FileMode::Executable,
        }
    }
}

impl From<&IndexEntry> for Version {
    fn from(entry: &IndexEntry) -> Self {
        Self {
            size:         entry.size,
            content_hash: entry.content_hash,
            executable:   entry.manifest_mode() == FileMode::Executable,
        }
    }
}

/// What is physically present at a repository path.
enum Occupant {
    Nothing,
    Present(PathBuf, Metadata),
    /// Something other than a directory sits where one of the path's parents
    /// should be.
    BlockedBy(String, Metadata),
}

/// A set of changes that has been checked but not applied.
#[derive(Default)]
pub(crate) struct Plan<'a> {
    removals:          Vec<&'a str>,
    pub(crate) writes: Vec<(&'a str, &'a ManifestEntry)>,
    // Only a clean tracked file is eligible for in-place checkout.
    patch_bases:       BTreeMap<&'a str, Hash>,
    pub(crate) chmods: Vec<(&'a str, &'a ManifestEntry)>,
    /// Paths whose working-tree file and index entry stay exactly as they are.
    kept:              BTreeSet<&'a str>,
}

/// Whether two entries describe the same file version, however it is stored.
pub(crate) fn same_version(left: &ManifestEntry, right: &ManifestEntry) -> bool {
    left.content_hash == right.content_hash
        && left.size == right.size
        && left.mode == right.mode
        && left.file_type == right.file_type
        && left.symlink_target == right.symlink_target
}

#[cfg(unix)]
pub(crate) fn is_executable(metadata: &Metadata) -> bool {
    use std::os::unix::fs::PermissionsExt;
    metadata.permissions().mode() & 0o111 != 0
}

/// The staged version of `path`, if it differs from the commit.
fn staged_version<'a>(index: &'a Index, path: &str) -> Option<&'a IndexEntry> {
    index
        .get(path)
        .filter(|entry| entry.status != FileStatus::Unchanged)
}

/// How a staged file relates to the committed version of the same path.
pub(crate) fn staged_status(committed: Option<&ManifestEntry>, staged: &IndexEntry) -> FileStatus {
    match committed {
        None => FileStatus::Added,
        Some(committed) if committed.content_hash != staged.content_hash => FileStatus::Modified,
        Some(committed) if committed.mode != staged.manifest_mode() => FileStatus::ModeChanged,
        Some(_) => FileStatus::Unchanged,
    }
}

/// Re-derive what is staged by comparing an index with a commit's tree.
///
/// Files the index does not mention are staged deletions.
pub(crate) fn relative_to(mut index: Index, tree: &Manifest) -> Index {
    index
        .entries
        .retain(|path, entry| entry.status != FileStatus::Deleted || tree.contains(path));
    for (path, entry) in &mut index.entries {
        if entry.status != FileStatus::Deleted {
            entry.status = staged_status(tree.get(path), entry);
        }
    }
    for (path, entry) in tree.iter() {
        index
            .entries
            .entry(path.clone())
            .or_insert_with(|| IndexEntry {
                status: FileStatus::Deleted,
                ..IndexEntry::from_manifest_entry(entry)
            });
    }
    index
}

impl Repository {
    /// Compare the working-tree file at `path` with a recorded version.
    pub(crate) fn path_state(
        &self,
        path: &str,
        version: &Version,
        cache: &mut StatCache,
    ) -> Result<PathState, RepoError> {
        Ok(self.tracked_path_state(path, version, cache)?.1)
    }

    /// Single-`occupant` check returning `(is_gone, PathState)` so `status`
    /// avoids redundant `symlink_metadata` calls for tracked entries.
    pub(crate) fn tracked_path_state(
        &self,
        path: &str,
        version: &Version,
        cache: &mut StatCache,
    ) -> Result<(bool, PathState), RepoError> {
        let (full_path, metadata) = match self.occupant(path)? {
            Occupant::Nothing => return Ok((true, PathState::Missing)),
            Occupant::BlockedBy(_, metadata) => {
                return Ok((metadata.is_file(), PathState::Obstructed))
            },
            Occupant::Present(_, metadata) if metadata.is_dir() => {
                return Ok((true, PathState::Obstructed))
            },
            Occupant::Present(full_path, metadata) => (full_path, metadata),
        };
        if !metadata.is_file() {
            return Ok((false, PathState::Obstructed));
        }
        if metadata.len() != version.size
            || cache.content_hash_with_metadata(path, &full_path, &metadata)?
                != version.content_hash
        {
            return Ok((false, PathState::Modified));
        }
        #[cfg(unix)]
        if is_executable(&metadata) != version.executable {
            return Ok((false, PathState::ModeChanged));
        }
        Ok((false, PathState::Clean))
    }

    /// Whether the file at `path` may be executed. `None` if there is no file
    /// or the platform does not record it.
    pub fn is_file_executable(&self, path: &str) -> Result<Option<bool>, RepoError> {
        #[cfg(unix)]
        if let Occupant::Present(_, metadata) = self.occupant(path)? {
            return Ok(metadata.is_file().then(|| is_executable(&metadata)));
        }
        #[cfg(not(unix))]
        let _ = path;
        Ok(None)
    }

    /// Look at a path without following symbolic links anywhere along it.
    fn occupant(&self, path: &str) -> Result<Occupant, RepoError> {
        crate::util::validate_repo_relative_path(path)
            .map_err(|reason| RepoError::InvalidPath { path: path.to_string(), reason })?;
        let mut current = self.work_dir().to_path_buf();
        let mut seen = 0;
        for component in path.split('/') {
            current.push(component);
            seen += component.len();
            match fs::symlink_metadata(&current) {
                Ok(metadata) if seen == path.len() => {
                    return Ok(Occupant::Present(current, metadata))
                },
                Ok(metadata) if metadata.is_dir() => {},
                Ok(metadata) => return Ok(Occupant::BlockedBy(path[..seen].to_string(), metadata)),
                Err(error)
                    if matches!(
                        error.kind(),
                        io::ErrorKind::NotFound | io::ErrorKind::NotADirectory
                    ) =>
                {
                    return Ok(Occupant::Nothing)
                },
                Err(error) => return Err(error.into()),
            }
            seen += 1; // The separator that follows this component.
        }
        Ok(Occupant::Nothing)
    }

    /// Move the working tree and index from one recorded tree to another.
    ///
    /// Local changes to files that are identical in both trees are kept, as are
    /// their staged versions. The caller updates refs and `HEAD` afterwards. If
    /// that never happens, the next command notices that the index was built
    /// for a different commit and re-derives what is staged.
    pub(crate) fn transition(
        &self,
        transition: &Transition<'_>,
    ) -> Result<CheckoutResult, RepoError> {
        let _lock = self.lock()?;
        let index = self.load_index()?;
        let mut cache = StatCache::load(self.state_dir());
        let Transition { from, to, head: (base_commit, head_tree), discard, .. } = *transition;

        let plan = self.plan_transition(&index, transition, &mut cache)?;

        // Everything needed must be available, and everything about to be
        // replaced must still be recoverable, before the first change.
        let replaced = plan
            .removals
            .iter()
            .chain(plan.writes.iter().map(|(path, _)| path))
            .filter(|path| !discard.allows(path))
            .filter_map(|path| from.get(path));
        for entry in plan.writes.iter().map(|(_, entry)| *entry).chain(replaced) {
            self.check_restorable(entry)?;
        }

        let result = self.apply(&plan, &mut cache)?;

        let mut entries = BTreeMap::new();
        for (path, entry) in to.iter() {
            let staged = staged_version(&index, path)
                .filter(|_| plan.kept.contains(path.as_str()) && !discard.allows_staged(path));
            let entry = match staged {
                Some(staged) => staged.clone(),
                None => IndexEntry::from_manifest_entry(entry),
            };
            entries.insert(path.clone(), entry);
        }
        for (path, entry) in &index.entries {
            if entry.status == FileStatus::Added
                && !from.contains(path)
                && !to.contains(path)
                && !discard.allows(path)
            {
                entries.insert(path.clone(), entry.clone());
            }
        }
        let next = Index { entries, base_commit };
        self.save_index(&relative_to(next, head_tree))?;
        cache.save();
        Ok(result)
    }

    fn plan_transition<'a>(
        &self,
        index: &Index,
        transition: &Transition<'a>,
        cache: &mut StatCache,
    ) -> Result<Plan<'a>, RepoError> {
        let Transition { from, to, discard, inspect, .. } = *transition;
        if let Some(path) = to.file_used_as_directory() {
            return Err(RepoError::InvalidPath {
                path:   path.to_string(),
                reason: "the target records both a file and a folder with this name, which older \
                         versions allowed. Its files can still be restored one by one."
                    .to_string(),
            });
        }
        let mut plan = Plan::default();
        let mut conflicts = Vec::new();
        let mut conflict = |path: &str, reason| {
            conflicts.push(OverwriteConflict { path: path.to_string(), reason });
        };

        for (path, old) in from.iter().filter(|(path, _)| !to.contains(path)) {
            let preserve = !discard.allows(path);
            if !discard.allows_staged(path)
                && staged_version(index, path).is_some_and(|staged| {
                    staged.status != FileStatus::Deleted && staged.content_hash != old.content_hash
                })
            {
                conflict(path, OverwriteReason::Staged);
                continue;
            }
            if self.is_left_out(path)? || self.is_gone(path)? {
                continue;
            }
            match self.path_state(path, &old.into(), cache)? {
                PathState::Missing => {},
                PathState::Clean | PathState::ModeChanged => plan.removals.push(path),
                PathState::Modified if preserve => conflict(path, OverwriteReason::Modified),
                PathState::Modified => plan.removals.push(path),
                // Whatever replaced the file is not ours to delete.
                PathState::Obstructed if preserve => conflict(path, OverwriteReason::Obstructed),
                PathState::Obstructed => {},
            }
        }
        let removed: BTreeSet<&str> = plan.removals.iter().copied().collect();
        let removed_folded: BTreeSet<String> =
            removed.iter().map(|path| path.to_lowercase()).collect();

        for (path, new) in to.iter() {
            let old = from.get(path);
            let preserve = !discard.allows(path);
            if self.is_left_out(path)? {
                plan.kept.insert(path);
                continue;
            }
            if preserve && !inspect.contains(path) && old.is_some_and(|old| same_version(old, new))
            {
                if staged_version(index, path).is_none() && self.is_absent(path)? {
                    plan.writes.push((path, new));
                }
                plan.kept.insert(path);
                continue;
            }
            if !discard.allows_staged(path)
                && staged_version(index, path).is_some_and(|staged| {
                    staged.status == FileStatus::Deleted || staged.content_hash != new.content_hash
                })
            {
                conflict(path, OverwriteReason::Staged);
                continue;
            }
            // On a case-insensitive filesystem `A.mov` and `a.mov` are one
            // file. Its old name is about to be removed, so the new one must be
            // written even though something already seems to be there.
            if old.is_none()
                && removed_folded.contains(&path.to_lowercase())
                && !self.exists_with_exact_case(path)?
            {
                plan.writes.push((path, new));
                continue;
            }
            match self.path_state(path, &new.into(), cache)? {
                PathState::Clean => {},
                PathState::ModeChanged => {
                    let edited_locally = old.is_some_and(|old| old.mode == new.mode);
                    if preserve && edited_locally {
                        conflict(path, OverwriteReason::Modified);
                    } else {
                        plan.chmods.push((path, new));
                    }
                },
                PathState::Missing => plan.writes.push((path, new)),
                PathState::Modified => {
                    let recorded = match old {
                        Some(old) => self.path_state(path, &old.into(), cache)? == PathState::Clean,
                        None => false,
                    };
                    if let Some(base) = old.filter(|base| recorded && base.size == new.size) {
                        plan.patch_bases.insert(path, base.content_hash);
                    }
                    if recorded || !preserve {
                        plan.writes.push((path, new));
                    } else if old.is_some() {
                        conflict(path, OverwriteReason::Modified);
                    } else {
                        conflict(path, OverwriteReason::Untracked);
                    }
                },
                PathState::Obstructed => {
                    if self.obstruction_clears(path, old.is_some() && !preserve, &removed)? {
                        plan.writes.push((path, new));
                    } else {
                        conflict(path, OverwriteReason::Obstructed);
                    }
                },
            }
        }

        if conflicts.is_empty() {
            Ok(plan)
        } else {
            conflicts.sort();
            Err(RepoError::WouldOverwrite(conflicts))
        }
    }

    /// Whether nothing at all exists at `path`.
    pub(crate) fn is_absent(&self, path: &str) -> Result<bool, RepoError> {
        Ok(matches!(self.occupant(path)?, Occupant::Nothing))
    }

    /// Whether the tracked file at `path` no longer exists because it was
    /// deleted or because its name is now used differently: by a folder, or by
    /// a file where its folder used to be.
    ///
    /// A symbolic link or special file in its place does not count. Dits cannot
    /// record those, so treating the file as deleted could lose track of
    /// content that is still there.
    pub(crate) fn is_gone(&self, path: &str) -> Result<bool, RepoError> {
        Ok(match self.occupant(path)? {
            Occupant::Nothing => true,
            Occupant::Present(_, metadata) => metadata.is_dir(),
            Occupant::BlockedBy(_, metadata) => metadata.is_file(),
        })
    }

    /// Whether the working tree intentionally lacks a file that is recorded.
    ///
    /// Repository metadata is never written, wherever a recorded tree came
    /// from. A file outside the sparse selection stays absent.
    pub(crate) fn is_left_out(&self, path: &str) -> Result<bool, RepoError> {
        Ok(crate::util::metadata_component(path).is_some()
            || (self.is_sparse_excluded(path) && self.is_absent(path)?))
    }

    /// Whether `path` exists under exactly this spelling, component by
    /// component.
    fn exists_with_exact_case(&self, path: &str) -> Result<bool, RepoError> {
        let mut directory = self.work_dir().to_path_buf();
        for component in path.split('/') {
            let listed = match fs::read_dir(&directory) {
                Ok(entries) => entries
                    .filter_map(Result::ok)
                    .any(|entry| entry.file_name() == component),
                Err(_) => false,
            };
            if !listed {
                return Ok(false);
            }
            directory.push(component);
        }
        Ok(true)
    }

    /// Whether an obstruction disappears once the planned removals are done.
    pub(crate) fn obstruction_clears(
        &self,
        path: &str,
        discard_tracked: bool,
        removed: &BTreeSet<&str>,
    ) -> Result<bool, RepoError> {
        match self.occupant(path)? {
            Occupant::Nothing => Ok(true),
            Occupant::BlockedBy(ancestor, _) => Ok(removed.contains(ancestor.as_str())),
            // A directory that only holds files being removed ends up empty.
            Occupant::Present(full_path, metadata) if metadata.is_dir() => {
                for entry in walkdir::WalkDir::new(&full_path).follow_links(false) {
                    let entry = entry.map_err(io::Error::other)?;
                    if entry.file_type().is_dir() {
                        continue;
                    }
                    let going_away = self
                        .repo_path(entry.path())
                        .is_ok_and(|path| removed.contains(path.as_str()));
                    if !going_away {
                        return Ok(false);
                    }
                }
                Ok(true)
            },
            // Unlinking a symbolic link never touches what it points to.
            Occupant::Present(_, metadata) => Ok(discard_tracked && metadata.is_symlink()),
        }
    }

    /// Repository-relative form of a path found while walking the working tree.
    pub(crate) fn repo_path(&self, full_path: &Path) -> Result<String, RepoError> {
        let relative =
            full_path
                .strip_prefix(self.work_dir())
                .map_err(|_| RepoError::InvalidPath {
                    path:   full_path.display().to_string(),
                    reason: "path is outside the working tree".to_string(),
                })?;
        let relative = relative.to_str().ok_or_else(|| RepoError::InvalidPath {
            path:   relative.display().to_string(),
            reason: "the name is not valid Unicode, so it cannot be recorded for every platform"
                .to_string(),
        })?;
        Ok(crate::util::normalize_separators(relative))
    }

    pub(crate) fn apply(
        &self,
        plan: &Plan<'_>,
        cache: &mut StatCache,
    ) -> Result<CheckoutResult, RepoError> {
        self.apply_with_hook(plan, cache, |_| Ok(()))
    }

    pub(crate) fn apply_with_hook<F>(
        &self,
        plan: &Plan<'_>,
        cache: &mut StatCache,
        mut on_publish: F,
    ) -> Result<CheckoutResult, RepoError>
    where
        F: FnMut(&str) -> Result<(), RepoError>,
    {
        let total = plan.removals.len() + plan.writes.len() + plan.chmods.len();
        self.remove_leftovers(plan.writes.iter().map(|(path, _)| *path));

        // Phase 1: partition writes and stage/verify everything before any
        // tracked destination is moved or replaced.
        let mut created_dirs = Vec::new();
        let mut staged_writes: Vec<(&str, &ManifestEntry, PathBuf)> = Vec::new();
        let mut blocked_writes: Vec<(&str, &ManifestEntry)> = Vec::new();
        #[cfg(unix)]
        let mut in_place_writes: Vec<(&str, &ManifestEntry, Hash)> = Vec::new();
        let mut write_destinations = BTreeSet::new();

        for (path, entry) in &plan.writes {
            let full_path = self.resolve_write_destination(path)?;
            write_destinations.insert(full_path.clone());
            #[cfg(unix)]
            if let Some(base) = plan.patch_bases.get(path) {
                in_place_writes.push((*path, *entry, *base));
                continue;
            }
            if matches!(self.occupant(path)?, Occupant::BlockedBy(..)) {
                blocked_writes.push((*path, *entry));
                continue;
            }
            if let Err(err) = ensure_parent_dirs(self.work_dir(), &full_path, &mut created_dirs) {
                remove_created_dirs(&created_dirs);
                return Err(err.into());
            }
            staged_writes.push((*path, *entry, full_path));
        }

        let stage_result: Result<Vec<(&str, PreparedFile)>, RepoError> = staged_writes
            .par_iter()
            .map(|(path, entry, full_path)| {
                let prepared = self.stage_entry(entry, full_path)?;
                Ok((*path, prepared))
            })
            .collect();
        let prepared_writes = match stage_result {
            Ok(prepared) => prepared,
            Err(err) => {
                remove_created_dirs(&created_dirs);
                return Err(err);
            },
        };

        // Verify blocked writes (whose parent directory is currently a file to
        // be removed) before parking any existing file.
        if let Err(err) = blocked_writes
            .par_iter()
            .try_for_each(|(_, entry)| self.materialize(entry, &mut super::VerifyOnly))
        {
            drop(prepared_writes);
            remove_created_dirs(&created_dirs);
            return Err(err);
        }

        #[cfg(unix)]
        if total > 1 {
            if let Err(err) = in_place_writes
                .par_iter()
                .try_for_each(|(_, entry, _)| self.materialize(entry, &mut super::VerifyOnly))
            {
                drop(prepared_writes);
                remove_created_dirs(&created_dirs);
                return Err(err);
            }
        }

        // Phase 2: persist a write-ahead checkout journal for multi-file
        // transitions, park removals and overwritten files, publish staged
        // files, and roll back automatically if any publication step fails.
        let mut planned_removals: Vec<(&str, PathBuf, PathBuf)> = Vec::new();
        for path in &plan.removals {
            let full_path = self.resolve_worktree_path(path)?;
            if fs::symlink_metadata(&full_path).is_ok() {
                let backup_dir = if has_ancestor_in(&full_path, &write_destinations) {
                    self.work_dir()
                } else {
                    full_path.parent().unwrap_or_else(|| self.work_dir())
                };
                let backup = temporary_path_in(backup_dir);
                planned_removals.push((*path, full_path, backup));
            }
        }

        let mut planned_writes: Vec<(&str, PreparedFile, Option<PathBuf>, bool)> =
            Vec::with_capacity(prepared_writes.len());
        for (path, prepared) in prepared_writes {
            let destination = prepared.destination().to_path_buf();
            let (backup, was_dir) = match fs::symlink_metadata(&destination) {
                Ok(meta) if meta.is_file() => {
                    let parent = destination.parent().unwrap_or_else(|| self.work_dir());
                    (Some(temporary_path_in(parent)), false)
                },
                Ok(meta) if meta.is_dir() => (None, true),
                _ => (None, false),
            };
            planned_writes.push((path, prepared, backup, was_dir));
        }

        let journal_path = if total > 1 {
            let mut removals = Vec::with_capacity(planned_removals.len());
            for (path, _, backup) in &planned_removals {
                removals.push(JournalRemoval {
                    path:   (*path).to_string(),
                    backup: self.journal_rel_path(backup)?,
                });
            }
            let mut writes = Vec::with_capacity(planned_writes.len() + blocked_writes.len());
            for (path, prepared, backup, was_dir) in &planned_writes {
                let rel_backup = match backup {
                    Some(path) => Some(self.journal_rel_path(path)?),
                    None => None,
                };
                writes.push(JournalWrite {
                    path:    (*path).to_string(),
                    staged:  Some(self.journal_rel_path(prepared.temporary())?),
                    backup:  rel_backup,
                    was_dir: *was_dir,
                });
            }
            for (path, _) in &blocked_writes {
                writes.push(JournalWrite {
                    path:    (*path).to_string(),
                    staged:  None,
                    backup:  None,
                    was_dir: false,
                });
            }
            let mut rel_created = Vec::with_capacity(created_dirs.len());
            for dir in &created_dirs {
                rel_created.push(self.journal_rel_path(dir)?);
            }
            let journal = CheckoutJournal {
                version: CHECKOUT_JOURNAL_VERSION,
                removals,
                writes,
                created_dirs: rel_created,
            };
            let path = checkout_journal_path(self.state_dir());
            if let Err(err) = write_checkout_journal(&path, &journal) {
                drop(planned_writes);
                remove_created_dirs(&created_dirs);
                return Err(err);
            }
            Some(path)
        } else {
            None
        };

        let mut tx = CheckoutTx::new(created_dirs, journal_path);
        #[cfg_attr(not(unix), allow(unused_mut))]
        let mut files_patched = 0usize;
        #[cfg_attr(not(unix), allow(unused_mut))]
        let mut bytes_patched = 0u64;
        let publish_res: Result<(), RepoError> = (|| {
            for (_, full_path, backup) in planned_removals {
                rename_with_retry(&full_path, &backup)?;
                tx.parked_removals.push((full_path.clone(), backup));
                if let Some(parent) = full_path.parent() {
                    tx.touched_dirs.insert(parent.to_path_buf());
                }
            }

            for (path, prepared, preallocated_backup, _) in planned_writes {
                on_publish(path)?;
                let destination = prepared.destination().to_path_buf();
                let backup = tx.prepare_destination_with(&destination, preallocated_backup)?;
                tx.published_writes.push((destination.clone(), backup));
                if let Some(parent) = prepared.publish_without_dir_sync()? {
                    tx.touched_dirs.insert(parent);
                }
            }

            for (path, entry) in blocked_writes {
                on_publish(path)?;
                let full_path = self.resolve_worktree_path(path)?;
                ensure_parent_dirs(self.work_dir(), &full_path, &mut tx.created_dirs)?;
                let prepared = self.stage_entry(entry, &full_path)?;
                let backup = tx.prepare_destination_with(&full_path, None)?;
                tx.published_writes.push((full_path.clone(), backup));
                if let Some(parent) = prepared.publish_without_dir_sync()? {
                    tx.touched_dirs.insert(parent);
                }
            }

            #[cfg(unix)]
            for (path, entry, base) in in_place_writes {
                on_publish(path)?;
                if let Some(bytes) = self.patch_file(path, entry, Some(base))? {
                    files_patched += 1;
                    bytes_patched += bytes;
                } else {
                    let full_path = self.resolve_worktree_path(path)?;
                    ensure_parent_dirs(self.work_dir(), &full_path, &mut tx.created_dirs)?;
                    let prepared = self.stage_entry(entry, &full_path)?;
                    let backup = tx.prepare_destination_with(&full_path, None)?;
                    tx.published_writes.push((full_path.clone(), backup));
                    if let Some(parent) = prepared.publish_without_dir_sync()? {
                        tx.touched_dirs.insert(parent);
                    }
                }
            }

            for (path, entry) in &plan.chmods {
                let full_path = self.resolve_worktree_path(path)?;
                let permissions = fs::metadata(&full_path)?.permissions();
                let updated =
                    with_executable(permissions.clone(), entry.mode == FileMode::Executable);
                tx.applied_chmods.push((full_path.clone(), permissions));
                fs::set_permissions(&full_path, updated)?;
            }

            Ok(())
        })();

        if let Err(err) = publish_res {
            let clean = tx.rollback();
            return if clean || total <= 1 {
                Err(err)
            } else {
                Err(RepoError::TransitionInterrupted(Box::new(err)))
            };
        }

        tx.commit(self.work_dir());

        for path in &plan.removals {
            cache.forget(path);
        }

        // Dits just wrote these bytes and verified them against the recorded
        // hash, so the next status does not have to read them back.
        let mut newest: Option<Metadata> = None;
        for (path, _) in plan.writes.iter().chain(&plan.chmods) {
            let metadata = fs::metadata(self.resolve_worktree_path(path)?)?;
            if newest
                .as_ref()
                .is_none_or(|newest| newest.modified().ok() < metadata.modified().ok())
            {
                newest = Some(metadata);
            }
        }
        if let Some(newest) = newest {
            StatCache::wait_until_settled(&newest);
            for (path, entry) in plan.writes.iter().chain(&plan.chmods) {
                let full = self.resolve_worktree_path(path)?;
                let metadata = fs::metadata(&full)?;
                if metadata.len() == entry.size {
                    cache.remember_path(path, &full, &metadata, entry.content_hash);
                }
            }
        }

        Ok(CheckoutResult {
            files_restored: plan.writes.len(),
            files_patched,
            bytes_patched,
            bytes_restored: plan.writes.iter().map(|(_, entry)| entry.size).sum(),
            files_removed: plan.removals.len(),
        })
    }

    /// Delete partial files that an interrupted command left beside `paths`.
    ///
    /// The caller holds the repository lock, so no command is still writing
    /// them.
    fn remove_leftovers<'a>(&self, paths: impl Iterator<Item = &'a str>) {
        let directories: BTreeSet<&str> = paths
            .map(|path| path.rfind('/').map_or("", |slash| &path[..slash]))
            .collect();
        for directory in directories {
            let Ok(entries) = fs::read_dir(self.work_dir().join(directory)) else {
                continue;
            };
            for entry in entries.flatten() {
                let is_leftover = entry
                    .file_name()
                    .to_str()
                    .is_some_and(super::is_temporary_name)
                    && entry.file_type().is_ok_and(|kind| kind.is_file());
                if is_leftover {
                    // Failing to tidy up must not stop the actual work.
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
    }

    /// Write one recorded file into the working tree, creating its directories.
    ///
    /// The caller has already established that whatever is at the path may be
    /// replaced.
    pub(crate) fn write_tracked_file(
        &self,
        path: &str,
        entry: &ManifestEntry,
    ) -> Result<(), RepoError> {
        if let Occupant::Present(full_path, metadata) = self.occupant(path)? {
            if metadata.is_dir() {
                remove_empty_directories(&full_path)?;
            } else if !metadata.is_file() {
                fs::remove_file(&full_path)?;
            }
        }
        let full_path = self.resolve_worktree_path(path)?;
        if let Some(parent) = full_path.parent() {
            fs::create_dir_all(parent)?;
        }
        self.restore_entry(entry, &full_path)
    }

    /// Delete one file and any directories that become empty because of it.
    pub(crate) fn remove_tracked_file(&self, path: &str) -> Result<(), RepoError> {
        let full_path = self.resolve_worktree_path(path)?;
        match fs::remove_file(&full_path) {
            Ok(()) => {},
            Err(error) if error.kind() == io::ErrorKind::NotFound => {},
            Err(error) => return Err(error.into()),
        }
        let mut directory = full_path.parent();
        while let Some(current) = directory {
            // `remove_dir` refuses to delete a directory that still has
            // content.
            if current == self.work_dir() || fs::remove_dir(current).is_err() {
                break;
            }
            directory = current.parent();
        }
        Ok(())
    }

    /// Tree recorded by `commit`.
    pub fn manifest_of(&self, commit: &Hash) -> Result<Manifest, RepoError> {
        let commit = self.objects().load_commit(commit)?;
        Ok(self.objects().load_manifest(&commit.manifest)?)
    }

    /// Tree recorded by `HEAD`, or an empty tree before the first commit.
    pub fn head_tree(&self) -> Result<Manifest, RepoError> {
        match self.refs().resolve_head()? {
            Some(hash) => self.manifest_of(&hash),
            None => Ok(Manifest::new()),
        }
    }

    /// Resolve a checkout destination, allowing a leaf symbolic link when its
    /// parent directories contain no symlinks (so `Discard` can unlink it).
    fn resolve_write_destination(&self, path: &str) -> Result<PathBuf, RepoError> {
        match self.resolve_worktree_path(path) {
            Ok(full) => Ok(full),
            Err(original) => match self.occupant(path)? {
                Occupant::Present(_, meta) if meta.is_symlink() => {
                    let canonical_root = self.work_dir().canonicalize()?;
                    if let Some((parent, name)) = path.rsplit_once('/') {
                        let safe_parent = crate::util::safe_join_repo_path(&canonical_root, parent)
                            .map_err(|err| RepoError::InvalidPath {
                                path:   path.to_string(),
                                reason: err.to_string(),
                            })?;
                        Ok(safe_parent.join(name))
                    } else {
                        Ok(canonical_root.join(path))
                    }
                },
                _ => Err(original),
            },
        }
    }

    /// Convert a path under `work_dir` (canonicalized or not, including
    /// Windows `\\?\` prefixes) into a portable repo-relative string.
    fn journal_rel_path(&self, full_path: &Path) -> Result<String, RepoError> {
        if let Ok(rel) = self.repo_path(full_path) {
            return Ok(rel);
        }
        let canonical_root = self.work_dir().canonicalize()?;
        let normalized_full =
            match (full_path.parent().and_then(|p| p.canonicalize().ok()), full_path.file_name()) {
                (Some(parent), Some(name)) => parent.join(name),
                _ => full_path.to_path_buf(),
            };
        let relative =
            normalized_full
                .strip_prefix(&canonical_root)
                .map_err(|_| RepoError::InvalidPath {
                    path:   full_path.display().to_string(),
                    reason: "path is outside the working tree".to_string(),
                })?;
        let relative = relative.to_str().ok_or_else(|| RepoError::InvalidPath {
            path:   relative.display().to_string(),
            reason: "the name is not valid Unicode, so it cannot be recorded for every platform"
                .to_string(),
        })?;
        Ok(crate::util::normalize_separators(relative))
    }
}

/// Remove a directory tree that contains nothing but directories.
fn remove_empty_directories(directory: &Path) -> io::Result<()> {
    let mut dirs = Vec::new();
    collect_empty_dirs_top_down(directory, &mut dirs)?;
    for dir in dirs.into_iter().rev() {
        fs::remove_dir(dir)?;
    }
    Ok(())
}

fn collect_empty_dirs_top_down(directory: &Path, out: &mut Vec<PathBuf>) -> io::Result<()> {
    out.push(directory.to_path_buf());
    for entry in fs::read_dir(directory)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() {
            collect_empty_dirs_top_down(&entry.path(), out)?;
        }
    }
    Ok(())
}

fn ensure_parent_dirs(
    work_dir: &Path,
    destination: &Path,
    created_dirs: &mut Vec<PathBuf>,
) -> io::Result<()> {
    let Some(parent) = destination.parent() else {
        return Ok(());
    };
    let canonical_root = work_dir.canonicalize().ok();
    let relative = parent.strip_prefix(work_dir).ok().or_else(|| {
        canonical_root
            .as_ref()
            .and_then(|root| parent.strip_prefix(root).ok())
    });
    let Some(relative) = relative else {
        return Ok(());
    };
    let base = if parent.starts_with(work_dir) {
        work_dir
    } else {
        canonical_root.as_deref().unwrap_or(work_dir)
    };
    let mut current = base.to_path_buf();
    for component in relative.components() {
        current.push(component.as_os_str());
        match fs::symlink_metadata(&current) {
            Ok(_) => {},
            Err(err) if err.kind() == io::ErrorKind::NotFound => {
                fs::create_dir(&current)?;
                created_dirs.push(current.clone());
            },
            Err(err) => return Err(err),
        }
    }
    Ok(())
}

fn remove_created_dirs(created_dirs: &[PathBuf]) {
    for dir in created_dirs.iter().rev() {
        let _ = fs::remove_dir(dir);
    }
}

fn has_ancestor_in(path: &Path, candidates: &BTreeSet<PathBuf>) -> bool {
    let mut ancestor = path.parent();
    while let Some(dir) = ancestor {
        if candidates.contains(dir) {
            return true;
        }
        ancestor = dir.parent();
    }
    false
}

#[derive(Debug, Serialize, Deserialize)]
struct CheckoutJournal {
    version:      u32,
    removals:     Vec<JournalRemoval>,
    writes:       Vec<JournalWrite>,
    created_dirs: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct JournalRemoval {
    path:   String,
    backup: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct JournalWrite {
    path:    String,
    staged:  Option<String>,
    backup:  Option<String>,
    was_dir: bool,
}

pub(super) fn checkout_journal_path(state_dir: &Path) -> PathBuf {
    state_dir.join("updates").join(CHECKOUT_JOURNAL_FILE)
}

pub(super) fn has_checkout_journal(state_dir: &Path) -> Result<bool, RepoError> {
    let path = checkout_journal_path(state_dir);
    match fs::symlink_metadata(&path) {
        Ok(meta) if meta.is_file() => Ok(true),
        Ok(_) => Err(invalid("checkout journal must be a regular file")),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(err) => Err(err.into()),
    }
}

fn write_checkout_journal(path: &Path, journal: &CheckoutJournal) -> Result<(), RepoError> {
    let parent = path
        .parent()
        .ok_or_else(|| invalid("checkout journal has no parent directory"))?;
    fs::create_dir_all(parent)?;
    let bytes = serde_json::to_vec(journal)?;
    if bytes.len() as u64 > MAX_CHECKOUT_JOURNAL_BYTES {
        return Err(invalid("checkout journal exceeds maximum allowed size"));
    }
    replace_file(parent, path, &bytes)?;
    Ok(())
}

fn remove_checkout_journal(path: &Path) {
    let _ = fs::remove_file(path);
    if let Some(parent) = path.parent() {
        sync_directory(parent);
    }
}

fn validate_journal_repo_path(work_dir: &Path, rel: &str) -> Result<PathBuf, RepoError> {
    validate_repo_relative_path(rel)
        .map_err(|reason| RepoError::InvalidPath { path: rel.to_string(), reason })?;
    if metadata_component(rel).is_some() {
        return Err(invalid("checkout journal references repository metadata"));
    }
    Ok(work_dir.join(rel))
}

fn validate_journal_temp_path(work_dir: &Path, rel: &str) -> Result<PathBuf, RepoError> {
    let full = validate_journal_repo_path(work_dir, rel)?;
    let is_temp = full
        .file_name()
        .and_then(|name| name.to_str())
        .is_some_and(super::is_temporary_name);
    if !is_temp {
        return Err(invalid("checkout journal references a non-temporary file"));
    }
    Ok(full)
}

impl Repository {
    /// Roll back an interrupted multi-file checkout journal left in
    /// `state_dir/updates/checkout.tx.json`.
    pub(super) fn recover_checkout_journal(&self) -> Result<Vec<String>, RepoError> {
        let path = checkout_journal_path(self.state_dir());
        let meta = match fs::symlink_metadata(&path) {
            Ok(meta) => meta,
            Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(err) => return Err(err.into()),
        };
        if !meta.is_file() {
            return Err(invalid("checkout journal must be a regular file"));
        }
        if meta.len() > MAX_CHECKOUT_JOURNAL_BYTES {
            return Err(invalid("checkout journal exceeds maximum allowed size"));
        }
        let bytes = fs::read(&path)?;
        let journal: CheckoutJournal = serde_json::from_slice(&bytes)
            .map_err(|err| invalid(format!("invalid checkout journal: {err}")))?;
        if journal.version != CHECKOUT_JOURNAL_VERSION {
            return Err(invalid("unsupported checkout journal version"));
        }

        // Validate every path before mutating anything on disk.
        let mut removals = Vec::with_capacity(journal.removals.len());
        for item in &journal.removals {
            removals.push((
                item.path.clone(),
                validate_journal_repo_path(self.work_dir(), &item.path)?,
                validate_journal_temp_path(self.work_dir(), &item.backup)?,
            ));
        }
        let mut writes = Vec::with_capacity(journal.writes.len());
        for item in &journal.writes {
            let staged = match &item.staged {
                Some(rel) => Some(validate_journal_temp_path(self.work_dir(), rel)?),
                None => None,
            };
            let backup = match &item.backup {
                Some(rel) => Some(validate_journal_temp_path(self.work_dir(), rel)?),
                None => None,
            };
            writes.push((
                item.path.clone(),
                validate_journal_repo_path(self.work_dir(), &item.path)?,
                staged,
                backup,
                item.was_dir,
            ));
        }
        let mut created_dirs = Vec::with_capacity(journal.created_dirs.len());
        for rel in &journal.created_dirs {
            created_dirs.push(validate_journal_repo_path(self.work_dir(), rel)?);
        }

        let mut recovered = Vec::new();
        let mut touched_dirs = BTreeSet::new();

        for (rel, dest, staged, backup, was_dir) in writes.into_iter().rev() {
            let backup_exists = backup
                .as_ref()
                .is_some_and(|p| fs::symlink_metadata(p).is_ok());
            if backup_exists {
                let backup = backup.expect("checked backup");
                if let Ok(m) = fs::symlink_metadata(&dest) {
                    if m.is_file() || m.is_symlink() {
                        fs::remove_file(&dest)?;
                    }
                }
                if let Some(parent) = dest.parent() {
                    fs::create_dir_all(parent)?;
                    touched_dirs.insert(parent.to_path_buf());
                }
                rename_with_retry(&backup, &dest)?;
                if let Some(s) = staged {
                    let _ = fs::remove_file(s);
                }
                recovered.push(rel);
            } else if was_dir {
                if let Ok(m) = fs::symlink_metadata(&dest) {
                    if m.is_file() || m.is_symlink() {
                        fs::remove_file(&dest)?;
                    }
                }
                fs::create_dir_all(&dest)?;
                if let Some(parent) = dest.parent() {
                    touched_dirs.insert(parent.to_path_buf());
                }
                if let Some(s) = staged {
                    let _ = fs::remove_file(s);
                }
                recovered.push(rel);
            } else if backup.is_some() {
                if let Some(s) = staged {
                    let _ = fs::remove_file(s);
                }
            } else {
                let staged_exists = staged
                    .as_ref()
                    .is_some_and(|p| fs::symlink_metadata(p).is_ok());
                if staged_exists {
                    let _ = fs::remove_file(staged.expect("checked staged"));
                } else if let Ok(m) = fs::symlink_metadata(&dest) {
                    if m.is_file() {
                        fs::remove_file(&dest)?;
                        if let Some(parent) = dest.parent() {
                            touched_dirs.insert(parent.to_path_buf());
                        }
                        recovered.push(rel);
                    }
                }
            }
        }

        for (rel, dest, backup) in removals.into_iter().rev() {
            if fs::symlink_metadata(&backup).is_ok() {
                if let Some(parent) = dest.parent() {
                    fs::create_dir_all(parent)?;
                    touched_dirs.insert(parent.to_path_buf());
                }
                if let Ok(m) = fs::symlink_metadata(&dest) {
                    if m.is_dir() {
                        remove_empty_directories(&dest)?;
                    }
                }
                rename_with_retry(&backup, &dest)?;
                recovered.push(rel);
            }
        }

        remove_created_dirs(&created_dirs);
        for dir in touched_dirs {
            sync_directory(&dir);
        }
        remove_checkout_journal(&path);

        recovered.sort();
        recovered.dedup();
        Ok(recovered)
    }
}

struct CheckoutTx {
    parked_removals:    Vec<(PathBuf, PathBuf)>,
    removed_empty_dirs: Vec<PathBuf>,
    #[cfg(unix)]
    removed_symlinks:   Vec<(PathBuf, PathBuf)>,
    published_writes:   Vec<(PathBuf, Option<PathBuf>)>,
    applied_chmods:     Vec<(PathBuf, fs::Permissions)>,
    created_dirs:       Vec<PathBuf>,
    touched_dirs:       BTreeSet<PathBuf>,
    journal_path:       Option<PathBuf>,
}

impl CheckoutTx {
    fn new(created_dirs: Vec<PathBuf>, journal_path: Option<PathBuf>) -> Self {
        Self {
            parked_removals: Vec::new(),
            removed_empty_dirs: Vec::new(),
            #[cfg(unix)]
            removed_symlinks: Vec::new(),
            published_writes: Vec::new(),
            applied_chmods: Vec::new(),
            created_dirs,
            touched_dirs: BTreeSet::new(),
            journal_path,
        }
    }

    fn prepare_destination_with(
        &mut self,
        destination: &Path,
        preallocated_backup: Option<PathBuf>,
    ) -> io::Result<Option<PathBuf>> {
        let metadata = match fs::symlink_metadata(destination) {
            Ok(metadata) => metadata,
            Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(None),
            Err(err) => return Err(err),
        };
        if metadata.is_dir() {
            let mut dirs = Vec::new();
            collect_empty_dirs_top_down(destination, &mut dirs)?;
            for dir in dirs.iter().rev() {
                fs::remove_dir(dir)?;
            }
            self.removed_empty_dirs.extend(dirs);
            return Ok(None);
        }
        if metadata.is_symlink() {
            #[cfg(unix)]
            {
                let target = fs::read_link(destination)?;
                self.removed_symlinks
                    .push((destination.to_path_buf(), target));
            }
            fs::remove_file(destination)?;
            return Ok(None);
        }
        let backup = match preallocated_backup {
            Some(path) => path,
            None => {
                let parent = destination.parent().ok_or_else(|| {
                    io::Error::new(
                        io::ErrorKind::InvalidInput,
                        "checkout path has no parent directory",
                    )
                })?;
                temporary_path_in(parent)
            },
        };
        rename_with_retry(destination, &backup)?;
        Ok(Some(backup))
    }

    fn rollback(self) -> bool {
        let mut clean = true;
        for (path, permissions) in self.applied_chmods.into_iter().rev() {
            if fs::set_permissions(&path, permissions).is_err() {
                clean = false;
            }
        }
        for (destination, backup) in self.published_writes.into_iter().rev() {
            match fs::remove_file(&destination) {
                Ok(()) => {},
                Err(err) if err.kind() == io::ErrorKind::NotFound => {},
                Err(_) => clean = false,
            }
            if let Some(backup) = backup {
                if rename_with_retry(&backup, &destination).is_err() {
                    clean = false;
                }
            }
        }
        for dir in self.removed_empty_dirs {
            if fs::create_dir(&dir).is_err() {
                clean = false;
            }
        }
        #[cfg(unix)]
        for (link_path, target) in self.removed_symlinks.into_iter().rev() {
            if std::os::unix::fs::symlink(target, link_path).is_err() {
                clean = false;
            }
        }
        for (original, backup) in self.parked_removals.into_iter().rev() {
            if rename_with_retry(&backup, &original).is_err() {
                clean = false;
            }
        }
        remove_created_dirs(&self.created_dirs);
        if clean {
            if let Some(path) = self.journal_path {
                remove_checkout_journal(&path);
            }
        }
        clean
    }

    fn commit(self, work_dir: &Path) {
        // 1. Make published renames durable before clearing the WAL.
        for dir in &self.touched_dirs {
            sync_directory(dir);
        }
        // 2. Commit point: remove checkout.tx.json and sync updates/.
        if let Some(path) = &self.journal_path {
            remove_checkout_journal(path);
        }
        // 3. Delete backups and prune emptied parent dirs.
        let canon_root = work_dir.canonicalize().ok();
        let mut pruned_parents = BTreeSet::new();
        for (_, backup) in &self.parked_removals {
            let _ = fs::remove_file(backup);
        }
        for (_, backup) in &self.published_writes {
            if let Some(backup) = backup {
                let _ = fs::remove_file(backup);
            }
        }
        for (original, _) in &self.parked_removals {
            let mut dir = original.parent();
            while let Some(current) = dir {
                if current == work_dir
                    || canon_root.as_deref() == Some(current)
                    || fs::remove_dir(current).is_err()
                {
                    break;
                }
                if let Some(parent) = current.parent() {
                    pruned_parents.insert(parent.to_path_buf());
                }
                dir = current.parent();
            }
        }
        for dir in pruned_parents {
            sync_directory(&dir);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    #[test]
    fn mid_publication_failure_rolls_back_removals_and_published_files() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();

        fs::write(dir.path().join("same.bin"), b"same-content").unwrap();
        fs::write(dir.path().join("shared.bin"), b"main-shared").unwrap();
        fs::write(dir.path().join("only-main.bin"), b"only-main").unwrap();
        repo.add(".").unwrap();
        repo.commit("main base").unwrap();

        repo.create_branch("feature").unwrap();
        repo.checkout_branch("feature").unwrap();
        fs::remove_file(dir.path().join("only-main.bin")).unwrap();
        fs::write(dir.path().join("shared.bin"), b"feature-shared").unwrap();
        fs::create_dir_all(dir.path().join("deep/sub")).unwrap();
        fs::write(dir.path().join("deep/sub/new.bin"), b"feature-new").unwrap();
        repo.add(".").unwrap();
        let feature_commit = repo.commit("feature change").unwrap().hash;

        repo.checkout_branch("main").unwrap();
        let from = repo.head_tree().unwrap();
        let to = repo.manifest_of(&feature_commit).unwrap();
        let index = repo.load_index().unwrap();
        let mut cache = StatCache::load(repo.state_dir());
        let empty = BTreeSet::new();
        let transition = Transition {
            from:    &from,
            to:      &to,
            head:    (Some(feature_commit), &to),
            discard: Discard::Nothing,
            inspect: &empty,
        };
        let plan = repo
            .plan_transition(&index, &transition, &mut cache)
            .unwrap();

        let seen = Cell::new(0usize);
        let err = repo
            .apply_with_hook(&plan, &mut cache, |_| {
                let n = seen.get() + 1;
                seen.set(n);
                if n == 2 {
                    Err(io::Error::other("injected publication error").into())
                } else {
                    Ok(())
                }
            })
            .unwrap_err();
        assert!(!matches!(err, RepoError::TransitionInterrupted(_)));

        assert_eq!(fs::read(dir.path().join("same.bin")).unwrap(), b"same-content");
        assert_eq!(fs::read(dir.path().join("shared.bin")).unwrap(), b"main-shared");
        assert_eq!(fs::read(dir.path().join("only-main.bin")).unwrap(), b"only-main");
        assert!(!dir.path().join("deep").exists());
        for entry in walkdir::WalkDir::new(dir.path()) {
            let entry = entry.unwrap();
            let name = entry.file_name().to_string_lossy();
            assert!(!super::super::is_temporary_name(&name), "leftover temp file: {name}");
        }
        assert!(repo.status().unwrap().is_clean());
    }

    #[test]
    fn simulated_crash_mid_checkout_blocks_writers_until_dits_recover_restores_all() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();

        fs::write(dir.path().join("same.bin"), b"same-content").unwrap();
        fs::write(dir.path().join("shared.bin"), b"main-shared").unwrap();
        fs::write(dir.path().join("only-main.bin"), b"only-main").unwrap();
        repo.add(".").unwrap();
        repo.commit("main base").unwrap();

        repo.create_branch("feature").unwrap();
        repo.checkout_branch("feature").unwrap();
        fs::remove_file(dir.path().join("only-main.bin")).unwrap();
        fs::write(dir.path().join("shared.bin"), b"feature-shared").unwrap();
        fs::create_dir_all(dir.path().join("deep/sub")).unwrap();
        fs::write(dir.path().join("deep/sub/new.bin"), b"feature-new").unwrap();
        repo.add(".").unwrap();
        repo.commit("feature change").unwrap();
        repo.checkout_branch("main").unwrap();

        // Simulate a hard kill mid-Phase-2: only-main.bin is parked,
        // shared.bin was replaced (with backup), deep/sub/new.bin is staged.
        let removal_backup = temporary_path_in(dir.path());
        fs::rename(dir.path().join("only-main.bin"), &removal_backup).unwrap();

        let shared_backup = temporary_path_in(dir.path());
        fs::rename(dir.path().join("shared.bin"), &shared_backup).unwrap();
        fs::write(dir.path().join("shared.bin"), b"feature-shared").unwrap();

        fs::create_dir_all(dir.path().join("deep/sub")).unwrap();
        let new_staged = temporary_path_in(&dir.path().join("deep/sub"));
        fs::write(&new_staged, b"feature-new").unwrap();

        let journal = CheckoutJournal {
            version:      CHECKOUT_JOURNAL_VERSION,
            removals:     vec![JournalRemoval {
                path:   "only-main.bin".to_string(),
                backup: repo.journal_rel_path(&removal_backup).unwrap(),
            }],
            writes:       vec![
                JournalWrite {
                    path:    "shared.bin".to_string(),
                    staged:  Some(
                        repo.journal_rel_path(&temporary_path_in(dir.path()))
                            .unwrap(),
                    ),
                    backup:  Some(repo.journal_rel_path(&shared_backup).unwrap()),
                    was_dir: false,
                },
                JournalWrite {
                    path:    "deep/sub/new.bin".to_string(),
                    staged:  Some(repo.journal_rel_path(&new_staged).unwrap()),
                    backup:  None,
                    was_dir: false,
                },
            ],
            created_dirs: vec!["deep".to_string(), "deep/sub".to_string()],
        };
        let journal_path = checkout_journal_path(repo.state_dir());
        write_checkout_journal(&journal_path, &journal).unwrap();

        // Writers must fail closed until recovery runs.
        assert!(repo.add(".").is_err());
        assert!(repo.checkout_branch("feature").is_err());

        let recovered = repo.recover_updates().unwrap();
        assert!(recovered.contains(&"only-main.bin".to_string()));
        assert!(recovered.contains(&"shared.bin".to_string()));
        assert!(!journal_path.exists());
        assert_eq!(fs::read(dir.path().join("same.bin")).unwrap(), b"same-content");
        assert_eq!(fs::read(dir.path().join("shared.bin")).unwrap(), b"main-shared");
        assert_eq!(fs::read(dir.path().join("only-main.bin")).unwrap(), b"only-main");
        assert!(!dir.path().join("deep").exists());
        for entry in walkdir::WalkDir::new(dir.path()) {
            let entry = entry.unwrap();
            let name = entry.file_name().to_string_lossy();
            assert!(!super::super::is_temporary_name(&name), "leftover temp file: {name}");
        }
        assert!(repo.status().unwrap().is_clean());
        assert!(repo.recover_updates().unwrap().is_empty());
    }

    #[test]
    fn corrupt_or_escaping_checkout_journal_is_rejected_without_touching_files() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();
        fs::write(dir.path().join("shared.bin"), b"keep-me").unwrap();
        let journal_path = checkout_journal_path(repo.state_dir());

        let escaping = CheckoutJournal {
            version:      CHECKOUT_JOURNAL_VERSION,
            removals:     vec![JournalRemoval {
                path:   "../outside.bin".to_string(),
                backup: repo
                    .journal_rel_path(&temporary_path_in(dir.path()))
                    .unwrap(),
            }],
            writes:       Vec::new(),
            created_dirs: Vec::new(),
        };
        write_checkout_journal(&journal_path, &escaping).unwrap();
        assert!(repo.recover_updates().is_err());
        assert_eq!(fs::read(dir.path().join("shared.bin")).unwrap(), b"keep-me");

        let non_temp = CheckoutJournal {
            version:      CHECKOUT_JOURNAL_VERSION,
            removals:     vec![JournalRemoval {
                path:   "other.bin".to_string(),
                backup: "shared.bin".to_string(),
            }],
            writes:       Vec::new(),
            created_dirs: Vec::new(),
        };
        write_checkout_journal(&journal_path, &non_temp).unwrap();
        assert!(repo.recover_updates().is_err());
        assert_eq!(fs::read(dir.path().join("shared.bin")).unwrap(), b"keep-me");
    }
}
