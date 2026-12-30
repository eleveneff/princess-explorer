/**
 * Pure-Node regression & mutation tests for JOH-143:
 * Blossomvale 40-coin gate bounded arrival wait & browser QA hygiene.
 * Run: node tests/joh-143-blossomvale-wait.test.mjs
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const V54_SHA = "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1";
let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

const blossomSrc = fs.readFileSync(path.join(root, "tests/blossomvale.mjs"), "utf8");
const decl = JSON.parse(fs.readFileSync(path.join(root, "tests/precheck-declarations.json"), "utf8"));

await test("1. tests/blossomvale.mjs replaces fixed 2500ms sleep with bounded polling wait", () => {
  assert.doesNotMatch(blossomSrc, /setTimeout\s*\(\s*r\s*,\s*2500\s*\)/, "fixed 2500ms sleep must be removed");
  assert.match(blossomSrc, /const ARRIVAL_TIMEOUT_MS\s*=\s*10000;/, "explicit bounded arrival timeout required");
  assert.match(blossomSrc, /const ARRIVAL_POLL_MS\s*=\s*100;/, "explicit poll interval required");
  assert.match(blossomSrc, /while\s*\(Date\.now\(\)\s*-\s*arrivalStart\s*<\s*ARRIVAL_TIMEOUT_MS\)/, "bounded polling loop required");
  assert.match(blossomSrc, /arrived\.world === "blossomvale" && arrived\.home && arrived\.vale/, "must wait for world swap completion only");
  assert.match(blossomSrc, /timedOut:\s*true,\s*elapsedMs:\s*arrivalElapsedMs/, "timeout must log timedOut, elapsedMs, and full arrival state");
});

await test("2. 40-coin gate assertion remains verbatim unchanged", () => {
  assert.match(
    blossomSrc,
    /check\("the 40-coin gate opens Blossomvale and parks home",\s*arrived\.world === "blossomvale" && arrived\.score === 40 && arrived\.home && arrived\.vale && arrived\.bloom === 1,\s*arrivalDetail\);/,
    "assertion condition must not be weakened"
  );
});

await test("3. tests/blossomvale.mjs complies with JOH-140/JOH-142 browser QA hygiene", () => {
  assert.doesNotMatch(blossomSrc, /networkidle0/, "networkidle0 is banned");
  assert.match(blossomSrc, /const PAGE_TIMEOUT_MS\s*=\s*90000;/, "90s page timeout required");
  assert.match(blossomSrc, /listen\(0,\s*"127\.0\.0\.1"/, "must use OS-assigned ephemeral port 0");
  assert.match(blossomSrc, /userDataDir/, "must use isolated Chrome userDataDir");
  assert.match(blossomSrc, /\bfinally\s*\{/, "must clean up in finally block");
  assert.match(blossomSrc, /installProcessErrorHandlers/, "must install fatal error handlers");
  assert.ok(!decl.browserReloadLegacyFiles.includes("tests/blossomvale.mjs"), "must be removed from shrink-only browserReloadLegacyFiles");
});

await test("4. 20-iteration simulated SwiftShader delay stress test (old fixed wait flakes, new bounded wait passes 20/20)", () => {
  const isGateAssertionPass = (a) =>
    a.world === "blossomvale" && a.score === 40 && a.home && a.vale && a.bloom === 1;

  function simulateV57State(t, swapDelayMs, { hang = false, scoreAfterPay = 40, bloomValue = 1 } = {}) {
    // Matches v57.js enter(false): payGate() runs synchronously before fade() finishes.
    if (hang || t < swapDelayMs) {
      return { world: "home", score: scoreAfterPay, home: false, vale: false, bloom: 0 };
    }
    return { world: "blossomvale", score: scoreAfterPay, home: true, vale: true, bloom: bloomValue };
  }

  function runBoundedWait(swapDelayMs, opts = {}) {
    const timeoutMs = 10000;
    const pollMs = 100;
    let t = 0;
    let arrived = null;
    let timedOut = true;
    while (t < timeoutMs) {
      arrived = simulateV57State(t, swapDelayMs, opts);
      if (arrived.world === "blossomvale" && arrived.home && arrived.vale) {
        timedOut = false;
        break;
      }
      t += pollMs;
    }
    return { arrived, timedOut, elapsedMs: t, ok: isGateAssertionPass(arrived) };
  }

  // Deterministic spread across fast (900ms) and slow SwiftShader (2600-4200ms) transitions
  const delays = [900, 1200, 1850, 2100, 2400, 2550, 2600, 2750, 2900, 3050, 3200, 3350, 3500, 3650, 3800, 3900, 4000, 4100, 4200, 2501];
  let oldFlakes = 0;
  let newPasses = 0;
  for (const d of delays) {
    const oldState = simulateV57State(2500, d);
    if (!isGateAssertionPass(oldState)) oldFlakes += 1;
    const res = runBoundedWait(d);
    assert.equal(res.timedOut, false, `delay ${d}ms should not time out`);
    assert.equal(res.ok, true, `delay ${d}ms should pass`);
    assert.ok(res.elapsedMs >= d && res.elapsedMs <= d + 100, `unexpected elapsedMs ${res.elapsedMs} for delay ${d}`);
    newPasses += 1;
  }
  assert.equal(oldFlakes, 15, "all 15 delays > 2500ms reproduce the exact old flake");
  assert.equal(newPasses, 20, "bounded wait passes 20/20 iterations");

  // Mutation proof 1: hung transition still times out and reports full state + elapsedMs
  const hung = runBoundedWait(99999, { hang: true });
  assert.equal(hung.timedOut, true);
  assert.equal(hung.elapsedMs, 10000);
  assert.equal(hung.ok, false);
  assert.deepEqual(hung.arrived, { world: "home", score: 40, home: false, vale: false, bloom: 0 });

  // Mutation proof 2: wrong coin deduction (80 -> 39) still fails the unchanged assertion
  const badCoins = runBoundedWait(2800, { scoreAfterPay: 39 });
  assert.equal(badCoins.timedOut, false);
  assert.equal(badCoins.ok, false);
  assert.equal(badCoins.arrived.score, 39);
});

await test("5. v54.js SHA-256 remains byte-identical", () => {
  const buf = fs.readFileSync(path.join(root, "v54.js"));
  const hash = crypto.createHash("sha256").update(buf).digest("hex");
  assert.equal(hash, V54_SHA);
});

console.log(`joh-143-blossomvale-wait: ${passed}/${passed} passed`);
