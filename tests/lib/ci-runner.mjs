/**
 * Pure-Node CI suite runner helpers for Princess Explorer (JOH-136).
 * Handles isolated temp dirs, free ephemeral port allocation, process-group
 * timeout termination, explicit exit-reason extraction, and retry-once ONLY
 * on timeout / transient early-exit (never on real assertion failures).
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const ERROR_LINE_RE = /(?:UnhandledPromiseRejection|TimeoutError|AssertionError|SyntaxError|ReferenceError|TypeError|RangeError|Error:|EADDRINUSE|ECONNREFUSED|ECONNRESET|ETIMEDOUT|Target closed|Protocol error|Session closed|Page crashed|Execution context was destroyed|Navigation timeout|Waiting failed|TIMEOUT)/;
const NOISE_TAIL_RE = /^(?:Node\.js v\d+|at\s+|\}\s*$|\{\s*$|code:\s|errno:\s|syscall:\s|address:\s|port:\s)/;

export function parseSuiteOutput(out = "") {
  const lines = String(out || "").split(/\r?\n/).map((l) => l.trim());
  const nonEmpty = lines.filter(Boolean);
  const failedLines = lines.filter((l) => /^FAIL\b/.test(l));
  const passes = lines.filter((l) => /^PASS\b/.test(l)).length;
  return { passes, fails: failedLines.length, failedLines, lines, nonEmpty };
}

export function extractErrorSnippet(out = "") {
  const { nonEmpty } = parseSuiteOutput(out);
  if (!nonEmpty.length) return "no output";
  const errLine = nonEmpty.find((l) => ERROR_LINE_RE.test(l));
  if (errLine) {
    const idx = nonEmpty.indexOf(errLine);
    const frame = nonEmpty.slice(idx + 1).find((l) => /^at\s+/.test(l));
    const snippet = frame ? `${errLine} (${frame})` : errLine;
    return snippet.slice(0, 220);
  }
  const meaningful = [...nonEmpty].reverse().find((l) => !NOISE_TAIL_RE.test(l));
  return (meaningful || nonEmpty[nonEmpty.length - 1]).slice(0, 220);
}

export function extractExitReason({ code = null, signal = null, timedOut = false, timeoutMs = 0, spawnError = null, out = "" } = {}) {
  const parts = [];
  if (timedOut) parts.push(`timeout after ${timeoutMs}ms`);
  if (spawnError) parts.push(`spawn error: ${spawnError}`);
  if (signal) parts.push(`signal ${signal}`);
  if (code !== null && code !== undefined) parts.push(`exit ${code}`);
  else if (!timedOut && !signal && !spawnError) parts.push("exit unknown");
  const snippet = extractErrorSnippet(out);
  if (snippet && snippet !== "no output") parts.push(snippet);
  else if (!timedOut) parts.push("no output");
  return parts.join(": ");
}

export function classifyFailure(run = {}, flakyPatterns = []) {
  const parsed = parseSuiteOutput(run.out);
  const realFails = parsed.failedLines.filter((l) => !flakyPatterns.some((re) => re.test(l)));
  const timedOut = !!run.timedOut || /\bTIMEOUT\b/.test(String(run.out || ""));
  const exitedBad = Boolean(run.spawnError || run.signal || timedOut || (run.code !== 0 && run.code !== null && run.code !== undefined) || run.code === null);
  const hasAssertionFail = realFails.length > 0;
  const failed = hasAssertionFail || exitedBad;
  // Retry once ONLY for timeout / transient early-exit with zero real assertion failures.
  const retryable = failed && !hasAssertionFail && (timedOut || Boolean(run.signal) || Boolean(run.spawnError) || (run.code !== 0 && run.code !== null && run.code !== undefined) || run.code === null);
  return {
    failed,
    hasAssertionFail,
    realFails,
    timedOut,
    retryable,
    passes: parsed.passes,
    fails: parsed.fails,
    failedLines: parsed.failedLines,
  };
}

export async function runWithRetry(execFn, { maxRetries = 1, flakyPatterns = [] } = {}) {
  const attempts = [];
  let attempt = 1;
  let result = await execFn(attempt);
  let cls = classifyFailure(result, flakyPatterns);
  attempts.push({ attempt, result, cls, reason: cls.failed ? extractExitReason(result) : "" });

  while (cls.retryable && attempt <= maxRetries) {
    attempt += 1;
    result = await execFn(attempt);
    cls = classifyFailure(result, flakyPatterns);
    attempts.push({ attempt, result, cls, reason: cls.failed ? extractExitReason(result) : "" });
  }

  let status = "PASS";
  if (cls.failed) status = "FAIL";
  else if (attempts.length > 1) status = "FLAKY";

  let retriedNote = "";
  if (attempts.length > 1) {
    const firstReason = attempts[0].reason;
    if (status === "FLAKY") {
      retriedNote = ` (passed on retry; first run: ${firstReason})`;
    } else {
      const lastReason = attempts[attempts.length - 1].reason;
      retriedNote = ` (retried once; attempt 1: ${firstReason}; attempt 2: ${lastReason})`;
    }
  } else if (status === "FAIL" && cls.hasAssertionFail) {
    retriedNote = " (not retried: assertion failure)";
  }

  return {
    result,
    cls,
    attempts,
    status,
    retriedNote,
    firstReason: attempts[0].reason,
  };
}

export function formatSuiteDetail(outcome) {
  const { cls, result, status, retriedNote } = outcome;
  const base = `${cls.passes} pass / ${cls.fails} fail${retriedNote}`;
  if (status === "FAIL") {
    if (cls.fails > 0) {
      const shown = cls.failedLines.slice(0, 3).map((l) => l.slice(0, 110)).join(" | ");
      return `${base} | ${shown}`;
    }
    const reason = extractExitReason(result);
    return `${base} (${reason})`;
  }
  return base;
}

export function allocateTempDir(prefix = "pe-ci-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function cleanupTempDir(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    // Best-effort cleanup of temp artifacts in finally/exit paths.
  }
}

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = addr && typeof addr === "object" ? addr.port : 0;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

function killProcessGroup(pid, signal = "SIGKILL") {
  if (!pid) return;
  if (process.platform !== "win32") {
    try {
      process.kill(-pid, signal);
      return;
    } catch (e) {
      // Fall back to direct kill if the process group already exited.
    }
  }
  try {
    process.kill(pid, signal);
  } catch (e) {
    // Process already exited.
  }
}

export function runNodeWithTimeout(file, { cwd, env, timeoutMs = 300000, execPath = process.execPath, args = [] } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const p = spawn(execPath, [file, ...args], {
      cwd,
      env: env || { ...process.env },
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let timedOut = false;
    let spawnError = null;
    let settled = false;

    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(t);
      resolve({
        code: code === undefined ? null : code,
        signal: signal || null,
        timedOut,
        timeoutMs,
        durationMs: Date.now() - started,
        spawnError,
        out,
      });
    };

    p.stdout.on("data", (d) => { out += d; });
    p.stderr.on("data", (d) => { out += d; });
    p.on("error", (err) => {
      spawnError = err ? String(err.message || err) : "unknown spawn error";
      finish(null, null);
    });
    const t = setTimeout(() => {
      timedOut = true;
      out += `\nTIMEOUT after ${timeoutMs}ms\n`;
      killProcessGroup(p.pid, "SIGKILL");
    }, timeoutMs);
    p.on("close", (code, signal) => finish(code, signal));
  });
}

export function installProcessErrorHandlers(label, cleanupFn) {
  let handling = false;
  const handle = async (kind, err) => {
    const msg = err && err.stack ? err.stack : String(err);
    console.error(`[${label}] FATAL ${kind}: ${msg}`);
    if (handling) {
      process.exit(1);
      return;
    }
    handling = true;
    try {
      if (typeof cleanupFn === "function") await cleanupFn();
    } catch (cleanupErr) {
      console.error(`[${label}] cleanup error after ${kind}: ${String(cleanupErr && cleanupErr.message || cleanupErr)}`);
    }
    process.exit(1);
  };
  process.on("unhandledRejection", (err) => { void handle("unhandledRejection", err); });
  process.on("uncaughtException", (err) => { void handle("uncaughtException", err); });
}
