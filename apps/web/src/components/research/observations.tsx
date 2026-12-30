import { Link } from "@tanstack/react-router";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Study, Trial } from "@/lib/research/catalog";
import { labels, number, points, url } from "@/lib/research/reading";

export function Pairs({ report }: { report: Study }) {
  return (
    <Table scrollLabel="Reused bytes for each input">
      <TableCaption>Reused bytes per edit. The photo is a separate fixture. Δ is the difference in percentage points.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Input</TableHead>
          <TableHead className="text-right">Edited bytes</TableHead>
          <TableHead className="text-right">FastCDC</TableHead>
          <TableHead className="text-right">Fixed</TableHead>
          <TableHead className="text-right">Δ</TableHead>
          <TableHead className="text-right">Exact Δ</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {report.panel.map((p) => (
          <TableRow key={p.original} className={p.seed === null ? "bg-muted/50" : undefined}>
            <TableCell className="font-medium">{p.seed === null ? "Photo" : "Seed " + p.seed}</TableCell>
            {[p.length, p.cdc, p.fixed].map((v, i) => (
              <TableCell key={i} className="text-right font-mono tabular-nums">
                {number(v)}
              </TableCell>
            ))}
            <TableCell className="text-right font-mono font-medium">{points(p.delta)}</TableCell>
            <TableCell className="text-right font-mono text-xs text-muted-foreground">{p.delta}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Comparison({ trials }: { trials: Trial[] }) {
  return (
    <Table scrollLabel="Differences by insertion point">
      <TableCaption>Paired differences in percentage points, with the photo excluded from the panel mean.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Insertion</TableHead>
          <TableHead className="text-right">Panel mean</TableHead>
          <TableHead className="text-right">Omit one input</TableHead>
          <TableHead className="text-right">Photo</TableHead>
          <TableHead className="text-right">FastCDC wins</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {trials.map((e) => {
          const { condition, result, panel } = e.report;
          return (
            <TableRow key={e.report.id}>
              <TableCell>
                <Link to={url(e)} className="font-medium underline underline-offset-4">
                  {labels[condition]}
                </Link>
              </TableCell>
              <TableCell className="text-right font-mono">{points(result.mean_delta)}</TableCell>
              <TableCell className="text-right font-mono">{result.leave_one_out_range.map(points).join(" to ")}</TableCell>
              <TableCell className="text-right font-mono">{points(result.photo_delta)}</TableCell>
              <TableCell className="text-right">{panel.slice(0, -1).filter((p) => p.cdc > p.fixed).length} of 8</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function Context({ study }: { study: Study }) {
  const h = study.hardware;
  const v = study.versions;
  return (
    <dl className="divide-y divide-border border-y border-border text-sm">
      {[
        ["Dataset", "Eight deterministic 300,000-byte inputs and one separate 96,648-byte PNG"],
        ["Configuration", "FastCDC v2020 with 16 / 64 / 256 KiB minimum, target and maximum. Fixed blocks of 64 KiB with the tail retained."],
        ["Hardware", `${h.system} ${h.release} · ${h.arch} · ${h.threads} logical processors`],
        ["Software", `dits-core ${v["dits-core"]} · fastcdc ${v.fastcdc} · blake3 ${v.blake3} · Python ${v.python} · ${v.rustc}`],
        ["Source commit", study.commit],
      ].map(([k, value]) => (
        <div key={k} className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
          <dt className="font-medium">{k}</dt>
          <dd className="min-w-0 break-words leading-6 text-muted-foreground [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
