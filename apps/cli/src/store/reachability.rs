//! Which stored objects are still needed.
//!
//! Commits are not the only things that refer to objects. Staged files,
//! stashes, operations that wait for a decision, and the history of `HEAD` do
//! too, and every linked working tree has its own. Whoever deletes or copies
//! objects has to start from all of them.

use std::{collections::HashSet, fmt::Display, path::Path};

use dits_core::recipe::Recipe;

use super::{
    objects::ObjectType,
    operation::Operation,
    reflog::Reflog,
    refs::RefStore,
    repository::{RepoError, Repository},
};
use crate::core::{Hash, Manifest, ManifestEntry, StorageStrategy};

/// Objects that something refers to, directly or indirectly.
#[derive(Debug, Default)]
pub struct Reachable {
    pub commits:   HashSet<Hash>,
    pub manifests: HashSet<Hash>,
    pub chunks:    HashSet<Hash>,
    pub blobs:     HashSet<Hash>,
    /// Text in the embedded Git store.
    pub texts:     HashSet<String>,
    /// What is referred to but cannot be read. What it refers to in turn is
    /// unknown, so nothing may be deleted while there are any problems.
    pub problems:  Vec<String>,
}

impl Reachable {
    /// Whether an object is needed.
    pub fn contains(&self, kind: ObjectType, hash: &Hash) -> bool {
        match kind {
            ObjectType::Commit => self.commits.contains(hash),
            ObjectType::Manifest => self.manifests.contains(hash),
            ObjectType::Chunk => self.chunks.contains(hash),
            ObjectType::Blob => self.blobs.contains(hash),
        }
    }

    /// Number of needed objects, not counting text.
    pub fn len(&self) -> usize {
        self.commits.len() + self.manifests.len() + self.chunks.len() + self.blobs.len()
    }

    /// Whether nothing is needed.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Keep everything that one recorded file consists of.
    fn include_entry(&mut self, repo: &Repository, entry: &ManifestEntry, trees: &mut Vec<Hash>) {
        if entry.storage == StorageStrategy::RecipeV1 {
            let result = repo.recipe(entry);
            match self
                .note(format!("recipe for {}", entry.path), result)
                .flatten()
            {
                Some(Recipe::Blocks(blocks)) => {
                    self.chunks.extend(blocks.into_iter().map(|b| b.hash))
                },
                Some(Recipe::Residual(r)) => {
                    self.chunks.extend(r.parts.into_iter().map(|p| p.hash));
                    trees.push(r.predictor.manifest);
                    self.note(format!("input for {}", entry.path), repo.check_structure(entry));
                },
                Some(Recipe::Reapply(action)) => {
                    self.chunks.insert(action.operation);
                    trees.push(action.manifest);
                    self.note(format!("operation for {}", entry.path), repo.check_structure(entry));
                },
                Some(Recipe::Assembly(plan)) => {
                    trees.push(plan.manifest);
                    self.note(format!("input for {}", entry.path), repo.check_structure(entry));
                },
                Some(Recipe::Edit(edit)) => {
                    trees.push(edit.manifest);
                    self.note(format!("input for {}", entry.path), repo.check_structure(entry));
                },
                None => {},
            }
        }

        self.chunks
            .extend(entry.chunks.iter().map(|chunk| chunk.hash));
        self.texts.extend(entry.git_oid.clone());
        if let Some(metadata) = &entry.mp4_metadata {
            self.blobs
                .extend(metadata.ftyp_hash.iter().chain(&metadata.moov_hash));
            self.blobs
                .extend(metadata.other_atoms.iter().filter_map(|atom| atom.hash));
        }
    }

    fn include_tree(&mut self, repo: &Repository, tree: &Manifest, trees: &mut Vec<Hash>) {
        tree.entries
            .values()
            .for_each(|entry| self.include_entry(repo, entry, trees));
    }

    fn note<T, E: Display>(&mut self, what: impl Display, result: Result<T, E>) -> Option<T> {
        result
            .map_err(|error| self.problems.push(format!("{what}: {error}")))
            .ok()
    }
}

