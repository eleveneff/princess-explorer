#!/usr/bin/env node
/**
 * JOH-140 Check 2: Shared game-kit SHA-256 verification.
 * Verifies vendor/game-kit/game-kit.js against full SHA-256 in
 * tests/baselines/game-kit-hashes.json and cross-checks against
 * tests/baselines/shared-assets.json 16-hex prefix when present.
 * Missing file or missing baseline always fails.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function checkGameKitHashes({ root = DEFAULT_ROOT, baselinePath = null } = {}) {
  const bp = baselinePath || path.join(root, "tests/baselines/game-kit-hashes.json");
  if (!fs.existsSync(bp)) {
    return { ok: false, errors: [`Missing game-kit hash baseline: ${path.relative(root, bp)}`] };
  }
  const manifest = JSON.parse(fs.readFileSync(bp, "utf8"));
  const entries = manifest.files || {};
  const keys = Object.keys(entries);
  if (!keys.length) {
    return { ok: false, errors: ["game-kit hash baseline contains zero file entries"] };
  }
  const sharedPath = path.join(root, "tests/baselines/shared-assets.json");
  const shared = fs.existsSync(sharedPath) ? JSON.parse(fs.readFileSync(sharedPath, "utf8")) : null;

  const errors = [];
  const verified = [];
  for (const rel of keys) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) {
      errors.push(`Missing game-kit file: ${rel}`);
      continue;
    }
    const buf = fs.readFileSync(abs);
    const actualSha = crypto.createHash("sha256").update(buf).digest("hex");
    const expected = entries[rel];
    const expectedSha = typeof expected === "string" ? expected : expected.sha256;
    if (!expectedSha || actualSha !== expectedSha) {
      errors.push(`SHA-256 mismatch for ${rel}: expected ${expectedSha}, got ${actualSha}`);
      continue;
    }
    if (expected && typeof expected.bytes === "number" && buf.length !== expected.bytes) {
      errors.push(`Byte size mismatch for ${rel}: expected ${expected.bytes}, got ${buf.length}`);
      continue;
    }
    if (shared && shared[rel] && !actualSha.startsWith(shared[rel].sha)) {
      errors.push(`shared-assets.json prefix mismatch for ${rel}: ${shared[rel].sha} vs ${actualSha.slice(0, 16)}`);
      continue;
    }
    verified.push({ file: rel, sha256: actualSha, bytes: buf.length });
  }
  return { ok: errors.length === 0, verified, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = checkGameKitHashes({ root: DEFAULT_ROOT });
  assert.equal(res.ok, true, res.errors.join(" | "));
  console.log(`PASS vendor/game-kit/game-kit.js SHA-256 verified (${res.verified[0].sha256.slice(0, 16)}…, ${res.verified[0].bytes} bytes)`);
  console.log("joh-140-game-kit-hash: 1/1 passed");
}
