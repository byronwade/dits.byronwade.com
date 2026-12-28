//! Comparing the working tree, the index, and the current commit.
//!
//! Like Git, status answers two independent questions for every tracked file:
//! what would a commit record (index against `HEAD`), and what has not been
//! staged yet (working tree against index). A file edited again after `dits
//! add` therefore shows up on both sides instead of hiding the newer edit.

use std::{
    collections::{BTreeMap, BTreeSet, HashMap, HashSet, VecDeque},
    fs,
};

use walkdir::WalkDir;

use super::{
    repository::{RepoError, Repository, Status},
    stat_cache::{Fingerprint, StatCache, StatCacheMetrics},
    worktree::PathState,
};
use crate::{
    core::{FileStatus, Hash, Index, Manifest},
    util::{metadata_component, validate_repo_relative_path},
};

/// Untrusted change hint from an optional filesystem monitor.
///
/// Any overflow, dropped event, stale generation token, ignore-file edit, or
/// unsupported platform falls back cleanly to a full working-tree scan.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum MonitorHint {
    FullScan,
    ChangedPaths { token: u64, paths: BTreeSet<String> },
    Overflow,
    DroppedEvents,
    Unsupported,
}

/// Telemetry from a [`Repository::status_with_hint`] call.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct StatusMetrics {
    pub stat_cache:  StatCacheMetrics,
    pub used_hint:   bool,
    pub cache_token: u64,
}

impl Repository {
    /// Get repository status.
    ///
    /// Files whose filesystem metadata has not changed since they were last
    /// hashed are not read, so the cost follows the number of files and the
    /// size of recent changes, not the size of the media.
    pub fn status(&self) -> Result<Status, RepoError> {
        self.status_with_refresh(true)
    }

    /// When refresh is disabled, surface index damage and keep cache updates in
    /// memory.
    pub fn status_with_refresh(&self, refresh: bool) -> Result<Status, RepoError> {
        self.status_with_hint(MonitorHint::FullScan, refresh)
            .map(|(status, _)| status)
    }

    /// Compute status using an untrusted [`MonitorHint`] and return cache and
    /// fallback metrics. Falls back to a full scan whenever the hint cannot be
    /// proven complete.
    pub fn status_with_hint(
        &self,
        hint: MonitorHint,
        refresh: bool,
    ) -> Result<(Status, StatusMetrics), RepoError> {
        let index = if refresh {
            self.load_index()?
        } else {
            self.load_index_read_only()?
        };
        let head = self.head_tree()?;
        let mut cache = StatCache::load(self.state_dir());

        let ignore_path = self.work_dir().join(".ditsignore");
        let (ignore_fp, ignore_unusable) = match fs::symlink_metadata(&ignore_path) {
            Ok(meta) if meta.is_file() => (Some(Fingerprint::of_path(&ignore_path, &meta)), false),
            Ok(_) => (None, true),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => (None, false),
            Err(_) => (None, true),
        };

        let hint_paths = match &hint {
            MonitorHint::FullScan => None,
            MonitorHint::Overflow | MonitorHint::DroppedEvents | MonitorHint::Unsupported => {
                cache.record_hint_fallback();
                None
            },
            MonitorHint::ChangedPaths { token, paths } => {
                let valid = !ignore_unusable
                    && cache.has_full_snapshot()
                    && *token == cache.generation()
                    && ignore_fp == cache.ignore_fingerprint()
                    && paths.iter().all(|path| {
                        validate_repo_relative_path(path).is_ok()
                            && metadata_component(path).is_none()
                            && path != ".ditsignore"
                            && path != ".ditsattributes"
                            && match fs::symlink_metadata(self.work_dir().join(path)) {
                                Ok(meta) => meta.is_file(),
                                Err(err) => err.kind() == std::io::ErrorKind::NotFound,
                            }
                    });
                if valid {
                    Some(paths)
                } else {
                    cache.record_hint_fallback();
                    None
                }
            },
        };
        let used_hint = hint_paths.is_some();

        let mut status = Status { branch: self.refs().current_branch()?, ..Default::default() };
        if let Some(operation) = self.operation()? {
            status.operation = Some(operation.kind);
            status.conflicts = operation
                .conflicts
                .into_iter()
                .map(|(path, conflict)| (path, conflict.kind))
                .collect();
        }
        let untracked = if let Some(paths) = hint_paths {
            self.incremental_untracked_files(&index, &cache, paths, &mut status.leftovers)
        } else {
            self.untracked_files(&index, &mut status.leftovers)?
        };
        let snapshot_untracked = untracked.clone();
        let snapshot_leftovers = status.leftovers.clone();

        self.staged_changes(&index, &head, &mut status);
        self.unstaged_changes(&index, untracked, hint_paths, &mut cache, &mut status)?;

        if refresh {
            if used_hint {
                cache.update_untracked_snapshot(snapshot_untracked, snapshot_leftovers);
            } else {
                cache.record_full_snapshot(ignore_fp, snapshot_untracked, snapshot_leftovers);
            }
            cache.retain(|path| index.get(path).is_some());
            cache.save();
        }

        let metrics = StatusMetrics {
            stat_cache: cache.metrics(),
            used_hint,
            cache_token: cache.generation(),
        };
        Ok((status, metrics))
    }

