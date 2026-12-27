import { createFileRoute, Link } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";

import { DocPageHeader } from "@/components/doc-page-header";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CURRENT_CAPABILITIES,
  CURRENT_LIMITATIONS,
  PRODUCT_MILESTONES,
} from "@/lib/product-story";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Dits Status and Roadmap",
  description:
    "What the Dits local alpha can do, its current limitations, and the dependency-ordered gates to formats, semantic media, and collaboration.",
  canonical: "https://dits.byronwade.com/docs/roadmap",
});

function RoadmapPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="Project"
        title="Status and roadmap"
        description="The current product boundary and the evidence gates Dits must pass before formats, media semantics, or collaboration can be called stable."
      />

      <Callout type="warning" title="v0.1.5 alpha" className="not-prose my-6">
        Evaluate on disposable or independently backed-up projects. Published
        binaries can predate the experimental receiver in source builds.
        Network push, standalone fetch and network clone are disabled. P2P,
        hosting, public SDKs and plug-ins remain design work.
      </Callout>

      <div className="not-prose my-10 grid gap-4 lg:grid-cols-2">
        <Card className="border-success/30">
          <CardHeader>
            <Badge variant="secondary" className="w-fit">Current local paths</Badge>
            <CardTitle>Available to evaluate</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm leading-6">
              {CURRENT_CAPABILITIES.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </CardContent>
        </Card>
        <Card className="border-warning/30">
          <CardHeader>
            <Badge variant="outline" className="w-fit">Limitations</Badge>
            <CardTitle>Do not infer beyond this boundary</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm leading-6">
              {CURRENT_LIMITATIONS.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </CardContent>
        </Card>
      </div>

      <h2>Dependency-ordered milestones</h2>

      <p>
        Dates are intentionally absent. Each milestone advances when its exit
        evidence exists, not when a calendar says it should.
      </p>

      <div className="not-prose my-8 space-y-4">
        {PRODUCT_MILESTONES.map((milestone, index) => (
          <Card key={milestone.name} size="sm">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{index + 1}. {milestone.name}</CardTitle>
                <Badge variant="secondary">{milestone.state}</Badge>
              </div>
              <CardDescription>{milestone.summary}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <h3>Gate 1: credibility and data safety</h3>
      <p>
        Crash-safe writes, deterministic reads, corruption recovery, a real-media
        fixture corpus, and documentation checks. This is the active priority.
      </p>

      <h3>Gate 2: stable format and scale</h3>
      <p>
        Format v1 markers, <code>DITSOBJ1</code> envelopes, independent Level 0
        conformance vectors, and bounded streaming ingest (text, binary, and MP4{" "}
        <code>mdat</code>) are in place; packs, multi-pack indexes, tree
        objects, garbage collection, and representative end-to-end scale
        benchmarks remain next.
      </p>

      <h3>Gate 3: semantic media</h3>
      <p>
        Explicit source, edit, dependency, timeline, and rendition records that
        survive at least one real game/virtual-production workflow and one
        post-production workflow.
      </p>

      <h3>Experimental structure-aware media versions</h3>
      <p>
        In a source build, a 98-byte instruction described a brightness change
        to a 1 TB raw movie. The movie repeated 16 source frames to make
        500,000 frames. The edit changed 500,000,000,000 media bytes. New
        objects occupied 2,503 bytes and the loopback HTTP exchange used
        3,576 bytes with the source already present.
      </p>
      <p>
        The <Link to="/how-it-works">method and limits</Link> describe
        the 256-update trial and 475 recorded-media cases. Independent
        encodes can leave almost no reusable bytes. See the{" "}
        <a href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Research-record.md">
          research record
        </a>,{" "}
        <a href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip">
          raw evidence
        </a>{" "}
        and <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md">
          research agenda
        </a>.
      </p>

      <h3>Gate 4: verified collaboration</h3>
      <p>
        A transport-independent protocol with have/want negotiation, resumable
        verified import, compare-and-swap refs, identity, scoped authorization,
        expiring lock leases, version negotiation, and failure injection.
      </p>

      <h2>Technology frontier evaluations (Design)</h2>

      <p>
        Two 2026 primary-source and cross-model adversarial architecture reviews
        audited candidate designs across Milestones 1–6 alongside explicitly
        deferred and rejected options. These evaluations are{" "}
        <strong>design references, not shipped capabilities</strong>: every
        persistent-format proposal still requires an accepted ADR, canonical
        encoding rules, conformance vectors, and benchmark evidence before
        entering the product.
      </p>

      <ul>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/recursive-technology-frontier-2026.md">
            Recursive technology frontier synthesis (2026)
          </a>{" "}
          — verified local defects, adversarial gate findings, and the Part I
          &amp; Part II Adopt / Prototype / Defer / Reject matrices.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/01-chunking-merkle-and-pack-indexes.md">
            Frontier 01: Chunking, Prolly-Merkle manifests, and multi-pack indexes
          </a>{" "}
          — pinned chunk profiles, hierarchical manifests,{" "}
          <code>(kind, id)</code> pack indexes, durability tiering, and
          stat-cache design.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/02-sync-reconciliation-and-remote-cas.md">
            Frontier 02: Receiver frontier, set reconciliation, and remote CAS
          </a>{" "}
          — batched framing, commit-delta lists, closure-marker safety rules,
          and deferred static-bucket object-store design.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/03-media-containers-usd-and-provenance.md">
            Frontier 03: Media containers, OpenUSD/EXR, C2PA, and encrypted CAS
          </a>{" "}
          — container anchors, OTIO rational round-trips, detached C2PA sidecars,
          and security boundaries.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/04-cross-platform-vfs-and-wasm-edge.md">
            Frontier 04: Cross-platform byte-range VFS and browser WebAssembly
          </a>{" "}
          — multi-inode VFS caching, OS mount security trade-offs, 64-bit WASM
          offsets, and bounded-memory Worker streaming.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/05-delta-grammars-and-history-compaction.md">
            Frontier 05: Delta grammars, residual entropy, and history compaction
          </a>{" "}
          — encoder-only Kind 3 DP bounds, single-pass indexed verification,
          and <code>History</code>-aware DAG compaction.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/06-base-retrieval-and-decoded-identity.md">
            Frontier 06: Base retrieval, decoded identity, and prepared media
          </a>{" "}
          — keyed Odess + CDF candidate retrieval, codec determinism boundaries,
          and per-GOP prepared HEVC display banks.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/07-erasure-coding-and-fault-tolerant-cas.md">
            Frontier 07: Erasure coding and fault-tolerant CAS
          </a>{" "}
          — correlated base-failure Pareto modeling, authenticated{" "}
          <code>DITSEC1</code> stripes, streaming pack recovery, and archive
          container capping.
        </li>
        <li>
          <a href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/research/frontier/08-creative-pipeline-dcc-and-git-lfs-migration.md">
            Frontier 08: DCC pipelines, Git LFS migration, and <code>gitoxide</code>
          </a>{" "}
          — NLE parser and lock hardening, exact <code>Hybrid</code> containers,
          reversible LFS mapping, and Python-free OpenAssetIO integration.
        </li>
      </ul>

      <h2>Not near-term priorities</h2>

      <ul>
        <li>A generic AI creative assistant.</li>
        <li>Real-time multi-user editing before safe asynchronous collaboration.</li>
        <li>P2P or QUIC before one protocol works over HTTP.</li>
        <li>Broad SDKs over an unstable object model.</li>
        <li>Kubernetes or enterprise scale claims before a deployable service exists.</li>
        <li>Petabyte, savings, or cost claims without public workload evidence.</li>
      </ul>

      <Callout type="note" title="Repository authority" className="not-prose mt-8">
        The root <code>ROADMAP.md</code>, <code>docs/STATUS.md</code>, and active
        architecture are authoritative when another design page has drifted.
      </Callout>
    </div>
  );
}

export const Route = createFileRoute("/docs/roadmap")({
  head: () => toHead(metadata, "/docs/roadmap"),
  component: RoadmapPage,
});
