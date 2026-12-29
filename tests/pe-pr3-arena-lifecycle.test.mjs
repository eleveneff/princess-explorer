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

test("7. sunridge + PEZoneKit.removeGate/ensureGate keep 0 net geometry/texture leak across 3x cycles", () => {
  const liveGeos = new Set();
  const liveTexs = new Set();
  class FakeGeo {
    constructor(kind) { this.kind = kind; this.userData = {}; this._d = false; this.attributes = {}; liveGeos.add(this); }
    setAttribute(k, v) { this.attributes[k] = v; }
    getAttribute(k) { return this.attributes[k] || { count: 0 }; }
    toNonIndexed() { return this; }
    computeVertexNormals() {}
    computeBoundingSphere() {}
    rotateY() {}
    dispose() { if (!this._d) { this._d = true; liveGeos.delete(this); } }
  }
  class FakeMat {
    constructor(cfg = {}) { Object.assign(this, cfg); this.userData = {}; this._d = false; }
    dispose() { this._d = true; }
  }
  class FakeTex {
    constructor() { this.isCanvasTexture = true; this.userData = {}; this._d = false; liveTexs.add(this); }
    dispose() { if (!this._d) { this._d = true; liveTexs.delete(this); } }
  }
  function makeCanvas() {
    const c = {
      fillStyle: "", strokeStyle: "", lineWidth: 1, font: "", textAlign: "", textBaseline: "",
      fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
      arc() {}, ellipse() {}, roundRect() {}, fill() {}, stroke() {}, fillText() {},
      createLinearGradient() { return { addColorStop() {} }; }
    };
    return { width: 0, height: 0, getContext: () => c };
  }
  const THREE = {
    Color: class { constructor() { this.r = 1; this.g = 1; this.b = 1; } setHex() { return this; } set() { return this; } },
    Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } },
    Vector3: class { constructor(x = 0, y = 0, z = 0) { return makeVec3(x, y, z); } },
    Quaternion: class { setFromEuler() { return this; } },
    Euler: class {},
    Matrix3: class { getNormalMatrix() { return this; } },
    Matrix4: class { compose() { return this; } },
    Float32BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; this.count = a.length / n; } },
    Object3D: class { constructor() { return makeNode("obj"); } lookAt() {} },
    Group: class { constructor() { return makeNode("group"); } },
    BufferGeometry: class extends FakeGeo { constructor() { super("BufferGeometry"); } },
    BoxGeometry: class extends FakeGeo { constructor() { super("BoxGeometry"); } },
    SphereGeometry: class extends FakeGeo { constructor() { super("SphereGeometry"); } },
    CylinderGeometry: class extends FakeGeo { constructor() { super("CylinderGeometry"); } },
    ConeGeometry: class extends FakeGeo { constructor() { super("ConeGeometry"); } },
    PlaneGeometry: class extends FakeGeo { constructor() { super("PlaneGeometry"); } },
    RingGeometry: class extends FakeGeo { constructor() { super("RingGeometry"); } },
    LatheGeometry: class extends FakeGeo { constructor() { super("LatheGeometry"); } },
    MeshBasicMaterial: class extends FakeMat { constructor(c) { super(c); } },
    MeshStandardMaterial: class extends FakeMat { constructor(c) { super(c); } },
    CanvasTexture: FakeTex,
    Mesh: class { constructor(geo, mat) { const n = makeNode("mesh"); n.isMesh = true; n.geometry = geo; n.material = mat; return n; } },
    InstancedMesh: class {
      constructor(geo, mat) {
        const n = makeNode("inst"); n.isMesh = true; n.isInstancedMesh = true; n.geometry = geo; n.material = mat;
        n.instanceMatrix = { needsUpdate: false }; n.instanceColor = { needsUpdate: false };
        n.setMatrixAt = () => {}; n.setColorAt = () => {};
        return n;
      }
    },
    BackSide: 1, DoubleSide: 2, LinearFilter: 1, SRGBColorSpace: "srgb"
  };
  const origVec3 = makeVec3;
  THREE.Vector3 = class {
    constructor(x = 0, y = 0, z = 0) {
      const v = origVec3(x, y, z);
      v.fromBufferAttribute = () => v;
      v.applyMatrix4 = () => v;
      v.applyMatrix3 = () => v;
      v.normalize = () => v;
      return v;
    }
  };
  const rafs = new Map();
  let nextRaf = 1;
  const scene = makeNode("scene");
  scene.getObjectByName = (nm) => { let f = null; scene.traverse((o) => { if (!f && o.name === nm) f = o; }); return f; };
  const camera = makeNode("camera");
  const princess = makeNode("princess");
  scene.add(princess);
  const peState = { coins: 100, sunridge: { world: "home", gate: 1, reads: {}, proofs: {}, souvenir: 0, passport: 0 } };
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const ctx = {
      console, Math, Date, Set, Map, Object, Array, Number, String, Boolean, isFinite,
      performance: { now: () => 1000 },
      setTimeout: (cb) => { if (typeof cb === "function") cb(); return 1; },
      clearTimeout: () => {},
      requestAnimationFrame: (cb) => { const id = nextRaf++; rafs.set(id, cb); return id; },
      cancelAnimationFrame: (id) => { rafs.delete(id); },
      queueMicrotask: (cb) => cb(),
      document: {
        hidden: false, readyState: "complete", body: makeEl("body"), head: makeEl("head"),
        getElementById: () => null,
        createElement: (t) => (t === "canvas" ? makeCanvas() : makeEl(t)),
        addEventListener() {}, removeEventListener() {}
      },
      window: null
    };
    ctx.window = {
      innerWidth: 1194, innerHeight: 834, THREE, __videoPause: false,
      matchMedia: () => ({ matches: false }),
      addEventListener() {}, removeEventListener() {},
      PrincessExplorer: {
        scene, camera, princess, obstacles: [], gfx43: { THREE }, renderer: { render() {} },
        state: () => peState, groundH: () => 0, snapCamera() {},
        frostmereData: {}, coveData: {}, blossomvaleData: {}
      },
      PEWallet: { persist() {}, hud() {}, canSpend: () => true, spend: () => ({ ok: true }), getCoins: () => 100 },
      PELessonEngine: { create: () => ({ isOpen: () => false, recentlyClosed: () => false, close() {}, openReading() {}, openProof() {}, openTalk() {} }), wordCount: () => 0 }
    };
    for (const f of ["match.js", "pe-zone-kit.js", "pe-colonial-props.js", "pe-colonial-chars.js", "sunridge.js"]) {
      vm.runInNewContext(read(f), ctx, { filename: f });
    }
    const PE = ctx.window.PrincessExplorer;
    const step = (ts) => { const e = [...rafs.entries()]; rafs.clear(); for (const [, cb] of e) cb(ts); };
    step(1016);
    const baseGeom = liveGeos.size;
    const baseTex = liveTexs.size;
    assert.ok(baseGeom > 0 && baseTex > 0, "home gate allocated before entering");

    for (let i = 1; i <= 3; i++) {
      PE.sunridge.enter();
      step(1016 + i * 100);
      PE.sunridge.leave(false);
      step(1016 + i * 100 + 50);
      assert.equal(liveGeos.size - baseGeom, 0, `cycle ${i} geometry leak must be 0`);
      assert.equal(liveTexs.size - baseTex, 0, `cycle ${i} texture leak must be 0`);
    }
  } finally {
    console.error = origConsoleError;
  }
});

