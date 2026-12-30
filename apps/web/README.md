# Dits website

[dits.byronwade.com](https://dits.byronwade.com) · Documentation, project site, and a browser playground powered by the real Dits engine.

TanStack Start renders the site on **one Cloudflare Worker**, `dits-byronwade-com`, in the Byrons Hobby account. Vite builds the client and Worker together through `@cloudflare/vite-plugin`; Tailwind CSS v4 runs through its Vite plugin. React powers the shared UI. There is no database, hosted repository backend, or required Worker secret.

## Architecture

```text
Browser ──► Cloudflare static assets     dist/client (CSS, JS, fonts, WASM)
        └─► Cloudflare Worker           dist/server (TanStack Start SSR)
                ├─ file routes + head metadata + nested layouts
                └─ server functions ──► committed benchmarks and verified public research

Playground ──► lazy React module ──► dits-wasm ──► dits-core
                                     browser only; files stay on the device
```

| File or directory | Purpose |
|---|---|
| `src/router.tsx` | Router factory, scroll restoration, typed route registration |
| `src/routes/__root.tsx` | HTML document, fonts, theme, structured data, error boundary |
| `src/routes/` | 107 existing page URLs, including 33 redirects, plus nested layouts |
| `src/routeTree.gen.ts` | Generated route tree; regenerate with dev or build |
| `src/start.ts` | Response security headers and public HTML caching |
| `src/lib/metadata.ts` | Titles, descriptions, canonical URLs, social and robots metadata |
| `src/lib/seo.ts` | Framework-independent metadata and JSON-LD helpers |
| `src/lib/navigation.ts` | Product links, active destinations and local search, including CLI queries |
| `src/lib/benchmarks.ts` | Bundle measurements and public research into the Worker |
| `src/lib/home-evidence.ts` | Select matched measurements and current published editions for the homepage |
| `src/components/` | Shared design-system components and documentation chrome |
| `src/styles/globals.css` | Tailwind v4, semantic design tokens, light/dark/AI themes |
| `src/styles/marketing.css` | Responsive navigation, marketing pages, diagrams and shared reading styles |
| `src/wasm/dits/` | Committed generated JS, types, and WASM |
| `public/` | Images, manifest, benchmark artifacts, `llms.txt`, sitemap, robots policy |
| `tests/route-contract.json` | Migration contract: every original URL, title, description, redirect |

Routes use Start's automatic component splitting. The playground loads with `React.lazy` after client mount; code blocks show escaped source immediately and import a syntax highlighter when near the viewport. Geist fonts are self-hosted. Research/design pages retain their search-index restrictions and visible maturity notices.

## Local development

Use **Node.js 22.12+** and npm. From the repository root:

```sh
npm ci
npm --workspace apps/web run dev
```

Vite uses Cloudflare's local runtime. No Cloudflare login or secret is needed for local development. Open the URL printed by Vite. Stop the process with Ctrl+C.

| Script (in `apps/web`) | Action |
|---|---|
| `npm run dev` | Vite development server with the local Worker runtime |
| `npm run test:ci` | Strict TypeScript check, no emitted files |
| `npm run lint` | ESLint, with zero warnings allowed |
| `npm test` | Navigation, search, benchmark calculations, research summaries, metadata and response policies |
| `npm run build` | Production client assets and Cloudflare Worker bundle |
| `npm run preview` / `npm start` | Serve the production build locally |
| `npm run test:smoke -- http://127.0.0.1:4173` | Check 107 routes, shared navigation, homepage evidence links, redirects, assets, metadata, CSP and 404 handling |
| `npm run build:wasm` | Rebuild the browser engine from the standalone Rust wrapper |

Run dev or build after adding routes to refresh the generated route types. Build before preview; stop preview when finished. The smoke check does not start or stop a server itself.

## Reviewing the public site

Check the built site in light and dark themes at desktop and phone widths, including 390 and 320 pixels. Use the keyboard with reduced motion enabled.

- Open Product and Resources by keyboard and pointer. Tab through their links, use the arrow keys and check that Escape returns focus to the trigger. Resize with a panel open and confirm that the mobile menu works.
- Open Search site with Ctrl+K or Command+K. Try `dits restore`, an unknown query and Clear search. Follow a result and check the active page. The index stays in the browser.
- Compare the homepage chart with the linked raw records. The chart compares added repository bytes with a full second copy of the edited file. The original table retains the runner’s rounded savings percentage, which can hide small amounts of overhead.
- Check each research link against the current public edition. Keep the proposed question separate from completed results and retain negative results. The homepage reads the verified public catalog through the server function.
- On the playground, try an empty file, a valid file, another chunking profile and a reset. Verify that errors can be dismissed or retried.

## WASM playground

Normal builds use the checked-in artifact and need no Rust installation. To regenerate after engine changes:

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-pack
npm --workspace apps/web run build:wasm
```

The script targets `../../packages/dits-wasm` from this app and writes `../../apps/web/src/wasm/dits` relative to that crate. Keep generated JS, types, and binary together. Vite fingerprints the WASM URL referenced by the generated loader. Inputs and the session's chunk ledger remain local to the browser; the demo caps input at 50 MiB.

## Security and caching

`src/start.ts` installs global response middleware. `public/_headers` supplies the same security policy for Cloudflare-served assets. Both preserve `nosniff`, frame denial, referrer policy, permissions policy, and the full CSP. In particular:

```text
script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'
worker-src 'self' blob:
```

The WASM exception is required by the playground. Inline scripts support hydration, the initial theme, and JSON-LD. Fonts and assets load from the same origin.

| Response | Cache policy |
|---|---|
| Successful public HTML GET/HEAD without cookies | Browser revalidates; shared cache TTL 1 hour, stale-while-revalidate 1 day |
| Fingerprinted `/assets/*` | Public, 1 year, immutable |
| Other static files, including benchmark JSON | Revalidate before reuse |
| Worker errors, redirects, cookies, non-HTML and non-GET/HEAD responses | `no-store` |

There is no user-specific HTML today. Revisit the cache policy before introducing authentication, cookies, or personalized output. Cache headers describe allowed reuse, not an availability or edge-cache-hit guarantee.

## Build and deployment

```sh
npm --workspace apps/web run test:ci
npm --workspace apps/web run lint
npm --workspace apps/web test
npm --workspace apps/web run build
npm --workspace apps/web run preview
# Another terminal:
npm --workspace apps/web run test:smoke
```

The Cloudflare Vite plugin writes `dist/client`, `dist/server`, and `.wrangler/deploy/config.json`, which points Wrangler at the generated deployment configuration. Keep the source `main` as `@tanstack/react-start/server-entry`; Start loads the global `src/start.ts` middleware automatically.

Follow the [signed website promotion procedure](../../docs/operations/research-engine/publication.md#production-promotion-and-recovery)
after merge and deployment approval. The release operator must verify the
exact Git revision, catalog digest, intended destination and previous Worker
version. The signed publisher checks the local Worker before deploying and
records a production receipt after checking the public site. A local build
alone gives no evidence of a deployment.

The Worker is `dits-byronwade-com` in the Byrons Hobby account.
`wrangler.jsonc` leaves the existing `dits.byronwade.com` Custom Domain
under Cloudflare management. Preserve the account, domain and route configuration.

## Content and claims

Treat the root [`docs/STATUS.md`](../../docs/STATUS.md) as the capability authority. The web app presents current CLI behavior, bounded experiments, and design archives; its existence does not establish a hosted Dits service. Preserve the AI research warnings, noindex policy, reviewed sitemap, exact-byte identity distinctions, and benchmark provenance when editing content. The root README's illustrations remain source-controlled under `.github/assets` and `docs/assets/readme`.
