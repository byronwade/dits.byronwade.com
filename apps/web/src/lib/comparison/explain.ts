/**
 * The words behind every info button: what a chart shows, what it means in real
 * life, and how it was measured. Written for somebody who has never used a
 * version control tool. Numbers in "real life" are computed from the results.
 */
import { isMeasured, unitOf, type Area, type Metric, type Reading, type SweepMetric } from "./data.ts";
import { formatBytes, formatMetric, formatSeconds, formatTrouble } from "./format.ts";

export interface Explanation {
  what: string;
  life?: string;
  how: string;
}

export interface MetricText {
  /** On a switch. */
  label: string;
  /** Above a chart. */
  title: string;
  what: string;
  how: string;
}

const TIME = "This includes the command, background work and the time Linux takes to flush writes to the virtual disk.";
const SPACE = "We add up what the tool's own files really take up on the disk.";
const RESTORE =
  "We remount the test filesystem before restoring into an empty folder. The host or drive may still cache some data. Every file is compared with the original by its checksum, and one wrong byte is a failure.";

export const METRIC_TEXT: Record<Metric, MetricText> = {
  space_extra: {
    label: "After one edit",
    title: "What one edit adds to your history",
    what: "You change the project and save it again. This is how much the history grows. A tool that stores the whole file again needs as much space as the file is big, even when you only fixed a title.",
    how: `${SPACE} This is the size after the second save minus the size after the first. It is not part of the score. It would decide it nearly alone, and small second saves are what Dits is made for.`,
  },
  space_first: {
    label: "First save",
    title: "Space for the first save",
    what: "How much disk space the history takes after the very first save. The files in your project folder are not counted.",
    how: SPACE,
  },
  space_total: {
    label: "Both versions",
    title: "Space for both versions",
    what: "How much disk space the history takes when it holds the version before the edit and the one after it.",
    how: `${SPACE} This is the size right after the second save, before any clean-up.`,
  },
  space_tidied: {
    label: "After a clean-up",
    title: "Space after a clean-up",
    what: "Some tools save quickly and squeeze later. This is the size of both saved versions after the tool's own clean-up command. Tools without such a command are shown as they are.",
    how: `${SPACE} Then we restore the first version once more, to see that the clean-up lost nothing.`,
  },
  space_everything: {
    label: "Everything",
    title: "Everything on your disk",
    what: "Your project, its history and the tool's own cache together. Some tools keep a second full copy of your files next to the history, and it shows here.",
    how: "We add up everything that is on the disk after the second save.",
  },
  space_cache: {
    label: "Cache",
    title: "The tool's own cache",
    what: "Files a tool keeps only to be faster. You can delete them without losing a version, so they do not count as history.",
    how: SPACE,
  },
  save_change: {
    label: "Save an edit",
    title: "Waiting while an edit is saved",
    what: "You have changed something and save it. How long until you can go on without worry? The lighter part of a bar is time after the command is back, while data is still on its way to the disk.",
    how: TIME,
  },
  save_first: {
    label: "First save",
    title: "Waiting for the first save",
    what: "You save a project for the first time, so everything has to be read and stored. The lighter part of a bar is time after the command is back, while data is still on its way to the disk.",
    how: TIME,
  },
  status_clean: {
    label: "Nothing changed",
    title: "What did I change? Nothing",
    what: "You ask the tool what has changed since the last save, and the answer is \"nothing\". Good tools can tell without reading every file again.",
    how: "Asked three times in a row, and the middle one counts. The answer must be \"nothing\".",
  },
  status_changed: {
    label: "After an edit",
    title: "What did I change?",
    what: "You have edited something and ask the tool what is different from the last save.",
    how: "Asked after the second save, with the older files put back. In some tools the question already does part of the next save, and asked earlier it would make that save look faster than it is. The answer must not be \"nothing\".",
  },
  restore_first: {
    label: "The older version",
    title: "Getting the older version back",
    what: "You want the version from before the edit. How long until every file is back?",
    how: RESTORE,
  },
  restore_latest: {
    label: "The newest version",
    title: "Getting the newest version back",
    what: "Your folder is gone and you want the last save back. How long until every file is there?",
    how: RESTORE,
  },
  verify: {
    label: "Check everything",
    title: "Checking the whole history",
    what: "Many tools can check whether everything they have stored is still undamaged. People do that now and then, for example before they throw away another copy.",
    how: "The tool's own check command, over the whole history. What it really notices is shown in the safety test further down.",
  },
  tidy: {
    label: "Clean-up",
    title: "Running the clean-up",
    what: "The tool's own command to throw away what is no longer needed and to pack the rest more tightly. Some tools do this by themselves now and then.",
    how: TIME,
  },
  cpu_change: {
    label: "Processor, an edit",
    title: "Processor time to save an edit",
    what: "The work of all processor cores added together. Eight cores that work for one second make eight seconds, so this can be longer than you wait.",
    how: "Read from the Linux kernel for the command and everything it starts.",
  },
  cpu_first: {
    label: "Processor, first save",
    title: "Processor time for the first save",
    what: "The work of all processor cores added together. Eight cores that work for one second make eight seconds, so this can be longer than you wait.",
    how: "Read from the Linux kernel for the command and everything it starts.",
  },
  memory_change: {
    label: "Memory, an edit",
    title: "Memory to save an edit",
    what: "The most memory the tool had in use at one moment. When memory runs short, everything else on your computer gets slow.",
    how: "Looked at every 2 milliseconds. Memory that Linux only borrows to remember files does not count.",
  },
  memory_first: {
    label: "Memory, first save",
    title: "Memory for the first save",
    what: "The most memory the tool had in use at one moment. When memory runs short, everything else on your computer gets slow.",
    how: "Looked at every 2 milliseconds. Memory that Linux only borrows to remember files does not count.",
  },
  written_change: {
    label: "Written to the disk",
    title: "Written to the disk for one edit",
    what: "How much the tool writes to save one edit. It can be more than what stays there in the end, and every drive wears out a little with every write.",
    how: "Counted by the test disk itself, which nothing else uses.",
  },
};

