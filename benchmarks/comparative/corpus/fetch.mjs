// Downloads the original files and refuses anything that is not exactly the
// file this benchmark was written with.
//
//   node corpus/fetch.mjs <folder>
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { sha256 } from "../harness/files.mjs";

const folder = process.argv[2];
if (!folder) throw new Error("usage: fetch.mjs <folder>");

const queue = fs.readFileSync(path.join(import.meta.dirname, "sources.txt"), "utf8").split("\n")
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => line.split(" "))
  .map(([sum, bytes, name, url]) => ({ sum, bytes: Number(bytes), name, url, target: path.join(folder, name) }));

const intact = ({ target, bytes, sum }) => fs.existsSync(target) && fs.statSync(target).size === bytes && sha256(target) === sum;

async function get(source) {
  if (intact(source)) return `have ${source.name}`;
  fs.mkdirSync(path.dirname(source.target), { recursive: true });
  const part = `${source.target}.part`;
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`${source.url}: ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(part));
  if (!intact({ ...source, target: part })) throw new Error(`${source.name} is not the expected file`);
  fs.renameSync(part, source.target);
  return `got ${source.name}`;
}

let failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let source; (source = queue.shift()); ) {
    try {
      console.log(await get(source));
    } catch (error) {
      failed++;
      console.error(`FAILED ${error.message}`);
    }
  }
}));
process.exitCode = failed ? 1 : 0;
