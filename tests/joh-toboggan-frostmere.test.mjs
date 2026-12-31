#!/usr/bin/env node
/**
 * Frostmere neon toboggan: entry, exit restore hooks, payout cap, v54 lock.
 * Pure Node. Run: node tests/joh-toboggan-frostmere.test.mjs
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const v54Hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1", "v54.js lock violated");

const html = read("index.html");
assert.ok(html.includes('<script src="neon-fx.js"></script>'), "index.html must load neon-fx.js");
assert.ok(html.includes('<script src="v64-toboggan.js"></script>'), "index.html must load v64-toboggan.js");
assert.ok(html.indexOf("neon-fx.js") < html.indexOf("v64-toboggan.js"), "neon-fx.js must load before the toboggan");

const neon = read("neon-fx.js");
assert.ok(neon.includes("9def5d648ae0fc4de8e2b4cf07932fbcf083abf5"), "neon-fx.js must record the CA source SHA");
assert.ok(neon.includes("createNeonFx"), "neon-fx.js must keep createNeonFx");
assert.ok(neon.includes("window.NeonFx") || neon.includes("root.NeonFx"), "PE classic build must expose NeonFx");

const ride = read("v64-toboggan.js");
assert.ok(ride.includes("PAY_PER_GAME = 10"), "ride must reuse the 10-coin per-play cap");
assert.ok(ride.includes("PAY_PER_DAY = 30"), "ride must reuse the 30-coin daily cap");
assert.ok(ride.includes("function restoreHost"), "ride must restore host scene/renderer state");
assert.ok(ride.includes("fx.exit()"), "ride must call neon-fx exit on leave");
assert.ok(ride.includes("v55-world"), "entry sign must attach to the Frostmere world");
assert.ok(!/navigator\.webdriver/.test(ride), "no harness-only live-path gate");

const v55 = read("v55.js");
assert.ok(v55.includes("8.08") && v55.includes("8.14"), "return spawn [8.08, 8.14] must stay");
assert.ok(v55.includes("GATE_PRICE") || read("frostmere-data.js").includes("GATE_PRICE = 40"), "40-coin Frostmere gate must stay");

const sandbox = {
  window: {},
  console,
  Math,
  Date,
  performance: { now: () => 0 }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(ride, sandbox);
const math = sandbox.PETobogganMath;
assert.ok(math, "PETobogganMath must load without THREE");

assert.equal(math.PAY_PER_GAME, 10);
assert.equal(math.PAY_PER_DAY, 30);
assert.equal(math.payoutFor(0, 0), 0);
assert.equal(math.payoutFor(1, 0), 1);
assert.equal(math.payoutFor(50, 0), 10, "per-play cap is 10");
assert.equal(math.payoutFor(50, 25), 5, "daily remainder caps the award");
assert.equal(math.payoutFor(50, 30), 0, "daily cap blocks further coins");
assert.equal(math.payoutFor(50, 40), 0);

const entry = math.ENTRY;
const fox = math.FOX_RUN;
const gap = Math.hypot(entry.x - fox.x, entry.z - fox.z);
assert.ok(gap >= fox.r + entry.r, "sled sign prompt must not overlap Fox Run quest radius");
assert.ok(Math.hypot(entry.x, entry.z) < 50, "entry stays inside the Frostmere basin");

const reading = {
  prompt: "What is the main idea?",
  choices: ["Aurora reads the sky today", "Aurora checks the dock now", "The hill is only shops here"],
  answer: 0,
  teach: "The passage is about reading the sky."
};
assert.ok(math.similarLengths(reading.choices), "gate choices must stay similar in length");
assert.ok(math.noPunctGiveaway(reading.choices), "gate choices must not use punctuation giveaways");

const lanesSeen = new Set();
let seq = 0;
const cycleRng = () => {
  seq += 1;
  return ((seq * 0.37) % 1);
};
for (let i = 0; i < 24; i++) {
  const shuffled = math.shuffleLanes(reading, cycleRng);
  assert.equal(shuffled.lanes.length, 3);
  assert.ok(shuffled.answerLane >= 0 && shuffled.answerLane <= 2);
  assert.equal(shuffled.lanes[shuffled.answerLane], reading.choices[0]);
  lanesSeen.add(shuffled.answerLane);
}
assert.ok(lanesSeen.size >= 2, "answers must spread across lanes, not sit in one lane");

for (const view of [{ w: 1194, h: 834 }, { w: 1440, h: 900 }]) {
  const frame = math.framingSample(view);
  assert.equal(frame.underside, false, "chase camera must not sit under the sled");
  assert.equal(frame.sledOnScreen, true, "sled stays on screen at " + view.w + "x" + view.h);
  assert.equal(frame.roofVisible, true, "sled roof stays visible at " + view.w + "x" + view.h);
}

assert.ok(ride.includes("saved.fog"), "exit restore must put fog back");
assert.ok(ride.includes("saved.exposure"), "exit restore must put exposure back");
assert.ok(ride.includes("saved.toneMapping"), "exit restore must put tone mapping back");
assert.ok(ride.includes("min-width:64px") || ride.includes("min-width: 64px"), "touch steer buttons must be at least 48px");
assert.ok(ride.includes('id="v64-left"') && ride.includes('id="v64-right"'), "iPad left/right steer buttons required");

const pre = read("scripts/precheck.mjs");
assert.ok(pre.includes("tests/joh-toboggan-frostmere.test.mjs"), "toboggan test must be registered in precheck");

assert.ok(math.laneX(0, -1) > math.laneX(0, 0), "Left lane (-1) must be +X when camera faces +Z");
assert.ok(math.laneX(0, 1) < math.laneX(0, 0), "Right lane (+1) must be -X when camera faces +Z");
assert.ok(ride.includes("const rx = -ffz, rz = ffx;"), "framingSample must use rx = -ffz");
assert.ok(ride.includes("pose.x -= steer * 7.4 * dt;"), "steering must map Right to -X");
assert.ok(ride.includes('["joy", "act", "v55-quest", "hud", "badges", "hint", "prompt", "v55-note", "gear", "zoom", "touch-toggle", "shop-btn", "v4-btn", "pe-postcards-btn", "pe-sky-btn"]'), "hideWalkUi must hide walk cards and walk chrome, including the v55-note unlock card");
assert.ok(ride.includes("body.v64-riding #v55-note"), "ride CSS must hide the v55-note unlock card");
assert.ok(ride.includes("body.v64-riding #pe-postcards-btn") && ride.includes("body.v64-riding #gear") && ride.includes("body.v64-riding #shop-btn"), "ride CSS must hide Book, settings, and shop chrome");
assert.ok(ride.includes("o.isInstancedMesh && typeof o.dispose === " + JSON.stringify("function") + " && !(o.userData && o.userData.shared)"), "disposeRide must release neon-fx InstancedMesh instance buffers");
assert.ok(!ride.includes("lanes.innerHTML"), "must not rewrite lanes.innerHTML every frame");
assert.ok(ride.includes("setPointerCapture"), "touch steer must capture pointer on pointerdown");
assert.ok(!ride.includes("quiet: false"), "must respect Reduce Motion instead of hardcoding quiet: false");
assert.ok(ride.includes("!document.hidden && !root.__videoPause"), "hookRender must gate updateRide on hidden and __videoPause");
assert.ok(ride.includes("disposeSign()") && ride.includes("signOwned"), "signRoot must track and dispose GPU resources");
assert.ok(ride.includes('"envMap"') && ride.includes('"alphaMap"') && ride.includes('"emissiveMap"'), "releaseObj must dispose extended texture slots");
assert.ok(ride.includes("similarLengths(cand.choices)") && ride.includes("noPunctGiveaway(cand.choices)"), "pickQuestion must enforce similarLengths and noPunctGiveaway");
assert.ok(!ride.includes("makeGlowField"), "ride must not draw square coin halo cards");
assert.ok(ride.includes("26 + (i % 14)") && ride.includes("16 + ((i * 11) % (LEN + 8))"), "stars must stay in the sky ahead of the start camera");
assert.ok(ride.includes("starMap") && ride.includes("createRadialGradient"), "stars must use a round sprite so a near point cannot read as a white square");
assert.ok(ride.includes('pose.coins === 1 ? " sparkle coin" : " sparkle coins"'), "finish card must pluralize coin and gate counts");
assert.ok(ride.includes("MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })"), "gate boards must stay unlit so lane text keeps contrast");
assert.ok(ride.includes("PlaneGeometry(3.22, 2.35)"), "gate boards must stay narrower than the 3.55 m lane so neighboring answers do not fuse");

console.log("PASS joh-toboggan-frostmere (entry gap " + gap.toFixed(2) + " m, payout cap 10/30, v54 locked)");