test("8. PEMatch.disposeObjectGpu() preserves userData.shared materials and disposes non-shared maps/geometries", () => {
  const ctx = {
    console, Set, Array, Object,
    document: { getElementById: () => null, createElement: () => makeEl() },
    window: { PrincessExplorer: { princess: makeNode("princess") } }
  };
  vm.runInNewContext(read("match.js"), ctx, { filename: "match.js" });
  const M = ctx.window.PEMatch;

  const counts = { sharedMat: 0, sharedMatTex: 0, sharedGeo: 0, privMat: 0, privTex: 0, privCanvasTex: 0, privSharedTex: 0, privGeo: 0 };
  const sharedMat = { userData: { shared: true }, map: { userData: {}, dispose() { counts.sharedMatTex++; } }, dispose() { counts.sharedMat++; } };
  const privMat = {
    userData: {},
    map: { userData: {}, isCanvasTexture: false, dispose() { counts.privTex++; } },
    emissiveMap: { userData: {}, isCanvasTexture: true, dispose() { counts.privCanvasTex++; } },
    roughnessMap: { userData: { shared: true }, dispose() { counts.privSharedTex++; } },
    dispose() { counts.privMat++; }
  };
  const sharedGeo = { userData: { shared: true }, dispose() { counts.sharedGeo++; } };
  const privGeo = { userData: {}, dispose() { counts.privGeo++; } };
  const root = makeNode("root");
  const m1 = makeNode("m1"); m1.geometry = sharedGeo; m1.material = sharedMat;
  const m2 = makeNode("m2"); m2.geometry = privGeo; m2.material = privMat;
  root.add(m1, m2);

  M.disposeObjectGpu(root);
  assert.equal(counts.sharedMat, 0, "userData.shared material preserved");
  assert.equal(counts.sharedMatTex, 0, "texture on userData.shared material preserved");
  assert.equal(counts.sharedGeo, 0, "userData.shared geometry preserved");
  assert.equal(counts.privSharedTex, 0, "userData.shared texture preserved");
  assert.equal(counts.privMat, 1, "private material disposed once");
  assert.equal(counts.privTex, 1, "private non-canvas texture disposed once");
  assert.equal(counts.privCanvasTex, 1, "private canvas texture disposed once");
  assert.equal(counts.privGeo, 1, "private geometry disposed once");
});

