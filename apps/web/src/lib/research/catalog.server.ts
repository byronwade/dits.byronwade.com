// Server-only wrapper that enforces SHA-256 verification of the generated
// public catalog using node:crypto before serving JSON or manifest endpoints.
import { createHash } from "node:crypto";
import {
  active,
  all,
  canonicalJson,
  catalog,
  editionsOf,
  lookup,
  proposals,
  staticEditions,
  studies,
  type Edition,
  type Milestone,
  type Report,
  type Study,
  type Trial,
} from "./catalog";

function checksum(value: unknown) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

if (checksum(catalog.editions) !== catalog.revision) {
  throw Error("Public research catalog checksum mismatch");
}
for (const entry of catalog.editions) {
  if (checksum(entry.report) !== entry.sha256) {
    throw Error("Invalid public research edition checksum");
  }
}

export {
  active,
  all,
  canonicalJson,
  catalog,
  editionsOf,
  lookup,
  proposals,
  staticEditions,
  studies,
  type Edition,
  type Milestone,
  type Report,
  type Study,
  type Trial,
};