impl Repository {
    /// Collect every chunk hash referenced directly or through `RecipeV1`
    /// chains and predictor manifests for a single manifest entry.
    pub fn entry_chunk_hashes(&self, entry: &ManifestEntry) -> Result<Vec<Hash>, RepoError> {
        let mut reachable = Reachable::default();
        let mut trees = Vec::new();
        let mut visited = HashSet::new();
        reachable.include_entry(self, entry, &mut trees);
        while let Some(tree_hash) = trees.pop() {
            if !visited.insert(tree_hash) {
                continue;
            }
            if let Ok(tree) = self.load_manifest(&tree_hash) {
                reachable.include_tree(self, &tree, &mut trees);
            }
        }
        if let Some(first) = reachable.problems.into_iter().next() {
            return Err(RepoError::Io(std::io::Error::new(std::io::ErrorKind::InvalidData, first)));
        }
        Ok(reachable.chunks.into_iter().collect())
    }

    /// Collect deduplicated chunk hashes for `files`, checking `HEAD` first
    /// and falling back to branch/tag tips for files absent from `HEAD`.
    pub fn file_chunks_for_paths(&self, files: &[String]) -> Result<Vec<Hash>, RepoError> {
        let targets: Vec<String> = files.iter().map(|f| normalize_target_path(f)).collect();
        let mut remaining: HashSet<String> = targets.iter().cloned().collect();
        let mut seen = HashSet::new();
        let mut hashes = Vec::new();
        let mut visited_manifests = HashSet::new();

        let mut scan_manifest =
            |manifest_hash: Hash, remaining: &mut HashSet<String>| -> Result<(), RepoError> {
                if !visited_manifests.insert(manifest_hash) {
                    return Ok(());
                }
                let manifest = self.load_manifest(&manifest_hash)?;
                for file in &targets {
                    if !remaining.contains(file) {
                        continue;
                    }
                    if let Some(entry) = manifest.entries.get(file) {
                        for hash in self.entry_chunk_hashes(entry)? {
                            if seen.insert(hash) {
                                hashes.push(hash);
                            }
                        }
                        remaining.remove(file);
                    }
                }
                Ok(())
            };

        if let Some(head) = self.head()? {
            let commit = self.load_commit(&head)?;
            scan_manifest(commit.manifest, &mut remaining)?;
        }

        if !remaining.is_empty() {
            for branch in self.refs().list_branches()? {
                if remaining.is_empty() {
                    break;
                }
                if let Some(hash) = self.refs().get_branch(&branch)? {
                    let commit = self.load_commit(&hash)?;
                    scan_manifest(commit.manifest, &mut remaining)?;
                }
            }
        }

        if !remaining.is_empty() {
            for tag in self.refs().list_tags()? {
                if remaining.is_empty() {
                    break;
                }
                if let Some(hash) = self.refs().get_tag(&tag)? {
                    let commit = self.load_commit(&hash)?;
                    scan_manifest(commit.manifest, &mut remaining)?;
                }
            }
        }

        Ok(hashes)
    }

    /// Return chunks referenced by any other file in `HEAD`, another branch
    /// or tag tip, any stash, or any worktree's `HEAD`/index outside `files`.
    pub fn chunks_shared_outside_head_paths(
        &self,
        files: &[String],
    ) -> Result<HashSet<Hash>, RepoError> {
        let requested: HashSet<String> = files.iter().map(|f| normalize_target_path(f)).collect();
        let mut shared = HashSet::new();
        let mut visited_full = HashSet::new();

        let include_full_manifest = |manifest_hash: Hash,
                                     visited_full: &mut HashSet<Hash>,
                                     shared: &mut HashSet<Hash>|
         -> Result<(), RepoError> {
            if !visited_full.insert(manifest_hash) {
                return Ok(());
            }
            let manifest = self.load_manifest(&manifest_hash)?;
            for entry in manifest.entries.values() {
                shared.extend(self.entry_chunk_hashes(entry)?);
            }
            Ok(())
        };

        if let Some(head) = self.head()? {
            let commit = self.load_commit(&head)?;
            let manifest = self.load_manifest(&commit.manifest)?;
            for (path, entry) in &manifest.entries {
                if !requested.contains(path) {
                    shared.extend(self.entry_chunk_hashes(entry)?);
                }
            }
        }

        let current_branch = self.refs().current_branch()?;
        for branch in self.refs().list_branches()? {
            if current_branch.as_deref() == Some(branch.as_str()) {
                continue;
            }
            if let Some(hash) = self.refs().get_branch(&branch)? {
                let commit = self.load_commit(&hash)?;
                include_full_manifest(commit.manifest, &mut visited_full, &mut shared)?;
            }
        }

        for tag in self.refs().list_tags()? {
            if let Some(hash) = self.refs().get_tag(&tag)? {
                let commit = self.load_commit(&hash)?;
                include_full_manifest(commit.manifest, &mut visited_full, &mut shared)?;
            }
        }

        for stash in self.stashes()?.entries {
            include_full_manifest(stash.index_manifest, &mut visited_full, &mut shared)?;
            include_full_manifest(stash.worktree_manifest, &mut visited_full, &mut shared)?;
        }

        for (_, state_dir) in self.working_trees()? {
            let is_current_tree = state_dir == self.dits_dir();
            if !is_current_tree {
                if let Some(head) =
                    RefStore::for_worktree(self.dits_dir(), &state_dir).resolve_head()?
                {
                    let commit = self.load_commit(&head)?;
                    include_full_manifest(commit.manifest, &mut visited_full, &mut shared)?;
                }
            }
            if let Some(index) = Self::read_index(&state_dir.join("index"))? {
                for (path, entry) in &index.entries {
                    if !is_current_tree || !requested.contains(path) {
                        shared.extend(self.entry_chunk_hashes(&entry.to_manifest_entry())?);
                    }
                }
            }
        }

        Ok(shared)
    }

