# ADR 0015 — Separate desktop grants, scientific decisions and website delivery

**Maturity:** Experimental

**Decision:** Implemented on the integration branch, proposed for adoption

## Context

A user may want to inspect a local Dits repository from a desktop assistant.
A researcher may want to publish a result. The first task grants access to
local material. The second creates a durable public disclosure. A Dits
repository, a research ledger and a public report have different readers.

## Decision

The optional [desktop process](../../integrations/dits-mcp/README.md) uses
the official MCP SDK over stdio. The operator pins the native binary and
enrolls named roots. The adapter intersects runtime help with a closed set
of argument builders. Status and working or staged file comparisons
require `--no-refresh`. This prevents implicit cache writes and index
repair under a read grant. If this flag is absent, discovery withholds
the corresponding operation. A confirmed reference edit binds the target commit,
repository identity, name and operation to a short-lived, single-use prompt.
The product has no MCP, plugin, Python or provider dependency.

The [publication command](../operations/research-engine/publication.md)
observes the research ledger and append-only index. It builds a new
allowlisted projection from Git objects, verifies hashes, rechecks measured
counts and records decisions in private SQLite. Future editions need
separate external signatures for scientific review and publication.
A distinct release signature binds a specific site commit, catalog digest
and production destination. The original local disclosure is pinned to four
exact projections. No code in the assistant or research worker holds a
signing key.

The website consumes a single generated schema-1 catalog. Public experiment
files use the same report object that the page reads. Canonical bytes are
UTF-8, compact ASCII JSON with lexicographically sorted keys, safe integers,
exact ratios as strings and no trailing newline. The digest is SHA-256 of
those bytes. Catalog revision hashes the ordered editions array. The
checked-in JSON file has a final newline. A correction gets a new version.
Withdrawal removes public bodies and retains dated version citations.
Local records and attempts remain intact.

## Compatibility and limits

No product object, identity, FastCDC profile, commit, index, manifest or
peer negotiation changes. MCP versions follow SDK negotiation. Unrecognized
commands, types and evidence fail closed. A new public schema needs a new
reader and historical fixtures before generation changes. No automatic
database migration runs against archived ledgers. The initial edition is
reconstructible from its pinned Git history. Further signed history requires
the operator's protected backup.

The MCP guard caps inspection at 150,000 entries and 256 KiB of command
output. The publisher reads Git objects below 8 MB and caps each delivery
verification response at 4 MB. Larger publications require an explicit
review of limits and delivery strategy.

## Alternatives and consequences

A remote repository API would require a network trust model. A direct
website connection to private SQLite would couple public builds to the
operator's machine and risk disclosing private data. Directly rendering free
text would bypass evidence checks. The chosen boundaries cost a separate
package build, explicit local setup and signed review steps. No automatic
scientific promotion into the product is possible.

## Enforcement

The website's npm deployment entry point goes through the signed publisher.
There is no direct npm upload shortcut. A registry lock prevents two
checkouts sharing a private queue from dispatching the same delivery.
A second lock protects the local build output. Operator access to the
hosting provider itself remains a separate administrative control.

The Windows CI lane packages the desktop integration and drives it against
a native binary. Research tests use pinned history, disposable signers and
a simulated deployment transport. Browser checks exercise generated routes,
evidence, navigation and layout. See the [verification record](../testing/desktop-publication.md).
