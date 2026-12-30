import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep, TextLink, StoryList } from "@/components/marketing";
import { ArrowUpRight } from "lucide-react";
import { CodeBlock } from "@/components/ui/code-block";

export const metadata: Metadata = genMeta({
  title: "How Dits Works - Objects, History, and Media Graphs",
  description:
    "How the Dits local alpha slices large media with FastCDC, seals BLAKE3 manifests and commits, and builds toward explainable media derivation and verified sync.",
  canonical: "https://dits.byronwade.com/how-it-works",
});

const localFlow = [
  {
    title: "Split the file",
    description:
      "FastCDC chooses boundaries based on the file’s contents. Insert a few bytes near the start and many later chunks can still match the previous version.",
  },
  {
    title: "Identify each chunk",
    description:
      "A BLAKE3 digest names each chunk. Identical chunks can share a stored object, even when their positions in the file differ.",
  },
  {
    title: "Commit the project",
    description:
      "A manifest records file paths and the order of the chunks. The commit ties that snapshot to its history, including text files stored through Git.",
  },
  {
    title: "Restore and verify",
    description:
      "Checkout reassembles the chunks in order. Dits checks object digests on read. Verify the restored files against an independent copy.",
  },
];

function HowItWorksPage() {
  return (
    <MarketingPage>
      <PageIntro label="How it works" title="From file to snapshot.">
        A Dits commit records the exact project you had at a moment in time. Large files can share unchanged
        pieces across versions.
      </PageIntro>

      <div className="site-width workflow">
        <figure className="self-start">
          <img
            src="/cinema/grade-plate.jpg"
            alt="A coastal scene used as an example source file"
            className="aspect-video w-full rounded-2xl object-cover"
            width={1344}
            height={756}
          />
          <figcaption className="mt-5 mb-4 text-sm leading-6 text-muted-foreground">
            Try this in a new directory containing only a disposable copy of <code>coast.mov</code>.
          </figcaption>
          <CodeBlock
            code={`dits init
dits add coast.mov
dits commit -m "Save the original shot"
dits log
dits fsck`}
          />
          <TextLink to="/playground" className="mt-3">
            Inspect chunks in your browser
          </TextLink>
        </figure>
        <ol className="workflow-steps">
          {localFlow.map((step, index) => (
            <li key={step.title}>
              <span className="font-mono text-sm text-muted-foreground" aria-hidden="true">
                0{index + 1}
              </span>
              <div>
                <h2 className="step-title">{step.title}</h2>
                <p className="reading-copy">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <section className="site-width chapter story-split">
        <div>
          <p className="section-label">Restoring a version</p>
          <h2 className="section-title">How the pieces fit.</h2>
        </div>
        <div>
          <p className="step-title">One insertion can move everything after it.</p>
          <p className="reading-copy">
            Picture the letters below as pieces of one file. The second version adds a piece near the start.
            Its final three pieces still match, so the new file can refer to the copies already in the
            store.
          </p>
          <figure className="my-7">
            <div className="assembly-map" aria-hidden="true">
              <div>Original</div>
              <div>After an edit</div>
              {["ABCD", "AXBCD"].map((row) => (
                <div key={row} className="assembly-row">
                  {[...row].map((id) => (
                    <span key={id} data-new={id === "X"}>
                      {id}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <figcaption className="mt-4 text-sm leading-6 text-muted-foreground">
              Illustration. The order changes from A B C D to A X B C D. X is new. In real files, boundaries
              near an edit may shift and require several new chunks.
            </figcaption>
          </figure>
          <p className="reading-copy">
            Restoring the first commit reads its original order and leaves X out. An integrity check can
            detect damaged objects. A separate backup is still essential if the store itself is lost.
          </p>
          <TextLink to="/docs/getting-started" className="mt-3">
            Verify a restore yourself
          </TextLink>
        </div>
      </section>
      <section className="site-width chapter story-split border-t border-border">
        <h2 className="section-title">What a file can tell you.</h2>
        <StoryList
          entries={[
            {
              title: "Exact bytes",
              status: "Current",
              description:
                "Changing a title in a supported MP4 can leave the media payload intact. Re-encoding a clip can change every chunk. A visual match alone cannot identify the source.",
            },
            {
              title: "Edit decisions",
              status: "Experimental",
              description:
                "Experiments with frame references, edit logs, proxies and verified byte recipes connect some results to an immutable source. A complete graph of edits and dependencies is still a design.",
            },
            {
              title: "Sharing a history",
              status: "Experimental",
              description:
                "Compatible source builds can receive one branch by fast-forward from a trusted local or HTTP(S) source. Push accepts local paths only. Network push, standalone fetch, network clone and P2P transfer are disabled.",
            },
          ]}
        />
      </section>

      <section id="media-research" className="bg-muted/45">
        <div className="site-width chapter story-split">
          <div>
            <p className="section-label">Experimental · Media research</p>
            <h2 className="section-title">Rebuilding an edit from its source.</h2>
            <p className="reading-copy">
              A verified byte recipe describes an exact result. The reader checks size limits and the full
              file digest. These trials used an experimental source build.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6">
              <a
                className="text-link"
                href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Research-record.md"
              >
                Research record <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
              <a
                className="text-link"
                href="https://github.com/byronwade/dits.byronwade.com/blob/main/RESEARCH.md"
              >
                Research agenda <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="space-y-6 text-base leading-7 text-muted-foreground">
            <h3 className="step-title text-foreground">A brightness change on a 1 TB movie</h3>
            <p>
              This raw movie repeated 16 frames to make 500,000 frames. Raising brightness by 17 changed
              500,000,000,000 media bytes. With the source already present, the edit used a 98-byte
              instruction, 2,503 bytes of new objects and 3,576 loopback HTTP bytes. Seven lighting keys
              used a 275-byte instruction for 489,183,694,421 changed bytes.
            </p>
            <h3 className="step-title text-foreground">256 updates on local peers</h3>
            <p>
              Both repositories already held the source. The updates exchanged 920,234 HTTP bytes. Recipes
              totaled 29,184 bytes. The median edit took 0.426 s and the median sync took 0.726 s.
            </p>
            <p>
              A standard video decoder can carry out a global brightness edit from a shared instruction
              inside a prepared MP4. Preparation takes time and space, requires compatible decoders and
              seekable MP4 readers, and the current preparation path covers the video track alone.
            </p>
            <p>
              Early raw and Y4M trials failed time-based seeks. In a separate test, 475 workflows on public
              camera, photo, speech and 3D inputs passed the required byte checks. Some needed substantial
              new payloads. Decoding, verifying or exporting can require a full pass. The first transfer
              still needs the source.
            </p>
            <p>
              The{" "}
              <a
                className="underline"
                href="https://github.com/byronwade/dits.byronwade.com/blob/924431afdf72514d4c0888ca2f03e77ffe329176/benchmarks/media/evidence/Dits-evidence-checkpoint.zip"
              >
                December 26, 2026 evidence archive
              </a>{" "}
              covers CPU tests on a shared Linux x86-64 host with an Intel Xeon Platinum 8573C. HTTP counts
              include both directions and headers on loopback. In a separate{" "}
              <a
                className="underline"
                href="https://github.com/byronwade/dits.byronwade.com/blob/9b2af4f4ab963b9f7b5f5f469fa2f549d5a323cd/benchmarks/comparative/latest.json"
              >
                June 3, 2026 comparison on an Apple M2 Pro
              </a>
              , generic chunking reported 0% deduplication for both a finished-clip re-export and a
              whole-clip color grade.
            </p>
          </div>
        </div>
      </section>
      <NextStep
        title="Explore the implementation."
        action="Architecture guide"
        to="/docs/architecture"
        other={{ to: "/docs/roadmap", title: "See the roadmap" }}
      />
    </MarketingPage>
  );
}

export const Route = createFileRoute("/how-it-works")({
  head: () => toHead(metadata, "/how-it-works"),
  component: HowItWorksPage,
});