    fn incremental_untracked_files(
        &self,
        index: &Index,
        cache: &StatCache,
        paths: &BTreeSet<String>,
        leftovers: &mut Vec<String>,
    ) -> BTreeMap<String, u64> {
        let (cached_untracked, cached_leftovers) = cache.cached_untracked();
        let mut untracked = cached_untracked.clone();
        let mut leftover_set: BTreeSet<String> = cached_leftovers.iter().cloned().collect();
        let tracked = |path: &str| {
            index
                .get(path)
                .is_some_and(|entry| entry.status != FileStatus::Deleted)
        };

        for path in paths {
            untracked.remove(path);
            leftover_set.remove(path);
            let full = self.work_dir().join(path);
            let Ok(meta) = fs::symlink_metadata(&full) else {
                continue;
            };
            if !meta.is_file() {
                continue;
            }
            let is_tmp = full
                .file_name()
                .and_then(|n| n.to_str())
                .is_some_and(super::is_temporary_name);
            if is_tmp {
                leftover_set.insert(path.clone());
                continue;
            }
            if tracked(path) || self.ignore().is_ignored_str(path) {
                continue;
            }
            untracked.insert(path.clone(), meta.len());
        }

        leftovers.extend(leftover_set);
        untracked
    }

    /// Whether `path` is a tracked file or a folder that contains one.
    pub fn is_tracked(&self, path: &str) -> Result<bool, RepoError> {
        let index = self.load_index_read_only()?;
        Ok(index
            .entries
            .keys()
            .any(|tracked| crate::util::path_is_within(tracked, path)))
    }

    /// Tracked paths whose files differ from the versions in `tree`. That
    /// includes missing files and tracked files that `tree` does not contain.
    pub fn changed_files(&self, tree: &Manifest) -> Result<Vec<String>, RepoError> {
        self.changed_files_with_refresh(tree, true)
    }

    /// Compare working files with optional write-back of derived file hashes.
    pub fn changed_files_with_refresh(
        &self,
        tree: &Manifest,
        refresh: bool,
    ) -> Result<Vec<String>, RepoError> {
        let index = self.load_index_read_only()?;
        let mut cache = StatCache::load(self.state_dir());
        let mut paths: BTreeSet<&String> = tree.entries.keys().collect();
        paths.extend(
            index
                .entries
                .iter()
                .filter(|(_, entry)| entry.status != FileStatus::Deleted)
                .map(|(path, _)| path),
        );
        let mut changed = Vec::new();
        for path in paths {
            if self.is_left_out(path)? {
                continue;
            }
            let differs = match tree.get(path) {
                None => !self.is_gone(path)?,
                Some(entry) => {
                    let (gone, state) = self.tracked_path_state(path, &entry.into(), &mut cache)?;
                    gone || state != PathState::Clean
                },
            };
            if differs {
                changed.push(path.clone());
            }
        }
        if refresh {
            cache.save();
        }
        Ok(changed)
    }

