# API and protocol boundaries

**Maturity:** Design

There is no hosted REST API, public error code registry, webhook event system
or supported webhook payload schema. Earlier example URLs, tokens and payloads
describe possible designs. They carry no compatibility guarantee.

The local `dits serve` utility exposes refs and object bytes without authentication
or authorization. Keep its default loopback binding. Only trusted or isolated
networks are appropriate for rebinding. Never expose it to the public Internet.
[ADR 0007](../adr/0007-receiver-driven-sync.md) describes the experimental
one-way receiver in matching source builds. It does not establish a complete
wire protocol or a way to publish refs over the network.

A public interface needs an accepted protocol decision, version negotiation,
authentication, authorization, resource limits and conformance fixtures.
Check [status](../STATUS.md), [architecture](../architecture/active-architecture.md)
and the [CLI reference](../user-guide/cli-reference.md) before integrating.
