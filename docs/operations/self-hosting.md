# Self-Hosting Guide

**Maturity:** Design

Dits has no supported self-hosted server distribution. `dits serve` exposes
objects and refs to the [experimental receiver](../adr/0007-receiver-driven-sync.md).
It is unauthenticated and binds to loopback by default. Only rebind on a
trusted or isolated network. Never expose it to the public Internet.

The previous cloud-service procedures were not valid runbooks for the current local
product. See [`../STATUS.md`](../STATUS.md),
[`../user-guide/cli-reference.md`](../user-guide/cli-reference.md), and
[`../performance/benchmarks.md`](../performance/benchmarks.md) where relevant.
Operational guarantees require an implemented service and retained verification
evidence.