    /// Everything that must be kept.
    pub fn reachable(&self) -> Result<Reachable, RepoError> {
        let mut found = Reachable::default();
        let mut commits = Vec::new();
        let mut trees = Vec::new();
        // Positions in the past are kept if they still exist.
        let still_there = |hash: &Hash| self.objects().has(ObjectType::Commit, hash);

        for (kind, names) in
            [("branch", self.refs().list_branches()), ("tag", self.refs().list_tags())]
        {
            for name in found
                .note(format!("{kind} list"), names)
                .unwrap_or_default()
            {
                let hash = match kind {
                    "branch" => self.refs().get_branch(&name),
                    _ => self.refs().get_tag(&name),
                };
                commits.extend(found.note(format!("{kind} '{name}'"), hash).flatten());
                if kind == "branch" {
                    let log = self.reflog(&format!("refs/heads/{name}"));
                    let log = found.note(format!("history of branch '{name}'"), log);
                    commits.extend(log.iter().flat_map(Reflog::commits).filter(still_there));
                }
            }
        }

        let working_trees = self.working_trees()?;
        for (path, state_dir) in &working_trees {
            let place = |what: &str| {
                if working_trees.len() > 1 {
                    format!("{what} of the working tree at {}", path.display())
                } else {
                    what.to_string()
                }
            };
            self.include_state(state_dir, place, &mut found, &mut commits, &mut trees);
        }

        let stashes = self.stashes();
        for stash in found.note("stash", stashes).unwrap_or_default().entries {
            commits.extend(stash.base_commit);
            trees.extend([stash.index_manifest, stash.worktree_manifest]);
        }

        while let Some(hash) = commits.pop() {
            if found.commits.insert(hash) {
                let commit = self.load_commit(&hash);
                if let Some(commit) = found.note(format!("commit {}", hash.short()), commit) {
                    trees.push(commit.manifest);
                    commits.extend(commit.all_parents());
                }
            }
        }
        while let Some(hash) = trees.pop() {
            if found.manifests.insert(hash) {
                let tree = self.load_manifest(&hash);
                if let Some(tree) = found.note(format!("manifest {}", hash.short()), tree) {
                    found.include_tree(self, &tree, &mut trees);
                }
            }
        }
        Ok(found)
    }

