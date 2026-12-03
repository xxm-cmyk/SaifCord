#!/usr/bin/env node
/*
 * SaifCord signed update package builder.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { createHash, createPrivateKey, sign, verify, createPublicKey } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const MAGIC = Buffer.from("SAIFSF1\\0", "ascii");
const PUBLIC_KEY_DER = Buffer.from("MCowBQYDK2VwAyEAea+VD7hOTnQGQPfFZwQz+qV4Z16zaM5IEPfnmyBp0Rg=", "base64");

function fail(message) {
    console.error("[SaifCord .sf] " + message);
    process.exit(1);
}

const [, , inputArg, outputArg] = process.argv;
if (!inputArg || !outputArg) fail("Usage: node createSf.mjs <desktop.asar> <output.sf>");

const privatePem = process.env.SAIFCORD_SF_PRIVATE_KEY;
if (!privatePem) fail("Missing SAIFCORD_SF_PRIVATE_KEY. Add the Ed25519 private key as a GitHub Actions secret.");

let privateKey;
try {
    privateKey = createPrivateKey(privatePem.replace(/\\n/g, "\n"));
} catch {
    fail("SAIFCORD_SF_PRIVATE_KEY is not a valid PEM private key.");
}

const publicKey = createPublicKey({ key: PUBLIC_KEY_DER, format: "der", type: "spki" });
if (privateKey.asymmetricKeyType !== "ed25519") fail("The signing key must be Ed25519.");

const input = resolve(inputArg);
const output = resolve(outputArg);
let payload;
try {
    payload = readFileSync(input);
} catch (error) {
    fail("Could not read payload: " + error.message);
}
if (payload.length === 0 || payload.length > 512 * 1024 * 1024) fail("Payload size is outside the allowed range.");

let commit = process.env.GITHUB_SHA;
if (!commit) {
    try { commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); }
    catch { fail("GITHUB_SHA is missing and the current Git commit could not be read."); }
}
if (!/^[0-9a-f]{40}$/i.test(commit)) fail("GITHUB_SHA must be a full 40-character commit hash.");

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const manifest = {
    format: "SaifCord SF Package",
    formatVersion: 1,
    product: "SaifCord",
    component: "desktop-payload",
    fileName: "saifcord.asar",
    version: String(packageJson.version),
    commit: commit.toLowerCase(),
    size: payload.length,
    sha256: createHash("sha256").update(payload).digest("hex"),
    createdAt: new Date().toISOString()
};
const manifestBytes = Buffer.from(JSON.stringify(manifest), "utf8");
if (manifestBytes.length > 16 * 1024) fail("Manifest is unexpectedly large.");

const header = Buffer.alloc(12);
MAGIC.copy(header, 0);
header.writeUInt32BE(manifestBytes.length, 8);
const signedBytes = Buffer.concat([header, manifestBytes, payload]);
const signature = sign(null, signedBytes, privateKey);
if (signature.length !== 64 || !verify(null, signedBytes, publicKey, signature)) {
    fail("The private signing key does not match the public key embedded in SaifCord.");
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, Buffer.concat([signedBytes, signature]));
console.log(`Created ${output}`);
console.log(`Version: ${manifest.version}`);
console.log(`Commit:  ${manifest.commit}`);
console.log(`Payload: ${manifest.size} bytes (SHA-256 ${manifest.sha256})`);
console.log("Ed25519 signature: verified against the public key embedded in SaifCord.");