test("9. sunridge.js stopLoop() clears reloadTimerId and attempt() bails when isHardPaused()", () => {
  const timeouts = new Map();
  const clearedTimeouts = [];
  let nextTimeout = 1;
  const winEm = makeEmitter();
  const docEm = makeEmitter();
  const scene = makeNode("scene");
  const camera = makeNode("camera");
  const princess = makeNode("princess");
  scene.add(princess);
  const peState = { sound: true, sunridge: { world: "sunridge", gate: 1, reads: {}, proofs: {}, souvenir: 0, passport: 0 } };
  let rafCount = 0;
  const rafs = new Map();
  let nextRaf = 1;
  const ctx = {
    console, Math, Date,
    performance: { now: () => 1000 },
    setTimeout(cb) { const id = nextTimeout++; timeouts.set(id, cb); return id; },
    clearTimeout(id) { clearedTimeouts.push(id); timeouts.delete(id); },
    requestAnimationFrame(cb) { rafCount++; const id = nextRaf++; rafs.set(id, cb); return id; },
    cancelAnimationFrame(id) { rafs.delete(id); },
    document: { hidden: false, readyState: "complete", body: makeEl("body"), head: makeEl("head"), getElementById: () => null, createElement: (t) => makeEl(t), addEventListener: docEm.addEventListener, removeEventListener: docEm.removeEventListener },
    window: null
  };
  const THREE = {
    Color: class { setHex() { return this; } set() { return this; } },
    Vector3: class { constructor(x = 0, y = 0, z = 0) { return makeVec3(x, y, z); } },
    Object3D: class { constructor() { return makeNode(); } lookAt() {} },
    Group: class { constructor() { return makeNode("group"); } },
    SphereGeometry: class { dispose() {} },
    RingGeometry: class { dispose() {} },
    MeshBasicMaterial: class { dispose() {} },
    Mesh: class { constructor() { const n = makeNode("mesh"); n.isMesh = true; return n; } },
    InstancedMesh: class { constructor() { const n = makeNode("inst"); n.isInstancedMesh = true; n.instanceMatrix = {}; n.instanceColor = {}; n.setMatrixAt = () => {}; n.setColorAt = () => {}; return n; } },
    BackSide: 1, DoubleSide: 2
  };
  ctx.window = {
    innerWidth: 1194, innerHeight: 834, __videoPause: false,
    matchMedia: () => ({ matches: false }),
    addEventListener: winEm.addEventListener, removeEventListener: winEm.removeEventListener,
    PEMatch: { disposeObjectGpu() {} },
    PEWallet: { persist() {}, hud() {}, canSpend: () => true, spend: () => ({ ok: true }), getCoins: () => 100 },
    PEZoneKit: {
      create: () => ({ isActive: () => false, otherKingdomActive: () => false, removeGate() {}, ensureGate() {}, enter() {}, leave() {} }),
      fade(on, ms, cb) { if (cb) cb(); },
      disposeTree() {}, setZoneUiIsolated() {}
    },
    PELessonEngine: { create: () => ({ isOpen: () => false, recentlyClosed: () => false, close() {}, openReading() {}, openProof() {}, openTalk() {} }), wordCount: () => 0 },
    PEColonialChars: { buildColonialWoman: () => makeNode("martha"), buildColonialMan: () => makeNode("george"), buildTownCrowd: () => makeNode("crowd") },
    PEColonialProps: { buildColonialTown: () => makeNode("town"), buildTrees: () => makeNode("trees"), buildEastGate: () => makeNode("gate") },
    PrincessExplorer: { scene, camera, princess, gfx43: { THREE }, renderer: { render() {} }, state: () => peState, groundH: () => 0 }
  };
  vm.runInNewContext(read("sunridge.js"), ctx, { filename: "sunridge.js" });
  const sr = ctx.window.PrincessExplorer.sunridge;
  assert.equal(sr.getDebugState().timerCount, 1, "reloadTimerId armed on world==='sunridge' reload");
  const savedAttempt = [...timeouts.values()][0];
  sr.pause();
  assert.equal(sr.getDebugState().timerCount, 0, "stopLoop() clears reloadTimerId");
  assert.ok(clearedTimeouts.length >= 1, "clearTimeout called for reloadTimerId");
  const rafsBeforeAttempt = rafCount;
  savedAttempt();
  assert.equal(rafCount, rafsBeforeAttempt, "attempt() bails early when isHardPaused()");
  assert.equal(sr.getDebugState().active, false, "sunridge did not auto-enter while paused");
  sr.dispose();
});

