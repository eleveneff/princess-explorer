#!/usr/bin/env node
/**
 * JOH-140 Check 3: Duplication % check (locked team.md formula).
 * Formula:
 *   1. Trim each line.
 *   2. Drop blank lines (keep comments, braces, case).
 *   3. 1-to-1 unused line match (multiset intersection) vs merge base.
 *   4. pct = 100 * matched / newNonBlank.length, formatted to 2 decimals.
 * Reads declared pairs from tests/precheck-declarations.json (`duplicationPairs`).
 * Fails > 40% unless declared % matches and has a deletionTicket.
 * Also checks newly added runtime files vs existing runtime files for undeclared copies > 40%.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const THRESHOLD = 40;
const SKIP_DIRS = new Set(["node_modules", ".git", "vendor", "docs", "screenshots", "concepts", "review", "tests", "scripts"]);

export function normalizeLines(src) {
  return String(src || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

/**
 * Locked team.md 1-to-1 unused line match.
 * Returns { matched, newTotal, pct, pctStr }.
 */
export function computeDuplicationPct(newSrc, baseSrc) {
  const newLines = normalizeLines(newSrc);
  const baseLines = normalizeLines(baseSrc);
  if (newLines.length === 0) return { matched: 0, newTotal: 0, pct: 0, pctStr: "0.00" };
  const pool = new Map();
  for (const line of baseLines) {
    pool.set(line, (pool.get(line) || 0) + 1);
  }
  let matched = 0;
  for (const line of newLines) {
    const avail = pool.get(line) || 0;
    if (avail > 0) {
      matched++;
      pool.set(line, avail - 1);
    }
  }
  const pct = (100 * matched) / newLines.length;
  return { matched, newTotal: newLines.length, pct, pctStr: pct.toFixed(2) };
}

export function validateDuplicationPairs(pairs, readFileFn) {
  const errors = [];
  const checked = [];
  for (const entry of pairs || []) {
    const { fileA, fileB, declaredPct, deletionTicket } = entry;
    if (!fileA || !fileB) {
      errors.push("duplicationPairs entry missing fileA or fileB");
      continue;
    }
    const srcA = readFileFn(fileA);
    const srcB = readFileFn(fileB);
    if (srcA == null || srcB == null) {
      errors.push(`duplicationPairs missing file content for ${fileA} or ${fileB}`);
      continue;
    }
    const dup = computeDuplicationPct(srcA, srcB);
    checked.push({ fileA, fileB, ...dup, declaredPct, deletionTicket });
    if (dup.pct > THRESHOLD) {
      if (typeof deletionTicket !== "string" || !deletionTicket.trim()) {
        errors.push(`${fileA} vs ${fileB}: ${dup.pctStr}% > ${THRESHOLD}% missing deletionTicket`);
      }
      if (declaredPct == null || Number(declaredPct).toFixed(2) !== dup.pctStr) {
        errors.push(`${fileA} vs ${fileB}: declared ${declaredPct}% != actual ${dup.pctStr}%`);
      }
    }
  }
  return { ok: errors.length === 0, checked, errors };
}

export function checkAddedRuntimeFiles({ newFiles, existingFiles }) {
  const errors = [];
  for (const nf of newFiles) {
    let worst = { file: null, pct: 0, pctStr: "0.00" };
    for (const ef of existingFiles) {
      if (ef.path === nf.path) continue;
      const dup = computeDuplicationPct(nf.content, ef.content);
      if (dup.pct > worst.pct) worst = { file: ef.path, ...dup };
    }
    if (worst.pct > THRESHOLD) {
      errors.push(`New runtime file ${nf.path} duplicates ${worst.pctStr}% of ${worst.file} (> ${THRESHOLD}%, undeclared)`);
    }
  }
  return { ok: errors.length === 0, errors };
}

function listRuntimeFiles(dir, root, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) listRuntimeFiles(path.join(dir, ent.name), root, out);
    } else if (/\.(m?js)$/.test(ent.name)) {
      const full = path.join(dir, ent.name);
      out.push(path.relative(root, full).split(path.sep).join("/"));
    }
  }
  return out;
}

