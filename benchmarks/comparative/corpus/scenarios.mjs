// The tests. Each one is something people really do, made from real files with
// open licences (see SOURCES.md). The words here are shown on the website.
//
// They were chosen before any tool was measured on them, and on purpose include
// work where splitting files into pieces cannot help at all. PROTOCOL.md says
// what an older comparison had already shown, and what reviewers made us change.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import { seededRandom, shuffled } from "../harness/stats.mjs";

export const CATEGORIES = {
  video: "Video",
  images: "Photos and design",
  audio: "Sound",
  scenes: "3D scenes",
  games: "Games",
  code: "Code",
  data: "Data and AI",
};

const run = (command, ...args) => execFileSync(command, args.map(String), { stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 30 });
const ffmpeg = (...args) => run("ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-fflags", "+bitexact", ...args);
const magick = (...args) => run("convert", ...args);

/** Path of a file in version n, with its folder created. */
const at = (dir, n, ...rel) => {
  const file = path.join(dir, `v${n}`, ...rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
};
const copyVersion = (dir, from, to) => fs.cpSync(path.join(dir, `v${from}`), path.join(dir, `v${to}`), { recursive: true });

const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
const TITLE = ["-map_metadata", -1, "-metadata", "title=Tears of Steel"];
/** Puts the title and the list of pictures at the start, as for films on the web. ffmpeg and most other programs write them at the end. */
const FOR_THE_WEB = ["-movflags", "+faststart"];

/** Two minutes of "Tears of Steel". The picture is copied as it is, the sound is compressed anew. */
function film(raw, work) {
  const file = path.join(work, "film.mp4");
  if (!fs.existsSync(file)) {
    ffmpeg("-ss", 60, "-t", 120, "-i", path.join(raw, "tears-of-steel-720p.mov"), "-map", "0:v:0", "-map", "0:a:0",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-flags:a", "+bitexact", ...TITLE, file);
  }
  return file;
}
/** Writes the same picture and sound into a new file, without compressing anything again. */
const rewrap = (from, to, ...extra) => ffmpeg("-i", from, "-map", 0, "-c", "copy", ...TITLE, ...extra, to);
/** Exports again: every frame is compressed anew. The sound is copied. */
const encode = (from, to, ...settings) =>
  ffmpeg("-i", from, "-map", 0, "-c:v", "libx264", "-threads", 4, "-flags:v", "+bitexact", "-c:a", "copy", ...TITLE, ...settings, to);
const OTHER_QUALITY = ["-b:v", "4M"];

/** A NASA photo, cut to the size of the poster. */
function posterBase(raw, work) {
  const file = path.join(work, "poster-base.miff");
  if (!fs.existsSync(file)) {
    const photo = path.join(raw, "../photos", fs.readdirSync(path.join(raw, "../photos")).sort()[0]);
    magick(photo, "-resize", "3600x2400^", "-gravity", "center", "-extent", "3600x2400", "-strip", "-depth", 8, "-colorspace", "sRGB", file);
  }
  return file;
}
/** A layered poster in Photoshop's format: the photo, a glow made from the untouched photo, and the title. */
function savePoster(photo, untouched, out) {
  const title = ["(", "-size", "3600x2400", "xc:none", "-gravity", "south", "-font", FONT, "-pointsize", 220, "-fill", "white", "-annotate", "+0+260", "NIGHT SHIFT", ")"];
  const glow = ["(", untouched, "-resize", "25%", "-modulate", "130,140,100", "-resize", "400%", "-alpha", "set", "-channel", "A", "-evaluate", "set", "35%", "+channel", ")"];
  const flat = `${out}.flat.miff`;
  magick(photo, ...glow, "-composite", ...title, "-composite", flat);
  // The first image is the flattened preview that Photoshop also stores.
  magick(flat, photo, ...glow, ...title, "-depth", 8, "-compress", "RLE", out);
  fs.rmSync(flat);
}
/** Clone a patch of sky over a blemish. */
const heal = (from, to, x, y, w = 420, h = 320) =>
  magick(from, "(", "+clone", "-crop", `${w}x${h}+${x - 520}+${y + 90}`, "+repage", ")", "-gravity", "northwest", "-geometry", `+${x}+${y}`, "-composite", to);

const WAV = ["-f", "s16le", "-ar", 48000, "-ac", 2];
const second = 48000 * 2 * 2;
/** Seven minutes of uncompressed stereo, in the 16 bits that the original has. */
function soundtrack(raw, work) {
  const file = path.join(work, "sound.pcm");
  if (!fs.existsSync(file)) {
    ffmpeg("-ss", 60, "-t", 420, "-i", path.join(raw, "sintel-soundtrack.flac"), "-map", "0:a:0", "-ac", 2, "-ar", 48000, "-f", "s16le", file);
  }
  return fs.readFileSync(file);
}
function saveWav(work, pcm, out) {
  const file = path.join(work, "take.pcm");
  fs.writeFileSync(file, pcm);
  ffmpeg(...WAV, "-i", file, "-c", "copy", "-map_metadata", -1, out);
  fs.rmSync(file);
}

/** The two variants of a shot from "Sprite Fright", as Blender Studio published them. */
function scene(raw, work, take) {
  const name = `030_0020_A.anim.${take}.blend`;
  const file = path.join(work, name);
  if (!fs.existsSync(file)) run("unzip", "-oqj", path.join(raw, "sprite-fright-030-0020.zip"), `*${name}`, "-d", work);
  return file;
}
/**
 * Compresses a Blender file as Blender 5.0 does when it saves: zstd level 3, in
 * pieces of up to 2 MB, with a list of the pieces at the end (mywrite() and
 * ZstdWriteWrap in its writefile.cc).
 */
function compressLikeBlender5(from, to) {
  const data = fs.readFileSync(from);
  if (data.toString("latin1", 0, 9) !== "BLENDER-v") throw new Error(`${from} is not the kind of Blender file this code knows`);
  const [buffer, chunk] = [2 << 20, 1 << 20];
  const out = [];
  const sizes = [];
  const emit = (piece) => {
    const packed = zlib.zstdCompressSync(piece, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 3 } });
    out.push(packed);
    sizes.push([packed.length, piece.length]);
  };
  let [start, end] = [0, 0];
  const flush = () => {
    if (end > start) emit(data.subarray(start, end));
    start = end;
  };
  const write = (length) => {
    if (length > chunk) {
      flush();
      for (const stop = end + length; end < stop; start = end) emit(data.subarray(start, (end = Math.min(stop, end + chunk))));
      return;
    }
    if (length + end - start > buffer - 1) flush();
    end += length;
  };
  // 12 bytes of file header, then blocks: a 24-byte head whose second number is the length of what follows.
  write(12);
  while (end < data.length) {
    const length = data.readUInt32LE(end + 4);
    write(24);
    if (length) write(length);
  }
  flush();
  const list = Buffer.alloc(8 + sizes.length * 8 + 9);
  list.writeUInt32LE(0x184d2a5e, 0);
  list.writeUInt32LE(list.length - 8, 4);
  sizes.flat().forEach((n, i) => list.writeUInt32LE(n, 8 + i * 4));
  list.writeUInt32LE(sizes.length, list.length - 9);
  list.writeUInt32LE(0x8f92eab1, list.length - 4);
  fs.writeFileSync(to, Buffer.concat([...out, list]));
}