    /// Files on disk that are neither tracked nor ignored, with their size.
    /// Partial files of interrupted commands are collected separately.
    fn untracked_files(
        &self,
        index: &Index,
        leftovers: &mut Vec<String>,
    ) -> Result<BTreeMap<String, u64>, RepoError> {
        let tracked = |path: &str| {
            index
                .get(path)
                .is_some_and(|entry| entry.status != FileStatus::Deleted)
        };
        let mut untracked = BTreeMap::new();
        let walker = WalkDir::new(self.work_dir())
            .into_iter()
            .filter_entry(|entry| {
                entry.depth() == 0
                    || !entry.file_type().is_dir()
                    || self
                        .repo_path(entry.path())
                        .is_ok_and(|path| self.ignore().should_descend_into(&path))
            });
        for entry in walker {
            // Files can disappear while the tree is being walked. Anything
            // tracked is examined directly below, so skipping is safe here.
            let Ok(entry) = entry else { continue };
            if !entry.file_type().is_file() {
                continue;
            }
            let path = entry
                .path()
                .strip_prefix(self.work_dir())
                .map(|path| crate::util::normalize_separators(&path.to_string_lossy()))
                .unwrap_or_default();
            if entry
                .file_name()
                .to_str()
                .is_some_and(super::is_temporary_name)
            {
                leftovers.push(path);
                continue;
            }
            if tracked(&path) || self.ignore().is_ignored_str(&path) {
                continue;
            }
            untracked.insert(path, entry.metadata().map_or(0, |metadata| metadata.len()));
        }
        Ok(untracked)
    }

    /// Index against the current commit.
    fn staged_changes(&self, index: &Index, head: &Manifest, status: &mut Status) {
        let mut added = Vec::new();
        let mut deleted = BTreeSet::new();
        for (path, entry) in &index.entries {
            match entry.status {
                FileStatus::Added => added.push((path, entry.content_hash)),
                FileStatus::Modified => status.staged_modified.push(path.clone()),
                FileStatus::Deleted => {
                    deleted.insert(path.clone());
                },
                FileStatus::TypeChanged => status.staged_type_changed.push(path.clone()),
                FileStatus::ModeChanged => status.staged_mode_changed.push(path.clone()),
                FileStatus::Renamed | FileStatus::Unchanged | FileStatus::Untracked => {},
            }
        }

        // An added file with the content of a file that is going away is a
        // rename. The old path counts as going away once it has left the
        // working tree, even if its deletion has not been staged yet.
        let mut sources: HashMap<Hash, VecDeque<&String>> = HashMap::new();
        for (path, entry) in head.iter() {
            let gone = deleted.contains(path)
                || (!self.is_sparse_excluded(path) && self.is_gone(path).unwrap_or(false));
            if gone {
                sources
                    .entry(entry.content_hash)
                    .or_default()
                    .push_back(path);
            }
        }
        for (path, content_hash) in added {
            match sources.get_mut(&content_hash).and_then(VecDeque::pop_front) {
                Some(source) => {
                    deleted.remove(source);
                    status.staged_renamed.push((source.clone(), path.clone()));
                },
                None => status.staged_new.push(path.clone()),
            }
        }
        status.staged_deleted.extend(deleted);
    }

