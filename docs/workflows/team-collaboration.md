# Workflow: Team Collaboration

**Maturity:** Design

Use local branches and advisory locks on independently backed-up projects.
A matching source build has [experimental one-way receive](../adr/0007-receiver-driven-sync.md)
from a trusted local or HTTP(S) source. There is no shared authorization,
remote lock service, network push, network clone, hosted review or conflict
coordination. Retain an external source of truth for team work.

See [`../STATUS.md`](../STATUS.md), the
[current CLI reference](../user-guide/cli-reference.md), and
[Getting Started](../user-guide/getting-started.md).
