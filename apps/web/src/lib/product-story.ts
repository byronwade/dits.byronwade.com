export const PRODUCT_POSITIONING = {
  category: "Open, local-first version control for cinema, virtual production, game worlds, and large binary pipelines.",
  tagline: "Version the source. Explain every result.",
  description:
    "Exact FastCDC chunking and BLAKE3 content-addressed history run locally on your workstation today. Structure-aware media recipes and trusted one-way receive are experimental; hosted team services and the full semantic graph remain design work.",
  version: "v0.1.5 alpha",
} as const;

export const PRODUCT_LAYERS = [
  {
    title: "Exact source history",
    status: "Current",
    description:
      "Commits, branches, tags, manifests, and byte-exact local reconstruction for mixed text and binary workspaces.",
  },
  {
    title: "Media-aware storage",
    status: "Current + experimental",
    description:
      "Content-defined chunking, content-addressed objects, MP4-aware code, integrity checks, and early proxy and VFS paths.",
  },
  {
    title: "Reproducible asset graph",
    status: "Design",
    description:
      "Experimental byte recipes describe certain exact media versions. A complete graph linking edits, dependencies and renditions remains a proposal.",
  },
  {
    title: "Open collaboration protocol",
    status: "Design",
    description:
      "Verified object exchange, resumable transfer, atomic refs, identity, authorization, and lock leases across interchangeable transports.",
  },
] as const;

export const CURRENT_CAPABILITIES = [
  "Local repository initialization, add, commit, history, branch, merge, tag, diff, and checkout workflows",
  "FastCDC chunking and BLAKE3-addressed local object storage",
  "Hybrid handling for text and large binary assets",
  "Byte-exact local reconstruction and integrity-oriented reads",
  "MP4 structure-aware code plus experimental FACR, photo, proxy, and VFS paths",
  "npm installation on matching platforms, with a Rust source build for other targets",
] as const;

export const CURRENT_LIMITATIONS = [
  "Alpha software: evaluate on disposable or independently backed-up projects",
  "Source builds offer experimental one-way receive from trusted peers and local-path push",
  "Network push, standalone fetch, and network clone do not transfer repository data",
  "P2P, QUIC transport, a hosted service, public SDKs, and NLE plug-ins are not shipped",
  "FACR, photo edit logs, proxies, VFS, and broad media compatibility remain experimental",
] as const;

export const PRODUCT_MILESTONES = [
  {
    name: "Credibility and data safety",
    state: "Now",
    summary: "Bounded streaming ingest, recoverable ingest transactions, corruption checks, and generated media/format conformance matrices.",
  },
  {
    name: "Stable format and scale",
    state: "Next",
    summary: "Packfiles, multi-pack indexes, and hierarchical tree objects above Format v1.",
  },
  {
    name: "Semantic media",
    state: "Research",
    summary: "Source, edit, dependency, timeline, and rendition records proven on real workflows.",
  },
  {
    name: "Verified collaboration",
    state: "Later",
    summary: "A transport-independent remote CAS protocol with atomic refs and recovery tests.",
  },
] as const;

/** Fallback cards when JSON is unavailable. Prefer `benchmarks/latest.json`. */
export const MEASURED_BENCHMARKS = [
  {
    name: "BLAKE3 hashing",
    value: "4,556.93 MiB/s",
    detail: "1 MiB input, 200 iterations · Ryzen 9 5950X, win32 x64 · 2026-12-27",
  },
  {
    name: "FastCDC streaming",
    value: "571.72 MiB/s",
    detail: "32 MiB input, 5 iterations · Ryzen 9 5950X, win32 x64 · 2026-12-27",
  },
  {
    name: "MP4 metadata edit",
    value: "2,526 B growth",
    detail: "16 MiB MP4 pad edit · 0 new media chunks · 929.3 ms · win32 x64",
  },
] as const;

export const CORE_FAQS = [
  {
    question: "What is Dits?",
    answer:
      "Dits is an open, local-first version-control system for large media and asset pipelines. The current alpha focuses on exact local history and chunked content-addressed storage.",
  },
  {
    question: "Who is it for first?",
    answer:
      "The initial wedge is small and mid-sized game and virtual-production teams that already use Git-shaped workflows beside large binary assets. Post-production and VFX are the next expansion path.",
  },
  {
    question: "How is this different from Git LFS or Xet?",
    answer:
      "Git LFS externalizes whole large objects, while Dits chunks binary content. Xet already combines Git, content-defined chunking, a CAS, and deduplication, so those primitives are not Dits's unique claim. Dits is betting on connecting exact history to explicit media edits, dependencies, and renditions.",
  },
  {
    question: "Can my team push and pull today?",
    answer:
      "Not as a team workflow. Network push, the separate fetch command, and network clone are disabled. Experimental source builds can receive one branch with sync or pull, by fast-forward only, from a trusted local or HTTP(S) source. push accepts local paths only. P2P fails closed. dits serve has no authentication and binds to 127.0.0.1 by default.",
  },
  {
    question: "Is Dits safe for production?",
    answer:
      "No. Dits is alpha software. Try it on disposable or independently backed-up projects, verify checkout results, and report failures with reproducible fixtures.",
  },
  {
    question: "Is Dits open source?",
    answer:
      "Yes. The repository is dual-licensed under Apache-2.0 OR MIT. The intended model keeps the local engine, durable format, and core protocol open.",
  },
] as const;