/** Settings files that tell version control what to skip would steer the tools, so they are left out. */
const CONTROL_FILES = [".gitignore", ".gitattributes", ".gitmodules", ".hgignore", ".dvcignore", ".ditsignore", ".p4ignore", ".github"];
function unpackRelease(archive, dir) {
  fs.mkdirSync(dir, { recursive: true });
  run("tar", "-xzf", archive, "-C", dir, "--strip-components=1", ...CONTROL_FILES.map((name) => `--exclude=${name}`));
}

/** The lists of places in geonamescache: all with more than 500, 1,000, 5,000 and 15,000 people. */
const places = (raw, over) =>
  Object.values(JSON.parse(run("unzip", "-p", path.join(raw, "geonamescache-3.0.2.whl"), `geonamescache/data/cities${over}.json`).toString("utf8")))
    .sort((a, b) => a.geonameid - b.geonameid);
/** 500 rows that are not there yet, and 300 of the others that will be corrected. */
function edits(rows) {
  const random = seededRandom(7);
  const added = new Set(shuffled(rows, random).slice(0, 500));
  const kept = rows.filter((row) => !added.has(row));
  return { kept, corrected: new Set(shuffled(kept, random).slice(0, 300)), added: rows.filter((row) => added.has(row)) };
}
const columns = (c, population = c.population) =>
  [c.geonameid, c.name, c.latitude, c.longitude, c.countrycode, population, c.timezone, c.admin1code, (c.alternatenames ?? []).join(",")];