    /// Working tree against the index.
    fn unstaged_changes(
        &self,
        index: &Index,
        mut untracked: BTreeMap<String, u64>,
        hint_paths: Option<&BTreeSet<String>>,
        cache: &mut StatCache,
        status: &mut Status,
    ) -> Result<(), RepoError> {
        let renamed: BTreeSet<&String> = status
            .staged_renamed
            .iter()
            .map(|(source, _)| source)
            .collect();
        let mut missing = Vec::new();
        for (path, entry) in &index.entries {
            if entry.status == FileStatus::Deleted || self.is_left_out(path)? {
                continue;
            }
            if let Some(paths) = hint_paths {
                if !paths.contains(path)
                    && entry.status != FileStatus::ModeChanged
                    && cache.verified_clean_hash(path) == Some(entry.content_hash)
                {
                    cache.record_hint_hit();
                    continue;
                }
            }
            let (gone, state) = self.tracked_path_state(path, &entry.into(), cache)?;
            if gone {
                if !renamed.contains(path) {
                    missing.push((path, entry));
                }
                continue;
            }
            match state {
                PathState::Clean => {},
                PathState::ModeChanged | PathState::Modified | PathState::Obstructed => {
                    status.modified.push(path.clone())
                },
                // It disappeared a moment ago.
                PathState::Missing => missing.push((path, entry)),
            }
        }

        // Only a file of the right size can be a renamed one, so untracked
        // media is not read unless something of exactly that size disappeared.
        let sizes: HashSet<u64> = missing.iter().map(|(_, entry)| entry.size).collect();
        let mut candidates: HashMap<Hash, VecDeque<String>> = HashMap::new();
        for (path, size) in &untracked {
            if !sizes.contains(size) {
                continue;
            }
            if let Ok(hash) = self
                .resolve_worktree_path(path)
                .and_then(|full_path| Ok(cache.content_hash(path, &full_path)?))
            {
                candidates.entry(hash).or_default().push_back(path.clone());
            }
        }
        for (path, entry) in missing {
            match candidates
                .get_mut(&entry.content_hash)
                .and_then(VecDeque::pop_front)
            {
                Some(target) => {
                    untracked.remove(&target);
                    status.unstaged_renamed.push((path.clone(), target));
                },
                None => status.deleted.push(path.clone()),
            }
        }
        status.untracked.extend(untracked.into_keys());
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use tempfile::tempdir;

    use super::*;

    fn settle(path: &std::path::Path) {
        StatCache::wait_until_settled(&fs::metadata(path).unwrap());
    }

    #[test]
    fn warm_status_skips_hashing_verified_unchanged_files() {
        let dir = tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();
        for i in 0..8usize {
            let p = dir.path().join(format!("file_{i}.bin"));
            fs::write(&p, vec![i as u8; 1024]).unwrap();
            settle(&p);
        }
        repo.add(".").unwrap();
        repo.commit("init").unwrap();

        // Force a true cold cache.
        let _ = fs::remove_file(repo.state_dir().join("stat-cache"));
        let (cold_status, cold) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        assert!(cold_status.is_clean());
        assert_eq!(cold.stat_cache.cache_misses, 8);
        assert_eq!(cold.stat_cache.bytes_hashed, 8 * 1024);

        let (warm_status, warm) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        assert!(warm_status.is_clean());
        assert_eq!(warm.stat_cache.cache_misses, 0);
        assert_eq!(warm.stat_cache.bytes_hashed, 0);
        assert_eq!(warm.stat_cache.cache_hits, 8);
    }

    #[test]
    fn monitor_hint_overflow_dropped_stale_and_ignore_edits_fall_back_to_full_scan() {
        let dir = tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();
        let tracked = dir.path().join("clip.bin");
        fs::write(&tracked, b"original-data").unwrap();
        settle(&tracked);
        repo.add(".").unwrap();
        repo.commit("init").unwrap();

        let (_, initial) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        let token = initial.cache_token;
        assert!(token > 0);

        fs::write(&tracked, b"modified-data").unwrap();
        fs::write(dir.path().join("skip.tmp"), b"ignored").unwrap();
        fs::write(dir.path().join("keep.tmp"), b"negated").unwrap();

        for hint in [
            MonitorHint::Overflow,
            MonitorHint::DroppedEvents,
            MonitorHint::Unsupported,
            MonitorHint::ChangedPaths { token: token + 99, paths: BTreeSet::new() },
        ] {
            let (status, metrics) = repo.status_with_hint(hint, true).unwrap();
            assert!(!metrics.used_hint);
            assert_eq!(metrics.stat_cache.hint_fallbacks, 1);
            assert_eq!(status.modified, vec!["clip.bin"]);
            assert!(status.untracked.contains(&"keep.tmp".to_string()));
        }

        let (_, latest) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        let ignore_path = dir.path().join(".ditsignore");
        fs::write(&ignore_path, "*.tmp\n!keep.tmp\n").unwrap();
        settle(&ignore_path);
        let repo = Repository::open(dir.path()).unwrap();
        let (status, metrics) = repo
            .status_with_hint(
                MonitorHint::ChangedPaths { token: latest.cache_token, paths: BTreeSet::new() },
                true,
            )
            .unwrap();
        assert!(!metrics.used_hint);
        assert_eq!(metrics.stat_cache.hint_fallbacks, 1);
        assert_eq!(status.modified, vec!["clip.bin"]);
        assert!(status.untracked.contains(&"keep.tmp".to_string()));
        assert!(!status.untracked.contains(&"skip.tmp".to_string()));
    }

    #[test]
    fn monitor_hint_changed_paths_skips_unchanged_stats_and_preserves_renames_and_negation() {
        let dir = tempdir().unwrap();
        Repository::init(dir.path()).unwrap();
        let ignore_path = dir.path().join(".ditsignore");
        fs::write(&ignore_path, "*.log\n!important.log\n").unwrap();
        settle(&ignore_path);
        let repo = Repository::open(dir.path()).unwrap();
        for i in 0..20usize {
            let p = dir.path().join(format!("file_{i:02}.bin"));
            let mut data = vec![0u8; 512];
            data[0] = i as u8;
            data[1] = 7;
            fs::write(&p, data).unwrap();
            settle(&p);
        }
        repo.add(".").unwrap();
        repo.commit("init 20").unwrap();

        let (clean, base) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        assert!(clean.is_clean());

        let edited = dir.path().join("file_05.bin");
        fs::write(&edited, vec![99u8; 512]).unwrap();
        fs::rename(dir.path().join("file_10.bin"), dir.path().join("moved_10.bin")).unwrap();
        fs::write(dir.path().join("skip.log"), b"ignore").unwrap();
        fs::write(dir.path().join("important.log"), b"keep").unwrap();

        let paths: BTreeSet<String> =
            ["file_05.bin", "file_10.bin", "moved_10.bin", "skip.log", "important.log"]
                .into_iter()
                .map(String::from)
                .collect();
        let (status, metrics) = repo
            .status_with_hint(MonitorHint::ChangedPaths { token: base.cache_token, paths }, true)
            .unwrap();
        assert!(metrics.used_hint);
        assert_eq!(metrics.stat_cache.hint_fallbacks, 0);
        assert!(metrics.stat_cache.stat_checks < 20);
        assert_eq!(status.modified, vec!["file_05.bin"]);
        assert_eq!(
            status.unstaged_renamed,
            vec![("file_10.bin".to_string(), "moved_10.bin".to_string())]
        );
        assert_eq!(status.untracked, vec!["important.log"]);
    }

    #[test]
    fn monitor_hint_never_trusts_unsettled_or_stale_cache_entry() {
        let dir = tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();
        let tracked = dir.path().join("hot.bin");
        fs::write(&tracked, b"before").unwrap();
        settle(&tracked);
        repo.add(".").unwrap();
        repo.commit("init").unwrap();

        let (_, initial) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
        let mut cache = StatCache::load(repo.state_dir());
        cache.force_unsettled_for_test("hot.bin");
        cache.save();

        fs::write(&tracked, b"after!").unwrap();
        let (status, metrics) = repo
            .status_with_hint(
                MonitorHint::ChangedPaths { token: initial.cache_token, paths: BTreeSet::new() },
                true,
            )
            .unwrap();
        assert!(metrics.used_hint);
        assert_eq!(status.modified, vec!["hot.bin"]);
    }
}
