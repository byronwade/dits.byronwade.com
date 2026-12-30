import type { ReactNode } from "react";
import { sameRules } from "@/lib/comparison/data";
import { formatBytes, formatCount, formatOften } from "@/lib/comparison/format";
import { Button } from "@/components/ui/button";
import { ToolName } from "./bars";
import { useCompare } from "./context";

const REPOSITORY = "https://github.com/byronwade/dits.byronwade.com";
// Use the code that produced these measurements, even after the next release.
const DECEMBER_RULES = "bee2f58bde5253a10624ceea3160fe123dc5659196e594b1e2eabb9f62dbb18a";
const DECEMBER_HARNESS = "5fa677f7518ea98b8815fb818a4905ff2fa59783";
const LINK = "underline decoration-foreground/30 underline-offset-4 transition-colors duration-150 hover:decoration-foreground";

/** Command names in our own texts stand between backticks. */
const Words = ({ children }: { children: string }) => children.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));

/** Everything somebody needs to check the comparison, or to tell us that we got it wrong. */
export function Method() {
  const { data } = useCompare();
  const { run } = data;
  const revision = run.harness_sha256 === DECEMBER_RULES ? DECEMBER_HARNESS : "main";
  const folder = `${REPOSITORY}/blob/${revision}/benchmarks/comparative`;
  const sizes = data.tests.map((test) => test.bytes_after);
  const wrong = run.restores_wrong === 0 ? "None was wrong." : run.restores_wrong === 1 ? "One was wrong and counts as a failure." : `${formatCount(run.restores_wrong)} were wrong and count as failures.`;
  const points: [title: string, text: ReactNode][] = [
    [
      "Everybody gets the same files",
      <>
        {data.tests.length} edits that people really make, on real films, photos, sounds, games, code and data, {formatBytes(Math.min(...sizes))} to {formatBytes(Math.max(...sizes))} each. We included examples where most bytes change, such as exporting a film again, alongside edits that reuse data. We revised the workload after pilot tests and excluded all pilot measurements.{" "}
        <a href={`${folder}/corpus/SOURCES.md`} className={LINK}>
          Where the files come from
        </a>
      </>,
    ],
    ["Default settings where possible", "Some tools need extra steps to capture an entire project. The protocol lists exceptions and the commands for each tool."],
    ["One at a time, in random order", `Each ranked tool is scheduled ${formatOften(run.rounds)} on each edit. References, scaling tests and cleanup run once. We shuffle the order to reduce the effect of changes in background activity.`],
    ["What the wait includes", "We count the command, background work and the filesystem flush. Copying the test files and independently comparing the restored bytes happen outside the timer."],
    [
      "Every restored file is checked",
      `${formatCount(run.restores_checked)} restored versions were compared with the originals, byte for byte. ${wrong} One wrong byte is enough to fail a test.`,
    ],
    ["The middle result counts", "The charts show the median and range of the selected attempts. The protocol limits repeats for background activity. We keep the raw attempts and show failures as failures."],
  ];
  return (
    <>
      <ul className="grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {points.map(([title, text]) => (
          <li key={title}>
            <h3 className="font-medium tracking-tight">{title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-pretty text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button className="h-10 px-4" render={<a href={`${folder}/PROTOCOL.md`}>Read all the rules</a>} />
        <Button variant="outline" className="h-10 px-4" render={<a href="/benchmarks/comparative/latest.json" download>Download measurements</a>} />
        <Button variant="outline" className="h-10 px-4" render={<a href={`${REPOSITORY}/tree/main/benchmarks/comparative/results`}>Raw logs</a>} />
        <Button variant="outline" className="h-10 px-4" render={<a href={`${folder}/README.md`}>Run it yourself</a>} />
      </div>
      {revision === DECEMBER_HARNESS && (
        <p className="mt-5 max-w-[78ch] leading-7 text-pretty text-muted-foreground">
          Before timing, 49 of 50 entries passed both small restore checks. Dits 0.1.7 reported success but left a deleted file behind in each project.
          The development build passed. LayerFS passed after we installed its missing Linux mount bundle.{" "}
          <a className={LINK} href={`${REPOSITORY}/blob/3416c374f92b40f264acbc7c94eebb58050fae38/benchmarks/comparative/archive/2026-12-29-adapter-checks.json`}>
            Read the setup log
          </a>
        </p>
      )}
      <div className="grid gap-x-16 gap-y-12 pt-10 lg:grid-cols-2">
        <Limits />
        <Computer />
      </div>
      <Settings />
      <NotTested />
      <OldBenchmark />
      <div className="rounded-3xl bg-muted px-6 py-10 sm:px-10 sm:py-12">
        <h3 className="text-2xl font-semibold tracking-tight">Did we set your tool up wrong?</h3>
        <p className="mt-2 max-w-[60ch] leading-7 text-pretty text-muted-foreground">
          Please link the recommended command and explain which result it could affect. A setup correction requires a fresh test for every tool in that workload.
        </p>
        <Button className="mt-5 h-10 px-4" render={<a href={`${REPOSITORY}/issues`}>Tell us on GitHub</a>} />
      </div>
    </>
  );
}

const Heading = ({ children }: { children: ReactNode }) => <h3 className="text-xl font-semibold tracking-tight">{children}</h3>;

function Limits() {
  const limits = [
    "It is one computer. Another processor, drive or system gives other numbers.",
    "The projects are small, so the moment a program needs to start counts for more than it would with yours. Nobody should draw a line from here to ten terabytes. Dits stores files from half a gigabyte on in another way, and this test has none.",
    "Everything stays on one disk. Git LFS, Lore, DVC, Oxen and Subversion are made for teams that share a server, and that is not tested.",
    "These are the settings you get when you install a tool. Many get faster or smaller when you change them.",
    "We knew two of the edits before. An older benchmark of ours had shown how Dits and three other tools do when a film gets a new title and when it is exported again.",
    "The makers of the other tools have not looked at how we set theirs up. The reviewers were AI programs, and we started them.",
    "We make Dits. The comparison records fingerprints of the rules and code. The raw measurements are available for independent review.",
    "A good window, file locking and helpful people can matter more than a second. No chart shows that.",
  ];
  return (
    <div>
      <Heading>What this cannot tell you</Heading>
      <ul className="mt-4 max-w-[64ch] space-y-3 text-sm leading-6 text-pretty text-muted-foreground">
        {limits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
    </div>
  );
}

function Computer() {
  const { data } = useCompare();
  const { machine, run } = data;
  const [first, last] = machine.cpus_used.split("-").map(Number);
  const facts: [string, ReactNode][] = [
    ["Dits source", run.commit ? <a key="commit" href={`${REPOSITORY}/commit/${run.commit}`} className={LINK}>{run.commit.slice(0, 12)}</a> : "Unknown"],
    ["Processor", machine.host?.cpu ?? machine.cpu],
    ["Processor threads for the tools", Number.isFinite(last) ? last - first + 1 : machine.cpus_used],
    ["Memory for the tools", Number(machine.memory_limit) ? formatBytes(Number(machine.memory_limit)) : "No limit"],
    ["Drive", machine.host?.disk ?? "Unknown"],
    ["File system", machine.filesystem.split(" ")[0]],
    ["System", [machine.os, machine.host?.os && `inside ${machine.host.os}`].filter(Boolean).join(", ")],
    ["Linux kernel", machine.kernel],
    ["Measured commands", formatCount(run.commands)],
    ["Other work on the computer", run.busy === null ? "Not known" : `A CPU check typically took ${run.busy}× its fastest time`],
    ["Attempts excluded by the repeat rules", formatCount(run.cells - run.kept)],
    ["Stopped after repeated timeouts", formatCount(run.given_up)],
    ["Harness errors", formatCount(run.crashes)],
    ["Results kept despite background activity", formatCount(run.disturbed_kept)],
    ...(run.missing ? ([["Missing, because our own code failed", formatCount(run.missing)]] as [string, ReactNode][]) : []),
    ["Fingerprint of the rules and the code", <code key="hash">{run.harness_sha256.slice(0, 12)}</code>],
  ];
  return (
    <div>
      <Heading>The computer and the run</Heading>
      <dl className="mt-4 text-sm">
        {facts.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-6 border-b border-border/60 py-2 last:border-0">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="min-w-0 text-right wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {!sameRules(data) && <p className="mt-3 text-sm leading-6 text-pretty">The rules or the code changed after the measuring. The fingerprints in the file for download show which parts do not belong to the same version.</p>}
    </div>
  );
}

const COLUMNS = ["Tool", "Version", "What it stores again", "Compression", "Encryption", "Licence"];

function Settings() {
  const { data, rival } = useCompare();
  return (
    <div className="pt-8">
      <Heading>How each tool works by itself</Heading>
      <p className="mt-2 max-w-[68ch] text-sm leading-6 text-pretty text-muted-foreground">
        Encryption and compression can affect both speed and storage. We kept the default settings where possible. The rules list the exceptions, including how we handled large files.
      </p>
      <div className="scrollbar-thin mt-5 max-h-[36rem] overflow-auto rounded-2xl border border-card-border bg-card" tabIndex={0} role="region" aria-label="Settings of every tool">
        <table className="w-full border-collapse text-left text-sm max-md:block md:min-w-[62rem]">
          <thead className="sticky top-0 z-20 bg-card max-md:hidden">
            <tr>
              {COLUMNS.map((name, i) => (
                <th key={name} scope="col" className={i === 0 ? "sticky left-0 z-10 border-b border-border bg-card py-3 pr-4 pl-5 font-medium text-muted-foreground" : "border-b border-border py-3 pr-5 font-medium text-muted-foreground"}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {data.tools.map((tool) => (
              <tr key={tool.id} className="border-b border-border/60 align-top last:border-0 max-md:block max-md:px-5 max-md:py-4">
                <th scope="row" className="font-normal max-md:-ml-4 max-md:block md:sticky md:left-0 md:bg-card md:py-2.5 md:pr-4 md:pl-5">
                  <a href={tool.site} className={LINK}>
                    <ToolName tool={tool} rival={rival.id} />
                  </a>
                </th>
                <td className="tabular-nums max-md:mt-0.5 max-md:block md:py-2.5 md:pr-5 md:whitespace-nowrap">{tool.version}</td>
                <td className="leading-6 text-pretty text-muted-foreground max-md:mt-2 max-md:block md:py-2.5 md:pr-5 md:leading-5">
                  <Words>{tool.facts.reuse}</Words>
                  {tool.facts.note && (
                    <span className="mt-1 block">
                      <Words>{tool.facts.note}</Words>
                    </span>
                  )}
                  {tool.program_sha256 && (
                    <span className="mt-1 block">
                      Checksum of the program: <code>{tool.program_sha256.slice(0, 12)}</code>
                    </span>
                  )}
                </td>
                {[tool.facts.compression, tool.facts.encryption, tool.license].map((fact, i) => (
                  <td key={COLUMNS[i + 3]} className="text-muted-foreground max-md:mt-1.5 max-md:block max-md:leading-6 md:py-2.5 md:pr-5">
                    <span className="text-foreground md:hidden">{COLUMNS[i + 3]}: </span>
                    {fact}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function NotTested() {
  const { data } = useCompare();
  const { reasons, tools } = data.not_tested;
  return (
    <div id="not-tested" className="scroll-mt-32 pt-8">
      <Heading>What we did not test, and why</Heading>
      <p className="mt-2 max-w-[68ch] text-sm leading-6 text-pretty text-muted-foreground">
        These {tools.length} entries cover tools and services we could not compare here. Each has a reason and a source. Dits is an exception to our release and adoption criteria because it is the subject of the comparison.
      </p>
      <dl className="mt-6 gap-x-14 lg:columns-2">
        {Object.entries(reasons).map(([key, reason]) => {
          const those = tools.filter((tool) => tool.reason === key);
          const plain = those.filter((tool) => !tool.note);
          const link = ({ name, url }: (typeof tools)[number]) => (
            <a href={url} className={LINK}>
              {name}
            </a>
          );
          return (
            those.length > 0 && (
              <div key={key} className="mb-7 break-inside-avoid-column">
                <dt className="text-sm font-medium">{reason}</dt>
                <dd>
                  <ul className="mt-1.5 space-y-1.5 text-sm leading-6 text-pretty text-muted-foreground">
                    {those.map(
                      (tool) =>
                        tool.note && (
                          <li key={tool.name}>
                            {link(tool)}. {tool.note}.
                          </li>
                        ),
                    )}
                    {plain.length > 0 && (
                      <li>
                        {plain.map((tool, i) => (
                          <span key={tool.name}>
                            {i > 0 && ", "}
                            {link(tool)}
                          </span>
                        ))}
                      </li>
                    )}
                  </ul>
                </dd>
              </div>
            )
          );
        })}
      </dl>
    </div>
  );
}

function OldBenchmark() {
  const faults = [
    "Four of its seven tests ran only with trial commands of Dits, so nobody else could win them.",
    "For cutting a film and editing a photo it claimed zero new bytes. The small file that describes the edit was not counted.",
    "When a tool needed more space than the new file itself, it showed zero percent saved. That hid losses, most often those of Dits.",
    "Everything was timed once, always in the same order.",
    "For some tools the time included copying the test file, for others it did not.",
    "One rival ran at its highest setting and the others as they come. It did not say so, or which of them compress and encrypt.",
    "Its columns for memory and for restoring were always empty. Nobody checked whether any tool gave the files back correctly.",
    "It measured how long files are, not the space they take.",
    "All films were test pictures made by a computer.",
    "Our own automatic check called a run faulty when Dits saved less than expected.",
  ];
  return (
    <div className="pt-8">
      <Heading>What was wrong with our old benchmark</Heading>
      <p className="mt-2 max-w-[68ch] text-sm leading-6 text-pretty text-muted-foreground">
        We looked for everything that could favour Dits, and there was a lot. The old numbers are kept in the{" "}
        <a href={`${REPOSITORY}/tree/main/benchmarks/comparative/archive`} className={LINK}>
          archive
        </a>
        , and none of them is used on this page.
      </p>
      <ul className="mt-5 grid gap-x-12 gap-y-2.5 text-sm leading-6 text-pretty text-muted-foreground md:grid-cols-2">
        {faults.map((fault) => (
          <li key={fault} className="border-t border-border/60 pt-2.5">
            {fault}
          </li>
        ))}
      </ul>
    </div>
  );
}
