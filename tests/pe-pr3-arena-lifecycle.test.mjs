#!/usr/bin/env node
/**
 * Pure-Node unit tests for Princess Explorer PR 3 — Arena Lifecycle & Sunridge Hardening.
 * Covers sunridge.js, fencing.js, and jiujitsu.js:
 *  - rAF tracking & cancellation on pause / pagehide / visibilitychange / dispose
 *  - Tracked listener detachment (0 leaks) & no duplicate listeners on re-entry
 *  - PEMatch.disposeObjectGpu() routing on teardown
 *  - reducedMotion, mute/shell.sfx gating, and dt <= 0.05 clamping
 *  - Frozen read-only getDebugState()
 *  - Touch prompt copy ("Tap" on pointer: coarse) in sunridge.js
 *  - Locked v54.js SHA-256 check
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("PASS " + name);
}

function makeEmitter() {
  const map = new Map();
  let added = 0;
  let removed = 0;
  return {
    addEventListener(type, fn, opts) {
      added++;
      if (!map.has(type)) map.set(type, []);
      map.get(type).push({ fn, opts });
    },
    removeEventListener(type, fn) {
      removed++;
      const arr = map.get(type);
      if (!arr) return;
      const idx = arr.findIndex((r) => r.fn === fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
    emit(type, ev) {
      const arr = (map.get(type) || []).slice();
      for (const r of arr) r.fn(ev || { type });
    },
    count(type) {
      if (type) return (map.get(type) || []).length;
      let total = 0;
      for (const arr of map.values()) total += arr.length;
      return total;
    },
    stats() { return { added, removed, active: this.count() }; }
  };
}

function makeEl(id = "") {
  const classes = new Set();
  const em = makeEmitter();
  return {
    id,
    textContent: "",
    innerHTML: "",
    style: { cssText: "", display: "" },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    setAttribute() {},
    querySelector() { return makeEl(); },
    appendChild() {},
    addEventListener: em.addEventListener,
    removeEventListener: em.removeEventListener,
    emit: em.emit,
    count: em.count,
    stats: em.stats
  };
}

function makeVec3(x = 0, y = 0, z = 0) {
  return {
    x, y, z,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  };
}

function makeNode(name = "") {
  const node = {
    name,
    visible: true,
    isMesh: false,
    isGroup: true,
    parent: null,
    children: [],
    position: makeVec3(),
    rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    scale: makeVec3(1, 1, 1),
    userData: {},
    add(...objs) {
      for (const o of objs) {
        if (!o) continue;
        o.parent = this;
        this.children.push(o);
      }
    },
    remove(o) {
      const i = this.children.indexOf(o);
      if (i >= 0) { this.children.splice(i, 1); o.parent = null; }
    },
    traverse(fn) {
      fn(this);
      for (const c of this.children) if (c && c.traverse) c.traverse(fn);
    },
    lookAt() {},
    updateMatrix() {},
    updateMatrixWorld() {},
    updateProjectionMatrix() {}
  };
  return node;
}

function makeSunridgeEnv({ coarse = false, reduceMotion = false, sound = true } = {}) {
  const winEm = makeEmitter();
  const docEm = makeEmitter();
  const body = makeEl("body");
  const head = makeEl("head");
  const exitBtn = makeEl("castle-exit-btn");
  const elements = new Map([["castle-exit-btn", exitBtn]]);

  let nextRaf = 1;
  const rafCallbacks = new Map();
  const cancelledRafs = [];
  const sfxCalls = [];
  const disposedRoots = [];

  const scene = makeNode("scene");
  const camera = makeNode("camera");
  camera.aspect = 1194 / 834;
  const princess = makeNode("princess");
  scene.add(princess);

  const peState = { sound, reduceMotion: false, sunridge: { world: "home", gate: 1, reads: {}, proofs: {}, souvenir: 0, passport: 0 } };
  const renderer = { render() {} };

  const THREE = {
    Color: class { setHex() { return this; } set() { return this; } },
    Vector3: class { constructor(x = 0, y = 0, z = 0) { return makeVec3(x, y, z); } },
    Object3D: class { constructor() { return makeNode(); } lookAt() {} },
    Group: class { constructor() { return makeNode("group"); } },
    SphereGeometry: class { dispose() {} },
    RingGeometry: class { dispose() {} },
    MeshBasicMaterial: class { constructor() { this.dispose = () => {}; } },
    Mesh: class { constructor() { const n = makeNode("mesh"); n.isMesh = true; return n; } },
    InstancedMesh: class {
      constructor() {
        const n = makeNode("inst");
        n.isInstancedMesh = true;
        n.instanceMatrix = { needsUpdate: false };
        n.instanceColor = { needsUpdate: false };
        n.setMatrixAt = () => {};
        n.setColorAt = () => {};
        return n;
      }
    },
    BackSide: 1,
    DoubleSide: 2
  };

  const ctx = {
    console,
    Math,
    Date,
    performance: { now: () => 1000 },
    setTimeout: () => 101,
    clearTimeout: () => {},
    requestAnimationFrame(cb) {
      const id = nextRaf++;
      rafCallbacks.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      cancelledRafs.push(id);
      rafCallbacks.delete(id);
    },
    document: {
      hidden: false,
      readyState: "complete",
      body,
      head,
      getElementById: (id) => elements.get(id) || null,
      createElement: (tag) => makeEl(tag),
      addEventListener: docEm.addEventListener,
      removeEventListener: docEm.removeEventListener
    },
    window: null
  };

  ctx.window = {
    innerWidth: 1194,
    innerHeight: 834,
    __videoPause: false,
    matchMedia: (q) => ({
      matches: q.includes("pointer: coarse") ? coarse : (q.includes("prefers-reduced-motion") ? reduceMotion : false)
    }),
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    PEMatch: {
      disposeObjectGpu(root) { disposedRoots.push(root ? root.name || "unnamed" : "null"); }
    },
    PEWallet: {
      persist() {}, hud() {}, canSpend() { return true; }, spend() { return { ok: true }; }, getCoins() { return 100; }
    },
    PEZoneKit: {
      create: () => ({
        isActive: () => false,
        otherKingdomActive: () => false,
        removeGate() {},
        ensureGate() {},
        enter({ worldGroup }) { if (worldGroup && worldGroup.parent !== scene) scene.add(worldGroup); },
        leave({ worldGroup }) { if (worldGroup && worldGroup.parent) worldGroup.parent.remove(worldGroup); }
      }),
      fade(on, ms, cb) { if (cb) cb(); },
      disposeTree(root) { disposedRoots.push("fallback:" + (root ? root.name : "null")); },
      setZoneUiIsolated() {}
    },
    PELessonEngine: {
      create: () => ({
        isOpen: () => false,
        recentlyClosed: () => false,
        close() {},
        openReading() { return true; },
        openProof() { return true; },
        openTalk() { return true; }
      }),
      wordCount: (t) => String(t || "").split(/\s+/).filter(Boolean).length
    },
    PEColonialChars: {
      buildColonialWoman: () => makeNode("martha"),
      buildColonialMan: () => makeNode("george"),
      buildTownCrowd: () => makeNode("crowd")
    },
    PEColonialProps: {
      buildColonialTown: () => makeNode("town"),
      buildTrees: () => makeNode("trees"),
      buildEastGate: () => makeNode("gate")
    },
    PEMonumentVideo: { isOpen: () => false, open() {}, close() {} },
    PrincessExplorer: {
      scene,
      camera,
      princess,
      renderer,
      state: () => peState,
      groundH: () => 0,
      gfx43: { THREE },
      shell: { sfx: (name) => sfxCalls.push(name) }
    }
  };
  ctx.window.document = ctx.document;
  ctx.window.requestAnimationFrame = ctx.requestAnimationFrame;
  ctx.window.cancelAnimationFrame = ctx.cancelAnimationFrame;

  vm.createContext(ctx);
  vm.runInContext(read("sunridge.js"), ctx, { filename: "sunridge.js" });

  function tickRaf(ts) {
    const entries = Array.from(rafCallbacks.entries());
    rafCallbacks.clear();
    for (const [, cb] of entries) cb(ts);
  }

  return {
    sunridge: ctx.window.PrincessExplorer.sunridge,
    window: ctx.window,
    document: ctx.document,
    winEm,
    docEm,
    exitBtn,
    peState,
    princess,
    rafCallbacks,
    cancelledRafs,
    sfxCalls,
    disposedRoots,
    tickRaf,
    getPromptEl: () => elements.get("sunridge-prompt"),
    registerCreate(el) { elements.set(el.id, el); }
  };
}

function makeSportEnv(file, globalGameName, globalRulesName) {
  const winEm = makeEmitter();
  const docEm = makeEmitter();
  const disposedRoots = [];
  const sfxCalls = [];
  let stateObj = { sound: true, reducedMotion: false };

  const game = {
    build() {},
    init() {},
    update() {}
  };

  const makeArena = () => {
    const a = makeNode("v35-arena");
    a.userData = {};
    return a;
  };
  const arena = makeArena();
  const dyn = makeNode("dyn");
  arena.add(dyn);

  const ctx = {
    console,
    Math,
    Date,
    setTimeout: () => 1,
    clearTimeout: () => {},
    document: {
      hidden: false,
      readyState: "complete",
      head: makeEl("head"),
      body: makeEl("body"),
      getElementById: () => null,
      createElement: () => Object.assign(makeEl(), {
        getContext: () => ({
          fillStyle: "", strokeStyle: "", lineWidth: 1,
          fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
          createLinearGradient: () => ({ addColorStop() {} })
        })
      }),
      addEventListener: docEm.addEventListener,
      removeEventListener: docEm.removeEventListener
    },
    window: null
  };
  ctx.window = {
    __videoPause: false,
    matchMedia: () => ({ matches: false }),
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    [globalGameName]: game,
    PESfx: { play: (name) => { sfxCalls.push(name); return true; }, muted: () => false },
    PrincessExplorer: {
      state: () => stateObj,
      princess: makeNode("princess"),
      chars: { wearPrincess() {}, restorePrincess() {} }
    },
    PEMatch: {
      rotate: () => 0,
      sportLooks: () => [{ name: "Lila", id: "lila" }],
      indoor() {},
      parkScene() {},
      fillRoster: () => [],
      contact() {},
      showActor() {},
      setMask() {},
      paintLine() {},
      meter() {},
      lamp() {},
      clip: (s) => s,
      paceMul: () => 1,
      recap: () => "",
      attachRecap() {},
      watchClose() {},
      disposeObjectGpu(root) { disposedRoots.push(root ? root.name || "unnamed" : "null"); }
    }
  };
  ctx.window.document = ctx.document;

  vm.createContext(ctx);
  vm.runInContext(read(file), ctx, { filename: file });

  const shell = {
    THREE: {
      CanvasTexture: class { constructor() { this.dispose = () => {}; } },
      PlaneGeometry: class { dispose() {} },
      BoxGeometry: class { dispose() {} },
      SphereGeometry: class { dispose() {} },
      OctahedronGeometry: class { dispose() {} },
      MeshLambertMaterial: class { dispose() {} },
      MeshBasicMaterial: class { dispose() {} },
      InstancedMesh: class { constructor() { return makeNode("inst"); } },
      Mesh: class { constructor() { return makeNode("mesh"); } },
      Matrix4: class { makeTranslation() { return this; } scale() { return this; } },
      Vector3: class { set() { return this; } },
      PointLight: class { constructor() { return makeNode("light"); } },
      SRGBColorSpace: "srgb",
      FrontSide: 0
    },
    P: { x: 0, z: 1.5 },
    princess: ctx.window.PrincessExplorer.princess,
    D: (a) => a,
    walk() {},
    face() {},
    rArm: () => null,
    say() {},
    stat() {},
    best() {},
    add() {}
  };

  const state = { dyn, actor: makeNode("actor") };
  const input = { hit: {} };

  return {
    game,
    rules: ctx.window[globalRulesName],
    window: ctx.window,
    document: ctx.document,
    winEm,
    docEm,
    stateObj,
    disposedRoots,
    sfxCalls,
    shell,
    state,
    input
  };
}

// ---------- Tests ----------
test("1. sunridge.js tracks & cancels rAF on pause/pagehide/visibilitychange/dispose and clamps dt <= 0.05", () => {
  const env = makeSunridgeEnv();
  const s0 = env.sunridge.getDebugState();
  assert.equal(Object.isFrozen(s0), true, "getDebugState must be frozen/read-only");
  assert.equal(s0.rafCount, 1, "initial loop rAF tracked");
  assert.ok(s0.listenerCount >= 4, "lifecycle + keydown + exit listeners tracked");

  // Tick twice with huge 10s jump -> clamped to 0.05
  env.tickRaf(1000);
  env.tickRaf(11000);
  const s1 = env.sunridge.getDebugState();
  assert.equal(s1.lastDt, 0.05, "dt must be clamped to <= 0.05");
  assert.ok(s1.clock <= 0.07, "clock advances only by clamped dt");

  // Pause via pagehide
  env.winEm.emit("pagehide");
  const sHide = env.sunridge.getDebugState();
  assert.equal(sHide.hiddenPaused, true);
  assert.equal(sHide.paused, true);
  assert.equal(sHide.rafCount, 0, "rAF cancelled on pagehide");

  // Resume via pageshow
  env.winEm.emit("pageshow");
  const sShow = env.sunridge.getDebugState();
  assert.equal(sShow.hiddenPaused, false);
  assert.equal(sShow.paused, false);
  assert.equal(sShow.rafCount, 1, "rAF restarted on pageshow");

  // Pause via visibilitychange hidden
  env.document.hidden = true;
  env.docEm.emit("visibilitychange");
  assert.equal(env.sunridge.getDebugState().rafCount, 0, "rAF cancelled when document.hidden");

  env.document.hidden = false;
  env.docEm.emit("visibilitychange");
  assert.equal(env.sunridge.getDebugState().rafCount, 1, "rAF restarted when visible");

  // Explicit pause/resume
  env.sunridge.pause();
  assert.equal(env.sunridge.getDebugState().paused, true);
  assert.equal(env.sunridge.getDebugState().rafCount, 0);
  env.sunridge.resume();
  assert.equal(env.sunridge.getDebugState().paused, false);
  assert.equal(env.sunridge.getDebugState().rafCount, 1);

  // Dispose clears all rAFs and listeners
  env.sunridge.dispose();
  const sDisp = env.sunridge.getDebugState();
  assert.equal(sDisp.disposed, true);
  assert.equal(sDisp.rafCount, 0, "rAF count 0 after dispose");
  assert.equal(sDisp.listenerCount, 0, "tracked listeners 0 after dispose");
  assert.equal(env.winEm.count(), 0, "window listeners fully detached");
  assert.equal(env.docEm.count(), 0, "document listeners fully detached");
});

test("2. sunridge.js routes enter/leave/dispose GPU teardown through PEMatch.disposeObjectGpu()", () => {
  const env = makeSunridgeEnv();
  env.sunridge.enter();
  assert.equal(env.sunridge.getDebugState().active, true);
  assert.equal(env.sunridge.getDebugState().hasWorld, true);
  assert.equal(env.sunridge.getDebugState().hasSky, true);

  env.sunridge.leave(false);
  assert.equal(env.sunridge.getDebugState().active, false);
  assert.equal(env.sunridge.getDebugState().hasWorld, false);
  assert.equal(env.sunridge.getDebugState().hasSky, false);
  assert.ok(env.disposedRoots.includes("sunridge-world"), "sunridge-world disposed via PEMatch.disposeObjectGpu");
  assert.ok(env.disposedRoots.includes("sunridge-sky"), "sunridge-sky disposed via PEMatch.disposeObjectGpu");

  // Re-enter + dispose
  env.sunridge.enter();
  assert.equal(env.sunridge.getDebugState().active, true);
  env.sunridge.dispose();
  assert.equal(env.disposedRoots.filter((n) => n === "sunridge-world").length, 2);
});

test("3. sunridge.js gates reducedMotion, mute/shell.sfx, and uses touch-friendly prompt copy", () => {
  const rmEnv = makeSunridgeEnv({ reduceMotion: true, sound: false, coarse: true });
  assert.equal(rmEnv.sunridge.reducedMotion(), true);
  assert.equal(rmEnv.sunridge.muted(), true);
  assert.equal(rmEnv.sunridge.playSfx("coin"), false);
  assert.equal(rmEnv.sfxCalls.length, 0);

  const okEnv = makeSunridgeEnv({ reduceMotion: false, sound: true, coarse: true });
  assert.equal(okEnv.sunridge.reducedMotion(), false);
  assert.equal(okEnv.sunridge.muted(), false);
  assert.equal(okEnv.sunridge.playSfx("coin"), true);
  assert.deepEqual(okEnv.sfxCalls, ["coin"]);

  // Verify touch copy helper removes Press E inside Sunridge
  const src = read("sunridge.js");
  assert.ok(!/setPrompt\([^)]*Press <kbd>E<\/kbd>/.test(src), "sunridge.js interior prompts must use actionHint() instead of hardcoded Press E");
});

test("4. fencing.js enforces dt clamp, pause/resume, listener dedup, disposeObjectGpu, and frozen getDebugState", () => {
  const env = makeSportEnv("fencing.js", "PEFencing", "PEFenceRules");
  const baseListeners = env.rules.getDebugState().listenerCount;
  assert.ok(baseListeners >= 3, "pagehide/pageshow/visibilitychange tracked");

  // Repeated init() must not duplicate listeners
  env.game.init(env.state, env.shell);
  env.game.init(env.state, env.shell);
  assert.equal(env.rules.getDebugState().listenerCount, baseListeners, "no duplicate listeners on re-entry");
  assert.equal(env.rules.getDebugState().active, true);

  // dt clamp <= 0.05
  env.game.update(env.state, 9.5, env.input, env.shell);
  let dbg = env.game.getDebugState();
  assert.equal(Object.isFrozen(dbg), true);
  assert.equal(dbg.lastDt, 0.05);
  assert.equal(dbg.clock, 0.05);

  // Pause freezes clock
  env.game.pause();
  env.game.update(env.state, 0.03, env.input, env.shell);
  assert.equal(env.game.getDebugState().clock, 0.05, "clock frozen while paused");
  env.game.resume();

  // Hidden freezes clock
  env.document.hidden = true;
  env.docEm.emit("visibilitychange");
  env.game.update(env.state, 0.03, env.input, env.shell);
  assert.equal(env.game.getDebugState().clock, 0.05, "clock frozen while hidden");
  env.document.hidden = false;
  env.docEm.emit("visibilitychange");

  // Mute gating
  env.stateObj.sound = false;
  assert.equal(env.rules.isMuted(), true);
  assert.equal(env.rules.playSfx("hit"), false);

  // Dispose cleans up GPU + listeners
  env.game.dispose();
  dbg = env.rules.getDebugState();
  assert.equal(dbg.disposed, true);
  assert.equal(dbg.active, false);
  assert.equal(dbg.listenerCount, 0);
  assert.ok(env.disposedRoots.includes("dyn"), "fencing dyn disposed via PEMatch.disposeObjectGpu");
});

test("5. jiujitsu.js enforces dt clamp, pause/resume, listener dedup, disposeObjectGpu, and frozen getDebugState", () => {
  const env = makeSportEnv("jiujitsu.js", "PEJiu", "PEJiuRules");
  const baseListeners = env.rules.getDebugState().listenerCount;
  assert.ok(baseListeners >= 3, "pagehide/pageshow/visibilitychange tracked");

  env.game.init(env.state, env.shell);
  env.game.init(env.state, env.shell);
  assert.equal(env.rules.getDebugState().listenerCount, baseListeners, "no duplicate listeners on re-entry");
  assert.equal(env.rules.getDebugState().active, true);

  env.game.update(env.state, 4.2, env.input, env.shell);
  let dbg = env.game.getDebugState();
  assert.equal(Object.isFrozen(dbg), true);
  assert.equal(dbg.lastDt, 0.05);
  assert.equal(dbg.clock, 0.05);

  env.winEm.emit("pagehide");
  env.game.update(env.state, 0.03, env.input, env.shell);
  assert.equal(env.game.getDebugState().clock, 0.05, "clock frozen on pagehide");
  env.winEm.emit("pageshow");

  env.stateObj.muted = true;
  assert.equal(env.rules.isMuted(), true);
  assert.equal(env.rules.playSfx("right"), false);

  env.game.dispose();
  dbg = env.rules.getDebugState();
  assert.equal(dbg.disposed, true);
  assert.equal(dbg.active, false);
  assert.equal(dbg.listenerCount, 0);
  assert.ok(env.disposedRoots.includes("dyn"), "jiujitsu dyn disposed via PEMatch.disposeObjectGpu");
});

test("6. locked v54.js SHA-256 remains untouched", () => {
  const hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
  assert.equal(hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1");
});

console.log(`ALL ${passed}/${passed} PR 3 ARENA LIFECYCLE TESTS PASSED`);
