# How Dits compares with other tools

These tests compare Dits with version control, backup and archive programs on
the same computer and files. The [eligibility rules and exclusions](PROTOCOL.md#which-tools-take-part)
explain which tools we could test. [The dashboard](https://dits.byronwade.com/benchmarks)
shows results for each workload, including losses and failed restores.

We make Dits, so nobody has to believe us. The rules are in
[PROTOCOL.md](PROTOCOL.md), every number can be downloaded, and one command repeats
the whole comparison.

## Restore checks before timing

The [December 29 setup log](archive/2026-12-29-adapter-checks.json) records
the two tiny test folders, versions and errors. Dits 0.1.7 reported success
on the last checkout while leaving a deleted file in both folders. The
development build passed both checks. The first LayerFS attempt lacked
the separate Linux mount bundle and passed after it was installed. These
checks catch setup problems and do not contribute to performance scores.

## What it measures

Five questions get a score: how much disk space the history takes, how long saving
takes, how long it takes to get an old version back, how fast a tool notices what
changed, and how hard the computer has to work. Two more are answered without a
score: does a tool notice damaged storage, and what is left after a power cut?

The files are real films, photos, sounds, 3D scenes, games, code and data, each saved
before and after an edit that people really make. [corpus/SOURCES.md](corpus/SOURCES.md)
says where they come from.

A saved version counts with the disk space it really takes up. A tool's own cache is
listed separately. The space the second save adds is shown as it is, also when it is
negative or larger than the file.

## Run it

You need Git, Node 24, Docker, about 40 GB of space for Docker, and a computer
with as little other activity as possible. Allow at least a day. The exact time
depends on the machine and the tools. For a repeat of the Windows run use the
following source revision with the harness in this checkout.

```bash
npm run bench:comparative -- build prove --revision 52c8df5cc7451a5fc9b47c38069bc5cf6769e616
```

Inspect the restore checks before timing. A nonzero exit can indicate a broken
adapter or a genuine product failure. In our checks the published Dits 0.1.7
left a deleted file behind on both small projects. Keep this release in the
comparison and count incorrect restores as failures. Investigate any new
failure before continuing.

```bash
npm run bench:comparative -- measure safety publish --revision 52c8df5cc7451a5fc9b47c38069bc5cf6769e616 --drive "Your drive model"
```

The default revision is HEAD. Keep the same revision, run name and drive
description when resuming. The terminal shows progress as each measurement
finishes. The local `runs/<name>/status.json` and `latest.json` are private
work in progress. Only `publish` copies a complete, audited report to the
website directory. Deploying that copy is a separate release decision.

To try something out:

| Command | What it does |
| --- | --- |
| `npm run bench:comparative -- build` | Makes only the programs and the test files |
| `npm run bench:comparative -- prove --tools restic,borg` | Shows whether these tools work here. Nothing is timed |
| `npm run bench:comparative -- measure --name trial --rounds 1 --tools dits,git --tests code-release` | Measures only this. It cannot be published |
| `npm run bench:comparative:test` | Tests the rules themselves, without Docker |
| `node benchmarks/comparative/test/verify-archive.mjs` | Rebuilds the full published report from the compressed command logs and checks the website copy, without Docker |

The container runs with `--privileged`, because it makes a disk of its own and cuts its
power. It has no network while the tools run. For an isolated run using the revision above, check volume ownership and confirm all jobs have stopped before removing any of these temporary disks:

```bash
docker volume rm dits-bench-src dits-bench-corpus dits-bench-52c8df5c-prove dits-bench-52c8df5c-measure dits-bench-52c8df5c-safety-{1,2,3}
```

## What you get

- `latest.json` holds every published number, with all single runs. The website shows
  this file.
- `results/` holds the raw data of each published test: every command with its time,
  memory and disk use, every repeat, every damaged and every interrupted save.
- `archive/` holds the results of the earlier comparison, unchanged.

## Correct us

If we use your tool wrongly, please [tell us](https://github.com/byronwade/dits.byronwade.com/issues)
or change it yourself. Each tool has one entry in `harness/tools/`, for example in
[`backup.mjs`](harness/tools/backup.mjs). It says which commands to run and cannot say
anything about results. A test makes sure of that.

To add a tool, put its download and checksum into `rig/downloads.txt` and `rig/Dockerfile`,
write its entry, add it to `harness/tools/index.mjs` and `harness/popularity.mjs`, and
run the step `prove`.

## Where things are

| Place | What it is |
| --- | --- |
| [`PROTOCOL.md`](PROTOCOL.md) | The rules, written before the official run |
| [`corpus/scenarios.mjs`](corpus/scenarios.mjs) | How each test file and each edit is made |
| [`rig/Dockerfile`](rig/Dockerfile) | The container with all tools in fixed versions |
| [`rig/measure.c`](rig/measure.c) | The stopwatch |
| [`harness/cell.mjs`](harness/cell.mjs) | The steps every tool goes through |
| [`harness/summarize.mjs`](harness/summarize.mjs) | From raw data to scores and ranges |
| [`harness/safety.mjs`](harness/safety.mjs) | Damaged storage and power cuts |
| [`test/fairness.test.mjs`](test/fairness.test.mjs) | What the rules promise, as tests |
| `media/photo.png` | Not used here. The [research programme](../../research/README.md) needs it in this place |

The speed of single parts of Dits, such as its checksums, is a different benchmark. See
[benchmarks/README.md](../README.md).

## Why there is a new comparison

The earlier one, last run in December 2026, was biased, mostly in favour of Dits. Please
do not quote it. These are its faults:

- Four of its seven tests were run by Dits alone. In the other three, one left out Git
  LFS, and one had restic as the only rival.
- Those four used trial commands of Dits that do not promise to give the exact original
  back. Two of the four results came from Dits' own report.
- For cutting a film and editing a photo it claimed 0 new bytes. The small file that
  describes the edit was not counted.
- When a tool needed more space than the new file itself, it showed "0 percent saved".
  That hid losses, most often those of Dits.
- Everything was timed once, always in the same order. Copying the file counted for Dits
  and Git LFS, but not for the others.
- xdelta3 ran at its highest level and the others at their defaults, and it did not say
  so. It also did not say which tools compress or encrypt.
- It had columns for memory and restoring, and they were always empty. Nobody checked
  whether any tool gives back the right files.
- "Bytes sent" was a copy of "bytes stored". Nothing was sent.
- Instead of versions, it recorded only the names of the tools.
- All films were moving test patterns made by a computer.
- Our automatic check called a run faulty when Dits saved less than expected.

Its last results are in the `archive` folder, from [June 2026](archive/2026-06-03-apple-m2-pro.json)
and [December 2026](archive/2026-12-27-windows.json). Its code is in the history of this
repository, at commit `52c8df5c`.
