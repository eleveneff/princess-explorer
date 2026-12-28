import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function loadUmd(filename, globalName) {
  const fullPath = path.join(root, filename);
  const code = fs.readFileSync(fullPath, "utf8");
  const mod = { exports: {} };
  const sandbox = {
    module: mod,
    exports: mod.exports,
    console,
    Date,
    Math,
    Object,
    Array,
    Map,
    Set,
    WeakSet,
    Number,
    String,
    Error,
    parseFloat,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: fullPath });
  assert.ok(sandbox[globalName], `${globalName} global must be attached`);
  assert.equal(mod.exports, sandbox[globalName], `module.exports must match ${globalName}`);
  return mod.exports;
}

const PEWorldScale = loadUmd("pe-world-scale.js", "PEWorldScale");
const PECore = loadUmd("pe-core.js", "PECore");

let passed = 0;
const plain = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => assert.deepStrictEqual(plain(a), plain(b));
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

function makeFakeWindow() {
  const listeners = new Map();
  let nextTimerId = 1;
  const timers = new Map();
  const clearedTimeouts = [];
  const clearedIntervals = [];
  const canceledRafs = [];
  return {
    listeners,
    clearedTimeouts,
    clearedIntervals,
    canceledRafs,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      const set = listeners.get(type);
      if (set) set.delete(fn);
    },
    dispatch(type, evt) {
      const set = listeners.get(type);
      if (!set) return;
      for (const fn of Array.from(set)) fn(evt || {});
    },
    setTimeout(fn) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      clearedTimeouts.push(id);
      timers.delete(id);
    },
    setInterval(fn) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearInterval(id) {
      clearedIntervals.push(id);
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      canceledRafs.push(id);
      timers.delete(id);
    },
    matchMedia() {
      return { matches: false };
    }
  };
}

// =========================================================================
// pe-world-scale.js tests
// =========================================================================

test("pe-world-scale: BASE preset matches live 78f2ec2 runtime values", () => {
  assert.equal(PEWorldScale.ACTIVE_PRESET, "BASE");
  assert.equal(PEWorldScale.PRESETS.BASE, 1.0);
  const cfg = PEWorldScale.getConfig();
  assert.equal(cfg.baseSha, "78f2ec2");
  assert.equal(cfg.scale, 1.0);
  assert.equal(cfg.edge, 64);
  assert.equal(cfg.riverHalf, 3.4);
  assert.equal(cfg.cruise, 11.25);
  assert.equal(cfg.lawnInnerRadius, 12.5);
  same(cfg.moat, { x: 0, z: -1, mid: 9.94, clearRadius: 11 });
  same(cfg.basin, { x: 2, z: 56, r: 7.4 });
  same(cfg.spawn, { x: 0, y: 0, z: 16 });

  // Castle baseline
  same(cfg.castle.anchor, { x: 0, z: -1 });
  assert.equal(cfg.castle.keepMinHeight, 7.0);
  assert.equal(cfg.castle.keepMaxHeight, 10.4);
  assert.equal(cfg.castle.gatehouseWidth, 4.5);
  assert.equal(cfg.castle.gatehouseHeight, 4.45);
  assert.equal(cfg.castle.gatehouseZ, 5);

  // Zones
  same(cfg.zones.frostmere.gate, { x: -46, z: -52 });
  same(cfg.zones.cove.gate, { x: 13.4, z: 56 });
  same(cfg.zones.cove.house, { x: 0, z: 26 });
  same(cfg.zones.cove.pools, { x: 12, z: 10 });
  same(cfg.zones.cove.shells, { x: -10, z: 4 });
  same(cfg.zones.cove.look, { x: 6.2, z: 31.2 });
  same(cfg.zones.cove.shrine, { x: 8, z: 2 });
  same(cfg.zones.blossomvale.gate, { x: 30, z: -20 });
  same(cfg.zones.blossomvale.house, { x: 14, z: -6 });
  same(cfg.zones.blossomvale.pond, { x: -8, z: -4 });
  same(cfg.zones.blossomvale.bed, { x: 2, z: 7 });
  same(cfg.zones.sunridge.gate, { x: 34, z: 18 });

  // Postcards
  same(cfg.postcards.fm_snowflake, { zone: "frostmere", x: 0, z: -45.5, r: 4.5 });
  same(cfg.postcards.fm_penguin, { zone: "frostmere", x: -8, z: -28, r: 6.5 });
  same(cfg.postcards.fm_aurora, { zone: "frostmere", x: 18, z: -8, r: 6.5 });
  same(cfg.postcards.cc_shell, { zone: "cove", x: -10, z: 4, r: 4.5 });
  same(cfg.postcards.cc_tide, { zone: "cove", x: 12, z: 10, r: 6.5 });
  same(cfg.postcards.cc_compass, { zone: "cove", x: 2.4, z: -0.2, r: 2.0, innerExclude: 0.35 });
  same(cfg.postcards.bv_honey, { zone: "blossomvale", x: -8, z: -4, r: 6.0 });
  same(cfg.postcards.bv_blossom, { zone: "blossomvale", x: 2, z: 7, r: 5.5 });
  same(cfg.postcards.bv_bunny, { zone: "blossomvale", x: -16, z: 10, r: 4.5 });

  // Camera / fog / shadow
  same(cfg.camera, { fov: 55, near: 0.1, far: 400, interiorNear: 0.3, interiorFar: 160 });
  same(cfg.background, { color: "#5aa6ea", clearColor: "#5aa6ea" });
  assert.equal(cfg.bg, "#5aa6ea");
  same(cfg.fog.overworld, { color: "#c5e6fc", near: 72, far: 175 });
  same(cfg.fog.overworldHigh, { color: "#c5e6fc", near: 95, far: 200 });
  same(cfg.fog.baseInit, { color: "#c5e6fc", near: 72, far: 175 });
  same(cfg.shadow.baseStatic, { halfExtent: 60, near: 1, far: 120, mapSize: 2048 });
  same(cfg.shadow.gfx43Follow, { halfExtent: 25, near: 1, far: 110, mapSize: 2048, bias: -0.0006, normalBias: 0.02 });
});

