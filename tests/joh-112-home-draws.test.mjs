import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// 1. Guardrails: v54.js locked SHA-256, zero WebGPU, zero silent empty catch blocks in touched files
const v54Buf = fs.readFileSync(path.join(ROOT, "v54.js"));
const v54Sha = crypto.createHash("sha256").update(v54Buf).digest("hex");
assert.equal(
  v54Sha,
  "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1",
  "v54.js SHA-256 must remain untouched"
);

const v63Src = read("v63.js");
const fixesSrc = read("fixes.js");
const castleSrc = read("pe-castle-upgrade.js");

for (const [name, src] of [["v63.js", v63Src], ["fixes.js", fixesSrc], ["pe-castle-upgrade.js", castleSrc]]) {
  assert.doesNotMatch(src, /navigator\.gpu|WebGPURenderer/, `${name} must not use WebGPU APIs`);
  assert.doesNotMatch(src, /catch\s*(?:\([^)]*\))?\s*\{\s*\}/, `${name} must not have silent empty catch blocks`);
}

// 2. v63.js: restoreAtmosphere() & syncHomeAfterReturn() wired on exit, handoff failure, and handoff timeout
assert.match(v63Src, /function\s+restoreAtmosphere\s*\(\)/, "v63.js must define restoreAtmosphere()");
assert.match(v63Src, /function\s+syncHomeAfterReturn\s*\(\)/, "v63.js must define syncHomeAfterReturn()");
const restoreCalls = v63Src.match(/restoreAtmosphere\(\)/g) || [];
const syncCalls = v63Src.match(/syncHomeAfterReturn\(\)/g) || [];
assert.ok(restoreCalls.length >= 3, `expected >= 3 restoreAtmosphere() calls (exit + handoff fail + timeout), got ${restoreCalls.length}`);
assert.ok(syncCalls.length >= 3, `expected >= 3 syncHomeAfterReturn() calls (exit + handoff fail + timeout), got ${syncCalls.length}`);
assert.match(
  v63Src,
  /if\s*\(ok === false\)\s*\{[\s\S]*?restoreHome\(\);[\s\S]*?restoreAtmosphere\(\);[\s\S]*?syncHomeAfterReturn\(\);[\s\S]*?\}/,
  "v63.js handoff failure (ok === false) must restore home, atmosphere, and sync home batch/cull"
);
assert.match(
  v63Src,
  /kingdomHandoff\.startedAt\s*>\s*2000\)\s*\{[\s\S]*?restoreHome\(\);[\s\S]*?restoreAtmosphere\(\);[\s\S]*?syncHomeAfterReturn\(\);[\s\S]*?\}/,
  "v63.js handoff timeout (>2000ms) must restore home, atmosphere, and sync home batch/cull"
);
assert.match(
  v63Src,
  /if\s*\(prevBg != null && PE\.scene\)\s*\{[\s\S]*?PE\.scene\.background = prevBg;[\s\S]*?prevBg = null;[\s\S]*?\}/,
  "v63.js restoreAtmosphere() must restore and clear prevBg"
);
assert.match(
  v63Src,
  /PE\.renderer\.setClearColor\(prevClearColor,\s*prevClearAlpha\)/,
  "v63.js restoreAtmosphere() must restore clearColor and clearAlpha"
);
assert.match(
  v63Src,
  /PE\.scene\.fog = prevFog/,
  "v63.js restoreAtmosphere() must restore fog"
);

// 3. fixes.js: cacheHome excludes pe-phase1c-, homeCull skips clobbering during swanOn, prepHome syncs courtyard batch
assert.match(
  fixesSrc,
  /\/sky\|water\|lawn\|mountain\|biscuit\|bridge\|shore\|foam\|wake\|gate\|castle\|v35-\|v46-skirt\|v57-sign\|pe-phase1c-\/\.test\(an\)/,
  "fixes.js cacheHome must exclude pe-phase1c- static batch from 12m distance hide"
);
assert.match(
  fixesSrc,
  /const swanOn = PE\.v63 && PE\.v63\.swan/,
  "fixes.js homeCull must check PE.v63.swan active/homeParked state"
);
assert.match(
  fixesSrc,
  /if\s*\(swanOn\)\s*\{[\s\S]*?homeCull\.force = true;[\s\S]*?homeCull\.px = null;[\s\S]*?homeCull\.pz = null;[\s\S]*?return;[\s\S]*?\}/,
  "fixes.js homeCull must force re-cull after swan ride without unhiding parked nodes during ride"
);
assert.match(
  fixesSrc,
  /PE\.fixes\.prepHome = \(\) => \{[\s\S]*?syncHomeBatch\(PE\.scene, PE\.gfx43 && PE\.gfx43\.THREE\);[\s\S]*?homeCull\.force = true;[\s\S]*?homeCull\(\);[\s\S]*?\}/,
  "fixes.js prepHome must call PECastleUpgrade.syncHomeBatch() and force homeCull()"
);

// 4. Runtime test of PECastleUpgrade.syncHomeBatch()
const sandbox = {
  PrincessExplorer: {
    v3: { castle: { inCastle: false } }
  },
  console
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(castleSrc, sandbox, { filename: "pe-castle-upgrade.js" });

const upgrade = sandbox.PECastleUpgrade;
assert.equal(typeof upgrade.syncHomeBatch, "function", "PECastleUpgrade.syncHomeBatch must be exported");

const fakeBatch = { name: "pe-phase1c-static-batch", visible: false };
const fakeScene = {
  getObjectByName(name) {
    return name === "pe-phase1c-static-batch" ? fakeBatch : null;
  }
};

// Outdoors: batch must be restored visible
sandbox.PrincessExplorer.v3.castle.inCastle = false;
const outBatch = upgrade.syncHomeBatch(fakeScene, null);
assert.equal(outBatch, fakeBatch);
assert.equal(fakeBatch.visible, true, "syncHomeBatch must make pe-phase1c-static-batch visible outdoors");

// Indoors: batch must be hidden
sandbox.PrincessExplorer.v3.castle.inCastle = true;
upgrade.syncHomeBatch(fakeScene, null);
assert.equal(fakeBatch.visible, false, "syncHomeBatch must hide pe-phase1c-static-batch while inside castle");

// Exit back outdoors: batch must reappear
sandbox.PrincessExplorer.v3.castle.inCastle = false;
upgrade.syncHomeBatch(fakeScene, null);
assert.equal(fakeBatch.visible, true, "syncHomeBatch must restore pe-phase1c-static-batch visibility on castle exit");

console.log("PASS joh-112-home-draws: v63 restoreAtmosphere/syncHomeAfterReturn (3 paths), fixes swanOn+prepHome+pe-phase1c- guard, syncHomeBatch ok, v54 locked, 0 WebGPU, 0 empty catch");
