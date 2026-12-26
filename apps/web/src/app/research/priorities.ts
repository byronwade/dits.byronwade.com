// The standing priorities and constraints follow RESEARCH.md and the
// investigation roadmap. Study associations come from the public catalog.
export const priorities = [
  {
    title: "Fundamental information representation",
    objective: "Represent related versions using fewer bytes while preserving exact reconstruction.",
    limit: "A short description of an edit can still require a large source, index or decoder.",
    question: "When does storing a verified edit cost less than storing changed chunks?",
    next: "Specify a complete byte budget including dependencies and the cost of a standalone restore.",
  },
  {
    title: "Novel compression and structural reuse",
    objective: "Identify the content and edit patterns that make existing structure reusable.",
    limit: "Exact chunk reuse alone excludes metadata, processing time and storage overhead.",
    question: "How does edit position change the advantage of content-defined boundaries?",
    next: "Separate file size from content effects and review the next controlled design before collecting data.",
  },
  {
    title: "Distributed storage and reconstruction",
    objective: "Reconstruct verified files from the smallest practical set of missing objects.",
    limit: "A payload count does not measure transfer time, round trips or recovery under loss.",
    question: "Which local dependencies reduce the bytes needed for a complete restore?",
    next: "Define reproducible missing-object workloads and a complete-transfer control.",
  },
  {
    title: "Mathematical identity and verification",
    objective: "Define exactly what a reader can verify about source bytes and derived representations.",
    limit: "Decoded equivalence and visual similarity do not establish source-byte identity.",
    question: "Which evidence distinguishes an exact restoration from a reproducible rendition?",
    next: "Build conformance cases for exact matches, near matches and mismatched provenance.",
  },
  {
    title: "Intelligent information retrieval and reuse",
    objective: "Find useful existing material quickly and check every candidate before reuse.",
    limit: "A retrieval index can cost more than the redundant data it avoids.",
    question: "How much lookup work is justified by the verified bytes recovered?",
    next: "Specify recall, false positives, index bytes and lookup latency alongside exact reuse.",
  },
];
