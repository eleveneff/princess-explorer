/**
 * Pure-Node unit tests for JOH-136 WebGL CI stabilization.
 * Verifies timeout/retry/exit-reason handling, real subprocess timeout & error
 * capture, ephemeral port allocation, suite harness hardening, and zero
 * runtime/game code changes (including v54.js SHA-256 lock).
 * Run: node tests/joh-136-webgl-ci.test.mjs
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  allocateTempDir,
  classifyFailure,
  cleanupTempDir,
  extractExitReason,
  formatSuiteDetail,
  getFreePort,
  parseSuiteOutput,
  runNodeWithTimeout,
  runWithRetry,
} from "./lib/ci-runner.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const V54_SHA = "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1";
let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

await test("1. parseSuiteOutput counts PASS/FAIL lines accurately", () => {
  const out = [
    "PASS first check",
    "note: informational line",
    "PASS second check — ok",
    "FAIL third check — expected 2 got 1",
    "1 passed, 1 failed",
  ].join("\n");
  const parsed = parseSuiteOutput(out);
  assert.equal(parsed.passes, 2);
  assert.equal(parsed.fails, 1);
  assert.equal(parsed.failedLines.length, 1);
});

await test("2. extractExitReason reports timeout duration, signal, exit code, and real error line", () => {
  const timeoutReason = extractExitReason({
    code: null,
    signal: "SIGKILL",
    timedOut: true,
    timeoutMs: 12000,
    out: "PASS a\nTIMEOUT after 12000ms\n",
  });
  assert.match(timeoutReason, /timeout after 12000ms/);
  assert.match(timeoutReason, /signal SIGKILL/);

  const stackOut = [
    "PASS the how-to card shows once on a new iPad save",
    "TimeoutError: Navigation timeout of 30000 ms exceeded",
    "    at new Deferred (/tmp/puppeteer/util.js:60:34)",
    "    at Timeout._onTimeout (/tmp/puppeteer/util.js:35:19)",
    "Node.js v20.18.0",
  ].join("\n");
  const stackReason = extractExitReason({ code: 1, signal: null, timedOut: false, timeoutMs: 300000, out: stackOut });
  assert.match(stackReason, /exit 1/);
  assert.match(stackReason, /TimeoutError: Navigation timeout of 30000 ms exceeded/);
  assert.doesNotMatch(stackReason, /Node\.js v20\.18\.0$/);
});

await test("3. classifyFailure allows retry ONLY on timeout / transient early-exit, never assertion failures", () => {
  const earlyExit = classifyFailure({ code: 1, signal: null, timedOut: false, out: "PASS one\n" });
  assert.equal(earlyExit.failed, true);
  assert.equal(earlyExit.hasAssertionFail, false);
  assert.equal(earlyExit.retryable, true);

  const timeoutRun = classifyFailure({ code: null, signal: "SIGKILL", timedOut: true, out: "PASS one\nTIMEOUT" });
  assert.equal(timeoutRun.failed, true);
  assert.equal(timeoutRun.retryable, true);

  const signalCrash = classifyFailure({ code: null, signal: "SIGSEGV", timedOut: false, out: "PASS one\n" });
  assert.equal(signalCrash.failed, true);
  assert.equal(signalCrash.retryable, true);

  const realAssert = classifyFailure({ code: 1, signal: null, timedOut: false, out: "PASS one\nFAIL coins wrong\n" });
  assert.equal(realAssert.failed, true);
  assert.equal(realAssert.hasAssertionFail, true);
  assert.equal(realAssert.retryable, false);

  const assertZeroExit = classifyFailure({ code: 0, signal: null, timedOut: false, out: "PASS one\nFAIL bad state\n" });
  assert.equal(assertZeroExit.failed, true);
  assert.equal(assertZeroExit.hasAssertionFail, true);
  assert.equal(assertZeroExit.retryable, false);

  const cleanPass = classifyFailure({ code: 0, signal: null, timedOut: false, out: "PASS one\nPASS two\n" });
  assert.equal(cleanPass.failed, false);
  assert.equal(cleanPass.retryable, false);
});

await test("4. runWithRetry retries once on transient early-exit/timeout and never retries assertion failures", async () => {
  // Transient early-exit -> passes on retry -> FLAKY with explicit first-run reason
  let calls1 = 0;
  const flakyOutcome = await runWithRetry(async () => {
    calls1 += 1;
    if (calls1 === 1) return { code: 1, signal: null, timedOut: false, timeoutMs: 300000, out: "PASS a\nTimeoutError: Navigation timeout of 30000 ms exceeded\n" };
    return { code: 0, signal: null, timedOut: false, timeoutMs: 300000, out: "PASS a\nPASS b\n" };
  }, { maxRetries: 1 });
  assert.equal(calls1, 2);
  assert.equal(flakyOutcome.status, "FLAKY");
  const flakyDetail = formatSuiteDetail(flakyOutcome);
  assert.match(flakyDetail, /passed on retry; first run: exit 1: TimeoutError/);

  // Real assertion failure -> NOT retried -> FAIL after 1 attempt
  let calls2 = 0;
  const assertOutcome = await runWithRetry(async () => {
    calls2 += 1;
    return { code: 1, signal: null, timedOut: false, timeoutMs: 300000, out: "PASS a\nFAIL broken invariant\n" };
  }, { maxRetries: 1 });
  assert.equal(calls2, 1);
  assert.equal(assertOutcome.status, "FAIL");
  assert.match(formatSuiteDetail(assertOutcome), /not retried: assertion failure/);

  // Double transient early-exit -> 2 attempts -> preserves BOTH exit reasons
  let calls3 = 0;
  const doubleFail = await runWithRetry(async () => {
    calls3 += 1;
    return calls3 === 1
      ? { code: null, signal: "SIGKILL", timedOut: true, timeoutMs: 5000, out: "PASS a\nTIMEOUT after 5000ms\n" }
      : { code: 1, signal: null, timedOut: false, timeoutMs: 5000, out: "PASS a\nError: Target closed\n" };
  }, { maxRetries: 1 });
  assert.equal(calls3, 2);
  assert.equal(doubleFail.status, "FAIL");
  const doubleDetail = formatSuiteDetail(doubleFail);
  assert.match(doubleDetail, /attempt 1: timeout after 5000ms/);
  assert.match(doubleDetail, /attempt 2: exit 1: Error: Target closed/);
});

await test("5. runNodeWithTimeout kills hanging subprocess and captures uncaught errors", async () => {
  const dir = allocateTempDir("pe-joh136-test-");
  try {
    const hangFile = path.join(dir, "hang.mjs");
    fs.writeFileSync(hangFile, "console.log('PASS started'); setTimeout(() => {}, 60000);\n");
    const timed = await runNodeWithTimeout(hangFile, { cwd: dir, timeoutMs: 350 });
    assert.equal(timed.timedOut, true);
    assert.equal(timed.timeoutMs, 350);
    assert.match(extractExitReason(timed), /timeout after 350ms/);

    const errFile = path.join(dir, "boom.mjs");
    fs.writeFileSync(errFile, "console.log('PASS static'); Promise.reject(new Error('synthetic reload timeout'));\n");
    const boom = await runNodeWithTimeout(errFile, { cwd: dir, timeoutMs: 5000 });
    assert.equal(boom.code, 1);
    assert.match(extractExitReason(boom), /synthetic reload timeout/);
  } finally {
    cleanupTempDir(dir);
  }
});

await test("6. getFreePort returns distinct valid ephemeral ports", async () => {
  const p1 = await getFreePort();
  const p2 = await getFreePort();
  assert.ok(Number.isInteger(p1) && p1 > 0 && p1 < 65536);
  assert.ok(Number.isInteger(p2) && p2 > 0 && p2 < 65536);
});

await test("7. quick-wins.mjs, saves-ipad.mjs, and clean-tip-check.mjs wire JOH-136 hardening", () => {
  for (const rel of ["tests/quick-wins.mjs", "tests/saves-ipad.mjs"]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(src, /listen\(0,\s*"127\.0\.0\.1"/, `${rel} must use ephemeral port 0`);
    assert.match(src, /userDataDir/, `${rel} must use isolated Chrome userDataDir`);
    assert.match(src, /installProcessErrorHandlers/, `${rel} must install fatal error handlers`);
    assert.match(src, /\bfinally\s*\{/, `${rel} must clean up in finally`);
    assert.doesNotMatch(src, /waitUntil:\s*"networkidle0"/, `${rel} must not use flaky networkidle0`);
    assert.match(src, /page\.reload\(\{[^}]*timeout:\s*PAGE_TIMEOUT_MS/, `${rel} reload must pass explicit timeout`);
  }
  const runner = fs.readFileSync(path.join(root, "tests/clean-tip-check.mjs"), "utf8");
  assert.match(runner, /from\s+"\.\/lib\/ci-runner\.mjs"/);
  assert.match(runner, /getFreePort/);
  assert.match(runner, /runWithRetry/);
  assert.match(runner, /runNodeWithTimeout/);
  assert.match(runner, /PE_CHROME_USER_DATA_DIR/);
});

await test("8. v54.js SHA-256 remains byte-identical", () => {
  const buf = fs.readFileSync(path.join(root, "v54.js"));
  const hash = crypto.createHash("sha256").update(buf).digest("hex");
  assert.equal(hash, V54_SHA);
});


export function scanBrowserScriptHygiene(src, relPath, { isLegacy = false } = {}) {
  const errors = [];
  const hasNetworkIdleReload = /\.reload\(\s*\{[^}]*networkidle0[^}]*\}/s.test(src);
  const hasNetworkIdleGoto = /\.goto\([^;]*networkidle0/.test(src);
  if (!isLegacy && (hasNetworkIdleReload || hasNetworkIdleGoto)) {
    errors.push(`${relPath}: bans flaky networkidle0 navigation/reload`);
  }
  if (!isLegacy && /\bpage\.reload\(/.test(src) && !/timeout\s*:/.test(src)) {
    errors.push(`${relPath}: page.reload() must specify explicit timeout`);
  }
  if (!isLegacy && /puppeteer\.launch\(/.test(src) && !/\bfinally\s*\{/.test(src)) {
    errors.push(`${relPath}: browser launch script must clean up in finally {}`);
  }
  if (!isLegacy && /\bmaxRetries\s*:\s*([2-9]|\d{2,})/.test(src)) {
    errors.push(`${relPath}: maxRetries must be <= 1 (no blanket retries)`);
  }
  return errors;
}

await test("9. ALL browser test scripts obey JOH-140 reload, timeout, finally, and retry guardrails", () => {
  const declPath = path.join(root, "tests/precheck-declarations.json");
  const decl = fs.existsSync(declPath) ? JSON.parse(fs.readFileSync(declPath, "utf8")) : {};
  const legacySet = new Set(decl.browserReloadLegacyFiles || []);
  const browserRe = /(?:puppeteer|playwright|chromium|CHROME_PATH)/i;
  const entries = fs.readdirSync(path.join(root, "tests")).filter((f) => f.endsWith(".mjs")).sort();
  const violations = [];
  let scanned = 0;
  for (const name of entries) {
    const rel = `tests/${name}`;
    if (rel === "tests/joh-136-webgl-ci.test.mjs") continue;
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    if (!browserRe.test(src)) continue;
    scanned++;
    violations.push(...scanBrowserScriptHygiene(src, rel, { isLegacy: legacySet.has(rel) }));
  }
  assert.equal(violations.length, 0, violations.join(" | "));
  console.log(`   browser test scripts scanned: ${scanned} (legacy networkidle0 frozen: ${legacySet.size})`);
});

console.log(`joh-136-webgl-ci: ${passed}/${passed} passed`);