/** What the two results would mean on an ordinary day. */
export function realLife(metric: Metric, dits: Reading | null, rival: Reading | null, name: string): string | undefined {
  if (!isMeasured(dits) || !rival) return undefined;
  if (!isMeasured(rival)) return `${name}: ${formatTrouble(rival).toLowerCase()}. Dits needed ${formatMetric(metric, dits.value)}.`;
  const [a, b] = [dits.value, rival.value];
  const say = (value: number) => formatMetric(metric, value);
  switch (metric) {
    case "space_extra":
      return `Make fifty edits like this one, and before any clean-up your history grows by about ${formatBytes(Math.max(0, a) * 50)} with Dits and ${formatBytes(Math.max(0, b) * 50)} with ${name}.`;
    case "space_first":
    case "space_total":
    case "space_tidied":
      return `A hundred projects like this one would take ${formatBytes(a * 100)} with Dits and ${formatBytes(b * 100)} with ${name}.`;
    case "space_everything":
      return `With Dits you need ${say(a)} of free space to work on this project, with ${name} ${say(b)}.`;
    case "save_first":
    case "save_change":
      return `Save ten times a day and you wait ${formatSeconds(a * 10)} with Dits and ${formatSeconds(b * 10)} with ${name}.`;
    case "status_clean":
    case "status_changed":
      return `You may ask this dozens of times a day. Dits answers in ${say(a)}, ${name} in ${say(b)}. Up to a tenth of a second feels instant.`;
    case "restore_first":
      return `A client prefers last week's version. You wait ${say(a)} with Dits and ${say(b)} with ${name}.`;
    case "restore_latest":
      return `Your laptop breaks and you start on a new one. The files are back after ${say(a)} with Dits and ${say(b)} with ${name}.`;
    case "cpu_first":
    case "cpu_change":
      return `This work drains the battery and makes the fan spin. Dits needed ${say(a)} of it, ${name} ${say(b)}.`;
    case "memory_first":
    case "memory_change": {
      const share = (value: number) => `${((value / 8e9) * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })} percent`;
      return `On a laptop with 8 GB of memory, Dits takes ${share(a)} and ${name} ${share(b)}. The rest is left for your other programs.`;
    }
    case "written_change":
      return `Save such an edit ten times a day for a year, and Dits writes ${formatBytes(a * 3650)} to your drive, ${name} ${formatBytes(b * 3650)}.`;
    default:
      return unitOf(metric) === "ms" ? `Dits is done after ${say(a)}, ${name} after ${say(b)}.` : undefined;
  }
}

