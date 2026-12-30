#!/usr/bin/env node
/**
 * JOH-140 Check 1: Silent-catch scan across runtime JS + inline index.html scripts.
 * Freezes existing empty catch blocks per file/occurrence in
 * tests/baselines/silent-catch-baseline.json and fails on any new empty catch
 * (including `catch {}` and comment-only bodies) with exact file:line.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_DIRS = new Set(["node_modules", ".git", "vendor", "docs", "screenshots", "concepts", "review", "tests", "scripts"]);

function walkRuntimeJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) walkRuntimeJs(path.join(dir, ent.name), out);
    } else if (/\.(m?js)$/.test(ent.name)) {
      out.push(path.join(dir, ent.name));
    }
  }
  return out;
}

/**
 * Strip strings, template literals (keeping braces outside expressions), and
 * comments while preserving newlines so line numbers remain exact.
 */
function stripCodePreservingLines(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];
    // Line comment
    if (ch === "/" && next === "/") {
      out += "  ";
      i += 2;
      while (i < n && src[i] !== "\n") { out += " "; i++; }
      continue;
    }
    // Block comment
    if (ch === "/" && next === "*") {
      out += "  ";
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < n) { out += "  "; i += 2; }
      continue;
    }
    // Single/double string
    if (ch === "'" || ch === '"') {
      const q = ch;
      out += " ";
      i++;
      while (i < n && src[i] !== q) {
        if (src[i] === "\\") {
          out += src[i + 1] === "\n" ? " \n" : "  ";
          i += 2;
          continue;
        }
        out += src[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < n) { out += " "; i++; }
      continue;
    }
    // Template literal
    if (ch === "`") {
      out += " ";
      i++;
      while (i < n && src[i] !== "`") {
        if (src[i] === "\\") {
          out += src[i + 1] === "\n" ? " \n" : "  ";
          i += 2;
          continue;
        }
        out += src[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < n) { out += " "; i++; }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

export function scanEmptyCatches(src, file, lineOffset = 0) {
  const clean = stripCodePreservingLines(src);
  const hits = [];
  const re = /\bcatch\s*(?:\([^)]*\))?\s*\{/g;
  let m;
  while ((m = re.exec(clean))) {
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < clean.length && depth > 0) {
      if (clean[i] === "{") depth++;
      else if (clean[i] === "}") depth--;
      i++;
    }
    if (depth !== 0) continue;
    const body = clean.slice(m.index + m[0].length, i - 1);
    if (!body.trim()) {
      const line = lineOffset + src.slice(0, m.index).split("\n").length;
      const snippet = src.slice(m.index, Math.min(src.length, i)).replace(/\s+/g, " ").trim().slice(0, 80);
      hits.push({ file, line, snippet });
    }
  }
  return hits;
}

export function scanRepoEmptyCatches(root) {
  const all = [];
  const byFile = {};
  const files = walkRuntimeJs(root).sort();
  let scannedFiles = 0;
  for (const f of files) {
    const rel = path.relative(root, f).split(path.sep).join("/");
    const src = fs.readFileSync(f, "utf8");
    const hits = scanEmptyCatches(src, rel, 0);
    scannedFiles++;
    if (hits.length) {
      byFile[rel] = hits.length;
      all.push(...hits);
    }
  }
  const indexPath = path.join(root, "index.html");
  let inlineBlocks = 0;
  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, "utf8");
    const re = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    let m;
    while ((m = re.exec(html))) {
      const attrs = m[1] || "";
      if (/\bsrc\s*=/.test(attrs)) continue;
      if (!m[2].trim()) continue;
      inlineBlocks++;
      const lineOffset = html.slice(0, m.index).split("\n").length - 1;
      const hits = scanEmptyCatches(m[2], "index.html", lineOffset);
      if (hits.length) {
        byFile["index.html"] = (byFile["index.html"] || 0) + hits.length;
        all.push(...hits);
      }
    }
  }
  return { scannedFiles, inlineBlocks, byFile, hits: all };
}