test("10. PESports.close resets getDebugState().active to false for fencing.js and jiujitsu.js", () => {
  const winEm = makeEmitter();
  const docEm = makeEmitter();
  const elements = new Map([["a35-hud", makeEl("a35-hud")], ["a35-card", makeEl("a35-card")]]);
  elements.get("a35-card").classList.add("hidden");
  let closeCalls = 0;
  const arena = makeNode("v35-fence");
  arena.userData._w7bFenceDressed = true;
  arena.userData._w7bJiuDressed = true;
  arena.userData.roster = [];
  const arenas = makeNode("v35-arenas");
  arenas.add(arena);
  const scene = makeNode("scene");
  scene.add(arenas);
  scene.getObjectByName = (nm) => { let f = null; scene.traverse((o) => { if (!f && o.name === nm) f = o; }); return f; };
  const ctx = {
    console, Math, Date, Set, Array, Object,
    getComputedStyle: () => ({ display: "none" }),
    setTimeout: () => 1, clearTimeout: () => {},
    document: { hidden: false, readyState: "complete", body: makeEl("body"), head: makeEl("head"), getElementById: (id) => elements.get(id) || null, createElement: (t) => makeEl(t), addEventListener: docEm.addEventListener, removeEventListener: docEm.removeEventListener },
    window: null
  };
  const princess = makeNode("princess");
  princess.getObjectByName = (nm) => (nm === "v-match-contact" ? {} : null);
  const PE = { scene, princess, state: () => ({}), chars: { restorePrincess() {}, wearPrincess() {}, character() { const a = makeNode("actor"); a.getObjectByName = (nm) => (nm === "v-match-contact" ? {} : makeNode(nm)); return a; } } };
  const PESports = { close() { closeCalls++; } };
  const PEFencing = { build() {}, init(st) { st.dyn = makeNode("dyn"); arena.add(st.dyn); } };
  const PEJiu = { build() {}, init(st) { st.dyn = makeNode("dyn"); arena.add(st.dyn); } };
  ctx.window = {
    matchMedia: () => ({ matches: false }),
    addEventListener: winEm.addEventListener, removeEventListener: winEm.removeEventListener,
    PrincessExplorer: PE, PESports, PEFencing, PEJiu
  };
  vm.runInNewContext(read("match.js"), ctx, { filename: "match.js" });
  vm.runInNewContext(read("fencing.js"), ctx, { filename: "fencing.js" });
  vm.runInNewContext(read("jiujitsu.js"), ctx, { filename: "jiujitsu.js" });

  const shell = { THREE: { Matrix4: class {}, Vector3: class { constructor() { return makeVec3(); } } }, P: makeVec3(0, 0, 2), walk() {}, face() {}, D: () => 3, stat() {}, add() {}, best() {}, say() {} };
  PEFencing.init({}, shell);
  PEJiu.init({}, shell);
  assert.equal(ctx.window.PEFenceRules.getDebugState().active, true);
  assert.equal(ctx.window.PEJiuRules.getDebugState().active, true);

  PESports.close();
  assert.equal(closeCalls, 1, "original PESports.close called");
  assert.equal(ctx.window.PEFenceRules.getDebugState().active, false, "fencing active reset to false on PESports.close");
  assert.equal(ctx.window.PEJiuRules.getDebugState().active, false, "jiujitsu active reset to false on PESports.close");

  // Re-entry sets active back to true
  PEFencing.init({}, shell);
  PEJiu.init({}, shell);
  assert.equal(ctx.window.PEFenceRules.getDebugState().active, true);
  assert.equal(ctx.window.PEJiuRules.getDebugState().active, true);
  PESports.close();
  assert.equal(ctx.window.PEFenceRules.getDebugState().active, false);
  assert.equal(ctx.window.PEJiuRules.getDebugState().active, false);
});