test("pe-world-scale: AREA_33 (1.153x) and LINEAR_33 (1.33x) scale math", () => {
  const a33 = PEWorldScale.getConfig("AREA_33");
  assert.equal(a33.scale, 1.153);
  assert.ok(a33.edge > 73 && a33.edge < 74.5, `expected EDGE ~74, got ${a33.edge}`);
  assert.ok(a33.areaFactor > 1.32 && a33.areaFactor < 1.34);

  const l33 = PEWorldScale.getConfig("LINEAR_33");
  assert.equal(l33.scale, 1.33);
  assert.ok(l33.edge > 84.5 && l33.edge < 86, `expected EDGE ~85, got ${l33.edge}`);
  same(PEWorldScale.scalePoint(10, -20, 1.33), { x: 13.3, z: -26.6 });
  assert.equal(PEWorldScale.scaleRadius(10, 1.153), 11.53);

  // Room interior coordinates stay pinned at 220,0 across scales
  same(l33.zones.cove.room, { x: 220, z: 0 });
  same(l33.zones.blossomvale.room, { x: 220, z: 0 });
});

test("pe-world-scale: grandCastle preset bounds and lightingPresets ACES 1.26", () => {
  const baseC = PEWorldScale.castleDimensions(1.0);
  assert.ok(baseC.keepMinHeight >= 7 && baseC.keepMaxHeight <= 10.5);

  const grandC = PEWorldScale.castleDimensions(1.153, { grandCastle: true });
  assert.equal(grandC.preset, "grandCastle");
  assert.ok(grandC.keepHeight >= 16 && grandC.keepHeight <= 20);
  assert.equal(grandC.gatehouseWidth, 6.2);
  assert.equal(grandC.gatehouseHeight, 7.8);

  const lights = PEWorldScale.lightingPresets();
  assert.equal(lights.baseline.toneMapping, "ACESFilmicToneMapping");
  assert.equal(lights.baseline.exposure, 1.18);
  assert.equal(lights.storybookDaylight.toneMapping, "ACESFilmicToneMapping");
  assert.equal(lights.storybookDaylight.exposure, 1.26);
  assert.ok(lights.storybookDaylight.sun.intensity > lights.baseline.sun.intensity);
});

