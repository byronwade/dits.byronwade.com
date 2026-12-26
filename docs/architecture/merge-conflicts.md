# Merge and Conflict Resolution

**Maturity:** Experimental

On matching source builds, a conflict stops the operation for review.
Preserve both versions and inspect `dits status`. For an unresolved merge
path, `dits restore --ours <path>` selects the checked-out version and
`dits restore --theirs <path>` selects the incoming version. Choosing a side
can replace the file or apply a deletion. A file and directory competing for
one path can require manual intervention. Inspect the result before
`dits merge --continue`, or use `dits merge --abort` to abandon the merge.

The [command tests](../../apps/cli/tests/commands/conflicts.rs) and
[operation tests](../../apps/cli/tests/store/operations.rs) cover bounded
cases. Automatic semantic NLE merge, hosted review, remote policy and
general media conflict resolution remain design work.

See [`../STATUS.md`](../STATUS.md), the
[active architecture](active-architecture.md), and
[core concepts](../concepts.md). Detailed formats remain implementation contracts until
an accepted ADR and conformance corpus make them public.