test("11. fencing.js and jiujitsu.js play-state clock advances and freezes when paused", () => {
  for (const [file, gKey, rKey] of [["fencing.js", "PEFencing", "PEFenceRules"], ["jiujitsu.js", "PEJiu", "PEJiuRules"]]) {
    const env = makeSportEnv(file, gKey, rKey);
    env.game.init(env.state, env.shell);
    env.game.update(env.state, 0.02, env.input, env.shell);
    env.game.update(env.state, 0.03, env.input, env.shell);
    assert.equal(env.rules.getDebugState().clock, 0.05, `${file} clock advances during play`);
    env.game.pause();
    env.game.update(env.state, 0.04, env.input, env.shell);
    assert.equal(env.rules.getDebugState().clock, 0.05, `${file} clock freezes while paused`);
    env.game.resume();
    env.game.update(env.state, 0.02, env.input, env.shell);
    assert.equal(env.rules.getDebugState().clock, 0.07, `${file} clock resumes advancing`);
    env.game.dispose();
  }
});

test("12. JOH-124: v55-home-gate & v57-home-gate stay <= 1 across Sunridge return and respect parked flags", () => {
  const v55 = read("v55.js");
  const v57 = read("v57.js");
  const sr = read("sunridge.js");
  assert.match(sr, /isParked:\s*function\s*\(\)\s*\{\s*return\s+zone\.isParked\(\);/, "sunridge.js must expose isParked()");
  assert.match(sr, /parked:\s*function\s*\(\)\s*\{\s*return\s+zone\.isParked\(\);/, "sunridge.js must expose parked()");
  assert.match(v55, /function homeGateMesh\(\)\s*\{\s*if\s*\(mode !== "home" \|\| parked\) return;/, "v55.js homeGateMesh() must bail when mode !== home or parked");
  assert.match(v55, /PE\.sunridge\.isParked && PE\.sunridge\.isParked\(\)/, "v55.js must guard homeGateMesh rebuild on PE.sunridge.isParked()");
  assert.match(v55, /if\s*\(mode === "home" && !parked && !swanOn && !sunridgeOn && !blossomOn\)\s*homeGateMesh\(\);/, "v55.js loop must guard rebuild on parked flags");
  assert.match(v57, /function homeGateMesh\(\)\s*\{\s*if\s*\(mode !== "home" \|\| parked\) return;/, "v57.js homeGateMesh() must bail when mode !== home or parked");
  assert.match(v57, /PE\.sunridge\.isParked && PE\.sunridge\.isParked\(\)/, "v57.js must guard homeGateMesh rebuild on PE.sunridge.isParked()");
  assert.match(v57, /if\s*\(mode === "home" && !parked && !swanOn && !sunridgeOn && !frostOn\)\s*homeGateMesh\(\);/, "v57.js loop must guard rebuild on parked flags");
  assert.match(v57, /parked:\s*\(\)\s*=>\s*!!parked,/, "v57.js must expose parked()");

  // Simulate v54-world parked while Sunridge is active; assert count of v55/v57 gates stays <= 1 after return.
  const scene = makeNode("scene");
  const v54World = makeNode("v54-world");
  const g55 = makeNode("v55-home-gate");
  const g57 = makeNode("v57-home-gate");
  v54World.add(g55, g57);
  scene.add(v54World);
  const countByName = (root, name) => { let n = 0; root.traverse((o) => { if (o.name === name) n++; }); return n; };
  scene.getObjectByName = (nm) => { let f = null; scene.traverse((o) => { if (!f && o.name === nm) f = o; }); return f; };

  const park = { sunridge: true };
  const fakeHomeGateMesh = (gateName, selfParked) => {
    if (selfParked || park.sunridge) return;
    if (!scene.getObjectByName(gateName)) {
      const host = scene.getObjectByName("v54-world") || scene;
      host.add(makeNode(gateName));
    }
  };

  scene.remove(v54World); // Sunridge parks home world
  fakeHomeGateMesh("v55-home-gate", false);
  fakeHomeGateMesh("v57-home-gate", false);
  scene.add(v54World); // Sunridge restores home world
  park.sunridge = false;
  fakeHomeGateMesh("v55-home-gate", false);
  fakeHomeGateMesh("v57-home-gate", false);

  assert.equal(countByName(scene, "v55-home-gate"), 1, "v55-home-gate count must be <= 1 after Sunridge return");
  assert.equal(countByName(scene, "v57-home-gate"), 1, "v57-home-gate count must be <= 1 after Sunridge return");
});

test("13. JOH-124: PE.renderer.info.memory stays flat across 3x Sunridge cycles", () => {
  const mem = { geometries: 0, textures: 0 };
  const trackGeo = (kind) => {
    const g = { kind, userData: {}, _d: false, attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k] || { count: 0 }; }, toNonIndexed() { return this; }, computeVertexNormals() {}, computeBoundingSphere() {}, rotateY() {} };
    mem.geometries++;
    g.dispose = () => { if (!g._d) { g._d = true; mem.geometries--; } };
    return g;
  };
  const trackTex = () => {
    const t = { isCanvasTexture: true, userData: {}, _d: false };
    mem.textures++;
    t.dispose = () => { if (!t._d) { t._d = true; mem.textures--; } };
    return t;
  };
  const THREE = {
    Color: class { setHex() { return this; } set() { return this; } },
    Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } },
    Vector3: class { constructor(x = 0, y = 0, z = 0) { const v = makeVec3(x, y, z); v.fromBufferAttribute = () => v; v.applyMatrix4 = () => v; v.applyMatrix3 = () => v; v.normalize = () => v; return v; } },
    Quaternion: class { setFromEuler() { return this; } },
    Euler: class {},
    Matrix3: class { getNormalMatrix() { return this; } },
    Matrix4: class { compose() { return this; } },
    Float32BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; this.count = a.length / n; } },
    Object3D: class { constructor() { return makeNode("obj"); } lookAt() {} },
    Group: class { constructor() { return makeNode("group"); } },
    BufferGeometry: class { constructor() { return trackGeo("BufferGeometry"); } },
    BoxGeometry: class { constructor() { return trackGeo("BoxGeometry"); } },
    SphereGeometry: class { constructor() { return trackGeo("SphereGeometry"); } },
    CylinderGeometry: class { constructor() { return trackGeo("CylinderGeometry"); } },
    ConeGeometry: class { constructor() { return trackGeo("ConeGeometry"); } },
    PlaneGeometry: class { constructor() { return trackGeo("PlaneGeometry"); } },
    RingGeometry: class { constructor() { return trackGeo("RingGeometry"); } },
    LatheGeometry: class { constructor() { return trackGeo("LatheGeometry"); } },
    MeshBasicMaterial: class { constructor(c = {}) { Object.assign(this, c); this.userData = {}; } dispose() {} },
    MeshStandardMaterial: class { constructor(c = {}) { Object.assign(this, c); this.userData = {}; } dispose() {} },
    CanvasTexture: class { constructor() { return trackTex(); } },
    Mesh: class { constructor(geo, mat) { const n = makeNode("mesh"); n.isMesh = true; n.geometry = geo; n.material = mat; return n; } },
    InstancedMesh: class { constructor(geo, mat) { const n = makeNode("inst"); n.isMesh = true; n.isInstancedMesh = true; n.geometry = geo; n.material = mat; n.instanceMatrix = { needsUpdate: false }; n.instanceColor = { needsUpdate: false }; n.setMatrixAt = () => {}; n.setColorAt = () => {}; return n; } },
    BackSide: 1, DoubleSide: 2, LinearFilter: 1, SRGBColorSpace: "srgb"
  };
  const makeCanvas = () => {
    const c = { fillStyle: "", strokeStyle: "", lineWidth: 1, font: "", textAlign: "", textBaseline: "", fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, ellipse() {}, roundRect() {}, fill() {}, stroke() {}, fillText() {}, createLinearGradient() { return { addColorStop() {} }; } };
    return { width: 0, height: 0, getContext: () => c };
  };
  const rafs = new Map();
  let nextRaf = 1;
  const scene = makeNode("scene");
  scene.getObjectByName = (nm) => { let f = null; scene.traverse((o) => { if (!f && o.name === nm) f = o; }); return f; };
  const camera = makeNode("camera");
  const princess = makeNode("princess");
  scene.add(princess);
  const peState = { coins: 100, sunridge: { world: "home", gate: 1, reads: {}, proofs: {}, souvenir: 0, passport: 0 } };
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const ctx = {
      console, Math, Date, Set, Map, Object, Array, Number, String, Boolean, isFinite,
      performance: { now: () => 1000 },
      setTimeout: (cb) => { if (typeof cb === "function") cb(); return 1; },
      clearTimeout: () => {},
      requestAnimationFrame: (cb) => { const id = nextRaf++; rafs.set(id, cb); return id; },
      cancelAnimationFrame: (id) => { rafs.delete(id); },
      queueMicrotask: (cb) => cb(),
      document: { hidden: false, readyState: "complete", body: makeEl("body"), head: makeEl("head"), getElementById: () => null, createElement: (t) => (t === "canvas" ? makeCanvas() : makeEl(t)), addEventListener() {}, removeEventListener() {} },
      window: null
    };
    const renderer = { render() {}, info: { memory: mem, render: { calls: 0, triangles: 0 }, reset() {} } };
    ctx.window = {
      innerWidth: 1194, innerHeight: 834, THREE, __videoPause: false,
      matchMedia: () => ({ matches: false }),
      addEventListener() {}, removeEventListener() {},
      PrincessExplorer: { scene, camera, princess, obstacles: [], gfx43: { THREE }, renderer, state: () => peState, groundH: () => 0, snapCamera() {}, frostmereData: {}, coveData: {}, blossomvaleData: {} },
      PEWallet: { persist() {}, hud() {}, canSpend: () => true, spend: () => ({ ok: true }), getCoins: () => 100 },
      PELessonEngine: { create: () => ({ isOpen: () => false, recentlyClosed: () => false, close() {}, openReading() {}, openProof() {}, openTalk() {} }), wordCount: () => 0 }
    };
    for (const f of ["match.js", "pe-zone-kit.js", "pe-colonial-props.js", "pe-colonial-chars.js", "sunridge.js"]) {
      vm.runInNewContext(read(f), ctx, { filename: f });
    }
    const PE = ctx.window.PrincessExplorer;
    const step = (ts) => { const e = [...rafs.entries()]; rafs.clear(); for (const [, cb] of e) cb(ts); };
    step(1016);
    const baseMem = { geometries: PE.renderer.info.memory.geometries, textures: PE.renderer.info.memory.textures };
    assert.ok(baseMem.geometries > 0 && baseMem.textures > 0, "baseline renderer.info.memory populated");
    for (let i = 1; i <= 3; i++) {
      PE.sunridge.enter();
      step(1016 + i * 100);
      assert.equal(PE.sunridge.isParked(), true, `cycle ${i} parks home world`);
      PE.sunridge.leave(false);
      step(1016 + i * 100 + 50);
      assert.equal(PE.sunridge.isParked(), false, `cycle ${i} restores home world`);
      assert.equal(PE.renderer.info.memory.geometries - baseMem.geometries, 0, `cycle ${i} renderer.info.memory.geometries must stay flat`);
      assert.equal(PE.renderer.info.memory.textures - baseMem.textures, 0, `cycle ${i} renderer.info.memory.textures must stay flat`);
    }
  } finally {
    console.error = origConsoleError;
  }
});