    /// What one working tree refers to.
    fn include_state(
        &self,
        state_dir: &Path,
        place: impl Fn(&str) -> String,
        found: &mut Reachable,
        commits: &mut Vec<Hash>,
        trees: &mut Vec<Hash>,
    ) {
        let head = RefStore::for_worktree(self.dits_dir(), state_dir).resolve_head();
        commits.extend(found.note(place("HEAD"), head).flatten());
        let log = Reflog::load(&state_dir.join("logs/HEAD"));
        commits.extend(
            found
                .note(place("history of HEAD"), log)
                .iter()
                .flat_map(Reflog::commits)
                .filter(|hash| self.objects().has(ObjectType::Commit, hash)),
        );

        let index = Self::read_index(&state_dir.join("index"));
        if let Some(index) = found.note(place("index"), index).flatten() {
            commits.extend(index.base_commit);
            for entry in index.entries.values() {
                found.include_entry(self, &entry.to_manifest_entry(), trees);
            }
        }

        if let Some(search) = found.note(place("bisect state"), super::bisect::roots(state_dir)) {
            commits.extend(search);
        }
        let operation = Operation::load(state_dir);
        if let Some(operation) = found
            .note(place("unfinished operation"), operation)
            .flatten()
        {
            commits.push(operation.start);
            commits.extend(operation.applying);
            commits.extend(operation.remaining);
            trees.push(operation.tree);
            for conflict in operation.conflicts.values() {
                for version in conflict.ours.iter().chain(&conflict.theirs) {
                    found.include_entry(self, version, trees);
                }
            }
        }
    }
}

fn normalize_target_path(path: &str) -> String {
    let normalized = path.replace('\\', "/");
    normalized.trim_start_matches("./").to_string()
}

#[cfg(test)]
mod tests {
    use std::fs;

    use tempfile::tempdir;

    use super::*;

    #[test]
    fn shared_chunks_and_non_head_thaw_lookup_respect_all_refs() {
        let dir = tempdir().unwrap();
        let repo = Repository::init(dir.path()).unwrap();

        let synth = |mut x: u32, len: usize| -> Vec<u8> {
            (0..len)
                .map(|_| {
                    x ^= x << 13;
                    x ^= x >> 17;
                    x ^= x << 5;
                    (x & 0xFF) as u8
                })
                .collect()
        };
        let shared_bytes = synth(0x1111_1111, 64 * 1024);
        let unique_bytes = synth(0x2222_2222, 64 * 1024);

        // Commit both a shared-content file and a unique file on main.
        fs::write(dir.path().join("alpha.bin"), &shared_bytes).unwrap();
        fs::write(dir.path().join("copy.bin"), &shared_bytes).unwrap();
        fs::write(dir.path().join("unique.bin"), &unique_bytes).unwrap();
        repo.add(".").unwrap();
        let c1 = repo.commit("initial").unwrap().hash;

        // Tag c1 and create another branch holding alpha.bin's content.
        repo.create_tag("v1", &c1).unwrap();
        repo.create_branch_at("archive", &c1).unwrap();

        // Remove copy.bin and add branch-only file on a side branch.
        repo.create_branch("side").unwrap();
        repo.checkout_branch("side").unwrap();
        let side_bytes = synth(0x3333_3333, 64 * 1024);
        fs::write(dir.path().join("side_only.bin"), &side_bytes).unwrap();
        repo.add(".").unwrap();
        let _c_side = repo.commit("side only").unwrap().hash;

        // Return to main, replace unique.bin with unrelated bytes (unshared),
        // and check shared detection vs. non-HEAD lookup.
        repo.checkout_branch("main").unwrap();
        let unique_v2 = synth(0x4444_4444, 64 * 1024);
        fs::write(dir.path().join("unique.bin"), &unique_v2).unwrap();
        fs::remove_file(dir.path().join("copy.bin")).unwrap();
        repo.add(".").unwrap();
        let _c2 = repo.commit("update unique").unwrap().hash;

        let head = repo.head().unwrap().unwrap();
        let head_manifest = repo
            .load_manifest(&repo.load_commit(&head).unwrap().manifest)
            .unwrap();
        let alpha_chunks = repo
            .entry_chunk_hashes(head_manifest.entries.get("alpha.bin").unwrap())
            .unwrap();
        let unique_v2_chunks = repo
            .entry_chunk_hashes(head_manifest.entries.get("unique.bin").unwrap())
            .unwrap();

        let shared = repo
            .chunks_shared_outside_head_paths(&["alpha.bin".into()])
            .unwrap();
        assert!(alpha_chunks.iter().all(|h| shared.contains(h)));

        let shared_unique = repo
            .chunks_shared_outside_head_paths(&["unique.bin".into()])
            .unwrap();
        assert!(unique_v2_chunks.iter().all(|h| !shared_unique.contains(h)));

        let side_chunks = repo
            .file_chunks_for_paths(&["side_only.bin".into()])
            .unwrap();
        assert!(!side_chunks.is_empty());
    }
}
