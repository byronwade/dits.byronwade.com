# Delta Sync Algorithm

**Maturity:** Design

The [experimental receiver](../adr/0007-receiver-driven-sync.md) copies verified
objects and can advance one branch by fast-forward. Network push, standalone
fetch and network clone remain disabled. The in-process QUIC demo supplies
no complete repository protocol, authentication or general resume contract.

See [`../STATUS.md`](../STATUS.md), the
[active architecture](../architecture/active-architecture.md), and the
[performance evidence](../performance/benchmarks.md). A proposal becomes Current only
after implementation, representative tests, and status promotion.
