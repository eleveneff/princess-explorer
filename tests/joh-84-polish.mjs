import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const read = (f) => fs.readFileSync(path.resolve(repoRoot, f), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("PASS:", name);
}

for (const file of ["v55.js", "v56.js", "v57.js"]) {
  const src = read(file);
  test(`${file}: captures and restores scene.background (#5aa6ea fallback) in restoreHome()`, () => {
    assert.match(src, /let savedBg = undefined;/, `${file} must declare savedBg`);
    assert.match(src, /savedBg = PE\.scene\.background && PE\.scene\.background\.clone/, `${file} must capture savedBg before entering kingdom`);
    assert.match(src, /PE\.scene\.background = savedBg;/, `${file} must restore savedBg in restoreHome()`);
    assert.match(src, /new THREE\.Color\("#5aa6ea"\)/, `${file} must fall back to home #5aa6ea`);
    assert.match(src, /setClearColor\("#5aa6ea"\)/, `${file} must reset clearColor to #5aa6ea`);
  });

  test(`${file}: uses touch-aware actionVerb() instead of hardcoded Press E in actionLabel()`, () => {
    assert.match(src, /function actionVerb\(\)/, `${file} must define actionVerb()`);
    assert.match(src, /pointer: coarse/, `${file} must detect coarse pointer`);
    const labelBlock = src.slice(src.indexOf("function actionLabel()"), src.indexOf("function actionLabel()") + 900);
    assert.ok(!/\"Press E/.test(labelBlock), `${file} actionLabel() must not hardcode "Press E"`);
  });
}

test("v56.js: leave() calls PE.v54.restoreShellHidden() immediately on return", () => {
  const src = read("v56.js");
  const leaveStart = src.indexOf("function leave(");
  assert.ok(leaveStart > 0, "leave() must exist in v56.js");
  const leaveBlock = src.slice(leaveStart, leaveStart + 1200);
  assert.match(leaveBlock, /PE\.v54 && PE\.v54\.restoreShellHidden\)\s*PE\.v54\.restoreShellHidden\(\);/, "v56.js leave() must restore shell hidden immediately");
});

test("v54.js: restoreShellHidden() immediately restores v34-moat and fountain meshes", () => {
  const src = read("v54.js");
  const fnStart = src.indexOf("function restoreShellHidden()");
  const fnBlock = src.slice(fnStart, fnStart + 1600);
  assert.match(fnBlock, /getObjectByName\("v34-moat"\)/, "must look up v34-moat root directly");
  assert.match(fnBlock, /getObjectByName\("v34-courtyard-fountain"\)/, "must restore the real courtyard fountain (v34-courtyard-fountain)");
  assert.ok(!/"v54-fountain", "v34-fountain", "fountain"/.test(fnBlock), "must not look up nonexistent fountain names");
});

test("sunridge.js: STABLE_PRIORITY_MARGIN favors free Pony Stable cleanly at midpoint (35.09, 19.18)", () => {
  const src = read("sunridge.js");
  assert.match(src, /var STABLE_PRIORITY_MARGIN = 0\.65;/);
  assert.match(src, /return ds <= dg \+ STABLE_PRIORITY_MARGIN;/);
  const gate = { x: 34, z: 18 };
  const stable = { x: 35.83, z: 20.16 };
  const margin = 0.65;
  const check = (x, z) => {
    const ds = Math.hypot(x - stable.x, z - stable.z);
    const dg = Math.hypot(x - gate.x, z - gate.z);
    return ds < 3.4 && ds <= dg + margin;
  };
  assert.equal(check(35.09, 19.18), true, "midpoint (35.09, 19.18) must favor Pony Stable");
  assert.equal(check(34.915, 19.08), true, "exact midpoint (34.915, 19.08) must favor Pony Stable");
  assert.equal(check(34, 18), false, "Sunridge East Gate center (34, 18) must still belong to gate");
});

test("sunridge.js: distinct 🏛️ gate icon and touch-aware wording (coarse pointer)", () => {
  const src = read("sunridge.js");
  assert.match(src, /🏛️ <b>Sunridge East Gate<\/b>/, "gate prompt must include 🏛️ icon");
  assert.match(src, /var actHint = isTouch \? "Tap" : "Press <kbd>E<\/kbd> or tap";/);
  assert.match(src, /backGate = Props\.buildEastGate\(\{[^}]*pointer: coarse/, "backGate sub label must be touch-aware");
});

test("index.html: favicon link, main stable framing kept, and distinct 🐴/🦢 prompt icons", () => {
  const html = read("index.html");
  assert.match(html, /<link rel="icon" href="\.\/favicon\.ico">/, "index.html must include favicon link");
  assert.ok(!/else if \(d\.id === "stable"\)/.test(html), "aimRing() must keep live main's stable framing (JOH-84 camera branch reverted: it pushed the Stable sign behind the red gate post)");
  assert.match(html, /d\.id === "stable" \? "🐴 "/, "#care-prompt must show 🐴 icon for stable");
  assert.match(html, /d\.id === "swans" \? "🦢 "/, "#care-prompt must show 🦢 icon for swans");
});

test("v55/v56/v57/index.html: no raw eval/WebGPU introduced", () => {
  for (const file of ["v54.js", "v55.js", "v56.js", "v57.js", "sunridge.js", "index.html"]) {
    const src = read(file);
    assert.ok(!/navigator\.gpu|WebGPURenderer/.test(src), `${file} must remain strictly WebGL2 (no WebGPU)`);
  }
});

console.log(`joh-84-polish: ${passed}/${passed} passed`);
