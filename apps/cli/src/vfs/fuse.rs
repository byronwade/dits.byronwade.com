//! FUSE filesystem implementation for Dits.
//!
//! This module provides a read-only FUSE filesystem that exposes
//! a repository commit as a virtual directory structure.

use std::{
    collections::{HashMap, VecDeque},
    ffi::OsStr,
    path::Path,
    sync::Arc,
    time::Duration,
};

use fuser::{
    FileAttr, FileType, Filesystem, ReplyAttr, ReplyData, ReplyDirectory, ReplyEntry, Request,
};
use libc::{EISDIR, ENOENT, ENOTDIR};

use super::{
    cache::CacheConfig,
    entry::{VfsEntry, VfsEntryType, VfsTree},
};
use crate::{
    core::{FileMode, Manifest, ManifestEntry},
    store::{ContentMap, Repository},
};

/// TTL for cached attributes.
const TTL: Duration = Duration::from_secs(60);

/// Convert VfsEntry to FUSE FileAttr.
fn entry_to_attr(entry: &VfsEntry) -> FileAttr {
    let kind = match entry.entry_type {
        VfsEntryType::File => FileType::RegularFile,
        VfsEntryType::Directory => FileType::Directory,
        VfsEntryType::Symlink { .. } => FileType::Symlink,
    };

    let nlink = if entry.is_dir() {
        2 + entry.children.len() as u32
    } else {
        1
    };

    FileAttr {
        ino: entry.inode,
        size: entry.size,
        blocks: entry.size.div_ceil(512),
        atime: entry.atime,
        mtime: entry.mtime,
        ctime: entry.ctime,
        crtime: entry.ctime,
        kind,
        perm: (entry.mode & 0o555) as u16,
        nlink,
        uid: unsafe { libc::getuid() },
        gid: unsafe { libc::getgid() },
        rdev: 0,
        blksize: 4096,
        flags: 0,
    }
}

const PAGE: u64 = 1 << 20;
const DEFAULT_MAP_CACHE_ENTRIES: usize = 128;

/// All media, including MP4, text and recipes, use the canonical content
/// map. Keep a bounded, pinned LRU of resolved maps and a true-LRU cache of
/// verified logical pages so interleaved multi-track reads do not thrash.
/// Nothing in this cache is persisted or supplied by an untrusted disk cache.
pub struct DitsFS {
    tree:         VfsTree,
    repository:   Arc<Repository>,
    files:        HashMap<u64, ManifestEntry>,
    maps:         HashMap<u64, ContentMap>,
    map_order:    VecDeque<u64>,
    map_capacity: usize,
    open_pins:    HashMap<u64, usize>,
    pages:        HashMap<(u64, u64), Vec<u8>>,
    order:        VecDeque<(u64, u64)>,
    capacity:     u64,
}

impl DitsFS {
    pub fn new(
        manifest: &Manifest,
        repository: Arc<Repository>,
        cache: CacheConfig,
    ) -> std::io::Result<Self> {
        if manifest.file_used_as_directory().is_some() {
            return Err(std::io::Error::other("conflicting file and directory names"));
        }
        let mut tree = VfsTree::from_manifest(manifest);
        let mut files = HashMap::new();
        for (name, file) in manifest.iter() {
            crate::util::validate_repo_relative_path(name).map_err(std::io::Error::other)?;
            if crate::util::metadata_component(name).is_some() || name != &file.path {
                return Err(std::io::Error::other("unsafe manifest path"));
            }
            let inode = tree
                .lookup(Path::new(name))
                .ok_or_else(|| std::io::Error::other("missing manifest path"))?
                .inode;
            if let Some(entry) = tree.get_mut(inode) {
                entry.mode = if file.mode == FileMode::Executable {
                    0o555
                } else {
                    0o444
                };
                // Addressing is exclusively through the canonical reader.
                entry.chunks = Vec::new();
                entry.mp4_metadata = None;
            }
            files.insert(inode, file.clone());
        }
        Ok(Self {
            tree,
            repository,
            files,
            maps: HashMap::new(),
            map_order: VecDeque::new(),
            map_capacity: DEFAULT_MAP_CACHE_ENTRIES,
            open_pins: HashMap::new(),
            pages: HashMap::new(),
            order: VecDeque::new(),
            capacity: cache.l1_max_bytes / PAGE,
        })
    }