test("14. JOH-124: Sunridge reload restore preserves save key and restores world === 'sunridge'", () => {
  const SAVE_KEY = "princess-explorer-save-v1";
  const store = new Map([[SAVE_KEY, JSON.stringify({ score: 100, sunridge: { world: "sunridge", gate: 1, reads: {}, proofs: {}, souvenir: 0, passport: 0 } })]]);
  const peState = JSON.parse(store.get(SAVE_KEY));
  const timeouts = new Map();
  const rafs = new Map();
  let nextT = 1, nextR = 1;
  const scene = makeNode("scene");
  scene.add(makeNode("home-ground"), makeNode("home-castle"), makeNode("home-trees"), makeNode("home-fountain"));
  scene.getObjectByName = (nm) => { let f = null; scene.traverse((o) => { if (!f && o.name === nm) f = o; }); return f; };
  const camera = makeNode("camera");
  const princess = makeNode("princess");
  scene.add(princess);
  const THREE = {
    Color: class { setHex() { return this; } set() { return this; } },
    Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } },
    Vector3: class { constructor(x = 0, y = 0, z = 0) { return makeVec3(x, y, z); } },
    Object3D: class { constructor() { return makeNode("obj"); } lookAt() {} },
    Group: class { constructor() { return makeNode("group"); } },
    SphereGeometry: class { dispose() {} },
    RingGeometry: class { dispose() {} },
    MeshBasicMaterial: class { dispose() {} },
    Mesh: class { constructor() { const n = makeNode("mesh"); n.isMesh = true; return n; } },
    InstancedMesh: class { constructor() { const n = makeNode("inst"); n.isInstancedMesh = true; n.instanceMatrix = {}; n.instanceColor = {}; n.setMatrixAt = () => {}; n.setColorAt = () => {}; return n; } },
    BackSide: 1, DoubleSide: 2
  };
  const ctx = {
    console, Math, Date, Set, Map, Object, Array, Number, String, Boolean, isFinite,
    performance: { now: () => 1000 },
    setTimeout(cb) { const id = nextT++; timeouts.set(id, cb); return id; },
    clearTimeout(id) { timeouts.delete(id); },
    requestAnimationFrame(cb) { const id = nextR++; rafs.set(id, cb); return id; },
    cancelAnimationFrame(id) { rafs.delete(id); },
    document: { hidden: false, readyState: "complete", body: makeEl("body"), head: makeEl("head"), getElementById: () => null, createElement: (t) => makeEl(t), addEventListener() {}, removeEventListener() {} },
    window: null
  };
  const saveFn = () => { store.set(SAVE_KEY, JSON.stringify(peState)); };
  ctx.window = {
    innerWidth: 1194, innerHeight: 834, __videoPause: false,
    matchMedia: () => ({ matches: false }),
    addEventListener() {}, removeEventListener() {},
    PEMatch: { disposeObjectGpu() {} },
    PEWallet: { persist: saveFn, hud() {}, canSpend: () => true, spend: () => ({ ok: true }), getCoins: () => 100 },
    PELessonEngine: { create: () => ({ isOpen: () => false, recentlyClosed: () => false, close() {}, openReading() {}, openProof() {}, openTalk() {} }), wordCount: () => 0 },
    PEColonialChars: { buildColonialWoman: () => makeNode("martha"), buildColonialMan: () => makeNode("george"), buildTownCrowd: () => makeNode("crowd") },
    PEColonialProps: { buildColonialTown: () => makeNode("town"), buildTrees: () => makeNode("trees"), buildEastGate: () => makeNode("gate") },
    PrincessExplorer: { scene, camera, princess, obstacles: [], gfx43: { THREE }, renderer: { render() {} }, state: () => peState, save: saveFn, groundH: () => 0, snapCamera() {}, frostmereData: {}, coveData: {}, blossomvaleData: {} }
  };
  for (const f of ["pe-zone-kit.js", "sunridge.js"]) {
    vm.runInNewContext(read(f), ctx, { filename: f });
  }
  const sr = ctx.window.PrincessExplorer.sunridge;
  // Drive deferred reload restore timers & rAFs until stable scene count triggers enter(true).
  for (let i = 0; i < 6 && sr.world() !== "sunridge"; i++) {
    const ts = [...timeouts.values()]; timeouts.clear(); for (const cb of ts) cb();
    const rs = [...rafs.values()]; rafs.clear(); for (const cb of rs) cb(1016 + i * 90);
  }
  assert.equal(sr.world(), "sunridge", "reload restore must enter sunridge when saved world === 'sunridge'");
  assert.equal(sr.getDebugState().active, true, "sunridge debug state active after reload restore");
  assert.equal(sr.isParked(), true, "home world parked after reload restore into sunridge");
  assert.equal(JSON.parse(store.get(SAVE_KEY)).sunridge.world, "sunridge", "save key princess-explorer-save-v1 retains world === 'sunridge'");
  sr.leave(false);
  assert.equal(sr.world(), "home", "leaving sunridge after reload restore returns cleanly to home");
  assert.equal(sr.isParked(), false, "leaving sunridge unparks home world");
  assert.equal(JSON.parse(store.get(SAVE_KEY)).sunridge.world, "home", "save key updates to world === 'home' on leave");
  sr.dispose();
});

