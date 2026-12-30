// Small helpers shared by the tool files.
import { pause } from "../measure.mjs";

/** "git version 2.98.0" -> "2.98.0" */
export const versionIn = (text) => text.match(/\d+(?:\.\d+)+/)[0];

/** One command of an action. */
export const cmd = (...argv) => ({ argv: argv.map(String) });

/** A repair step with a few words for the reader. The page shows them instead of the command. */
export const noted = (note, step) => ({ ...step, note });

/** Several commands as one repair step. */
export const script = (note, text, ...args) => noted(note, cmd("sh", "-c", text, ...(args.length ? ["sh", ...args] : [])));

/** The same command run in another folder. */
export const at = (cwd, step) => ({ ...step, cwd });

/** Names a tool owns at the top of your project folder, such as `.git`. */
export const topLevel = (...names) => {
  const own = new Set(names);
  return (rel) => own.has(rel.split("/", 1)[0]);
};

/** Some tools name a version after the second it was saved in, so the next save has to wait for a new second. */
export const waitUntil = (ms) => {
  const left = ms - Date.now();
  if (left > 0) pause(left);
};

export const said = ({ stdout }) => stdout.trim().length > 0;

/** Neutral identity for tools that insist on one. */
export const GIT_IDENTITY = {
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_TERMINAL_PROMPT: "0",
  GIT_AUTHOR_NAME: "Bench",
  GIT_AUTHOR_EMAIL: "bench@example.invalid",
  GIT_COMMITTER_NAME: "Bench",
  GIT_COMMITTER_EMAIL: "bench@example.invalid",
};

/**
 * File types people normally hand to a large-file tool rather than to plain Git.
 * Tables are among them: git-lfs.com names data sets next to sound, video and
 * graphics, and the first example in DVC's manual is a text file with data.
 */
export const LARGE_FILE_TYPES = [
  "mp4", "mov", "mkv", "wav", "flac", "ogg", "mp3", "tif", "tiff", "psd", "png", "jpg", "jpeg", "webp",
  "exr", "blend", "glb", "gltf", "bin", "fbx", "ttf", "otf", "sqlite", "db", "csv", "parquet", "safetensors",
];
export const isLargeFileType = (file) => LARGE_FILE_TYPES.includes(file.split(".").pop().toLowerCase());
