# Docker and Kubernetes

**Maturity:** Design

The root [Dockerfile](../../Dockerfile) builds a CLI from source. Dits publishes
no official container image, deployable server distribution, Helm chart,
operator, hosted control plane, database or queue. Earlier manifests and
deployment commands assumed an unimplemented backend.

Never deploy `dits serve` as a public service. It exposes refs and object bytes
without authentication or authorization. Keep its default loopback binding.
Use only a trusted or isolated network if rebinding.

A supported service would require a server artifact, persistence contract,
security boundary, health checks and end-to-end deployment tests. See
[status](../STATUS.md) and [active architecture](../architecture/active-architecture.md).