export const SCENARIOS = [
  {
    id: "video-title",
    category: "video",
    title: "Change the title inside a film",
    story: "You correct the title inside a finished film file. The file keeps its name, and not a single frame changes.",
    lesson: "In films made for the web the title sits at the start of the file, so everything after it moves by a few bytes. Tools that cut files at fixed places, or keep every changed file whole, have to store the film again.",
    build({ raw, work, dir }) {
      rewrap(film(raw, work), at(dir, 1, "film", "film.mp4"), ...FOR_THE_WEB);
      rewrap(film(raw, work), at(dir, 2, "film", "film.mp4"), "-metadata", "title=Tears of Steel (festival cut, final version)", ...FOR_THE_WEB);
    },
  },
  {
    id: "video-trim",
    category: "video",
    title: "Cut the first seconds",
    story: "You cut a few seconds off the beginning of a film, with a program that does not export it again, such as LosslessCut.",
    lesson: "The remaining footage is identical, but it starts somewhere else in the file.",
    build({ raw, work, dir }) {
      rewrap(film(raw, work), at(dir, 1, "film", "film.mp4"), ...FOR_THE_WEB);
      ffmpeg("-ss", 6, "-i", film(raw, work), "-map", 0, "-c", "copy", ...TITLE, ...FOR_THE_WEB, at(dir, 2, "film", "film.mp4"));
    },
  },
  {
    id: "video-append",
    category: "video",
    title: "Add an end card",
    story: "You attach six more seconds to the end of a film, again without exporting it anew.",
    lesson: "Only the end is new, and the list inside the file that tells a player where each picture is. Here that list is at the end, as many programs write it.",
    build({ raw, work, dir }) {
      const base = film(raw, work);
      const card = path.join(work, "end-card.mp4");
      ffmpeg("-ss", 420, "-t", 6, "-i", path.join(raw, "tears-of-steel-720p.mov"), "-map", "0:v:0", "-map", "0:a:0",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-flags:a", "+bitexact", "-map_metadata", -1, card);
      const list = path.join(work, "append.txt");
      fs.writeFileSync(list, `file '${base}'\nfile '${card}'\n`);
      rewrap(base, at(dir, 1, "film", "film.mp4"));
      ffmpeg("-f", "concat", "-safe", 0, "-i", list, "-map", 0, "-c", "copy", ...TITLE, at(dir, 2, "film", "film.mp4"));
    },
  },
  {
    id: "video-caption",
    category: "video",
    title: "Fix a caption and export again",
    story: "You correct a spelling mistake in a caption in the middle of a film, and export the whole film again with the same settings.",
    lesson: "An editing program compresses every frame again, but with the same settings most of them come out the same.",
    build({ raw, work, dir }) {
      const caption = (words) => ["-vf", `drawtext=fontfile=${FONT}:text='${words}':fontsize=40:fontcolor=white:x=(w-tw)/2:y=h-80:enable='between(t,60,64)'`];
      encode(film(raw, work), at(dir, 1, "film", "film.mp4"), ...caption("Amsterdam, fourty years later"));
      encode(film(raw, work), at(dir, 2, "film", "film.mp4"), ...caption("Amsterdam, forty years later"));
    },
  },
  {
    id: "video-reexport",
    category: "video",
    title: "Export the film in another quality",
    story: "You export the whole film again with a different quality setting.",
    lesson: "The picture is compressed anew. It looks the same, but its bytes are all different. Only the sound, about 5 percent of the file, stays as it was, so there is hardly anything to save here.",
    build({ raw, work, dir }) {
      rewrap(film(raw, work), at(dir, 1, "film", "film.mp4"), ...FOR_THE_WEB);
      encode(film(raw, work), at(dir, 2, "film", "film.mp4"), ...OTHER_QUALITY, ...FOR_THE_WEB);
    },
  },
  {
    id: "video-master",
    category: "video",
    title: "Recolour one shot in a master",
    story: "One second of a seven-second master in the ProRes format gets new colours. The other six seconds stay as they were.",
    lesson: "ProRes stores each frame on its own, so only the frames of that shot are different.",
    build({ raw, dir }) {
      const grade = (on) => `eq=contrast=1.12:saturation=1.3:enable='${on}'`;
      const master = (n, on) => ffmpeg("-ss", 20, "-t", 7, "-i", path.join(raw, "sintel-trailer-1080p.mp4"), "-map", "0:v:0", "-vf", grade(on),
        "-c:v", "prores_ks", "-profile:v", 2, "-pix_fmt", "yuv422p10le", "-vendor", "apl0", "-flags:v", "+bitexact", "-map_metadata", -1,
        at(dir, n, "master", "master.mov"));
      master(1, "0");
      master(2, "between(t,3,4)");
    },
  },
  {
    id: "photo-retouch",
    category: "images",
    title: "Retouch a layered poster",
    story: "You remove a small blemish from a large layered poster in Photoshop's format and save it again.",
    lesson: "Only a small patch changes, but this format squeezes each row of pixels, so everything after the patch moves a little.",
    build({ raw, work, dir }) {
      const base = posterBase(raw, work);
      const healed = path.join(work, "poster-healed.miff");
      heal(base, healed, 1900, 900);
      savePoster(base, base, at(dir, 1, "poster", "poster.psd"));
      savePoster(healed, base, at(dir, 2, "poster", "poster.psd"));
    },
  },
  {
    id: "photo-library",
    category: "images",
    title: "Sort a photo library",
    story: "In a folder of camera photos you rate two, crop one, rename two, delete one and add three.",
    lesson: "Most photos do not change at all. Ratings are written into the first bytes of a photo.",
    build({ raw, dir }) {
      const from = path.join(raw, "../photos");
      const photos = fs.readdirSync(from).sort();
      const later = photos.slice(-3);
      for (const name of photos.slice(0, -3)) fs.copyFileSync(path.join(from, name), at(dir, 1, "photos", name));
      copyVersion(dir, 1, 2);
      const v2 = (name) => at(dir, 2, "photos", name);
      for (const name of [photos[2], photos[9]]) {
        run("exiftool", "-q", "-overwrite_original", "-XMP:Rating=5", "-XMP:Subject=earth", "-XMP:Subject=night", v2(name));
      }
      magick(path.join(from, photos[4]), "-gravity", "center", "-crop", "80%x80%+0+0", "+repage", "-quality", 92, v2(photos[4]));
      fs.renameSync(v2(photos[6]), v2(`best-${photos[6]}`));
      fs.renameSync(v2(photos[7]), v2(`best-${photos[7]}`));
      fs.rmSync(v2(photos[11]));
      for (const name of later) fs.copyFileSync(path.join(from, name), v2(name));
    },
  },
  {
    id: "audio-insert",
    category: "audio",
    title: "Insert a line into a recording",
    story: "You drop an eight-second line into the middle of a six-minute uncompressed recording.",
    lesson: "The first half stays put and the second half moves back by eight seconds.",
    build({ raw, work, dir }) {
      const pcm = soundtrack(raw, work);
      const long = pcm.subarray(0, 360 * second);
      saveWav(work, long, at(dir, 1, "sound", "session.wav"));
      saveWav(work, Buffer.concat([long.subarray(0, 180 * second), pcm.subarray(380 * second, 388 * second), long.subarray(180 * second)]),
        at(dir, 2, "sound", "session.wav"));
    },
  },
  {
    id: "scene-3d",
    category: "scenes",
    title: "Change a 3D animation shot",
    story: "A shot from the Blender film Sprite Fright goes from animation A to animation B. The scene is saved without compression, as Blender did by itself before version 5.0. These are two variants of the shot, so more is different than after an hour of work.",
    lesson: "A little over half of the scene is still the same, but Blender puts it somewhere else in the file.",
    build({ raw, work, dir }) {
      fs.copyFileSync(scene(raw, work, "A"), at(dir, 1, "scene", "shot.blend"));
      fs.copyFileSync(scene(raw, work, "B"), at(dir, 2, "scene", "shot.blend"));
    },
  },
  {
    id: "scene-3d-packed",
    category: "scenes",
    title: "The same shot, saved compressed",
    story: "The same change, saved with the compression that Blender switches on by itself since version 5.0.",
    lesson: "Compression hides what is the same, so hardly any part can be reused. But the files are about 14 times smaller for everybody.",
    build({ raw, work, dir }) {
      compressLikeBlender5(scene(raw, work, "A"), at(dir, 1, "scene", "shot.blend"));
      compressLikeBlender5(scene(raw, work, "B"), at(dir, 2, "scene", "shot.blend"));
    },
  },
  {
    id: "game-update",
    category: "games",
    title: "Update a real game project",
    story: "You move the open-source game Mindustry from one release to the next. The folder holds art, sounds, maps and code.",
    lesson: "Thousands of files, most of them unchanged.",
    build({ raw, dir }) {
      unpackRelease(path.join(raw, "mindustry-v159.7.tar.gz"), path.join(dir, "v1"));
      unpackRelease(path.join(raw, "mindustry-v160.tar.gz"), path.join(dir, "v2"));
    },
  },
  {
    id: "code-release",
    category: "code",
    title: "Update a code project",
    story: "You move from one release of curl to the next. Only source code and text.",
    lesson: "Home ground for Git: thousands of small text files with small edits.",
    build({ raw, dir }) {
      unpackRelease(path.join(raw, "curl-8.12.1.tar.gz"), path.join(dir, "v1"));
      unpackRelease(path.join(raw, "curl-8.13.0.tar.gz"), path.join(dir, "v2"));
    },
  },
  {
    id: "database-edit",
    category: "data",
    title: "Edit a database",
    story: "In a database with four lists of towns and villages, 300 entries are corrected and 500 are added.",
    lesson: "The edits are tiny but spread all over the file, like in a photo catalogue or an accounting program.",
    build({ raw, work, dir }) {
      const lists = [500, 1000, 5000, 15000];
      const { kept, corrected, added } = edits(lists.flatMap((over) => places(raw, over).map((row) => ({ ...row, table: `places_${over}` }))));
      const q = (value) => (typeof value === "number" ? value : `'${String(value ?? "").replaceAll("'", "''")}'`);
      const insert = (c) => `INSERT INTO ${c.table} VALUES(${columns(c).map(q).join(",")});`;
      const sql = (file, statements) => {
        const script = path.join(work, "database.sql");
        fs.writeFileSync(script, ["BEGIN;", ...statements, "COMMIT;"].join("\n"));
        run("sqlite3", "-bail", file, `.read ${script}`);
        fs.rmSync(script);
      };
      const v1 = at(dir, 1, "catalogue", "places.sqlite");
      sql(v1, [
        ...lists.map((over) => `places_${over}`).flatMap((table) => [
          `CREATE TABLE ${table}(id INTEGER PRIMARY KEY, name TEXT, lat REAL, lon REAL, country TEXT, population INTEGER, timezone TEXT, region TEXT, other_names TEXT);`,
          `CREATE INDEX ${table}_by_name ON ${table}(name);`, `CREATE INDEX ${table}_by_country ON ${table}(country, population);`,
        ]),
        ...kept.map(insert),
      ]);
      const v2 = at(dir, 2, "catalogue", "places.sqlite");
      fs.copyFileSync(v1, v2);
      sql(v2, [
        ...[...corrected].map((c) => `UPDATE ${c.table} SET population = ${c.population + 17} WHERE id = ${c.geonameid};`),
        ...added.map(insert),
      ]);
    },
  },
  {
    id: "table-edit",
    category: "data",
    title: "Edit a big table",
    story: "In a table of about 235,000 towns and villages, saved as text, 300 rows are corrected and 500 are added.",
    lesson: "Hardly anything changes, and text can be squeezed well. Tools that compare text line by line are at home here.",
    build({ raw, dir }) {
      const { kept, corrected, added } = edits(places(raw, 500));
      const cell = (value) => (/[",\n]/.test(value) ? `"${String(value).replaceAll('"', '""')}"` : String(value ?? ""));
      const save = (n, rows) => fs.writeFileSync(at(dir, n, "catalogue", "places.csv"),
        `${[["id", "name", "lat", "lon", "country", "population", "timezone", "region", "other_names"], ...rows].map((row) => row.map(cell).join(",")).join("\n")}\n`);
      save(1, kept.map((c) => columns(c)));
      save(2, [...kept.map((c) => columns(c, corrected.has(c) ? c.population + 17 : c.population)), ...added.map((c) => columns(c))]);
    },
  },
  {
    id: "ai-checkpoint",
    category: "data",
    title: "Save the next AI checkpoint",
    story: "An AI model trains for another thousand steps and saves everything it has learned again.",
    lesson: "Almost every number changes a little, so there is hardly anything to share between the two files.",
    build({ raw, dir }) {
      fs.copyFileSync(path.join(raw, "pythia-14m-step142000.safetensors"), at(dir, 1, "model", "model.safetensors"));
      fs.copyFileSync(path.join(raw, "pythia-14m-step143000.safetensors"), at(dir, 2, "model", "model.safetensors"));
    },
  },
];

const notes = (n) => `# Night shift\n\n${Array.from({ length: 40 }, (_, i) => `- Shot ${i + 1}: ${i % (n + 3) === 0 ? "needs another look" : "done"}`).join("\n")}\n`;
const CURL = ["8.8.0", "8.9.0", "8.9.1", "8.10.0", "8.10.1", "8.11.0", "8.11.1", "8.12.0", "8.12.1", "8.13.0"];

/** The same project saved ten times. Shows how history piles up, once with big files and once with text. */
export const GROWTH = [
  {
    id: "growth-film",
    growth: true,
    title: "Ten saves of a film project",
    story: "A film, a poster, a recording, a few photos and a notes file in one folder. Most saves are small edits. Once the whole film is exported again.",
    steps: [
      "First save", "Fix a blemish on the poster", "Change the title inside the film", "Insert a line into the recording", "Export the film again",
      "Cut the first seconds of the film", "Edit the notes", "Add three photos", "Cut a pause from the recording", "Fix another blemish, delete a photo",
    ],
    build({ raw, work, dir }) {
      const pcm = soundtrack(raw, work);
      const photo = posterBase(raw, work);
      const file = (n, name) => at(dir, n, "film", name);
      const next = (n) => copyVersion(dir, n - 1, n);

      let sound = pcm.subarray(0, 180 * second);
      rewrap(film(raw, work), file(1, "film.mp4"), ...FOR_THE_WEB);
      savePoster(photo, photo, at(dir, 1, "poster", "poster.psd"));
      saveWav(work, sound, at(dir, 1, "sound", "session.wav"));
      fs.writeFileSync(at(dir, 1, "notes", "notes.md"), notes(1));

      next(2);
      const healed = path.join(work, "growth-healed.miff");
      heal(photo, healed, 1900, 900);
      savePoster(healed, photo, at(dir, 2, "poster", "poster.psd"));
      next(3);
      const title = ["-metadata", "title=Tears of Steel (festival cut)", ...FOR_THE_WEB];
      rewrap(film(raw, work), file(3, "film.mp4"), ...title);
      next(4);
      sound = Buffer.concat([sound.subarray(0, 60 * second), pcm.subarray(380 * second, 386 * second), sound.subarray(60 * second)]);
      saveWav(work, sound, at(dir, 4, "sound", "session.wav"));
      next(5);
      encode(film(raw, work), file(5, "film.mp4"), ...OTHER_QUALITY, ...title);
      next(6);
      ffmpeg("-ss", 12, "-i", file(5, "film.mp4"), "-map", 0, "-c", "copy", "-map_metadata", -1, ...title, file(6, "film.mp4"));
      next(7);
      fs.writeFileSync(at(dir, 7, "notes", "notes.md"), notes(7));
      next(8);
      const from = path.join(raw, "../photos");
      const photos = fs.readdirSync(from).sort().slice(1, 4);
      for (const name of photos) fs.copyFileSync(path.join(from, name), at(dir, 8, "photos", name));
      next(9);
      sound = Buffer.concat([sound.subarray(0, 20 * second), sound.subarray(23 * second)]);
      saveWav(work, sound, at(dir, 9, "sound", "session.wav"));
      next(10);
      const again = path.join(work, "growth-healed-again.miff");
      heal(healed, again, 900, 400);
      savePoster(again, photo, at(dir, 10, "poster", "poster.psd"));
      fs.rmSync(at(dir, 10, "photos", photos[1]));
    },
  },
  {
    id: "growth-code",
    growth: true,
    title: "Ten releases of a code project",
    story: "Ten releases of curl in a row, ten months of work. Only source code and text.",
    steps: CURL.map((version, i) => (i ? `Release ${version}` : `First save: release ${version}`)),
    build({ raw, dir }) {
      CURL.forEach((version, i) => unpackRelease(path.join(raw, `curl-${version}.tar.gz`), path.join(dir, `v${i + 1}`)));
    },
  },
];

/** Two small edits in bigger and bigger files, cut from a real film. */
export const SIZES_MB = [1, 4, 16, 64, 256];
const sizeSeries = (sweep, edit) => SIZES_MB.map((mb) => ({
  id: `${sweep}-${mb}`,
  sweep,
  x: mb,
  title: `One ${mb} MB file`,
  build({ raw, dir }) {
    const data = Buffer.allocUnsafe(mb * 1e6);
    const extra = Buffer.allocUnsafe(8192);
    const fd = fs.openSync(path.join(raw, "tears-of-steel-720p.mov"), "r");
    fs.readSync(fd, data, 0, data.length, 40_000_000);
    fs.readSync(fd, extra, 0, extra.length, 20_000_000);
    fs.closeSync(fd);
    fs.writeFileSync(at(dir, 1, "film", "clip.mov"), data);
    fs.writeFileSync(at(dir, 2, "film", "clip.mov"), edit(data, extra));
  },
}));
/** 4 kB more in the middle. */
export const insertSweep = sizeSeries("insert", (data, extra) =>
  Buffer.concat([data.subarray(0, data.length / 2), extra.subarray(0, 4096), data.subarray(data.length / 2)]));
/** 300 places of 16 bytes each, spread over the file. The length stays the same. */
export const spreadSweep = sizeSeries("spread", (data, extra) => {
  const edited = Buffer.from(data);
  const random = seededRandom(300);
  for (let i = 0; i < 300; i++) extra.copy(edited, Math.floor(random() * (data.length - 16)), i * 16, i * 16 + 16);
  return edited;
});

/** More and more small real files, one in a hundred edited. */
export const COUNTS = [100, 1000, 10000];
export const countSweep = COUNTS.map((count) => ({
  id: `files-${count}`,
  sweep: "files",
  x: count,
  title: `${count.toLocaleString("en-US")} small files`,
  build({ raw, work, dir }) {
    const pool = path.join(work, "pool");
    if (!fs.existsSync(pool)) {
      for (const name of ["mindustry-v160", "curl-8.13.0"]) unpackRelease(path.join(raw, `${name}.tar.gz`), path.join(pool, name));
    }
    const small = fs.readdirSync(pool, { recursive: true }).map(String)
      .filter((rel) => {
        const stat = fs.lstatSync(path.join(pool, rel));
        return stat.isFile() && stat.size > 0 && stat.size <= 64 * 1024;
      }).sort();
    const random = seededRandom(count);
    const chosen = shuffled(small, random);
    const items = Array.from({ length: count }, (_, i) => {
      const rel = chosen[i % chosen.length];
      return { rel, at: ["items", String(i % 40).padStart(2, "0"), `item-${String(i).padStart(5, "0")}${path.extname(rel) || ".txt"}`] };
    });
    items.forEach((item, i) => {
      const data = fs.readFileSync(path.join(pool, item.rel));
      // Past the end of the pool, start again with a numbered variant of the same files.
      fs.writeFileSync(at(dir, 1, ...item.at), i < chosen.length ? data : Buffer.concat([data, Buffer.from(`\n${i}\n`)]));
    });
    copyVersion(dir, 1, 2);
    for (const item of shuffled(items, random).slice(0, count / 100)) fs.appendFileSync(at(dir, 2, ...item.at), "\nedited\n");
  },
}));

/** A small mixed project for the damage and crash tests. */
export const SAFETY = {
  id: "safety",
  title: "A small mixed project",
  build({ raw, work, dir }) {
    const clip = path.join(work, "short-clip.mp4");
    ffmpeg("-t", 16, "-i", film(raw, work), "-map", 0, "-c", "copy", "-map_metadata", -1, clip);
    rewrap(clip, at(dir, 1, "film", "clip.mp4"), ...FOR_THE_WEB);
    const from = path.join(raw, "../photos");
    const photos = fs.readdirSync(from).sort();
    fs.copyFileSync(path.join(from, photos[0]), at(dir, 1, "photos", "one.jpg"));
    fs.copyFileSync(path.join(from, photos[6]), at(dir, 1, "photos", "two.jpg"));
    const code = path.join(work, "safety-code");
    unpackRelease(path.join(raw, "curl-8.12.0.tar.gz"), code);
    for (const rel of fs.readdirSync(path.join(code, "lib")).filter((f) => f.endsWith(".c")).sort().slice(0, 60)) {
      fs.copyFileSync(path.join(code, "lib", rel), at(dir, 1, "code", rel));
    }
    fs.writeFileSync(at(dir, 1, "notes", "notes.md"), notes(1));
    copyVersion(dir, 1, 2);
    rewrap(clip, at(dir, 2, "film", "clip.mp4"), "-metadata", "title=Tears of Steel (festival cut, final version)", ...FOR_THE_WEB);
    fs.copyFileSync(path.join(from, photos[7]), at(dir, 2, "photos", "two.jpg"));
    fs.writeFileSync(at(dir, 2, "notes", "notes.md"), notes(4));
    const edited = fs.readdirSync(path.join(dir, "v2", "code")).sort().filter((_, i) => i % 12 === 0);
    for (const name of edited) fs.appendFileSync(path.join(dir, "v2", "code", name), "\n/* reviewed */\n");
  },
};

export const ALL = [...SCENARIOS, ...GROWTH, ...insertSweep, ...spreadSweep, ...countSweep, SAFETY];
