// JOH-150: Verify EVERY movement key (W, Z, A, S, Arrows) produces zero movement while #v57-map is open
// and that held keys reset on map open/close. Pure-Node zero-browser pre-check.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const idxSrc = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const v57Src = fs.readFileSync(path.join(ROOT, "v57.js"), "utf8");
const resetSrc = fs.readFileSync(path.join(ROOT, "inputreset.js"), "utf8");

const MOVE_KEYS = [
  { code: "KeyW", key: "w" },
  { code: "KeyZ", key: "z" },
  { code: "KeyA", key: "a" },
  { code: "KeyS", key: "s" },
  { code: "ArrowUp", key: "ArrowUp" },
  { code: "ArrowDown", key: "ArrowDown" },
  { code: "ArrowLeft", key: "ArrowLeft" },
  { code: "ArrowRight", key: "ArrowRight" },
];

// 1. worldCovered() must include v57-map, v55-map, v56-map
const wcMatch = /function worldCovered\(\)\{[\s\S]*?return false\}/.exec(idxSrc);
assert.ok(wcMatch, "Could not locate worldCovered() in index.html");
for (const id of ["v55-map", "v56-map", "v57-map"]) {
  assert.ok(wcMatch[0].includes(`up("${id}")`), `worldCovered() must check ${id}`);
}

// 2. inputreset.js watch list must include v55-map, v56-map, v57-map, sunridge-lesson
const watchMatch = /const watch = \[[^\]]+\]/.exec(resetSrc);
assert.ok(watchMatch, "Could not locate watch array in inputreset.js");
for (const id of ["v55-map", "v56-map", "v57-map", "sunridge-lesson"]) {
  assert.ok(watchMatch[0].includes(`"${id}"`), `inputreset.js watch must include ${id}`);
}

// 3. v57.js must clear inputs on map open/close and include v57-map in paused()
assert.match(v57Src, /function openMap\(\)\s*\{[\s\S]*?clearMapInputs\(\)/, "v57.js openMap() must clear inputs");
assert.match(v57Src, /ev\.target\.id === "v57-map-x"[\s\S]{0,80}clearMapInputs\(\)/, "v57.js #v57-map-x close must clear inputs");
assert.match(v57Src, /paused:\s*\(\)\s*=>\s*\{[\s\S]*?v57-map[\s\S]*?classList\.contains\("show"\)/, "v57.js paused() must check #v57-map");

// 4. Execute index.html keydown & PT movement guard directly in VM with #v57-map open
const kdStart = idxSrc.indexOf('window.addEventListener("keydown",n=>{if((n.code==="KeyE"');
assert.ok(kdStart > -1, "Could not locate home keydown handler in index.html");
const kdEnd = idxSrc.indexOf('window.addEventListener("keyup",n=>{', kdStart);
assert.ok(kdEnd > kdStart, "Could not locate end of home keydown handler");
const kdSnippet = idxSrc.slice(kdStart, kdEnd);

let capturedKeydown = null;
const vt = {};
const ctxKd = vm.createContext({
  window: {
    addEventListener(type, fn) { if (type === "keydown") capturedKeydown = fn; },
    PrincessExplorer: { v55: null, v56: null, v57: { world: () => "home", parked: () => false }, sunridge: null },
    PEZoneKit: { isOverlayOpen: () => true, isInputBlocked: () => true },
  },
  mn: null,
  ra: false,
  qo: () => false,
  an: null,
  vt,
  gg: (n) => (n.key === "z" || n.key === "Z" ? "KeyZ" : n.code),
  zi: null,
  Jt: null,
  Ie: null,
  Ut: null,
  Fi: { style: { display: "none" }, click() {} },
  Ll() {},
  Eg() {},
  H2() {},
  W2() {},
  Md() {},
});
vm.runInContext(kdSnippet, ctxKd);
assert.equal(typeof capturedKeydown, "function", "keydown listener was not registered");

for (const mk of MOVE_KEYS) {
  capturedKeydown({ code: mk.code, key: mk.key, preventDefault() {} });
  assert.ok(!vt[mk.code], `keydown ${mk.code} must NOT populate vt while #v57-map is open`);
}

// 5. Execute the exact PT movement-axis expression from index.html with all keys forced true + map open
const ptStart = idxSrc.indexOf("function PT(n,e=n){");
assert.ok(ptStart > -1, "Could not locate PT() in index.html");
const ptBlockEnd = idxSrc.indexOf("let a=Math.hypot(i,s)", ptStart);
assert.ok(ptBlockEnd > ptStart, "Could not locate end of PT input block");
const ptSnippet = idxSrc.slice(ptStart, ptBlockEnd) + "return {i, s};}";

const allHeld = Object.fromEntries(MOVE_KEYS.map((mk) => [mk.code, true]));
const ctxPt = vm.createContext({
  Ga: { elapsedTime: 0 },
  qo: () => false,
  an: null,
  mn: null,
  ra: false,
  window: { PEZoneKit: { isOverlayOpen: () => true, isInputBlocked: () => true } },
  xt: () => ({ classList: { contains: () => true } }),
  vt: allHeld,
  Tn: { active: false, x: 0, y: 0 },
});
vm.runInContext(ptSnippet, ctxPt);
const move = ctxPt.PT(0.05);
assert.equal(move.i, 0, `PT horizontal input i must be 0 with #v57-map open (got ${move.i})`);
assert.equal(move.s, 0, `PT vertical input s must be 0 with #v57-map open (got ${move.s})`);

// Verify PT STILL moves when overlay is closed
ctxPt.window.PEZoneKit.isOverlayOpen = () => false;
ctxPt.vt = { KeyS: true };
const moveS = ctxPt.PT(0.05);
assert.equal(moveS.i, 1, `PT KeyS must resume movement (i=1) when map is closed (got ${moveS.i})`);
ctxPt.vt = { KeyA: true };
const moveA = ctxPt.PT(0.05);
assert.equal(moveA.i, -1, `PT KeyA must resume movement (i=-1) when map is closed (got ${moveA.i})`);

console.log("PASS joh-150-map-input-lock: all 8 movement keys blocked while #v57-map open, reset wired, resume verified");
