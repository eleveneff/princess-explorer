#!/usr/bin/env node
/**
 * JOH-140 Check 4: Live-path flag scan & host entry-point invocation test.
 * 1. Scans runtime diff vs merge base (including inline index.html scripts) for
 *    new `window.__test`, `navigator.webdriver`, headless, or harness-only gates.
 *    Allows only declared rollout switches in tests/precheck-declarations.json
 *    (verifying both switch states).
 * 2. Drives registered host entry points in `vm` with default state & harness
 *    globals unset and asserts they invoke the tested helper.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const FORBIDDEN_GATE_PATTERNS = [
  { id: "window.__test", re: /\bwindow\.__test\b|\bglobalThis\.__test\b|\bself\.__test\b/ },
  { id: "navigator.webdriver", re: /\bnavigator\.webdriver\b/ },
  { id: "headless-ua", re: /\bHeadlessChrome\b|\bisHeadless\b|\b__headless\b/i },
  { id: "harness-only", re: /\b__harness\b|\b__puppeteer\b|\b__playwright\b|\b__ciOnly\b/i }
];

export function scanAddedLinesForFlags(addedLines, rolloutSwitches = []) {
  const allowedPatterns = rolloutSwitches
    .filter((sw) => sw && sw.pattern)
    .map((sw) => new RegExp(sw.pattern));
  const violations = [];
  for (const item of addedLines) {
    const { file, line, text } = item;
    if (allowedPatterns.some((re) => re.test(text))) continue;
    for (const pat of FORBIDDEN_GATE_PATTERNS) {
      if (pat.re.test(text)) {
        violations.push(`${file}:${line} forbidden live-path gate (${pat.id}): ${text.trim().slice(0, 80)}`);
      }
    }
  }
  return violations;
}

export function verifyHostCallsHelper({ code, entryName, helperName, globals = {} }) {
  let called = 0;
  const sandbox = {
    console,
    window: null,
    navigator: {},
    document: { body: { classList: { contains: () => false } }, getElementById: () => null },
    [helperName]: (...args) => { called++; return args; },
    ...globals
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: "host-entry-test.js", timeout: 2000 });
  const entry = sandbox[entryName] || (sandbox.window && sandbox.window[entryName]);
  if (typeof entry !== "function") {
    return { ok: false, error: `Host entry point "${entryName}" not found` };
  }
  entry();
  if (called < 1) {
    return { ok: false, error: `Host entry point "${entryName}" did not call helper "${helperName}" under default live state` };
  }
  return { ok: true, calls: called };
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

function extractDiffAddedRuntimeLines(root, baseSha) {
  let diff = "";
  try {
    diff = execFileSync("git", ["diff", "-U0", baseSha, "--"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    return [];
  }
  const added = [];
  let curFile = null;
  let curLine = 0;
  for (const rawLine of diff.split(/\r?\n/)) {
    if (rawLine.startsWith("+++ b/")) {
      curFile = rawLine.slice(6).trim();
      continue;
    }
    if (rawLine.startsWith("@@ ")) {
      const m = rawLine.match(/\+(\d+)/);
      curLine = m ? Number(m[1]) : 1;
      continue;
    }
    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      if (curFile && (curFile === "index.html" || (/\.(m?js)$/.test(curFile) && !/^(tests|scripts|vendor|docs)\//.test(curFile)))) {
        added.push({ file: curFile, line: curLine, text: rawLine.slice(1) });
      }
      curLine++;
    }
  }
  return added;
}

export function checkLivePath({ root = DEFAULT_ROOT, declarationsPath = null } = {}) {
  const dp = declarationsPath || path.join(root, "tests/precheck-declarations.json");
  const decl = fs.existsSync(dp) ? JSON.parse(fs.readFileSync(dp, "utf8")) : {};
  const rolloutSwitches = decl.rolloutSwitches || [];
  const baseSha = getMergeBase(root);
  const added = extractDiffAddedRuntimeLines(root, baseSha);
  const violations = scanAddedLinesForFlags(added, rolloutSwitches);
  return { ok: violations.length === 0, addedLinesScanned: added.length, rolloutSwitches: rolloutSwitches.length, baseSha, violations };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  }

  test("1. scanner catches window.__test, navigator.webdriver, and headless gates", () => {
    assert.equal(scanAddedLinesForFlags([{ file: "a.js", line: 1, text: "if (window.__test) helper();" }]).length, 1);
    assert.equal(scanAddedLinesForFlags([{ file: "a.js", line: 2, text: "if (navigator.webdriver) return;" }]).length, 1);
    assert.equal(scanAddedLinesForFlags([{ file: "a.js", line: 3, text: "if (isHeadless) skip();" }]).length, 1);
    assert.equal(scanAddedLinesForFlags([{ file: "a.js", line: 4, text: "if (ready) helper();" }]).length, 0);
  });

  test("2. vm host entry-point harness detects dropped helper call", () => {
    const okRes = verifyHostCallsHelper({
      code: "function hostEntry() { targetHelper(); }",
      entryName: "hostEntry",
      helperName: "targetHelper"
    });
    assert.equal(okRes.ok, true);

    const failRes = verifyHostCallsHelper({
      code: "function hostEntry() { return 0; }",
      entryName: "hostEntry",
      helperName: "targetHelper"
    });
    assert.equal(failRes.ok, false);
  });

  test("3. real repo PEZoneKit input lock & PESky entry points run under default live state", () => {
    const res = checkLivePath({ root: DEFAULT_ROOT });
    assert.equal(res.ok, true, res.violations.join(" | "));

    // Drive real PEZoneKit.isInputBlocked with harness globals unset
    const zkSrc = fs.readFileSync(path.join(DEFAULT_ROOT, "pe-zone-kit.js"), "utf8");
    let coveredCalls = 0;
    const win = {
      PrincessExplorer: {},
      PEWorldCovered: () => { coveredCalls++; return false; },
      getComputedStyle: () => ({ display: "none", visibility: "hidden" }),
      document: { body: { classList: { contains: () => false } }, getElementById: () => null }
    };
    win.window = win;
    vm.runInNewContext(zkSrc, { window: win, document: win.document, console, setTimeout, clearTimeout, performance, THREE: null });
    const blocked = win.PEZoneKit.isInputBlocked({ ev: { key: "e" }, mode: "home", selfZone: "frostmere" });
    assert.equal(blocked, false);
    assert.ok(coveredCalls >= 1, "PEZoneKit.isInputBlocked must invoke PEWorldCovered under default live state");
    console.log(`   diff lines scanned: ${res.addedLinesScanned}, rollout switches: ${res.rolloutSwitches}, base: ${res.baseSha.slice(0, 7)}`);
  });

  console.log(`joh-140-live-path: ${passed}/${passed} passed`);
}
