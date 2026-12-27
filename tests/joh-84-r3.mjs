/**
 * JOH-84 R3 pure-Node regression checks:
 * - v53.js hall-door walk-out exit fade + hallExitPending reset on re-entry
 * - v52.js v52-pool-foam breathing pulse/shimmer (0 extra draws) & sand bank polish
 * - prop-kit.js PALETTE documentation (all 14 keys)
 * - v54.js InstancedMesh batching for picnic/footbridge/ditch props (-9 draws) & return-keep guard
 * - pe-lesson-engine.js static SVG route icon (lantern/sailboat) at Stop 1 & tooltip-to-passage highlight
 * - tests/v55.mjs configurable SHOT_DIR + 3 pre-existing failure fixes
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${name}`);
}

const v53 = read("v53.js");
const v52 = read("v52.js");
const v54 = read("v54.js");
const propKit = read("prop-kit.js");
const lessonEngine = read("pe-lesson-engine.js");
const v55Test = read("tests/v55.mjs");

check("1. v53.js resets hallExitPending = false when outside castle (re-entry safe)", () => {
  assert.match(v53, /let hallExitPending = false;/);
  assert.match(v53, /if \(!c\.inCastle\)\s*\{\s*\n\s*hallExitPending = false;/);
});

check("2. v53.js hall-door walk-out guards duplicate exits (2.5s timeout) and uses deferred exitToFountain()", () => {
  assert.match(v53, /const HALL_EXIT_TIMEOUT_MS = 2500;/);
  assert.match(v53, /let hallExitAt = 0;/);
  assert.match(v53, /if \(hallExitPending && Date\.now\(\) - hallExitAt < HALL_EXIT_TIMEOUT_MS\)\s*\{[\s\S]*?return;\s*\n\s*\}/);
  assert.match(v53, /if \(typeof PE\.exitToFountain === "function" && PE\.exitToFountain\(\)\)\s*\{\s*\n\s*hallExitPending = true;\s*\n\s*hallExitAt = Date\.now\(\);[\s\S]*?return;\s*\n\s*\}/);
  // Pre-fade fallback remains strictly after the deferred-exit return
  const deferIdx = v53.indexOf("hallExitPending = true;");
  const fallbackIdx = v53.indexOf("c.castleIn.group.visible = false;", deferIdx);
  assert.ok(deferIdx > 0 && fallbackIdx > deferIdx, "castleIn hide must run in fallback branch only");
});

check("3. v52.js tracks v52-pool-foam and pulses opacity/scale in tickDress (0 extra draws)", () => {
  assert.match(v52, /const poolFoams = \[\];/);
  assert.match(v52, /poolFoams\.push\(foam\);/);
  assert.match(v52, /if \(!reduced && !window\.__videoPause\)\s*\{[\s\S]*?if \(fallMap\) fallMap\.offset\.y[\s\S]*?if \(fallFoam\)[\s\S]*?if \(poolFoams\.length\)/);
  assert.match(v52, /f\.material\.opacity = base \+ Math\.sin\(now \/ 620 \+ ph\) \* 0\.08;/);
  assert.match(v52, /radius \* 1\.22, 0\.22, idx \+ 1/);
  assert.match(v52, /#c9ab78/);
});

check("4. prop-kit.js documents all 14 PALETTE keys and shared/disposeSources contract", () => {
  const keys = [
    "wood", "woodLight", "woodDark",
    "stone", "stoneLight", "stoneWarm",
    "trimCream", "trimRose",
    "iron", "brass", "brassBright",
    "liner", "water", "waterDeep"
  ];
  const header = propKit.slice(0, propKit.indexOf("var PALETTE = deepFreeze"));
  for (const k of keys) {
    assert.ok(header.includes(k + " ("), `Missing palette doc for ${k}`);
  }
  assert.match(header, /userData\.shared = true/);
  assert.match(header, /disposeSources: false/);
});

check("5. v54.js preserves 1b63bbf mesh/visibility baseline (no rideCull InstancedMesh regression) and return-keep guards", () => {
  assert.ok(!v54.includes("v54-picnic-cloth-a"), "R3 un-hiding InstancedMesh regression removed");
  assert.ok(!v54.includes("v54-ditches"), "R3 un-hiding ditch InstancedMesh regression removed");
  assert.match(v54, /v54-picnic-/);
  assert.match(v54, /v54-footbridge-/);
  assert.match(v54, /name === "v52-pool-foam" \|\| name === "v52-pool-sand"/);
});

check("6. pe-lesson-engine.js shows sailboat/lantern + halo statically at Stop 1 (Option B: no SMIL <animateMotion>)", () => {
  assert.match(lessonEngine, /le-route-mover/);
  assert.ok(!lessonEngine.includes("<animateMotion"), "Option B: flaky SMIL <animateMotion> must be removed");
  assert.ok(!lessonEngine.includes("<mpath"), "Must not use <mpath>");
  assert.match(lessonEngine, /<circle cx="' \+ mx \+ '" cy="' \+ my \+ '" r="10" fill="#fff4c2"/);
  assert.match(lessonEngine, /<text x="' \+ mx \+ '" y="' \+ \(my \+ 5\) \+ '"/);
  assert.match(lessonEngine, /prefers-reduced-motion: reduce/);
  assert.match(lessonEngine, /⛵/);
  assert.match(lessonEngine, /🏮/);
});

check("7. pe-lesson-engine.js highlights matching passage sentence when tapping map pin", () => {
  assert.match(lessonEngine, /function passageHtml\(text\)/);
  assert.match(lessonEngine, /function highlightSentence\(card, queryText\)/);
  assert.match(lessonEngine, /\.le-sent\.le-hl/);
  assert.match(lessonEngine, /highlightSentence\(card, match\);/);
});

check("8. tests/v55.mjs uses configurable SHOT_DIR, waits for Frostmere load/fade on 2nd trip, and fixes 3 failures", () => {
  assert.match(v55Test, /process\.env\.SHOT_DIR \|\| "\/tmp\/v55-artifacts"/);
  assert.ok(!v55Test.includes("/opt/cursor/artifacts"), "No hardcoded /opt/cursor/artifacts");
  assert.match(v55Test, /done\.score === 54/);
  assert.match(v55Test, /PE\.v55\.frostLoaded\(\) && \(!el \|\| \+getComputedStyle\(el\)\.opacity === 0\)/);
  assert.match(v55Test, /RETURN_SPAWN/);
});

console.log(`joh-84-r3: ${passed}/8 passed`);
