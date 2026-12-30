// Makes the test files from the downloaded sources. Runs inside the rig image,
// so everyone gets the same ffmpeg, ImageMagick and sqlite3.
//
//   node corpus/build.mjs <raw dir> <corpus dir> [scenario ids...]
import fs from "node:fs";
import path from "node:path";
import { listFiles, recipe, removeTree, sha256 } from "../harness/files.mjs";
import { changedParts, readVersion } from "./changed.mjs";
import { ALL } from "./scenarios.mjs";

const [raw, corpus, ...only] = process.argv.slice(2);
if (!raw || !corpus) throw new Error("usage: build.mjs <raw dir> <corpus dir> [scenario ids...]");

const work = path.join(corpus, ".work");
fs.mkdirSync(work, { recursive: true });

for (const scenario of ALL) {
  if (only.length && !only.includes(scenario.id)) continue;
  const dir = path.join(corpus, scenario.id);
  const file = path.join(dir, "manifest.json");
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, "utf8")).recipe === recipe()) {
    console.log(`${scenario.id}: already there`);
    continue;
  }
  const started = Date.now();
  removeTree(dir);
  fs.mkdirSync(dir, { recursive: true });
  scenario.build({ raw, work, dir });
  const manifest = describe(scenario, dir);
  fs.writeFileSync(file, JSON.stringify(manifest));
  const mb = (n) => (n / 1e6).toFixed(1);
  console.log(`${scenario.id}: ${manifest.versions.length} versions, ${manifest.versions[0].files.length} files, ` +
    `${mb(manifest.versions[0].bytes)} MB -> ${mb(manifest.versions.at(-1).bytes)} MB, ` +
    `really new ${manifest.versions.slice(1).map((v) => mb(v.change.new_bytes)).join(" + ")} MB, ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
removeTree(work);

function describe(scenario, dir) {
  const names = fs.readdirSync(dir).filter((name) => /^v\d+$/.test(name)).sort((a, b) => a.slice(1) - b.slice(1));
  const versions = names.map((name) => {
    const root = path.join(dir, name);
    const files = listFiles(root).map((rel) => {
      const file = path.join(root, rel);
      const stat = fs.lstatSync(file);
      if (!stat.isFile()) throw new Error(`${scenario.id}/${name}/${rel} is not a plain file`);
      return { path: rel, bytes: stat.size, sha256: sha256(file), executable: (stat.mode & 0o111) !== 0 };
    });
    return { dir: name, bytes: files.reduce((sum, f) => sum + f.bytes, 0), files };
  });
  versions.forEach((version, i) => {
    if (i === 0) return;
    const before = new Map(versions[i - 1].files.map((f) => [f.path, f]));
    const now = new Set(version.files.map((f) => f.path));
    for (const file of version.files) {
      // Unchanged files take no extra room in the corpus.
      if (before.get(file.path)?.sha256 !== file.sha256) continue;
      const target = path.join(dir, version.dir, file.path);
      fs.rmSync(target);
      fs.linkSync(path.join(dir, versions[i - 1].dir, file.path), target);
    }
    version.change = {
      ...changedParts(readVersion(path.join(dir, versions[i - 1].dir), versions[i - 1]), readVersion(path.join(dir, version.dir), version)),
      files_added: version.files.filter((f) => !before.has(f.path)).length,
      files_removed: [...before.keys()].filter((rel) => !now.has(rel)).length,
      files_changed: version.files.filter((f) => before.has(f.path) && before.get(f.path).sha256 !== f.sha256).length,
    };
  });
  return { id: scenario.id, recipe: recipe(), versions };
}