    fn touch_lru<K: Eq>(order: &mut VecDeque<K>, key: K) {
        if let Some(pos) = order.iter().position(|existing| existing == &key) {
            order.remove(pos);
        }
        order.push_back(key);
    }

    fn evict_unpinned_maps(&mut self, max_entries: usize) {
        while self.maps.len() > max_entries {
            let Some(pos) = self
                .map_order
                .iter()
                .position(|ino| self.open_pins.get(ino).copied().unwrap_or(0) == 0)
            else {
                // Every cached map is currently pinned by an open handle.
                break;
            };
            if let Some(evicted) = self.map_order.remove(pos) {
                self.maps.remove(&evicted);
            }
        }
    }

    fn get_or_load_map(&mut self, ino: u64) -> Option<&ContentMap> {
        if self.maps.contains_key(&ino) {
            Self::touch_lru(&mut self.map_order, ino);
            return self.maps.get(&ino);
        }
        let entry = self.files.get(&ino)?;
        let map = self.repository.content_map(entry).ok()?;
        let target = self.map_capacity.saturating_sub(1);
        self.evict_unpinned_maps(target);
        self.maps.insert(ino, map);
        self.map_order.push_back(ino);
        self.maps.get(&ino)
    }

    fn read_file(&mut self, ino: u64, mut offset: u64, size: u32) -> Option<Vec<u8>> {
        let file_size = self.files.get(&ino)?.size;
        let length = file_size.saturating_sub(offset).min(u64::from(size));
        if length > 32 << 20 {
            return None;
        }
        if length == 0 {
            return Some(Vec::new());
        }
        // Populate or touch the multi-inode ContentMap LRU before borrowing.
        let _ = self.get_or_load_map(ino)?;
        let map = self.maps.get(&ino)?;
        let mut result = vec![0; length as usize];
        let objects = self.repository.objects();
        if self.capacity == 0 {
            let n = map.read_at(objects, offset, &mut result).ok()?;
            return (n == result.len()).then_some(result);
        }
        let mut position = 0;
        while position < result.len() {
            let start = offset / PAGE * PAGE;
            let key = (ino, start);
            if !self.pages.contains_key(&key) {
                let n = (file_size - start).min(PAGE) as usize;
                let mut page = vec![0; n];
                if map.read_at(objects, start, &mut page).ok()? != n {
                    return None;
                }
                if self.order.len() as u64 >= self.capacity {
                    let oldest = self.order.pop_front()?;
                    self.pages.remove(&oldest);
                }
                self.pages.insert(key, page);
                self.order.push_back(key);
            } else {
                Self::touch_lru(&mut self.order, key);
            }
            let page = self.pages.get(&key)?;
            let first = (offset - start) as usize;
            let count = (page.len() - first).min(result.len() - position);
            result[position..position + count].copy_from_slice(&page[first..first + count]);
            position += count;
            offset += count as u64;
        }
        Some(result)
    }
}

impl Filesystem for DitsFS {
    /// Look up a directory entry by name.
    fn lookup(&mut self, _req: &Request, parent: u64, name: &OsStr, reply: ReplyEntry) {
        let name_str = name.to_string_lossy();

        if let Some(entry) = self.tree.lookup_child(parent, &name_str) {
            let attr = entry_to_attr(entry);
            reply.entry(&TTL, &attr, 0);
        } else {
            reply.error(ENOENT);
        }
    }

    /// Get file attributes.
    fn getattr(&mut self, _req: &Request, ino: u64, _fh: Option<u64>, reply: ReplyAttr) {
        if let Some(entry) = self.tree.get(ino) {
            let attr = entry_to_attr(entry);
            reply.attr(&TTL, &attr);
        } else {
            reply.error(ENOENT);
        }
    }

    /// Read directory contents.
    fn readdir(
        &mut self,
        _req: &Request,
        ino: u64,
        _fh: u64,
        offset: i64,
        mut reply: ReplyDirectory,
    ) {
        if let Some(entries) = self.tree.readdir(ino) {
            for (i, (name, inode, entry_type)) in entries.iter().enumerate().skip(offset as usize) {
                let file_type = match entry_type {
                    VfsEntryType::File => FileType::RegularFile,
                    VfsEntryType::Directory => FileType::Directory,
                    VfsEntryType::Symlink { .. } => FileType::Symlink,
                };

                // Reply buffer is full
                if reply.add(*inode, (i + 1) as i64, file_type, name) {
                    break;
                }
            }
            reply.ok();
        } else {
            reply.error(ENOTDIR);
        }
    }

