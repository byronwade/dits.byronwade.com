import { createFileRoute } from "@tanstack/react-router";
import { toHead } from "@/lib/metadata";
import type { PageMetadata as Metadata } from "@/lib/metadata";

import { DesignBoundaryPage } from "@/components/docs/design-boundary-page";

export const metadata: Metadata = {
  title: "Wire Protocol Design Boundary",
  description:
    "Design requirements for a public protocol beyond the experimental one-way receiver.",
};

function WireProtocolDesignPage() {
  return (
    <DesignBoundaryPage
      title="Wire Protocol Design Boundary"
      summary="A future repository protocol must preserve object integrity and atomic ref semantics before transport optimization matters."
      status="Compatible source builds can fast-forward one branch with sync or pull from a trusted local or HTTP(S) source. Push accepts local paths only. Network push, standalone fetch and network clone are disabled. There is no stable public wire format or authenticated repository service. The QUIC demo runs in process."
      targets={[
        "Versioned capability negotiation and explicit repository-format compatibility.",
        "Verified object transfer followed by authenticated, atomic, compare-and-swap ref updates.",
        "Resumption, cancellation, backpressure, bounded resources, and deterministic failure recovery.",
      ]}
      prerequisites={[
        "A frozen object/ref semantic model and independent compatibility fixtures.",
        "A reviewed authentication, authorization, confidentiality, and replay-threat design.",
        "Interoperability, fault-injection, corruption, rollback, and concurrent-update tests.",
      ]}
      current={[
        "Evaluate local object storage and local-filesystem clone.",
        "Use dits gc --dry-run and dits fsck as local diagnostics, not protocol operations.",
        "Treat the embedded unauthenticated object server and QUIC demo as narrow experiments only.",
      ]}
      related={[
        { href: "/docs/architecture/protocol", label: "Protocol architecture design" },
        { href: "/docs/cli/remotes", label: "Remote command status" },
        { href: "/docs/architecture/security", label: "Current security boundary" },
      ]}
    />
  );
}

export const Route = createFileRoute("/docs/api/wire")({
  head: () => toHead(metadata, "/docs/api/wire"),
  component: WireProtocolDesignPage,
});