// =========================================================================
// pe-core.js tests
// =========================================================================

test("pe-core: SceneManager double-mount idempotence & throwing-mount rollback", () => {
  const w = makeFakeWindow();
  const mgr = PECore.createSceneManager({ window: w });

  let mountCount = 0;
  mgr.register("meadow", {
    mount() { mountCount++; }
  });
  const ctx1 = mgr.mount("meadow");
  const ctx2 = mgr.mount("meadow");
  assert.equal(mountCount, 1);
  assert.equal(ctx1, ctx2);
  assert.equal(mgr.hasBfcacheHooks(), true);

  let rollbackRan = false;
  mgr.dispose("meadow");
  assert.equal(mgr.hasBfcacheHooks(), false);

  mgr.register("broken", {
    mount(ctx) {
      ctx.registry.track(() => { rollbackRan = true; });
      throw new Error("boom on mount");
    }
  });
  assert.throws(() => mgr.mount("broken"), /boom on mount/);
  assert.equal(rollbackRan, true);
  assert.equal(mgr.isMounted("broken"), false);
  assert.equal(mgr.getActiveId(), null);
  assert.equal(mgr.hasBfcacheHooks(), false);
});

test("pe-core: bfcache persisted guard & detach on last dispose(id)", () => {
  const w = makeFakeWindow();
  const mgr = PECore.createSceneManager({ window: w });
  let paused = 0, resumed = 0;

  mgr.register("a", { onPause() { paused++; }, onResume() { resumed++; } });
  mgr.register("b", {});
  mgr.mount("a");
  mgr.mount("b");
  assert.equal(mgr.hasBfcacheHooks(), true);

  w.dispatch("pagehide");
  assert.equal(paused, 1);
  assert.equal(mgr.isPaused("a"), true);

  // persisted === false, {}, or undefined must NOT resume
  w.dispatch("pageshow", { persisted: false });
  w.dispatch("pageshow", {});
  w.dispatch("pageshow");
  assert.equal(resumed, 0);
  assert.equal(mgr.isPaused("a"), true);

  // persisted === true DOES resume
  w.dispatch("pageshow", { persisted: true });
  assert.equal(resumed, 1);
  assert.equal(mgr.isPaused("a"), false);

  // Disposing first keeps hooks; disposing last detaches hooks
  mgr.dispose("a");
  assert.equal(mgr.hasBfcacheHooks(), true);
  mgr.dispose("b");
  assert.equal(mgr.hasBfcacheHooks(), false);
});

test("pe-core: createRegistry LIFO throwing cleanup never aborts remaining", () => {
  const w = makeFakeWindow();
  const reg = PECore.createRegistry({ window: w });
  const order = [];
  const origWarn = console.warn;
  const warns = [];
  console.warn = (tag, err) => warns.push({ tag, err });
  try {
    reg.track(() => order.push("first"));
    reg.track(() => { order.push("throw"); throw new Error("cleanup fail"); });
    reg.track(() => order.push("third"));
    reg.setTimeout(() => {}, 100);
    reg.setInterval(() => {}, 100);
    reg.requestAnimationFrame(() => {});
    reg.dispose();
  } finally {
    console.warn = origWarn;
  }
  same(order, ["third", "throw", "first"]);
  assert.equal(warns.length, 1);
  assert.equal(w.clearedTimeouts.length, 1);
  assert.equal(w.clearedIntervals.length, 1);
  assert.equal(w.canceledRafs.length, 1);
});

test("pe-core: disposeObjectGpu handles 5,500-node cyclic graph without recursion overflow", () => {
  const rootNode = { name: "root", children: [] };
  let prev = rootNode;
  for (let i = 0; i < 5500; i++) {
    const n = { name: "n" + i, children: [] };
    prev.children.push(n);
    prev = n;
  }
  prev.children.push(rootNode);
  const stats = PECore.disposeObjectGpu(rootNode);
  assert.equal(stats.geometries, 0);
  assert.equal(stats.skippedShared, 0);
});

