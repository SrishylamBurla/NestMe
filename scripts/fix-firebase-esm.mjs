// NestMe compatibility shim for jwks-rsa 4.1.0 in runtimes without require(esm).
// Run before next build. No changes to the lockfile, token checks or key handling.
import { createRequire } from "node:module";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";

const project = createRequire(import.meta.url);
const adminEntry = project.resolve("firebase-admin/auth");
const admin = createRequire(adminEntry);
const jwksEntry = admin.resolve("jwks-rsa");
const filename = join(dirname(jwksEntry), "utils.js");
const utilsHash = "c535773fd798202296e846e7c057f96f631148686194ff2990f0729fa4c1b7af";
const common = "const jose = require('jose');\n";


const hash = text => createHash("sha256").update(text).digest("hex");

function check() {
  // Probe the exact dependency instance used by Firebase Admin, including nested installs.
  const options = process.allowedNodeEnvironmentFlags.has("--no-experimental-require-module")
    ? ["--no-experimental-require-module"] : [];
  const code = `
    const {getAuth} = require(process.argv[1]);
    if (typeof getAuth !== "function") throw Error("Firebase Admin Auth export unavailable");
    const utils = require(process.argv[2]);
    Promise.resolve(utils.retrieveSigningKeys([])).catch(e=>{console.error(e);process.exitCode=1;});
  `;
  execFileSync(process.execPath, [...options, "-e", code, adminEntry, filename], {stdio:"inherit"});
}


const utilsStart = "async function retrieveSigningKeys(jwks) {\n";
const passportStart = "  return function secretProvider(req, rawJwtToken, cb) {\n";
const changes = [
  [filename, utilsHash, utilsStart, utilsStart + "  const jose = await import('jose');\n"],
  [join(dirname(jwksEntry), "integrations", "passport.js"),
    "03557fac70296dda6d19872b1702d2b8f1d4c50d22d3fbcf1fb65f9afa7ddcbb",
    passportStart,
    "  return async function secretProvider(req, rawJwtToken, cb) {\n" +
    "    let jose;\n    try { jose = await import('jose'); } catch (err) { return cb(err); }\n"]
];

const pending = [];
for (const [file, expected, start, replacement] of changes) {
  const source = readFileSync(file, "utf8").replace(/\r\n/g,"\n");
  if (source.includes(replacement) && hash(common + source.replace(replacement, start)) === expected) continue;
  if (hash(source) !== expected || !source.startsWith(common) || !source.includes(start)) {
    console.log("[NestMe] Different jwks-rsa source detected. Checking without modifying it.");
    pending.length = 0;
    break;
  }
  pending.push([file, source.slice(common.length).replace(start, replacement)]);
}
for (const [file, updated] of pending) {
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(tmp, updated, {flag:"wx"});
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, {force:true});
  }
}
if (pending.length) console.log("[NestMe] Applied jwks-rsa 4.1.0 dynamic import fix.");
check();
console.log("[NestMe] Firebase Admin Auth loading check passed.");
