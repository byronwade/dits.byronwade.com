# Dits documentation

**Maturity:** Current

Start with [what works](STATUS.md) or [a safe first evaluation](user-guide/getting-started.md).
Use the [repository map](architecture/repository.md) to locate the product,
research application, historical code and build infrastructure.

## Sources of authority

| Question | Authoritative location |
| --- | --- |
| What can I use at this checkout? | [Implementation status](STATUS.md) and the command's own help for exact flags. |
| How do product components depend on each other? | [Active architecture](architecture/active-architecture.md). |
| What do chunk, manifest, edit, identity and rendition mean? | [Concepts](concepts.md). The algorithm and data-structure notes explain individual mechanisms. |
| What decisions bind an implementation? | [Product ADRs](adr/README.md). Use the [format gate](../AGENTS.md#persistent-format-gate) for incompatible or persistent changes. |
| Which product gates come next? | [Roadmap](../ROADMAP.md). [Product direction](../REVIEW-AND-VISION.md) describes the longer-term audience and vision. |
| How do I operate the CLI? | [Command reference](user-guide/cli-reference.md), [configuration](user-guide/config-reference.md) and [troubleshooting](operations/troubleshooting.md). |
| Where is the evidence? | Scoped code and tests, [test plan](testing/test-plan.md), [compatibility](testing/compatibility.md) and [benchmark methods](performance/benchmarks.md). |
| How may we describe it? | [Positioning](marketing/positioning.md) governs website and package claims. [Security policy](../SECURITY.md) covers private reporting. |
| How should a change land? | [Contributing](development/contributing.md). [AGENTS.md](../AGENTS.md) defines reading order, protected boundaries and checks. |

**Current** requires a reachable product path and representative tests.
**Experimental** covers bounded implementations with known limits and a safe
fallback. **Design** covers proposed or incomplete behavior. **Historical**
preserves earlier work. A page's label applies to its scope. A current guide
can describe an experimental command. [Archived plans](archive/README.md)
remain available for context. The [API](api/README.md), [SDK](sdks/README.md)
and [deployment](deployment/README.md) notes describe design boundaries.

The [integration report](development/repository-integration.md) lists the
moves, consolidations, verification results and remaining limitations.

## Scientific research

| Task | Location |
| --- | --- |
| Understand the questions and prior work | [Agenda](../RESEARCH.md), [ten ranked questions](research/investigation-roadmap.md), [foundations and historical baseline](research/README.md). |
| Inspect the application and its interfaces | [Research home](../research/README.md), [architecture](architecture/research-engine.md) and [engine decisions](operations/research-engine/decisions.md). |
| Check a claim | [Byte-insertion method](../research/experiments/byte-insertion.md), [saved evidence](../research/evidence/README.md) and [separate review](../research/evidence/independent-review.md). |
| Verify or operate V1 | [Operations](operations/research-engine/README.md), [budget policy](operations/research-engine/budget-policy.md) and [limitations](operations/research-engine/known-limitations.md). |
| Determine release readiness | [Readiness report](operations/research-engine/readiness.md), [V1 acceptance criteria and results](testing/research-engine-v1.md) and [progress](operations/research-engine/implementation-progress.md). |
| Check the first future investigation | [DITS-INV-0004 execution gates](operations/research-engine/investigation-0004-checklist.md) and [registered draft](../research/experiments/adaptive-chunking/README.md). |
| Propose a product improvement | [Scientific review and engineering handoff](development/contributing.md#research-to-product). |
| Decide whether to release the integration | [Desktop 0.1.0 candidate](testing/desktop-0.1.0.md), [earlier release review](testing/release-readiness.md) and [production checklist](operations/production-release-checklist.md). |
| Prepare approved research for the site | [Publication console](operations/research-engine/publication.md), [integration checks](testing/desktop-publication.md) and [decision](adr/0015-local-tools-and-publication.md). |
| Install and check optional desktop tools | [MCP](../integrations/dits-mcp/README.md), [desktop package](../chatgpt-plugin/PACKAGING.md) and [pre-submission results](../chatgpt-plugin/VALIDATION.md). |

## Evidence and claims

Keep original bytes, supported structural interpretation, decoded identity
under a named profile, encoded rendition identity, fidelity under a named
metric and perceptual similarity distinct. Similarity alone proves no equality,
provenance, authorization or lossless reconstruction.

Label measured figures with the raw evidence, commit, corpus, command and
hardware. Show formulas and assumptions for models. Mark targets and examples
explicitly. Scope claims to their evidence. Public format changes also require
independent verification. Follow the [change order](../AGENTS.md#change-order)
when status changes.
