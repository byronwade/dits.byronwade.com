import type { Metadata } from "next";
import Link from "next/link";

import { DocPageHeader } from "@/components/doc-page-header";
import { Callout } from "@/components/ui/callout";
import { CodeBlock } from "@/components/ui/code-block";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { generateMetadata as genMeta } from "@/lib/seo";

export const metadata: Metadata = genMeta({
  title: "Experimental CLI Commands - Source Builds",
  description:
    "Verified byte recipes, FACR, photo, streaming demo, recover, and other experimental Dits commands. Matching source builds only. Not a released feature.",
  canonical: "https://dits.byronwade.com/docs/cli/experimental",
});

const recipeCommands = [
  { command: "capture", usage: "dits capture [OPTIONS]", behavior: "Ingest a known-length stream on a new branch. --sequence can reuse input blocks in a specified order." },
  { command: "edit", usage: "dits edit <FILE> [OPTIONS]", behavior: "Describe a byte splice, copy, repeat, raw light adjustment, table, or gain. Check the sample layout first." },
  { command: "grade", usage: "dits grade [OPTIONS]", behavior: "Light raw frames or supported uncompressed containers using a constant or corner keyframes." },
  { command: "samples", usage: "dits samples [OPTIONS]", behavior: "Apply typed operations to PCM, supported geometry, or repeated fields." },
  { command: "reverse", usage: "dits reverse [OPTIONS]", behavior: "Mirror packed photos, reverse whole PCM instants, or reorder fixed-width records." },
  { command: "matrix-scale", usage: "dits matrix-scale [OPTIONS]", behavior: "Adjust luma quantization matrices on supported JPEG or ProRes sources." },
  { command: "dc-shift", usage: "dits dc-shift [OPTIONS]", behavior: "Shift progressive ProRes 422 luma under a chosen size policy. The visual effect is approximate." },
  { command: "prepare-hevc", usage: "dits prepare-hevc [OPTIONS]", behavior: "Prepare a separate video-only MP4 using FFmpeg and libx265. Keep original audio, tracks, and metadata." },
  { command: "relight", usage: "dits relight [OPTIONS]", behavior: "Edit prediction fields on an experimentally prepared HEVC MP4. Shared packets require a compatible seekable reader." },
  { command: "prepare-jpeg", usage: "dits prepare-jpeg [OPTIONS]", behavior: "Prepare a new coefficient-preserving baseline JPEG." },
  { command: "jpeg-shift", usage: "dits jpeg-shift [OPTIONS]", behavior: "Shift existing supported JPEG coefficients. Excessive or unrepresentable adjustments can fail." },
  { command: "opus-gain", usage: "dits opus-gain [OPTIONS]", behavior: "Change Ogg Opus output gain and page checksum. Allow headroom for clipping." },
  { command: "look", usage: "dits look [OPTIONS]", behavior: "Commit a source-bound RGB table alongside an unchanged master." },
  { command: "render", usage: "dits render [OPTIONS]", behavior: "Explicitly render a recorded color table locally. Decoded previews depend on the decoder." },
  { command: "derive", usage: "dits derive [OPTIONS]", behavior: "Record an exact, locally reproducible FFmpeg export receipt." },
  { command: "reproduce", usage: "dits reproduce [OPTIONS]", behavior: "Recreate a recorded export and check it against the recorded file identity." },
  { command: "combine", usage: "dits combine [OPTIONS]", behavior: "Compare sibling edits. Automatic combination requires an order-independent result." },
  { command: "cat", usage: "dits cat <PATH> [OPTIONS]", behavior: "Read a revision or range without checking it out. A full verification reads the complete logical output." },
  { command: "view", usage: "dits view <PATH> [OPTIONS]", behavior: "Serve one pinned file on loopback. A player wrapper can change container bytes." },
  { command: "recover", usage: "dits recover", behavior: "Roll back an interrupted journaled in-place restore. Leave recovery data intact until this succeeds." },
];

