#!/usr/bin/env node
/**
 * PE-W7d pure-Node checks (zero browser):
 *  1. JOH-55: Every postcard ID in pe-postcards.js has a collectPostcard("<id>") call in v55/v56/v57.
 *  2. JOH-56: v56.js cc_compass is decoupled from the pools interaction, and boardRefs/clearBoardRefs
 *             keep v56Rose/v56TideBoard non-null on 2nd entry and null after exit.
 *  3. JOH-84: pe-zone-kit.js disposeTree() disposes shared geometry/texture 0 times and private 1 time.
 *  4. JOH-84: sunridge.js dispose() leaves 0 tracked listeners and cancels its RAF.
 *  5. JOH-54/59: v55 fm_snowflake radius tightened, release() reframes, postcard markers present,
 *                fixes.js guards bootOutdoors() background & clones fog, phone 390x844 exit button lifted.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok  " + name);
}

const pePostcards = read("pe-postcards.js");
const v55 = read("v55.js");
const v56 = read("v56.js");
const v57 = read("v57.js");
const fixes = read("fixes.js");
const indexHtml = read("index.html");
const zoneKitSrc = read("pe-zone-kit.js");
const sunridgeSrc = read("sunridge.js");

// 1. Every postcard ID in pe-postcards.js has a collectPostcard("<id>") call in v55/v56/v57
check("JOH-55: all pe-postcards.js IDs wired to collectPostcard()", () => {
  const itemsBlock = pePostcards.match(/const ITEMS = \[([\s\S]*?)\];/);
  assert.ok(itemsBlock, "Could not locate ITEMS array in pe-postcards.js");
  const ids = [...itemsBlock[1].matchAll(/\{\s*id:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 9, `Expected >= 9 postcard IDs, got ${ids.length}`);
  const zonesSrc = v55 + "\n" + v56 + "\n" + v57;
  const missing = ids.filter((id) => !new RegExp(`collectPostcard\\(\\s*"${id}"\\s*\\)`).test(zonesSrc));
  assert.deepEqual(missing, [], `Unwired postcard IDs: ${missing.join(", ")}`);
});

// 2. JOH-56: cc_compass decoupled from pools interaction + boardRefs/clearBoardRefs re-entry cycle
check("JOH-56: cc_compass decoupled from pools interaction & shrunk radius", () => {
  const poolsBlock = v56.match(/if\s*\(Math\.hypot\(PE\.princess\.position\.x\s*-\s*POOLS\.x[\s\S]*?return true;\s*\}/);
  assert.ok(poolsBlock, "Could not locate pools interaction block in v56.js");
  assert.ok(/collectPostcard\("cc_tide"\)/.test(poolsBlock[0]), "pools interaction should still award cc_tide");
  assert.ok(!/collectPostcard\("cc_compass"\)/.test(poolsBlock[0]), "pools interaction must NOT award cc_compass");
  assert.ok(/Math\.hypot\(p\.x - 2\.4, p\.z \+ 0\.2\)\s*<\s*2\.0/.test(v56), "cc_compass radius should be 2.0");
});

check("JOH-56: v56Rose & v56TideBoard re-entry cycle (non-null on 2nd entry, null after exit)", () => {
  const clearFnMatch = v56.match(/function clearBoardRefs\(root\)\s*\{[\s\S]*?\n  \}/);
  const refsFnMatch = v56.match(/function boardRefs\(\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(clearFnMatch && refsFnMatch, "Could not locate clearBoardRefs/boardRefs in v56.js");
  const makeWorld = (tag) => {
    const nodes = {
      "v56-rose": { name: "v56-rose", tag },
      "v56-tide-board": { name: "v56-tide-board", tag }
    };
    return { userData: {}, getObjectByName: (n) => nodes[n] || null };
  };
  let world = null;
  const ctx = {
    getWorld: () => world,
    setWorld: (w) => { world = w; }
  };
  const fn = vm.runInNewContext(
    `(function(){ let world = null; ${clearFnMatch[0]}; ${refsFnMatch[0]}; return { enter(w){ world = w; return boardRefs(); }, exit(){ clearBoardRefs(world); const prev = world; world = null; return prev; } }; })()`,
    ctx
  );
  // 1st entry & exit
  const w1 = makeWorld("trip1");
  fn.enter(w1);
  assert.ok(w1.userData.v56Rose && w1.userData.v56TideBoard, "1st entry refs must be non-null");
  fn.exit();
  assert.equal(w1.userData.v56Rose, null, "1st exit v56Rose must be null");
  assert.equal(w1.userData.v56TideBoard, null, "1st exit v56TideBoard must be null");
  // 2nd entry & exit
  const w2 = makeWorld("trip2");
  fn.enter(w2);
  assert.ok(w2.userData.v56Rose && w2.userData.v56TideBoard, "2nd entry refs must be non-null");
  assert.equal(w2.userData.v56Rose.tag, "trip2", "2nd entry must cache fresh rose node");
  assert.equal(w2.userData.v56TideBoard.tag, "trip2", "2nd entry must cache fresh tide board node");
  fn.exit();
  assert.equal(w2.userData.v56Rose, null, "2nd exit v56Rose must be null");
  assert.equal(w2.userData.v56TideBoard, null, "2nd exit v56TideBoard must be null");
});

// 3. JOH-84: pe-zone-kit.js disposeTree() skips userData.shared geometry/texture and disposes private once
check("JOH-84: disposeTree() disposes shared resources 0 times and private 1 time", () => {
  const mkEl = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, setAttribute() {}, appendChild() {}, removeChild() {} });
  const win = {
    PrincessExplorer: {},
    document: { body: mkEl(), head: mkEl(), createElement: mkEl, getElementById: () => null },
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false })
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(zoneKitSrc, { window: win, document: win.document, console, Math, Set, Map, Date, performance });
  const kit = win.PEZoneKit;
  assert.ok(kit && typeof kit.disposeTree === "function", "PEZoneKit.disposeTree missing");

  const counts = { sharedGeo: 0, sharedTex: 0, privGeo: 0, privTex: 0 };
  const sharedGeo = { userData: { shared: true }, dispose() { counts.sharedGeo++; } };
  const sharedTex = { userData: { shared: true }, dispose() { counts.sharedTex++; } };
  const privGeo = { userData: {}, dispose() { counts.privGeo++; } };
  const privTex = { userData: {}, dispose() { counts.privTex++; } };

  const meshA = { isMesh: true, geometry: sharedGeo, material: { map: sharedTex, dispose() {} } };
  const meshB = { isMesh: true, geometry: sharedGeo, material: { map: sharedTex, dispose() {} } };
  const meshC = { isMesh: true, geometry: privGeo, material: { map: privTex, dispose() {} } };
  const tree = { traverse(cb) { [tree, meshA, meshB, meshC].forEach(cb); } };

  kit.disposeTree(tree);
  assert.equal(counts.sharedGeo, 0, "shared geometry must be disposed 0 times");
  assert.equal(counts.sharedTex, 0, "shared texture must be disposed 0 times");
  assert.equal(counts.privGeo, 1, "private geometry must be disposed exactly once");
  assert.equal(counts.privTex, 1, "private texture must be disposed exactly once");
});

// 4. JOH-84: sunridge.js dispose() removes all tracked listeners & cancels RAF
check("JOH-84: sunridge.js dispose() leaves 0 tracked listeners and cancels RAF", () => {
  const activeListeners = new Map();
  let nextRaf = 1;
  const activeRafs = new Set();
  const cancelledRafs = [];
  const mkNode = (id) => ({
    id: id || "",
    style: {},
    dataset: {},
    textContent: "",
    innerHTML: "",
    parentNode: null,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {},
    getAttribute() { return null; },
    appendChild(c) { if (c) c.parentNode = this; },
    removeChild(c) { if (c) c.parentNode = null; },
    addEventListener(type, fn) {
      const k = `${this._tag || "el"}:${type}`;
      if (!activeListeners.has(k)) activeListeners.set(k, new Set());
      activeListeners.get(k).add(fn);
    },
    removeEventListener(type, fn) {
      const k = `${this._tag || "el"}:${type}`;
      if (activeListeners.has(k)) activeListeners.get(k).delete(fn);
    }
  });
  const doc = mkNode("doc");
  doc._tag = "document";
  doc.body = mkNode("body"); doc.body._tag = "body";
  doc.head = mkNode("head"); doc.head._tag = "head";
  doc.createElement = () => mkNode("");
  doc.getElementById = () => null;
  doc.querySelector = () => null;
  doc.querySelectorAll = () => [];
  doc.readyState = "complete";

  const win = {
    _tag: "window",
    document: doc,
    location: { search: "", href: "http://localhost/" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame() { const id = nextRaf++; activeRafs.add(id); return id; },
    cancelAnimationFrame(id) { activeRafs.delete(id); cancelledRafs.push(id); },
    setTimeout: () => 1,
    clearTimeout() {},
    addEventListener(type, fn) {
      const k = `window:${type}`;
      if (!activeListeners.has(k)) activeListeners.set(k, new Set());
      activeListeners.get(k).add(fn);
    },
    removeEventListener(type, fn) {
      const k = `window:${type}`;
      if (activeListeners.has(k)) activeListeners.get(k).delete(fn);
    },
    PEWallet: { coins: () => 100, spend: () => true },
    PEZoneKit: {
      setZoneUiIsolated() {},
      disposeTree() {},
      makeSkyDome() { return { position: { copy() {} }, parent: null }; },
      create: () => ({ ensure: () => ({}), bag: () => ({}), gateOpen: () => false })
    },
    PELessonEngine: {
      wordCount: () => 0,
      create: () => ({ isOpen: () => false, open() {}, close() {} })
    },
    PEColonialChars: {},
    PEColonialProps: {},
    PrincessExplorer: {
      gfx43: { THREE: {} },
      scene: { add() {}, remove() {}, traverse() {} },
      camera: { position: { x: 0, y: 0, z: 0, set() {}, copy() {} }, lookAt() {} },
      princess: { position: { x: 0, y: 0, z: 0, set() {} }, rotation: { y: 0 }, visible: true },
      v54: {},
      state: () => ({})
    }
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(sunridgeSrc, {
    window: win,
    document: doc,
    location: win.location,
    localStorage: win.localStorage,
    requestAnimationFrame: win.requestAnimationFrame,
    cancelAnimationFrame: win.cancelAnimationFrame,
    setTimeout: win.setTimeout,
    clearTimeout: win.clearTimeout,
    performance: { now: () => 0 },
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON
  });

  const sr = win.PrincessExplorer.sunridge;
  assert.ok(sr && typeof sr.dispose === "function", "sunridge.dispose() missing");
  const beforeListeners = [...activeListeners.values()].reduce((s, set) => s + set.size, 0);
  const beforeRafs = activeRafs.size;
  assert.ok(beforeListeners > 0, "Expected tracked listeners before dispose()");
  assert.ok(beforeRafs > 0, "Expected active RAF before dispose()");

  sr.dispose();
  const afterListeners = [...activeListeners.values()].reduce((s, set) => s + set.size, 0);
  assert.equal(afterListeners, 0, `Expected 0 listeners after dispose(), got ${afterListeners}`);
  assert.equal(activeRafs.size, 0, `Expected 0 active RAFs after dispose(), got ${activeRafs.size}`);
  assert.ok(cancelledRafs.length > 0, "Expected cancelAnimationFrame() to be called");
});

// 5. Targeted static checks for JOH-54, JOH-55, JOH-84, JOH-59
check("JOH-54/55/84/59: targeted polish checks", () => {
  assert.ok(/Math\.hypot\(p\.x,\s*p\.z\s*\+\s*44\)\s*<\s*5\.0/.test(v55), "v55 fm_snowflake radius should be 5.0 at (0,-44)");
  assert.ok(/v55-postcard-markers/.test(v55), "v55 should create v55-postcard-markers");
  assert.ok(/release:\s*\(\)\s*=>\s*\{[\s\S]{0,120}frameCam\(\)/.test(v55), "v55 release() should call frameCam()");
  assert.ok(/v57-postcard-markers/.test(v57), "v57 should create v57-postcard-markers");
  assert.ok(/· postcard nearby/.test(v57), "v57 should append '· postcard nearby'");
  assert.ok(/isColor/.test(fixes), "fixes.js bootOutdoors() should guard THREE.Color replacement");
  assert.ok(/PE\.scene\.fog\.clone\(\)/.test(fixes), "fixes.js should clone fog to preserve fog type");
  assert.ok(/@media \(max-width:560px\)/.test(v56) && /bottom:174px !important/.test(v56), "v56 should offset #castle-exit-btn on max-width:560px");
  assert.ok(/bottom: 174px !important/.test(indexHtml), "index.html should offset #castle-exit-btn above E button on portrait phones");
});

console.log(`pe-w7d-postcards-polish: ${passed}/6 passed`);