export const AREA_TEXT: Record<Area, { title: string; question: string; what: string; life: string; how: string }> = {
  space: {
    title: "Disk space",
    question: "How much disk space does my history take?",
    what: "How little space the tool needs to keep your old versions.",
    life: "Creative files are big. A tool that stores everything again with each save fills your drive, and you pay for the same bytes a second time when you put them online.",
    how: "We measure storage after the first save, after both saves and after cleanup. We show the extra bytes from one edit separately because tiny differences there can dominate the score.",
  },
  save: {
    title: "Save time",
    question: "How long do I wait when I save?",
    what: "How soon you can go on working after a save.",
    life: "A few seconds per save can add up over a day of revising drawings or video projects.",
    how: "We measure the first save and the save after an edit. Both times include flushing writes to the filesystem.",
  },
  restore: {
    title: "Restore time",
    question: "How long until an old version is back?",
    what: "How soon your files are back when you need them.",
    life: "If a new edit goes wrong, this is the wait before you can work on an older copy again.",
    how: "We restore the oldest and newest versions into empty folders, then compare file paths and SHA-256 checksums with the originals.",
  },
  notice: {
    title: "Change detection",
    question: "How fast does it tell me what I changed?",
    what: "How quickly the tool answers \"what did I change?\"",
    life: "Apps and editors ask this all the time in the background. If it is slow, your whole working day feels sluggish.",
    how: "We time one check on unchanged files and a second after an edit.",
  },
  load: {
    title: "CPU and memory",
    question: "How hard does my computer have to work?",
    what: "How little processor time and memory the tool needs.",
    life: "The less it takes, the more is left for your editing program, and the longer your battery lasts.",
    how: "Processor time and memory of the first save and of the save after an edit.",
  },
};

export const SCORE_NOTE =
  "Higher is better. A score of 50 means about twice the best cost on average after adjustments for small differences and failures. A failed restore also counts against storage, saving and load.";

export const SWEEP_TEXT: Record<SweepMetric, { label: string; title: string; metric: Metric }> = {
  save: { label: "First save", title: "Waiting for the first save", metric: "save_first" },
  change: { label: "Save an edit", title: "Waiting while an edit is saved", metric: "save_change" },
  status: { label: "What changed?", title: "Asking what changed", metric: "status_clean" },
  restore: { label: "Get it back", title: "Getting the newest version back", metric: "restore_latest" },
  memory: { label: "Memory", title: "Memory for the first save", metric: "memory_first" },
  extra: { label: "Space for an edit", title: "What one edit adds", metric: "space_extra" },
};

/** Whole charts that are not about one single number. */
export const CHART_TEXT = {
  headToHead: {
    what: "Dits against one other tool, in every number that goes into the five scores and in every test. To the right Dits did better, to the left the other tool did. The longer the bar, the bigger the difference.",
    life: "Look at the edits that sound like your own work. The others matter less to you, whoever wins them.",
    how: "Bars show how many times more the other one needed, on a scale where each step doubles. When the results of all runs overlap or nobody could notice the difference, we call it too close.",
  },
  scoreboard: {
    what: "Every tool and its five scores. Pick a column to sort by it.",
    life: "There is no overall winner here on purpose. Somebody with a full drive and somebody in a hurry should not choose the same tool.",
    how: "Each result is divided by the best one, then averaged with the geometric mean. In brackets are the best and the worst place a tool would get with other limits, with one test left out, or if chance had picked other runs. When the brackets of two tools overlap, their order may be chance.",
  },
  heat: {
    what: "Every tool against every test. The number is how much of the project was stored again after the edit. 0 is ideal, 100 is a second full copy. Small numbers here are what Dits is made for, so this has no part in the score.",
    life: "A row full of 100s means that every little edit costs you a whole copy of the project.",
    how: "What the second save added, divided by the size of the edited project. Compression can make it less than what really changed.",
  },
  heatTidied: {
    what: "Every tool against every test. The number is how much space both versions take together, after the tool's own clean-up. 100 is as much as one plain copy of the project, 200 as much as two.",
    life: "Some tools save quickly and squeeze later. This is what is left when they have done that, and what you really need to keep both versions.",
    how: "The size of the history after the clean-up command, divided by the size of the edited project. Tools without such a command are shown as they are.",
  },
  growth: {
    what: "One project, saved ten times. The line shows how the history piles up. The last point is the size after the tool's own clean-up.",
    life: "A flat line means you can save as often as you like. A steep one means you will have to delete old versions some day.",
    how: "Measured after each save, and once more after the clean-up command. Tools without one stay as they are. In the film project most saves are small edits, and once the whole film is exported again. The code project is ten releases of curl. Each series runs once, because sizes hardly vary.",
  },
  tradeoff: {
    what: "Each dot is a tool. Further left means less waiting, further down means less disk space. The best place is the lower left corner.",
    life: "Some tools buy small files with long waits, others the other way round. The question is what you have more of.",
    how: "All edits of the chosen kind of work added together. A tool that failed one of them is not shown, and named below the chart. The time for the clean-up is not in here. It has a chart of its own above.",
  },
  size: {
    what: "The same small edit in bigger and bigger files, from 1 MB to 256 MB. Either 4 kB are inserted in the middle, or 300 tiny corrections are spread over the whole file.",
    life: "If a line climbs steeply, today's short wait becomes a long one with tomorrow's bigger files.",
    how: "Each point was measured once, which is less certain than the edits above. The file is a piece cut out of a real film. An insertion is easy for tools that find parts which have moved. Duplicati cuts at fixed places and stores the second half again. Dits compares every byte only in files up to 64 MiB, so its last point is reached in another way.",
  },
  files: {
    what: "Projects with more and more small files, from 100 to 10,000. One file in a hundred is edited.",
    life: "Games, websites and code consist of thousands of small files. Some tools are fast with one big file and slow with many small ones.",
    how: "Small real files from a game and a code project. Each point was measured once, which is less certain than the edits above.",
  },
  damage: {
    what: "We flip a single bit in the tool's own storage, as an ageing disk does, and ask for the files back. One square is one try.",
    life: "Disks do go bad quietly. A good tool stops and tells you, so you can use another copy. The worst one hands you a broken film and says nothing.",
    how: "Each time in a fresh copy and in another place, with the same random numbers for every tool. Every file that comes back is compared byte by byte. After an error, some files may be missing or damaged, but you know it. Ten tries only show big differences: one or two cases mean nothing.",
  },
  power: {
    what: "Each square represents a forced shutdown of a disposable Linux filesystem. The computer stayed on.",
    life: "After an interrupted save, can you keep working and get the old versions back? A real outage also depends on hardware and power protection.",
    how: "The first ten interruptions are scheduled across a typical save. A fast save may finish first. Five more occur when the command returns. We restore every version, try saving again and check whether recovery needs repairs. All repairs happen on isolated copies.",
  },
  calculator: {
    what: "What a year of edits like the tested ones adds up to. It takes the average of the tests for your kind of work and multiplies it by the number of edits.",
    life: "This is what our tests add up to, not what your year will cost. Your files and your edits are different, and our projects are small.",
    how: "The first save plus every edit of the year, with every kind of work counting the same. The lighter part of a bar would go away with the tool's own clean-up. When a clean-up also shrinks the first version, two versions cannot tell what a year would come to, and we say so. This is an estimate, not a measurement.",
  },
} satisfies Record<string, Explanation>;