    /// Read file data.
    fn read(
        &mut self,
        _req: &Request,
        ino: u64,
        _fh: u64,
        offset: i64,
        size: u32,
        _flags: i32,
        _lock_owner: Option<u64>,
        reply: ReplyData,
    ) {
        if let Some(entry) = self.tree.get(ino) {
            if !entry.is_file() {
                reply.error(EISDIR);
                return;
            }

            if offset < 0 {
                reply.error(libc::EINVAL);
                return;
            }
            let data = self.read_file(ino, offset as u64, size);
            if let Some(data) = data {
                reply.data(&data);
            } else {
                reply.error(libc::EIO);
            }
        } else {
            reply.error(ENOENT);
        }
    }

    /// Open a file (no-op for read-only fs).
    fn open(&mut self, _req: &Request, ino: u64, _flags: i32, reply: fuser::ReplyOpen) {
        if let Some(entry) = self.tree.get(ino) {
            if entry.is_file() {
                if _flags & libc::O_ACCMODE != libc::O_RDONLY {
                    reply.error(libc::EROFS);
                    return;
                }
                // An immutable commit is safe for kernel caching and mmap.
                *self.open_pins.entry(ino).or_insert(0) += 1;
                reply.opened(0, fuser::consts::FOPEN_KEEP_CACHE);
            } else {
                reply.error(EISDIR);
            }
        } else {
            reply.error(ENOENT);
        }
    }

    fn release(
        &mut self,
        _req: &Request<'_>,
        ino: u64,
        _fh: u64,
        _flags: i32,
        _lock_owner: Option<u64>,
        _flush: bool,
        reply: fuser::ReplyEmpty,
    ) {
        if let Some(count) = self.open_pins.get_mut(&ino) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                self.open_pins.remove(&ino);
            }
        }
        self.evict_unpinned_maps(self.map_capacity);
        reply.ok();
    }

    /// Open a directory (no-op for read-only fs).
    fn opendir(&mut self, _req: &Request, ino: u64, _flags: i32, reply: fuser::ReplyOpen) {
        if let Some(entry) = self.tree.get(ino) {
            if entry.is_dir() {
                reply.opened(0, 0);
            } else {
                reply.error(ENOTDIR);
            }
        } else {
            reply.error(ENOENT);
        }
    }

    /// Get filesystem statistics.
    fn statfs(&mut self, _req: &Request, _ino: u64, reply: fuser::ReplyStatfs) {
        reply.statfs(
            0,                      // blocks
            0,                      // bfree
            0,                      // bavail
            self.tree.len() as u64, // files
            0,                      // ffree
            4096,                   // bsize
            255,                    // namelen
            4096,                   // frsize
        );
    }
}

/// Mount a Dits repository as a FUSE filesystem.
///
/// This function blocks until the filesystem is unmounted.
pub fn mount(
    manifest: &Manifest,
    repository: Arc<Repository>,
    mount_point: &Path,
    cache_config: CacheConfig,
) -> Result<(), super::VfsError> {
    // Ensure mount point exists
    if !mount_point.exists() {
        std::fs::create_dir_all(mount_point)
            .map_err(|e| super::VfsError::Mount(format!("Failed to create mount point: {}", e)))?;
    }

    if !mount_point.symlink_metadata()?.is_dir()
        || mount_point.read_dir()?.next().is_some()
        || mount_point
            .canonicalize()?
            .starts_with(repository.dits_dir())
    {
        return Err(super::VfsError::Mount(
            "use an empty, real directory outside repository metadata".into(),
        ));
    }
    let fs = DitsFS::new(manifest, repository, cache_config)
        .map_err(|e| super::VfsError::Mount(format!("Failed to create filesystem: {}", e)))?;

    // Mount options
    let options = vec![
        fuser::MountOption::RO, // Read-only
        fuser::MountOption::FSName("dits".to_string()),
        fuser::MountOption::NoDev,
        fuser::MountOption::NoSuid,
        fuser::MountOption::NoExec,
    ];

    println!("Mounting Dits filesystem at {}", mount_point.display());
    println!("  Files: {}", fs.tree.len());
    println!("  Press Ctrl+C to unmount");

    // Mount (blocks until unmounted)
    fuser::mount2(fs, mount_point, &options)
        .map_err(|e| super::VfsError::Mount(format!("FUSE mount failed: {}", e)))?;

    Ok(())
}

