//! Garbage collection command - report unreferenced objects.

use anyhow::{bail, Result};
use console::style;

use crate::{commands::workspace::Workspace, store::ObjectType, util::format_bytes};

/// Report what garbage collection would remove.
pub fn gc(dry_run: bool, prune: bool, aggressive: bool) -> Result<()> {
    let repo = Workspace::open_read_only()?.repo;

    if !dry_run {
        bail!(
            "Destructive garbage collection is disabled in this alpha until reachability covers \
             every object type and deletion has a quarantine/grace period. Run `dits gc \
             --dry-run` for a read-only report. No objects or locks were changed."
        );
    }

    println!("Auditing garbage collection candidates (read-only)...");
    let reachable = repo.reachable()?;
    if !reachable.problems.is_empty() {
        for problem in &reachable.problems {
            eprintln!("{} {problem}", style("✗").red().bold());
        }
        bail!(
            "{} reference(s) could not be followed, so this report is incomplete. Run `dits fsck`.",
            reachable.problems.len()
        );
    }

    let mut unreferenced = 0u64;
    let mut frozen_unreferenced = 0u64;
    let mut size = 0u64;
    for kind in [ObjectType::Commit, ObjectType::Manifest, ObjectType::Blob] {
        for (hash, stored) in repo.objects().list(kind)? {
            if !reachable.contains(kind, &hash) {
                unreferenced += 1;
                size += stored;
            }
        }
    }
    let mut seen_unreferenced_chunks = std::collections::HashSet::new();
    for (hash, stored, tier) in repo.objects().list_all_chunks_with_tier()? {
        if !reachable.contains(ObjectType::Chunk, &hash) {
            if seen_unreferenced_chunks.insert(hash) {
                unreferenced += 1;
            }
            if tier != "hot" {
                frozen_unreferenced += 1;
            }
            size += stored;
        }
    }

    if prune || aggressive {
        println!(
            "Note: --prune and --aggressive are ignored in read-only mode; no locks or objects \
             were changed."
        );
    }
    println!();
    println!("Dry run - no changes made");
    println!();
    println!("Garbage collection summary:");
    println!("  Reachable objects: {}", reachable.len());
    if !reachable.texts.is_empty() {
        println!("  Reachable embedded Git texts: {}", reachable.texts.len());
    }
    println!("  Unreferenced objects: {unreferenced}");
    if frozen_unreferenced > 0 {
        println!("  Unreferenced frozen tier entries: {frozen_unreferenced}");
    }
    if size > 0 {
        println!("  Candidate space (not removed): {}", format_bytes(size));
    }
    Ok(())
}
