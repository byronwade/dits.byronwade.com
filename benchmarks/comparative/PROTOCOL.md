# The rules of the comparison

These rules decide how Dits is compared with other tools. They were written
before the official run. Every run stores a fingerprint of this file and of the
code, once when it measures and once when it adds up the results. So nobody can
change a rule afterwards without it showing.

We make Dits. So the rules are written to protect everybody else: the same
files, the same steps, the same computer and the same checks for every tool,
and every result is published, also when Dits loses.

## The questions

| Question | Score | What goes into it |
| --- | --- | --- |
| How much disk space does my history take? | Disk space | Size after the first save, after both saves, and after the tool's own clean-up |
| How long do I wait when I save? | Saving | First save, save after the edit |
| How long until an old version is back? | Getting back | Restoring the first version, restoring the latest version |
| How fast does it tell me what I changed? | Noticing changes | Asking when nothing changed, asking after the edit |
| How hard does my computer have to work? | Load | Processor time and memory of both saves |

There is no overall score and no overall winner. That would need a decision on
how many seconds one gigabyte is worth, and any answer favours somebody.

Two more questions are answered without a score, in the [safety test](#the-safety-test):
does a tool notice when its storage is damaged, and what is left after a power cut?

## Which tools take part

A tool is tested when it

- keeps versions of a whole folder of ordinary files on an ordinary disk,
- does the saving itself. A front end that starts another tested program is not
  tested a second time,
- has a normal release from the last two years, not one marked as alpha, beta or
  nightly, that anybody can download in exactly that version,
- runs on Linux without an account, licence key, server or window,
- may be compared under its own terms, and
- is really used: at least 100 stars on GitHub, or part of Debian 13, or, for
  products that are not on GitHub, customers it names.

A hundred stars is a low bar on purpose. It lets nearly every serious tool in and
keeps weekend projects out. The number for each tool, read on 29 December 2026,
is in [`harness/popularity.mjs`](harness/popularity.mjs).

These criteria guide selection. The comparison covers the tools whose commands
we could set up and check on this machine. The list is not exhaustive. If one is missing, please [tell us](https://github.com/byronwade/dits.byronwade.com/issues).
Tools that do not fulfil the rules are listed with the reason in
[`harness/not-tested.mjs`](harness/not-tested.mjs) and on the website. Some makers
say themselves that their tool is not finished. That is noted next to them.

**Dits itself does not fulfil these rules.** The ranked Dits is commit `52c8df5c`
of this repository, an alpha that is not released yet. It also has only 4 stars on
GitHub and is not part of Debian, so it would miss our own limit for being really
used. We test it anyway, because the comparison is about it, and every chart marks
it as unreleased. After our first trial runs we could have repaired what we saw,
and nobody else could. So nothing in `apps/cli` and `packages/dits-core` was
changed since then.

Version control and backup tools are ranked, and so are archive programs that can
hold several versions. These are shown as reference marks and take no place:

- **GNU tar.** Its stable release predates the cutoff. We include its incremental archives for context.
- **Folder copies.** What people do without any tool.
- **xdelta3, zstd patch and HDiffPatch.** They compare two known files and keep
  no history. They show how small an update could get.
- **Dits 0.1.7**, the version people can download today. One product should not
  take two places.
- **dvn, FVS2 and furl.** They work much like Dits, but hardly anybody uses them
  yet. They run as unranked references.

## How the tools are set up

Every tool runs with the settings its maker chose, and with the commands from
its own manual. Nobody is tuned, including Dits. There are only three reasons
for an exception: the tool would skip some of the files, it would do a
different job from the others, or it would wait for a person to answer.

| Tool | Exception | Reason |
| --- | --- | --- |
| Git LFS, git-annex, DVC, gat, Libra | Told which file types are large. All get the same list. DVC is given the folders that hold such files or, where source code lies next to them, the folders and files one level down | They have to be told. Everything else goes to plain Git, as their manuals say |
| Git LFS, rdiff-backup, zpaqfranz | Their check covers the whole history | By itself it checks only one version |
| git-annex | Restored files are turned into ordinary files | It gives read-only links otherwise |
| Jujutsu | Size limit for new files raised | It refuses files over 1 MiB otherwise |
| Breezy | Size limit and standard ignore list switched off | It skips files over 20 MB and names like `*.o` otherwise |
| Subversion | Told to add ignored names too | It skips names like `*.o` otherwise |
| Subversion | Told which files were deleted | It has to be told |
| Fossil | Told to include hidden files, and not to ask about binary files | It skips names that start with a dot, and asks a person before it saves binary files otherwise |
| BorgBackup | Encryption `repokey` | It asks for a choice, and this is the one in its quick start |
| BorgBackup | Told a fixed computer id | The test computer has no network card, from which Borg makes its id. Without one it takes its own left-over lock for somebody else's |
| restic, rustic, BorgBackup, Kopia, Vykar, Duplicacy, Duplicati | Their check reads everything that is stored | By itself it looks at less, some at a random sample, and would do a different job from the others. It also takes longer this way |
| Jujutsu, Breezy, Duplicacy | Their clean-up removes everything that is not needed at once | By itself it keeps such data for a while. It also makes them smaller this way |
| Kopia | Its clean-up is the full one | By itself it does a quick one |
| bup | Its clean-up is told `--unsafe` | It refuses otherwise. Its makers call this command dangerous and experimental |
| desync | Its clean-up is told not to ask | It waits for a person otherwise |
| rustic | Looks for changes by size and date | By itself its `diff` reads all your files in full, a different job from the others |
| Lore | Works without its server, looks at all files | It waits for a server otherwise, and only looks at files marked by hand |
| Git, git-annex, Git LFS, DVC, Jujutsu, Sapling, Mercurial, Fossil, Lore, Duplicacy, Dits | Restore with their "the saved version wins" option, where they have one | They refuse to replace files otherwise |
| v2 | Its default file exclusions are replaced by a rule for its own temporary files. Restore includes the required pre-restore save | It skips some project files and refuses to discard unsaved changes otherwise |
| Darcs | Include files on the ignore list and restore by cloning to the chosen revision | Otherwise files such as object files can be missed |
| Game of Trees | Import and check out the initial tree. Name deleted files and run immediate cleanup | Import alone does not create a working tree |
| HugeSCM, Libra | Force the selected version. HugeSCM also disables merging | The restore must replace the working copy |
| furl | Check stored content in depth and remove unused data immediately | The default check only looks for missing data |
| LayerFS | Import the first version, then use rsync to update the mounted workspace for each save | It needs a mounted workspace to commit changes. That work is timed |
| Kubo (IPFS) | Pin every snapshot offline, including hidden files, and verify both the blocks and pins | There is no network or daemon in this test |
| KitOps | Each tag stores one code layer containing the whole folder | The test has no model-specific manifest |
| GNU tar | Record an incremental archive after the first save | The default archive has no way to remember deletions |
| GNU xorriso | Use backup mode and check every session | Each saved folder needs its own restorable session |
| OSTree | Restored files are made as copies | They are the stored files themselves otherwise, and whoever edits one changes the saved version |
| dar | Told not to ask when it restores, or when it replaces a save that was cut off | It asks a person otherwise, and leaves out changed permissions when nobody answers |
| wimlib | Keeps the Linux file permissions | It drops them otherwise |
| wimlib | Told that a save follows the one before | Its manual asks for this when the same folder is backed up again. It reads all your files in full otherwise |
| SquashFS | Every version goes into a folder of its own in the archive | It mixes the files of all versions otherwise |
| All | No update checks, no usage reports, no progress bars, a made-up user name | The test runs without a network |
| All | Settings, caches and temporary files go into the folder of the test | It is deleted afterwards, so that no test helps the next one |
| xdelta3, zstd patch, HDiffPatch | Strong compression: the highest level, for zstd level 19 | They are there to show how small an update could get. Level 22 of zstd needed 19 minutes for one test and saved 1 percent |

The list of large types contains tables (`csv`), because Git LFS names data sets
among the files it is made for, and the first example in DVC's manual is a text
file with data.

Kopia, rustic, Vykar and Plakar keep data that is not needed any more for some hours
or days, in case something else is still using it. Their manuals describe no way around
that, or advise against it, so it stays. In these tests nothing waits there, because
no version is ever deleted.

There was no second round with equalised settings, such as the same compression
or the same number of threads for all. The results answer "what do I get when I
install this tool?" They do not answer "whose method is best?" Compression,
encryption and the size of the pieces differ from tool to tool, so they are
shown next to the results.

Dits' experimental commands for single video frames are not part of the test.
They do not promise to give back the exact original file. But one experimental
part of Dits is always on, so it is measured: an edited file is stored as the
difference from the version before. That is where its small second saves come
from. Dits also knows MP4 and MOV files and keeps their index apart from the
footage, which helps it in the film tests.

## What is saved

Sixteen tests in seven kinds of work. Each is a real thing people do, made from
real films, photos, sounds, games, code and data with open licences, and edited
with ordinary programs. [`corpus/SOURCES.md`](corpus/SOURCES.md) lists where
everything comes from, and [`corpus/scenarios.mjs`](corpus/scenarios.mjs) how
each edit is made.

Nobody chooses tests without a bias, and we make one of the tools. So before any
tool was measured on them, we let eight AI reviewers attack our choice, our rules
and our code, each on the side of the other tools. They found the tests too kind
to tools that reuse parts of files, Dits included. We changed them:

- a 3D scene is also tested with the compression that Blender 5 switches on by
  itself, which hides what stayed the same,
- a film is exported again after a real correction,
- the film with an end card keeps its index at the end of the file, as most
  programs write it,
- the recording has the 16 bits of its original, not 24 that contain nothing new,
- a big table is saved as text, and the database grew past 64 MB, up to where
  Dits looks at every byte, and
- the series below got a code project and a second kind of edit.

For two of the tests, a new title in a film and exporting it again, an older
comparison of ours had already shown how Dits, restic, BorgBackup and xdelta3 do.
Some tests are there because Dits cannot shine in them. Exporting a film in
another quality leaves almost nothing to reuse, and the code project is what Git
was made for. For the next AI checkpoint, Dits tries a special method for files
that change a little everywhere. The result shows whether it helps.

More series show how the results change. They have no influence on the scores.

- **Growth.** A film project and a code project, each saved ten times and then
  cleaned up.
- **File size.** One file of 1, 4, 16, 64 and 256 MB, with two kinds of edits.
  First 4 kB are inserted in the middle. That is an easy edit for tools that find
  parts which have moved. Duplicati cuts at fixed places and has to store the
  second half again. Then 300 small corrections are spread over the file. The file
  is a piece cut out of a real film, not a film that plays.
- **Number of files.** 100, 1,000 and 10,000 small files. At 10,000 some files
  appear twice with a small difference.

## One measurement

Every tool goes through exactly the same steps, from an empty folder:

1. Create a new, empty history.
2. Put the first version of the project into the folder and wait a second.
3. **Save.** Note the disk space.
4. **Ask what changed**, three times. The answer must be "nothing".
5. Put the second version in its place. Only files that differ are touched.
6. **Save** again. Note the disk space.
7. Put the files that differ back to the first version and wait a second.
8. **Ask what changed.** The answer must not be "nothing".
9. **Restore the first version**, then **the second one**, each into an empty
   folder. Every file is compared with the original by its SHA-256 checksum.
10. **Check** the whole history with the tool's own check command.
11. **Clean up** with the tool's own clean-up command. Note the disk space.
12. Restore the first version once more. If that does not work, the clean-up
    counts as failed. This is left out when step 9 already had to be stopped at the
    time limit for the same version.

Steps 10 to 12 are done in the first round only. No score needs their time, and
the size hardly varies.

Only the words in bold are timed, and only the tool's own commands. Copying the
test files, comparing checksums and everything else happens off the clock.

Step 8 comes after the second save for a reason. In some tools, such as Jujutsu
and DVC, the question already does part of the work of the next save. Asked
before, it would make their second save look faster than it is.

Before the check and before every restore, the ext4 test filesystem is
unmounted and mounted again to clear its page cache. This is a simulated cold
read. The host, virtual disk and physical drive may still cache data. Before a save the
files are still in memory, as they are when you have just finished working on
them. Programs are loaded once before the clock starts, so no tool pays for
starting cold.

Every version has a date of its own in the past, with a fraction of a second, as
files from real programs have. This helps Dits. It takes whole seconds as the sign
of a disk with a coarse clock, and then reads files again to be sure.

A tool without a check, a clean-up or a "what did I change?" command is shown as
"not supported" there. That is not a failure. The size of a tool without a
clean-up command counts as it is. That includes Dits, whose maintenance command
only prints a report so far. "What did I change?" is supported when the tool has a
command of its own that compares the folder with the last save. A trial run that
lists the changes counts too.

## What the clock counts

**Time** is the time until the command returns, plus the time until its
background helpers have finished, plus the time until everything is safely on
the disk. Some tools come back before the data is safe. Without the last two
parts, a tool would look fast by being careless. When a save takes two commands,
the disk is flushed once, after the last one. The website shows the waiting time
by itself too.

A helper that is still there but does nothing does not count. The clock stops at
the last moment it used the processor or the disk. After half a second without
work it is stopped. After questions that only the harness asks, such as "what is
the last version called?", helpers are stopped after half a second in any case,
so that nobody's leftover work falls into the next measurement.

**Processor time** is the work of all processors together, for the command and
everything it starts. **Memory** is the most that all its processes had in use at
the same moment, looked at every 2 milliseconds, helpers included. Memory in which
Linux keeps files for later does not count, because it is given back when anybody
needs it.

**Disk space** is what the files really take up on the disk, not the sum of their
lengths. A tool's own cache is not part of its history and is listed separately.
A cache is what can be deleted without losing a version. The second copy of your
files that Subversion keeps in the project folder is one, too. What a save writes
in total is read from the disk's own counter.

One small program ([`rig/measure.c`](rig/measure.c)) measures all tools. It
reads these numbers from the Linux kernel, never from what a tool says about
itself. A command that takes longer than five minutes, its helpers included, is
stopped.

## Order and repeats

Every ranked tool does every test three times, once in each round. A round takes
the tests in a new random order, and the tools in a new random order within each
test, both from a fixed starting number. All tools do a test directly one after
the other, so slowdowns are less likely to favor one particular tool. Nothing ever runs
at the same time as something else that is measured. The website shows the middle
result (the median) and the whole range from fastest to slowest. Nothing is thrown
away as an outlier.

Some things are done once, at the end of the first round or as part of it: growth and
the two series for file size and number of files, the check and the clean-up, and all
reference marks. One run is less certain than three. The website says so where it
shows one. The patch tools take no part in growth and in the series.

A tool that was stopped by the time limit twice in the same test is not asked again
there.

Results are added up after every finished test. A test counts from the moment every
tool that takes part has done it, so nobody is compared with somebody who has done
less.

Before and after every measurement a fixed little job shows whether the computer
is busy with something else. A measurement counts as disturbed when

- that job took over 1.25 times as long as on a quiet computer,
- its small writes to the disk took over twice as long as on a quiet computer, or
- other programs used more than a quarter of the processors being measured,
  counted over the whole test.

At the end of each round the most disturbed measurements are done once more, at most
a tenth of the round. Without that limit, a computer that is always busy would repeat
everything. The first quiet attempt of a round counts. When there was none, the
quietest one does. That depends only on these signs and never on how a tool did. All
attempts stay in the raw data.

"Quiet" is the fastest tenth of the same run. A computer that is busy all the time
does not show that way. So the results also say how long the little job usually
took, compared with its fastest moment.

## When something goes wrong

A test counts as failed when a command ends with an error, takes too long, runs
out of memory, gives a wrong answer to "what changed?" or restores a file that
differs by a single byte. A single failure is enough, also in an attempt that was
repeated because the computer was busy. A failure is shown as such, with the
reason, and never as an empty space.

A mistake in our own harness is written down and counted too. Such an attempt says
nothing about the tool, so it is left out and repeated. If a tool fails because we
used it wrongly, we fix that, note it under [changes](#changes-to-these-rules), and
run all tools again for that test. To find such mistakes, we look at every failure of
another tool by hand before we publish it.

## The scores

For every number, each tool gets "how many times the best ranked tool". Then the
scores are averaged with the geometric mean, the correct one for such ratios:
first over the numbers in one test, then over the tests of one kind of work,
then over the kinds of work. So six film tests do not count more than one code
test.

**100 means best in every single test, or less than half a percent behind. 50
means twice the best on average.**

- Differences nobody can feel do not decide a score. 50 milliseconds, 100 kB of
  disk space and 10 MB of memory are added to both sides before dividing.
- When one number of a test failed, the whole test counts as failed for that
  question. It then counts like the worst result of anybody in that test, and as at
  least ten times the best. A tool that was stopped after five minutes counts with
  at least those five minutes.
- A failed restore also disqualifies the storage, save time and resource
  readings for that tool and edit. A tool must not win by leaving files out.
  These entries use the same failure penalty. Their measured values remain
  in the download under `before_restore_check` and in the raw log.
- No single number counts as more than a hundred times the best.
- A tool gets no score for something it does not offer.

Disk space is judged by three sizes that you really see. What the second save adds
is not part of the score, but shown next to it. It differs a hundred times more
from tool to tool than the sizes do, so it would decide the score nearly alone,
and small second saves are what Dits is made for.

The four limits above are our choice, and other people would choose differently.
Chance plays a part as well. So every place comes with a range. It shows where the
tool would land

- with a fifth, double or ten times the first limit, with five or twenty times
  instead of ten, and with any one test left out, and
- when the three rounds are drawn again at random, two hundred times, anew for each
  test and the same ones for every tool in it. The middle 95 percent of these places
  count.

When the ranges of two tools overlap, their order may be chance.

## Too close to call

Two results are called "too close to call" when one of these is true:

- their ranges overlap,
- the larger median is less than 1.05 times the smaller one, or
- they differ by less than 50 milliseconds, 100 kB of disk space or 10 MB of
  memory, which nobody can feel.

The website then names no winner. The numbers are still shown.

With three runs, the range from fastest to slowest contains the true median in about
three of four cases. So one bar next to another is a hint, not a proof. The scores
join many tests and are firmer.

## The safety test

This test asks two things no speed chart shows. The random numbers behind it are
the same for every tool. Patch tools do not take part. Here the tools run without
their quiet options, so that no warning is lost. Nothing is timed here, so the tools
are shared out among three containers that run side by side.

Every try starts from a copy of the whole disk. Copying only the tool's files would
help some tools. Copies have other internal numbers and dates, and a tool that
remembers those would read everything again. After a real power cut nothing of that
changes.

**Damage.** After two saves, a single bit in the tool's own storage is flipped, as
on an ageing disk. That is done ten times, each time in a fresh copy and in
another place. Then both versions are restored, and each case ends in one of
four ways:

- **Exact.** Every file is unharmed. The damage hit something that did not matter.
- **Refused.** The tool ends with an error. What it wrote until then may be missing
  files or have damaged ones.
- **Warned.** A file is damaged or missing. The tool prints a warning that it does not
  print when all is well, but it ends as if nothing had happened.
- **Wrong.** A file is damaged or missing, and the tool does not say a word.

We also run the tool's own check on the same damage. It counts as noticed or
missed only where the damage did harm.

**Simulated interruption.** During the second save, the harness forces
the disposable ext4 filesystem to shut down without flushing its journal.
The host and drive stay powered. This tests filesystem recovery only. That is done at ten moments spread over the
time the save takes, and five times at the very moment the tool says it is done.
Then the disk is connected again, and we look for the least it takes to go on. That
means: the next save works, and after it every version comes back exact.

- **Kept.** It takes nothing. The new version is there.
- **Save again.** The new version has to be saved once more.
- **Repair.** It takes a repair from the tool's own manual or from its public issue
  list, step by step, until it helps. For tools that keep a Git store, that includes
  the advice in Git's manual. When none of it helps, or there is none, every tool gets
  the same last try: we delete the files in its storage that the power cut left empty
  or full of zeros. Kopia's manual says to do that, and a careful person would try it
  with any tool.
- **Stuck.** None of that helps. The older version is fine.
- **Lost.** None of that helps, and the older version is damaged too.

Before we call a tool stuck or lost, we look at the case by hand and look up every
repair that its manual and its issue list describe. We use no other tricks of our own,
for any tool, including Dits.

A scheduled interruption can fall after a faster-than-usual save. The raw
cases record whether the program had already reported success, and the
summary counts these cases separately in `during_already_done`.

Ten tries only show big differences. A tool that does well in all ten may still fail
in one case out of four, and a difference of one or two cases means nothing.

## What this comparison cannot tell you

- **It is one computer.** Linux, inside a virtual machine on Windows. Other
  processors, drives and file systems give other numbers, and Windows and macOS
  handle many small files and writes to the disk differently.
- **It is a shared host.** Other programs can affect different commands by
  different amounts. The background probes measure variation within this run.
  They cannot estimate what each tool would have done on an idle machine.
- **The projects are small.** 13 to 198 MB, and files of up to 256 MB. Nobody
  should draw a line from here to 10 TB. Dits, for example, compares every byte only
  in files of up to 64 MiB, and stores files from 512 MiB on in another way, which
  this test does not cover.
- **Everything stays on one disk.** Git LFS, Lore, DVC, Oxen and Subversion are made
  for teams that share a server. Uploading, downloading and working together are not tested.
- **It measures defaults.** Many tools get faster or smaller with other settings.
- **It says nothing about features.** Branches, file locking, a good window and
  helpful people can matter more than a second.
- **We may have made mistakes.** If we set up your tool wrongly, please
  [tell us](https://github.com/byronwade/dits.byronwade.com/issues). We will fix it and run
  the test again.

## Changes to these rules

None since the official run started.

Before it there were trial runs. They showed which tools we had set up wrongly, and
that five rounds and twenty tries would keep the computer busy for days. So there are
three rounds and ten tries. No number from a trial run is published.