/// Unmount a FUSE filesystem.
pub fn unmount(mount_point: &Path) -> Result<(), super::VfsError> {
    // On macOS, use diskutil
    #[cfg(target_os = "macos")]
    {
        let output = std::process::Command::new("diskutil")
            .args(["unmount", "force"])
            .arg(mount_point)
            .output()
            .map_err(|e| super::VfsError::Mount(format!("Failed to run diskutil: {}", e)))?;

        if !output.status.success() {
            // Try umount as fallback
            let output = std::process::Command::new("umount")
                .arg(mount_point)
                .output()
                .map_err(|e| super::VfsError::Mount(format!("Failed to run umount: {}", e)))?;

            if !output.status.success() {
                return Err(super::VfsError::Mount(format!(
                    "Failed to unmount: {}",
                    String::from_utf8_lossy(&output.stderr)
                )));
            }
        }
    }

    // On Linux, use fusermount
    #[cfg(target_os = "linux")]
    {
        let do_unmount = |binary: &str| {
            std::process::Command::new(binary)
                .args(["-u", "--"])
                .arg(mount_point)
                .output()
        };
        let output = do_unmount("fusermount3")
            .or_else(|e| {
                if e.kind() == std::io::ErrorKind::NotFound {
                    do_unmount("fusermount")
                } else {
                    Err(e)
                }
            })
            .map_err(|e| super::VfsError::Mount(format!("Failed to run fusermount: {e}")))?;

        if !output.status.success() {
            return Err(super::VfsError::Mount(format!(
                "Failed to unmount: {}",
                String::from_utf8_lossy(&output.stderr)
            )));
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use tempfile::tempdir;

    use super::*;
    use crate::core::{Chunk, ChunkRef, Hash, ManifestEntry};

    fn create_test_manifest() -> (Manifest, Repository, tempfile::TempDir) {
        let temp = tempdir().unwrap();
        let store = Repository::init(temp.path()).unwrap();

        // Create some test chunks
        let chunk1_data = vec![0u8; 1000];
        let chunk1 = Chunk::new(chunk1_data);
        store.objects().store_chunk(&chunk1).unwrap();

        let chunk2_data = vec![1u8; 500];
        let chunk2 = Chunk::new(chunk2_data);
        store.objects().store_chunk(&chunk2).unwrap();

        // Create manifest
        let mut manifest = Manifest::new();
        manifest.add(ManifestEntry::new(
            "test.txt".to_string(),
            1500,
            Hash::ZERO,
            vec![ChunkRef::new(chunk1.hash, 0, 1000), ChunkRef::new(chunk2.hash, 1000, 500)],
        ));
        manifest.add(ManifestEntry::new(
            "dir/nested.txt".to_string(),
            1000,
            Hash::ZERO,
            vec![ChunkRef::new(chunk1.hash, 0, 1000)],
        ));

        (manifest, store, temp)
    }

    #[test]
    fn test_ditsfs_creation() {
        let (manifest, store, _temp) = create_test_manifest();
        let config = CacheConfig::default();

        let fs = DitsFS::new(&manifest, Arc::new(store), config).unwrap();
        assert_eq!(fs.tree.len(), 4); // root + dir + 2 files
    }

    #[test]
    fn virtual_files_expose_the_same_graded_ranges_and_git_text_as_cat() {
        use dits_core::recipe::{Edit, Transform};
        let temp = tempdir().unwrap();
        let repo = Repository::init(temp.path()).unwrap();
        std::fs::write(temp.path().join("take.raw"), [49u8; 96]).unwrap();
        std::fs::write(temp.path().join("notes.txt"), "notes").unwrap();
        repo.add(".").unwrap();
        let parent = repo.commit("master").unwrap();
        let mut edit = Edit::source(parent.manifest, "take.raw".into(), 96);
        edit.repeat = 30_000;
        edit.transform = Transform::Add { delta: 11, period: 4, active: 3 };
        let (commit, _) = repo
            .commit_edit(parent.hash, "graded", edit, "grade")
            .unwrap();
        let tree = repo.manifest_of(&commit.hash).unwrap();
        let repo = Arc::new(repo);
        for capacity in [0, PAGE, 2 * PAGE] {
            let mut fs = DitsFS::new(
                &tree,
                repo.clone(),
                CacheConfig { l1_max_bytes: capacity, ..CacheConfig::default() },
            )
            .unwrap();
            let take = fs.tree.lookup(Path::new("take.raw")).unwrap().inode;
            let text = fs.tree.lookup(Path::new("notes.txt")).unwrap().inode;
            for offset in [PAGE - 4, 0, 2 * PAGE, 2_880_000 - 8] {
                assert_eq!(
                    fs.read_file(take, offset, 8).unwrap(),
                    [60, 60, 60, 49, 60, 60, 60, 49]
                );
                assert_eq!(fs.read_file(text, 1, 100).unwrap(), b"otes");
            }
            assert!(fs.pages.len() <= fs.capacity as usize);
            assert_eq!(fs.read_file(take, u64::MAX, 1).unwrap(), b"");
        }
    }

    #[test]
    fn multi_inode_content_maps_do_not_thrash_on_interleaved_reads() {
        let (mut manifest, store, _temp) = create_test_manifest();
        let chunk3 = Chunk::new(vec![2u8; 600]);
        store.objects().store_chunk(&chunk3).unwrap();
        manifest.add(ManifestEntry::new(
            "third.bin".to_string(),
            600,
            Hash::ZERO,
            vec![ChunkRef::new(chunk3.hash, 0, 600)],
        ));
        let mut fs = DitsFS::new(&manifest, Arc::new(store), CacheConfig::default()).unwrap();
        let a = fs.tree.lookup(Path::new("test.txt")).unwrap().inode;
        let b = fs.tree.lookup(Path::new("dir/nested.txt")).unwrap().inode;
        let c = fs.tree.lookup(Path::new("third.bin")).unwrap().inode;

        assert_eq!(fs.read_file(a, 0, 4).unwrap(), vec![0u8; 4]);
        assert_eq!(fs.read_file(b, 0, 4).unwrap(), vec![0u8; 4]);
        assert_eq!(fs.read_file(c, 0, 4).unwrap(), vec![2u8; 4]);
        assert_eq!(fs.read_file(a, 1000, 4).unwrap(), vec![1u8; 4]);
        assert_eq!(fs.maps.len(), 3);
        assert_eq!(fs.map_order.back().copied(), Some(a));
    }

    #[test]
    fn page_cache_uses_true_lru_eviction() {
        let temp = tempdir().unwrap();
        let repo = Repository::init(temp.path()).unwrap();
        let data: Vec<u8> = (0..(3 * PAGE as usize)).map(|i| (i % 251) as u8).collect();
        std::fs::write(temp.path().join("big.bin"), &data).unwrap();
        repo.add(".").unwrap();
        let commit = repo.commit("big").unwrap();
        let manifest = repo.manifest_of(&commit.hash).unwrap();
        let mut fs = DitsFS::new(
            &manifest,
            Arc::new(repo),
            CacheConfig { l1_max_bytes: 2 * PAGE, ..CacheConfig::default() },
        )
        .unwrap();
        let ino = fs.tree.lookup(Path::new("big.bin")).unwrap().inode;

        // Fill capacity with pages 0 and 1, then re-touch page 0 so page 1 is
        // LRU.
        assert!(fs.read_file(ino, 0, 4).is_some());
        assert!(fs.read_file(ino, PAGE, 4).is_some());
        assert!(fs.read_file(ino, 0, 4).is_some());
        // Reading page 2 must evict page 1 (LRU), keeping page 0 resident.
        assert!(fs.read_file(ino, 2 * PAGE, 4).is_some());
        assert!(fs.pages.contains_key(&(ino, 0)));
        assert!(!fs.pages.contains_key(&(ino, PAGE)));
        assert!(fs.pages.contains_key(&(ino, 2 * PAGE)));
    }

    #[test]
    fn test_tree_structure() {
        let (manifest, _store, _temp) = create_test_manifest();
        let tree = VfsTree::from_manifest(&manifest);

        // Check root
        let root = tree.get(1).unwrap();
        assert!(root.is_dir());
        assert_eq!(root.children.len(), 2); // test.txt and dir/

        // Check file
        let file = tree.lookup(Path::new("test.txt")).unwrap();
        assert!(file.is_file());
        assert_eq!(file.size, 1500);

        // Check nested
        let nested = tree.lookup(Path::new("dir/nested.txt")).unwrap();
        assert!(nested.is_file());
        assert_eq!(nested.size, 1000);
    }
}