test("pe-core: shared parent protection, disposeSharedChildren, onReleaseTexture forwarding, InstancedMesh, extended slots", () => {
  let childDisposed = 0;
  let sharedChild = {
    geometry: { dispose() { childDisposed++; } },
    children: []
  };
  let sharedParent = {
    userData: { shared: true },
    children: [sharedChild]
  };
  const s1 = PECore.disposeObjectGpu(sharedParent);
  assert.equal(s1.skippedShared, 1);
  assert.equal(childDisposed, 0);

  const s2 = PECore.disposeObjectGpu(sharedParent, { disposeSharedChildren: true });
  assert.equal(s2.skippedShared, 1);
  assert.equal(s2.geometries, 1);
  assert.equal(childDisposed, 1);

  const releasedKeys = [];
  const texDisposed = [];
  const uniDisposed = [];
  let instancedDisposed = 0;

  const w = makeFakeWindow();
  const mgr = PECore.createSceneManager({
    window: w,
    onReleaseTexture(tex, key) {
      releasedKeys.push(key);
      return !!key;
    }
  });

  const cachedTex = { isTexture: true, userData: { __peCacheKey: "grass-v1" }, dispose() { texDisposed.push("cached"); } };
  const gradTex = { isTexture: true, dispose() { texDisposed.push("grad"); } };
  const matcapTex = { isTexture: true, dispose() { texDisposed.push("matcap"); } };
  const clearcoatTex = { isTexture: true, dispose() { texDisposed.push("clearcoat"); } };
  const sheenTex = { isTexture: true, dispose() { texDisposed.push("sheen"); } };
  const transTex = { isTexture: true, dispose() { texDisposed.push("trans"); } };
  const thickTex = { isTexture: true, dispose() { texDisposed.push("thick"); } };
  const uniTex = { isTexture: true, dispose() { texDisposed.push("uniTex"); } };
  const uniOther = { dispose() { uniDisposed.push("uniOther"); } };

  const mesh = {
    isInstancedMesh: true,
    geometry: { dispose() {} },
    material: {
      map: cachedTex,
      gradientMap: gradTex,
      matcap: matcapTex,
      clearcoatMap: clearcoatTex,
      sheenColorMap: sheenTex,
      transmissionMap: transTex,
      thicknessMap: thickTex,
      uniforms: {
        uArr: { value: [uniTex, uniOther] }
      },
      dispose() {}
    },
    dispose() { instancedDisposed++; },
    children: []
  };

  const directStats = PECore.disposeObjectGpu({
    children: [{
      isInstancedMesh: true,
      material: {
        map: { isTexture: true, userData: { __peCacheKey: "k1" }, dispose() {} },
        gradientMap: { isTexture: true, dispose() {} },
        uniforms: { arr: { value: [{ dispose() {} }, { isTexture: true, dispose() {} }] } },
        dispose() {}
      },
      dispose() {},
      children: []
    }]
  }, { onReleaseTexture: () => true });

  assert.equal(directStats.released, 3);
  assert.equal(directStats.textures, 0);
  assert.equal(directStats.other, 2);

  mgr.register("arena", {
    mount(ctx) { ctx.registry.trackObject(mesh); }
  });
  mgr.mount("arena");
  mgr.dispose("arena");
  same(releasedKeys, ["grass-v1", null, null, null, null, null, null, null]);
  assert.equal(instancedDisposed, 1);
  assert.equal(uniDisposed.length, 1);
  assert.equal(texDisposed.length, 7);
});

