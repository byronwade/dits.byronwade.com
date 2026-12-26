# Repository architecture

**Maturity:** Current

Use this map to decide where a change belongs. [Status](../STATUS.md) owns
product maturity. [Active architecture](active-architecture.md) defines
the supported product and [engine architecture](research-engine.md) defines
the experimental investigation process.

## Build and dependency boundaries

```text
apps/cli (dits library and executable) ───────────────► packages/dits-core
apps/web playground ──► packages/dits-wasm ──────────► packages/dits-core
research/engine.py ──► local research_probe example ──► packages/dits-core
chatgpt-plugin ──► integrations/dits-mcp (stdio) ──► pinned native dits
research/publication ──► Git evidence and private approval register
apps/web research pages ──► generated public catalog
```

Each arrow points toward a dependency. The root [Cargo workspace](../../Cargo.toml)
and lockfile cover the CLI and the canonical core. The CLI works offline with a
local repository and needs no Python, research state, API credential, web server
or backend. The standalone WebAssembly wrapper builds the playground binding.
The npm workspaces cover the web app and the published binary launcher
`packages/npm`. A particular published binary can predate a source experiment.

The separate [Python application](../../research/README.md) invokes an
explicitly built [example](../../packages/dits-core/examples/research_probe.rs).
The process boundary carries bytes on stdin and cut information on stdout.
The probe uses the same chunker as the product. It has no repository write
interface. Research envelopes, budgets and SQLite records have no role in
product identity, storage, configuration or network negotiation. Product builds,
install scripts, browser bundles and the CLI image must remain independent of
the worker. The one-shot provider adapter is isolated even from the worker.

## Ownership

| Location | Responsibility |
| --- | --- |
| `packages/dits-core` | Portable computation, identity and reconstruction primitives, golden vectors and the optional probe. |
| `apps/cli` | Product library, command handlers, local repository operations, tests and shell harness. |
| `packages/dits-wasm`, `apps/web`, `packages/npm` | Standalone WASM build, public documentation and playground, distribution launcher. The website follows status and the installed CLI surface. |
| `integrations/dits-mcp`, `chatgpt-plugin` | Local TypeScript adapter, desktop package and skill. The adapter has its own npm lockfile. [Installation and limits](../../integrations/dits-mcp/README.md). |
| `research/publication` | Private event journal, signature checks, public projection and bounded delivery. [Publisher runbook](../operations/research-engine/publication.md). |
| `apps/web/src/lib/research/catalog.json` | Single generated disclosure file for `apps/web/src/app/research`. Each public route and manifest reads the same revision. |
| `legacy/backend-crates` | Quarantined backend history, excluded from the product workspace. |
| `deploy`, `Dockerfile`, `vercel.json`, web deployment configuration | Historical service templates, a source-built CLI image and website deployment settings. See [deployment scope](../deployment/README.md). |
| `research` | DITS-only worker, protocol, experiment method, bounded tests and reviewed evidence. Private state has separate storage. |
| `benchmarks` | Product measurements, comparative fixtures and [media experiments](../../benchmarks/media/evidence/Research-record.md). Keep benchmark captures distinct from investigation results. |
| `docs` and root guides | [Document ownership](../README.md), current claims, decisions, user guidance, research operations and historical archives. |
| `scripts`, `.github`, `.cargo`, `.config` | Benchmark drivers, completions, project checks, CI, releases, Rust tooling and test settings. |
| `target`, `node_modules`, generated web directories | Disposable builds and dependency caches. Never cite a local build directory as permanent evidence. |

## Scientific change control

[Research questions](../../RESEARCH.md) motivate controlled trials. The
[proposal process](../development/contributing.md#research-to-product)
requires a separate engineering decision, product tests and measured
comparisons before release. A successful trial grants no product permissions.
The [ADR index](../adr/README.md) governs persistent changes. The research
[decision log](../operations/research-engine/decisions.md) records local
engineering choices and cannot change a product contract.

Use [contributor checks](../development/contributing.md#before-opening-a-pull-request)
for product changes and the [offline verification commands](../../research/README.md#verify-offline)
for research changes. Keep both sets for shared core or boundary changes.
Keep deployment, production branches, private data and live account operations
outside those checks.