const facrCommands = [
  { command: "facr-demo", usage: "dits facr-demo [--frames N] [--regrade N]", behavior: "Synthetic FACR demo: commit a clip, re-grade some frames, and show changed-frame storage." },
  { command: "facr-add", usage: "dits facr-add <INPUT> [OPTIONS]", behavior: "Ingest a real video into the frame-addressable store. Requires FFmpeg." },
  { command: "facr-checkout", usage: "dits facr-checkout <MANIFEST> <OUTPUT> [OPTIONS]", behavior: "Reconstruct a playable video from a FACR manifest. Requires FFmpeg." },
  { command: "facr-trim", usage: "dits facr-trim <MANIFEST> [--start N] [--end N]", behavior: "Non-destructively trim a FACR manifest to a frame range. Stores no new frames." },
  { command: "facr-import-edl", usage: "dits facr-import-edl <EDL> <SOURCE> <OUT> [--fps N]", behavior: "Import a CMX3600 EDL into a FACR manifest referencing a source clip." },
  { command: "facr-import-otio", usage: "dits facr-import-otio <OTIO> <SOURCE> <OUT>", behavior: "Import an OTIO timeline JSON into a FACR manifest referencing a source clip." },
  { command: "stream-demo", usage: "dits stream-demo [OPTIONS]", behavior: "In-process FACR incremental-streaming demonstration, not a repository sync protocol. --report-only prints byte/reuse results without starting the HTTP player." },
  { command: "photo-add", usage: "dits photo-add <INPUT> [OPTIONS]", behavior: "Store a photo once and start a non-destructive edit history. Requires FFmpeg." },
  { command: "photo-edit", usage: "dits photo-edit <MANIFEST> [OPTIONS]", behavior: "Append non-destructive edits to a photo manifest without storing new image bytes." },
  { command: "photo-render", usage: "dits photo-render <MANIFEST> <OUTPUT> [OPTIONS]", behavior: "Render a photo manifest by applying its edit log. Requires FFmpeg." },
];

export default function ExperimentalCommandsPage() {
  return (
    <div className="prose max-w-none dark:prose-invert">
      <DocPageHeader
        eyebrow="CLI Reference · Experimental"
        title="Experimental source-build commands"
        description="Real local experiments from a matching source build. Not a universal media contract, not a DAM, and not a released feature."
      />

      <Callout type="warning" title="Source builds only" className="not-prose my-6">
        These commands require a matching source build. A published npm binary
        may omit them or behave differently. Keep an independent copy of every
        original. Upgrade both peers before working with recipe versions.
        Older readers can refuse newer operations. Preserve the original and
        use a current reader to export ordinary files before downgrading.
      </Callout>

      <h2>Verified byte recipes</h2>
      <p>
        A recipe keeps an immutable source and describes an exact result.
        Readers validate sizes, limits, and the full file digest. A small edit
        is possible only when the output has useful structure relative to the
        source. Re-encoding may require a full new payload. A rendered file can
        still require writes to every changed byte. See{" "}
        <Link href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/adr/0005-verified-byte-recipes.md">
          ADR 0005
        </Link>{" "}
        and{" "}
        <Link href="https://github.com/byronwade/dits.byronwade.com/blob/main/docs/adr/0006-in-place-recovery.md">
          ADR 0006
        </Link>
        .
      </p>

      <Table className="not-prose my-6">
        <TableHeader>
          <TableRow>
            <TableHead>Command</TableHead>
            <TableHead>Scope</TableHead>
            <TableHead>Help</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recipeCommands.map((item) => (
            <TableRow key={item.command}>
              <TableCell className="font-mono font-medium">{item.command}</TableCell>
              <TableCell>{item.behavior}</TableCell>
              <TableCell className="font-mono text-sm">{item.usage}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <p>
        After committing an 8-bit YUV420p file with complete frames, create and
        check a branch without changing the original working file:
      </p>
      <CodeBlock
        language="bash"
        code={`dits edit take.yuv --brightness 17 --layout yuv420p --width 1920 --height 1080 -b brighter
dits cat take.yuv -s brighter --verify-only
dits view take.yuv -s brighter --y4m yuv420p --width 1920 --height 1080`}
      />
      <p>
        A full verification reads the complete logical output. A regular file
        may need many writes for a tiny instruction.{" "}
        <code>restore --in-place</code> accepts one supported same-length
        update. Stop other writers first. The Unix <code>--stream</code> option
        requires a verified committed <code>--basis</code> for recovery.
      </p>

      <h2>FACR, photo, and streaming demos</h2>
      <p>
        FACR does not replace imported masters, define a universal decoded-frame
        identity, or make external re-encodes byte-deduplicable. FFmpeg is
        required where runtime help says so.
      </p>
      <Table className="not-prose my-6">
        <TableHeader>
          <TableRow>
            <TableHead>Command</TableHead>
            <TableHead>Scope</TableHead>
            <TableHead>Help</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {facrCommands.map((item) => (
            <TableRow key={item.command}>
              <TableCell className="font-mono font-medium">{item.command}</TableCell>
              <TableCell>{item.behavior}</TableCell>
              <TableCell className="font-mono text-sm">{item.usage}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Callout type="important" title="cat is not cat-file" className="not-prose my-6">
        <code>dits cat</code> is this experimental media reader. There is no{" "}
        <code>dits cat-file</code> plumbing command. Use runtime help for every
        flag; arguments change during the alpha.
      </Callout>

      <p>
        Continue with the{" "}
        <Link href="/docs/cli/video">video command page</Link>,{" "}
        <Link href="/docs/cli/remotes">one-way receive</Link>, and{" "}
        <Link href="/docs/cli-reference">CLI reference</Link>.
      </p>
    </div>
  );
}