test("pe-core: SceneManager.reset() disposes, invokes onReset, and remounts cleanly", () => {
  const w = makeFakeWindow();
  const mgr = PECore.createSceneManager({ window: w });
  const events = [];
  mgr.register("courtyard", {
    mount() { events.push("mount"); },
    dispose() { events.push("dispose"); },
    onReset() { events.push("reset"); }
  });
  mgr.mount("courtyard");
  mgr.pause("courtyard");
  assert.equal(mgr.isPaused("courtyard"), true);
  const ctx2 = mgr.reset("courtyard");
  assert.ok(ctx2 && ctx2.id === "courtyard");
  assert.equal(mgr.isMounted("courtyard"), true);
  assert.equal(mgr.isPaused("courtyard"), false);
  assert.equal(mgr.isDisposed("courtyard"), false);
  same(events, ["mount", "dispose", "reset", "mount"]);
  // reset with mount: false clears state without remounting
  assert.equal(mgr.reset("courtyard", { mount: false }), true);
  assert.equal(mgr.isMounted("courtyard"), false);
  assert.equal(mgr.isDisposed("courtyard"), false);
  assert.equal(mgr.hasBfcacheHooks(), false);
  same(events, ["mount", "dispose", "reset", "mount", "dispose", "reset"]);
  assert.equal(mgr.reset("missing"), false);
});

test("pe-core: clampDt (MAX_DT=0.1 default vs explicit 0.05) & all reducedMotion / motionPaused / isMuted paths", () => {
  assert.equal(PECore.MAX_DT, 0.1);
  assert.equal(PECore.clampDt(-1), 0);
  assert.equal(PECore.clampDt(NaN), 0);
  assert.equal(PECore.clampDt(0.016), 0.016);
  assert.equal(PECore.clampDt(0.5), 0.1);
  assert.equal(PECore.clampDt(0.5, 0.05), 0.05);

  assert.equal(PECore.reducedMotion({ window: makeFakeWindow() }), false);
  assert.equal(PECore.reducedMotion({ window: { __reduceMotion: true } }), true);
  assert.equal(PECore.reducedMotion({ window: { __peReducedMotion: true } }), true);
  assert.equal(PECore.reducedMotion({ window: { PrincessExplorer: { reduceMotion: true } } }), true);
  assert.equal(PECore.reducedMotion({ window: { PrincessExplorer: { state: () => ({ reduceMotion: true }) } } }), true);
  assert.equal(PECore.reducedMotion({ window: { PrincessExplorer: { state: () => ({ reducedMotion: true }) } } }), true);
  assert.equal(PECore.reducedMotion({ window: { matchMedia: () => ({ matches: true }) } }), true);

  assert.equal(PECore.motionPaused({ window: { __videoPause: true } }), true);
  assert.equal(PECore.motionPaused({ window: makeFakeWindow(), document: { hidden: true } }), true);

  assert.equal(PECore.isMuted({ window: makeFakeWindow() }), false);
  assert.equal(PECore.isMuted({ window: { PESfx: { muted: () => true } } }), true);
  assert.equal(PECore.isMuted({
    window: makeFakeWindow(),
    document: { getElementById: (id) => id === "sound" ? { textContent: "Sound: Off" } : null }
  }), true);
  assert.equal(PECore.isMuted({ window: { PrincessExplorer: { state: () => ({ sound: false }) } } }), true);
  assert.equal(PECore.isMuted({ window: { PrincessExplorer: { state: () => ({ muted: true }) } } }), true);
  assert.equal(PECore.isMuted({ muted: true }), true);
});

test("pe-core & pe-world-scale: zero WebGPU references", () => {
  for (const file of ["pe-world-scale.js", "pe-core.js"]) {
    const src = fs.readFileSync(path.join(root, file), "utf8");
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.equal(/WebGPU|GPUBuffer|navigator\.gpu/i.test(code), false, `${file} must not reference WebGPU`);
  }
});

test("pe-core & pe-world-scale: standalone unwired load status documented (index.html untouched)", () => {
  const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const coreLoaded = /<script[^>]+src=["'][^"']*pe-core\.js["']/i.test(indexHtml);
  const scaleLoaded = /<script[^>]+src=["'][^"']*pe-world-scale\.js["']/i.test(indexHtml);
  // Intentional for Phase 1D/1E: index.html:8836 is kept untouched to stay 100% disjoint from PE Phase 1C r3.
  assert.equal(coreLoaded, false, "pe-core.js is standalone/unwired in index.html at this phase");
  assert.equal(scaleLoaded, false, "pe-world-scale.js is standalone/unwired in index.html at this phase");
});

console.log(`\nALL ${passed} TESTS PASSED`);
