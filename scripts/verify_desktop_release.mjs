// Verify the 0.1.0 desktop candidate offline. Run from a trusted checkout.
// The public key carried alongside a download cannot establish its own identity.
import assert from "node:assert/strict";
import { createHash, createPublicKey, verify } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const signer = "ca631c8c1f72b15f26b23c70bd9999c1b0ea169627121520a0da0090fd494c9a";
const manifest = "7fb7235499980644a82dc6e549e4590fefbff62d9620dfa67dd433f4541aa688";
const packages = ["dits-chatgpt-plugin.zip", "dits-mcp-0.1.0.zip"];
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const rebuilt = process.argv[2] === "--rebuilt";
const args = process.argv.slice(rebuilt ? 3 : 2);
if (args.length > 1 || args[0]?.startsWith("--"))
  throw Error("Usage: node scripts/verify_desktop_release.mjs [--rebuilt] [folder]");
const defaults = rebuilt ? "../dist/" : "../dist/desktop-0.1.0/";
const root = resolve(args[0] || fileURLToPath(new URL(defaults, import.meta.url)));
// A rebuild has no new signatures. Compare those two ZIPs with the original
// detached proofs. Normal delivery checks always require all seven files.
const proof = rebuilt
  ? JSON.parse(readFileSync(new URL("../docs/testing/desktop-0.1.0-proof.json", import.meta.url), "utf8"))
  : null;

function read(name, maxBytes) {
  const path = join(root, name);
  const stat = lstatSync(path);
  assert(stat.isFile() && stat.size > 0 && stat.size <= maxBytes, "Invalid file " + name);
  return readFileSync(path);
}

const pem = rebuilt ? null : read("candidate-public.pem", 1024);
const publicKey = rebuilt
  ? createPublicKey({ key: Buffer.from(proof.publicSpkiDerBase64, "base64"), format: "der", type: "spki" })
  : createPublicKey(pem);
assert.equal(publicKey.asymmetricKeyType, "ec");
assert.equal(publicKey.asymmetricKeyDetails.namedCurve, "prime256v1");
assert.equal(digest(publicKey.export({ format: "der", type: "spki" })), signer, "Unknown candidate key");
if (pem) assert.equal(pem.toString("utf8"), publicKey.export({ format: "pem", type: "spki" }), "Unexpected PEM");

function check(name, data) {
  const signature = rebuilt
    ? Buffer.from(proof.signaturesDerBase64[name], "base64")
    : read(name + ".sig", 72);
  assert(verify("sha256", data, publicKey, signature), "Invalid signature for " + name);
  return data;
}

const lines = packages.map(name => digest(check(name, read(name, 512 * 1024))) + "  " + name + "\n");
const expected = Buffer.from(lines.join(""));
const sums = check("SHA256SUMS", rebuilt ? expected : read("SHA256SUMS", 512));
assert.equal(digest(sums), manifest, "Unexpected candidate manifest");
assert(sums.equals(expected), "Mismatch in signed checksum list");
console.log(rebuilt ? "Rebuilt ZIPs match the signed candidate" : "Verified both ZIPs and their signed checksum file");
console.log("Dits 0.1.0 candidate key", signer);
process.stdout.write(sums);