export function checkSilentCatches({ root = DEFAULT_ROOT, baselinePath = null } = {}) {
  const bp = baselinePath || path.join(root, "tests/baselines/silent-catch-baseline.json");
  if (!fs.existsSync(bp)) {
    throw new Error(`Missing silent-catch baseline: ${bp}`);
  }
  const baseline = JSON.parse(fs.readFileSync(bp, "utf8"));
  const frozen = baseline.files || {};
  const scan = scanRepoEmptyCatches(root);
  const violations = [];
  const found = {};
  for (const h of scan.hits) {
    const key = h.file + "\0" + h.snippet;
    if (!found[key]) found[key] = [];
    found[key].push(h);
  }
  for (const hits of Object.values(found)) {
    const file = hits[0].file;
    const snippet = hits[0].snippet;
    const frozenFile = frozen[file];
    let allowed = 0;
    if (frozenFile && typeof frozenFile === "object") allowed = Number(frozenFile[snippet] || 0);
    if (hits.length > allowed) {
      for (const h of hits.slice(allowed)) {
        violations.push(h.file + ":" + h.line + " new empty catch (" + h.snippet + ")");
      }
    }
  }
  let totalFrozen = 0;
  for (const v of Object.values(frozen)) {
    if (v && typeof v === "object") totalFrozen += Object.values(v).reduce((a, b) => a + Number(b || 0), 0);
  }
  return {
    ok: violations.length === 0,
    scannedFiles: scan.scannedFiles,
    inlineBlocks: scan.inlineBlocks,
    totalFound: scan.hits.length,
    totalFrozen,
    violations,
    byFile: scan.byFile
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--write-baseline")) {
    const scan = scanRepoEmptyCatches(DEFAULT_ROOT);
    const ordered = {};
    for (const h of scan.hits) {
      if (!ordered[h.file]) ordered[h.file] = {};
      ordered[h.file][h.snippet] = (ordered[h.file][h.snippet] || 0) + 1;
    }
    const sorted = {};
    for (const k of Object.keys(ordered).sort()) {
      sorted[k] = {};
      for (const sn of Object.keys(ordered[k]).sort()) sorted[k][sn] = ordered[k][sn];
    }
    const total = scan.hits.length;
    const out = {
      schema: "pe-silent-catch-baseline-v1",
      note: "Frozen empty catch occurrences per runtime file and snippet (including inline index.html scripts). A new snippet, or more copies of a frozen snippet, fails CI.",
      total,
      files: sorted
    };
    const dest = path.join(DEFAULT_ROOT, "tests/baselines/silent-catch-baseline.json");
    fs.writeFileSync(dest, JSON.stringify(out, null, 2) + "\n");
    console.log(`Wrote ${dest} (${total} frozen across ${Object.keys(ordered).length} files)`);
    process.exit(0);
  }

  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  }

  test("1. scanner catches empty catch {} and comment-only catch, allows report/rethrow", () => {
    const bad = scanEmptyCatches("function f() {\n  try { play(); } catch {}\n}", "sample.js");
    assert.equal(bad.length, 1);
    assert.equal(bad[0].file, "sample.js");
    assert.equal(bad[0].line, 2);

    const badComment = scanEmptyCatches("try { x(); } catch (e) { /* ignore */ }", "sample.js");
    assert.equal(badComment.length, 1);

    const goodReport = scanEmptyCatches("try { x(); } catch (e) { console.warn(e); }", "sample.js");
    assert.equal(goodReport.length, 0);

    const goodRethrow = scanEmptyCatches("try { x(); } catch (e) { throw e; }", "sample.js");
    assert.equal(goodRethrow.length, 0);

    const inString = scanEmptyCatches('const s = "catch {}";', "sample.js");
    assert.equal(inString.length, 0);
  });

  test("2. repo runtime JS + inline index.html scripts have zero new empty catches", () => {
    const res = checkSilentCatches({ root: DEFAULT_ROOT });
    assert.equal(res.ok, true, res.violations.join(" | "));
    console.log(`   scanned ${res.scannedFiles} runtime JS files + ${res.inlineBlocks} inline scripts (${res.totalFound}/${res.totalFrozen} frozen)`);
  });

  console.log(`joh-140-silent-catch: ${passed}/${passed} passed`);
}