/** Dits' own test bench. No other tool is in these charts. */
export const ENGINE_TEXT = {
  parts: {
    what: "Dits splits files into pieces and uses a fingerprint to recognize pieces it already stores. Each bar shows how many bytes the operation processed per second.",
    life: "A fast fingerprint can still leave you waiting if writing the pieces to disk takes longer.",
    how: "We use 1 MiB blocks for hashing and 32 MiB of repeatable test data for splitting and adding. Only the final bar includes storing the file on disk.",
  },
  steps: {
    what: "These timings separate adding the data, recording a version and restoring the saved file. The last two bars measure different kinds of edits.",
    life: "A long video can take time to scan even when a tiny metadata edit barely increases the size of your history.",
    how: "The library ran the full add, commit and restore cycle three times. Each edit ran once. The timer excludes launching the command-line program.",
  },
  switches: {
    what: "The same 200-file project is restored with zero, one or all files changed.",
    life: "An editor switching between two similar revisions may only need to replace one file. A full change needs many more disk writes.",
    how: "Each bar is the average time for three checkouts of a local test project. Only the number of files needing replacement changes.",
  },
  checks: {
    what: "Dits can search an entire folder for edits or check a path identified by a file-change notification.",
    life: "A targeted check can help an editor refresh its file list quickly. If notifications are lost, Dits has to check the folder again.",
    how: "Each case was measured once with 1,000 test files. A notification is a hint supplied to the library. These timings exclude an editor or watcher.",
  },
  packs: {
    what: "The default writer syncs each piece separately. The experimental writer groups pieces in one file, then syncs the pack and its index separately.",
    life: "Grouping small writes can reduce storage overhead on Windows. The test measures the writer by itself. The default Dits workflow uses separate files.",
    how: "Median of three Windows NTFS runs per case, with 512 pieces of 64 KiB and 2,000 pieces of 8 KiB.",
  },
  preflight: {
    what: "Before any timed comparison starts, every tool saves three versions of two small sample folders (a mixed project and a text-only project, each including a file deletion) and must restore every version byte for byte.",
    life: "A tool that leaves deleted files behind or alters bytes on restore cannot be trusted for version control regardless of how fast it runs.",
    how: "Each of the 50 adapters ran in isolated Linux containers on the same two sample folders. Compatibility checks catch setup problems and product bugs and contribute no timing or rankings.",
  },
} satisfies Record<string, Explanation>;