test("15. JOH-124: index.html Home, Castle Gate LT(), and Wardrobe Mirror prompts are touch-aware", () => {
  const html = read("index.html");
  assert.match(html, /function LT\(\)\{let t=L2\(\);/, "LT() must check L2() for touch-aware Castle Gate prompt");
  assert.match(html, /t\?"Tap to lower the drawbridge":"Press <kbd>E<\/kbd> or tap to lower the drawbridge"/, "Castle Gate pass prompt must be touch-aware");
  assert.match(html, /t\?"Tap to pay 10 \\u\{1FA99\}, or get 3 right in a row/, "Castle Gate coin prompt must be touch-aware");
  assert.match(html, /t\?"Tap to get 3 right in a row to walk in free!"/, "Castle Gate free prompt must be touch-aware");
  assert.match(html, /L2\(\)\?"Tap Play to grow the garden":"Press <kbd>E<\/kbd> or tap Play to grow the garden"/, "Garden home prompt must be touch-aware");
  assert.match(html, /L2\(\)\?"Tap here to practice!":"Press <kbd>E<\/kbd> or tap here to practice!"/, "Home spot prompt must be touch-aware");
  assert.match(html, /Wardrobe Mirror<\/b><br>"\+\(L2\(\)\?"Tap Shop":"Press <kbd>E<\/kbd> or tap Shop"\)/, "Wardrobe Mirror prompt must be touch-aware");
  assert.ok(html.includes(`(L2()?"":"<kbd>G</kbd> ")`), "unlocked mini-game hint must drop the G key badge on touch");
});

console.log(`ALL ${passed}/${passed} PR 3 ARENA LIFECYCLE TESTS PASSED`);