function getMergeBase(root) {
  const errors = [];
  for (const ref of ["origin/main", "main"]) {
    try {
      const out = execFileSync("git", ["merge-base", "HEAD", ref], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
      if (out) return out;
    } catch (err) {
      errors.push(ref + ": " + String(err && err.message || err).slice(0, 120));
    }
  }
  throw new Error("merge base unavailable (need origin/main or main); refusing to pass silently. " + errors.join(" | "));
}

function getAddedRuntimePaths(root, baseSha) {
  try {
    const raw = execFileSync("git", ["diff", "--name-status", "--diff-filter=A", baseSha, "--"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return raw
      .split(/\r?\n/)
      .map((l) => l.trim().split("\t"))
      .filter((parts) => parts.length >= 2 && /\.(m?js)$/.test(parts[1]))
      .map((parts) => parts[1])
      .filter((p) => !SKIP_DIRS.has(p.split("/")[0]));
  } catch {
    return [];
  }
}

export function checkDuplication({ root = DEFAULT_ROOT, declarationsPath = null } = {}) {
  const dp = declarationsPath || path.join(root, "tests/precheck-declarations.json");
  if (!fs.existsSync(dp)) {
    return { ok: false, errors: [`Missing declarations file: ${dp}`], checked: [] };
  }
  const decl = JSON.parse(fs.readFileSync(dp, "utf8"));
  const pairs = decl.duplicationPairs || [];
  const readFn = (rel) => {
    const p = path.join(root, rel);
    return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  };
  const pairRes = validateDuplicationPairs(pairs, readFn);

  const baseSha = getMergeBase(root);
  const addedPaths = getAddedRuntimePaths(root, baseSha);
  const existingPaths = listRuntimeFiles(root, root).filter((p) => !addedPaths.includes(p));
  const declaredSet = new Set(pairs.map((p) => `${p.fileA}|${p.fileB}`));

  const newFiles = addedPaths
    .filter((p) => !Array.from(declaredSet).some((k) => k.startsWith(p + "|")))
    .map((p) => ({ path: p, content: readFn(p) || "" }));
  const existingFiles = existingPaths.map((p) => ({ path: p, content: readFn(p) || "" }));
  const addRes = checkAddedRuntimeFiles({ newFiles, existingFiles });

  const errors = [...pairRes.errors, ...addRes.errors];
  return { ok: errors.length === 0, checked: pairRes.checked, addedChecked: newFiles.length, baseSha, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  }

  test("1. locked team.md formula: trims, drops blanks, keeps comments/braces/case, 1-to-1 match", () => {
    const base = "  // keep\n\nconst A = 1;\nconst B = 2;\n{\n  x();\n}\n";
    const dup5 = "  // keep\nconst A = 1;\nconst B = 2;\n{\n  x();\n  u1();\n  u2();\n  u3();\n  u4();\n  u5();\n";
    const r = computeDuplicationPct(dup5, base);
    assert.equal(r.newTotal, 10);
    assert.equal(r.matched, 5);
    assert.equal(r.pctStr, "50.00");

    // Repeated lines cannot over-match
    const rep = computeDuplicationPct("a\na\na\na\nb\n", "a\nc\n");
    assert.equal(rep.matched, 1);
    assert.equal(rep.pctStr, "20.00");

    // Case sensitivity preserved
    const cased = computeDuplicationPct("Const A = 1;\n", "const a = 1;\n");
    assert.equal(cased.matched, 0);
  });

  test("2. declaration validation enforces matching % and deletionTicket > 40%", () => {
    const files = {
      "a.js": "1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n",
      "b.js": "1\n2\n3\n4\n5\nx1\nx2\nx3\nx4\nx5\n"
    };
    const rf = (k) => files[k];
    assert.equal(validateDuplicationPairs([{ fileA: "b.js", fileB: "a.js" }], rf).ok, false);
    assert.equal(validateDuplicationPairs([{ fileA: "b.js", fileB: "a.js", declaredPct: 45.00, deletionTicket: "JOH-999" }], rf).ok, false);
    assert.equal(validateDuplicationPairs([{ fileA: "b.js", fileB: "a.js", declaredPct: 50.00 }], rf).ok, false);
    assert.equal(validateDuplicationPairs([{ fileA: "b.js", fileB: "a.js", declaredPct: 50.00, deletionTicket: "JOH-999" }], rf).ok, true);
  });

  test("3. repo duplication declarations and newly added runtime files pass", () => {
    const res = checkDuplication({ root: DEFAULT_ROOT });
    assert.equal(res.ok, true, res.errors.join(" | "));
    console.log(`   declared pairs: ${res.checked.length}, added runtime files checked: ${res.addedChecked}, base: ${res.baseSha.slice(0, 7)}`);
  });

  console.log(`joh-140-duplication: ${passed}/${passed} passed`);
}
