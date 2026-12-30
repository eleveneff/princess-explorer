#!/usr/bin/env node
/**
 * Pure-Node verification for JOH-134: Dynamic Sky / Time-of-Day presets pilot (PESky).
 * Tests preset values & readability, clamped-dt easing, zero-leak zone save/restore,
 * twilight emissive hooks, idempotent dispose(), and hard guardrails.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sandbox = { module: { exports: {} }, exports: {}, globalThis: null, console };
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(path.join(root, "pe-sky.js"), "utf8"), sandbox, { filename: "pe-sky.js" });
const peSkyMod = sandbox.module.exports;
const { PRESETS, ORDER, MAX_DT, DEFAULT_EASE, createSky, hexToRgb } = peSkyMod;

let passed = 0;
let total = 0;
function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log("PASS " + name);
  } catch (err) {
    console.error("FAIL " + name + " -> " + (err && err.message ? err.message : err));
    process.exitCode = 1;
  }
}

function makeColor(hex) {
  const rgb = hexToRgb(hex);
  const c = {
    r: rgb.r,
    g: rgb.g,
    b: rgb.b,
    set(v) {
      const next = hexToRgb(v);
      this.r = next.r;
      this.g = next.g;
      this.b = next.b;
      return this;
    },
    getHexString() {
      const h = (n) => Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, "0");
      return h(this.r) + h(this.g) + h(this.b);
    }
  };
  return c;
}

function relLum(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function makeMockEnv() {
  const listeners = new Map();
  let removedFromParent = 0;
  let geoDisposed = 0;
  let matDisposed = 0;
  let addedToScene = 0;

  const mockBtn = {
    id: "",
    type: "",
    textContent: "",
    title: "",
    style: { cssText: "", display: "" },
    attrs: {},
    parentNode: null,
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(ev, fn) { listeners.set(ev, (listeners.get(ev) || []).concat(fn)); },
    removeEventListener(ev, fn) { listeners.set(ev, (listeners.get(ev) || []).filter((f) => f !== fn)); },
    blur() {}
  };
  const mockDoc = {
    body: {
      children: [],
      appendChild(el) { el.parentNode = this; this.children.push(el); },
      removeChild(el) { el.parentNode = null; this.children = this.children.filter((c) => c !== el); removedFromParent++; }
    },
    createElement() { return mockBtn; }
  };

  function makeDummyGeo() {
    return {
      attributes: { position: { count: 3, array: new Float32Array(9) } },
      index: null,
      applyMatrix4() { return this; },
      setAttribute() {},
      dispose() { geoDisposed++; }
    };
  }
  const mockTHREE = {
    Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    Matrix4: class { makeTranslation() { return this; } premultiply() { return this; } },
    SphereGeometry: class { constructor() { return makeDummyGeo(); } },
    BoxGeometry: class { constructor() { return makeDummyGeo(); } },
    BufferGeometry: class { constructor() { return makeDummyGeo(); } },
    BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; } },
    MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); this.dispose = () => { matDisposed++; }; } },
    Mesh: class {
      constructor(g, m) {
        this.geometry = g;
        this.material = m;
        this.visible = true;
        this.parent = null;
      }
    }
  };

  const scene = {
    background: makeColor("#b3e0fa"),
    fog: { color: makeColor("#eef7ff"), near: 78, far: 225, density: 0.004 },
    children: [],
    add(obj) { obj.parent = this; this.children.push(obj); addedToScene++; },
    remove(obj) { obj.parent = null; this.children = this.children.filter((c) => c !== obj); },
    getObjectByName(name) {
      if (name === "care-stable" || name === "care-corgi") {
        return { name, matrixWorld: {}, updateMatrixWorld() {} };
      }
      return null;
    }
  };
  const hemi = { isHemisphereLight: true, color: makeColor("#f0f9ff"), groundColor: makeColor("#bfe29f"), intensity: 1.32 };
  const sun = { isDirectionalLight: true, color: makeColor("#ffedd2"), intensity: 2.05 };
  const renderer = { toneMappingExposure: 1.26 };

  let zone = "home";
  const pe = {
    scene,
    renderer,
    hemi,
    sun,
    gfx43: { THREE: mockTHREE },
    v55: { world: () => (zone === "frostmere" ? "frostmere" : "home") },
    v56: { world: () => (zone === "cove" ? "cove" : "home") },
    v57: { world: () => (zone === "blossomvale" ? "blossomvale" : "home") },
    sunridge: { world: () => (zone === "sunridge" ? "sunridge" : "home") },
    v3: { castle: { get inCastle() { return zone === "castle"; } } }
  };

  const glowEvents = [];
  const sky = createSky({
    PE: pe,
    document: mockDoc,
    onTwilightGlow: (e) => glowEvents.push(e)
  });

  return {
    sky,
    pe,
    scene,
    renderer,
    hemi,
    sun,
    mockBtn,
    mockDoc,
    listeners,
    glowEvents,
    setZone(z) { zone = z; },
    stats: () => ({ removedFromParent, geoDisposed, matDisposed, addedToScene })
  };
}

// 1. All 4 presets exist with valid, warm/readable values
test("presets: 4 named presets exist with readable contrast & baseline day match", () => {
  assert.deepEqual(Array.from(ORDER), ["morning", "day", "golden", "twilight"]);
  for (const name of ORDER) {
    const p = PRESETS[name];
    assert.ok(p, `missing preset ${name}`);
    for (const k of ["bg", "fogColor", "hemiSky", "hemiGround", "sunColor"]) {
      assert.match(p[k], /^#[0-9a-f]{6}$/i, `${name}.${k} must be 6-digit hex`);
    }
    assert.ok(p.fogNear > 0 && p.fogFar > p.fogNear, `${name} fog range invalid`);
    assert.ok(p.fogDensity > 0 && p.fogDensity < 0.05, `${name} fog density invalid`);
    assert.ok(p.hemiIntensity >= 1.0 && p.sunIntensity >= 1.2, `${name} lights too dark`);
    assert.ok(p.exposure >= 1.1 && p.exposure <= 1.35, `${name} exposure out of range`);
  }
  // Day matches home baseline in index.html
  assert.equal(PRESETS.day.bg, "#b3e0fa");
  assert.equal(PRESETS.day.fogColor, "#eef7ff");
  assert.equal(PRESETS.day.fogNear, 78);
  assert.equal(PRESETS.day.fogFar, 225);
  assert.equal(PRESETS.day.exposure, 1.26);
  // Twilight stays clearly readable (not muddy/black)
  assert.ok(relLum(PRESETS.twilight.bg) >= 0.12, "twilight bg too dark for kids");
  assert.ok(relLum(PRESETS.twilight.fogColor) >= 0.22, "twilight fog too dark for kids");
});

// 2. Smooth clamped-dt easing
test("easing: huge dt is clamped and transitions converge smoothly over ~1.5s", () => {
  const env = makeMockEnv();
  assert.equal(env.sky.set("day", { ease: 0 }), true);
  assert.equal(env.sky.set("twilight", { ease: DEFAULT_EASE }), true);
  // Huge dt must clamp to MAX_DT (0.05s), NOT jump to end
  env.sky.update(10.0);
  const afterOne = env.sky.get();
  assert.equal(afterOne.easing, true);
  assert.ok(Math.abs(afterOne.easeProgress - MAX_DT / DEFAULT_EASE) < 1e-6, "dt was not clamped to MAX_DT");
  assert.ok(env.renderer.toneMappingExposure > PRESETS.twilight.exposure + 0.05, "exposure jumped despite huge dt");
  // Step enough frames to complete easing
  for (let i = 0; i < 40; i++) env.sky.update(0.05);
  const done = env.sky.get();
  assert.equal(done.easing, false);
  assert.equal(done.easeProgress, 1);
  assert.ok(Math.abs(env.renderer.toneMappingExposure - PRESETS.twilight.exposure) < 1e-6);
  assert.equal("#" + env.scene.fog.color.getHexString(), PRESETS.twilight.fogColor);
  assert.ok(Math.abs(env.scene.fog.near - PRESETS.twilight.fogNear) < 1e-6);
  assert.ok(Math.abs(env.scene.fog.far - PRESETS.twilight.fogFar) < 1e-6);
  env.sky.dispose();
});

// 3. Zero-leak zone save/restore across Cove, Blossomvale, Sunridge, Frostmere, and castle
test("zones: no fog or exposure leak across cove/blossomvale/sunridge/frostmere/castle and exact restore on return", () => {
  const env = makeMockEnv();
  env.sky.set("twilight", { ease: 0 });
  assert.equal("#" + env.scene.fog.color.getHexString(), PRESETS.twilight.fogColor);
  assert.equal(env.renderer.toneMappingExposure, PRESETS.twilight.exposure);

  const zones = [
    { id: "cove", bg: "#7fc8f8", fog: "#cfeaff", near: 32, far: 100 },
    { id: "blossomvale", bg: "#8fd4f8", fog: "#ffe9f2", near: 28, far: 90 },
    { id: "sunridge", bg: "#9fd6f5", fog: "#e8f3ff", near: 42, far: 140 },
    { id: "frostmere", bg: "#6f97b8", fog: "#c5e4fb", near: 36, far: 110 },
    { id: "castle", bg: "#2b2030", fog: "#3b2a3f", near: 20, far: 65 }
  ];

  for (const z of zones) {
    // Enter zone
    env.setZone(z.id);
    env.sky.update(0.016);
    assert.equal(env.sky.get().zone, z.id);
    // While in zone, exposure resets to baseline (never leaks twilight)
    assert.equal(env.renderer.toneMappingExposure, PRESETS.day.exposure, `${z.id} leaked twilight exposure`);
    assert.equal(env.sky.get().twilightActive, false, `${z.id} leaked twilight glow`);

    // Simulate the kingdom setting its own sky & fog
    env.scene.background.set(z.bg);
    env.scene.fog.color.set(z.fog);
    env.scene.fog.near = z.near;
    env.scene.fog.far = z.far;
    env.renderer.toneMappingExposure = 1.31;

    // Return home
    env.setZone("home");
    env.sky.update(0.016);
    assert.equal(env.sky.get().zone, "home");
    assert.equal("#" + env.scene.background.getHexString(), PRESETS.twilight.bg, `${z.id} return failed to restore home bg`);
    assert.equal("#" + env.scene.fog.color.getHexString(), PRESETS.twilight.fogColor, `${z.id} return leaked fog color`);
    assert.equal(env.scene.fog.near, PRESETS.twilight.fogNear, `${z.id} return leaked fog near`);
    assert.equal(env.scene.fog.far, PRESETS.twilight.fogFar, `${z.id} return leaked fog far`);
    assert.equal(env.renderer.toneMappingExposure, PRESETS.twilight.exposure, `${z.id} return leaked exposure`);
    assert.equal(env.sky.get().twilightActive, true, `${z.id} return failed to restore twilight glow`);
  }
  env.sky.dispose();
});

// 4. Twilight emissive hook & draw-call budget (+0 normal, +1 twilight)
test("twilight hooks: glow active only at twilight in home with +1 max draw call", () => {
  const env = makeMockEnv();
  env.sky.mountButton();

  env.sky.set("day", { ease: 0 });
  assert.equal(env.sky.get().glowDraws, 0);
  assert.equal(env.sky.get().twilightActive, false);

  env.sky.set("golden", { ease: 0 });
  assert.equal(env.sky.get().glowDraws, 0);

  env.sky.set("twilight", { ease: 0 });
  assert.equal(env.sky.get().twilightActive, true);
  assert.equal(env.sky.get().glowDraws, 1);
  const lastGlow = env.glowEvents[env.glowEvents.length - 1];
  assert.equal(lastGlow.active, true);
  assert.deepEqual(Array.from(lastGlow.targets), ["care-stable-lantern", "care-corgi-windows"]);

  // Kid-friendly cycle helper wraps cleanly
  assert.equal(env.sky.cycle({ ease: 0 }), "morning");
  assert.equal(env.sky.get().glowDraws, 0);
  assert.equal(env.sky.get().twilightActive, false);
  env.sky.dispose();
});

// 5. Idempotent dispose()
test("dispose: idempotent cleanup removes button, listener, mesh, geo, and mat exactly once", () => {
  const env = makeMockEnv();
  env.sky.mountButton();
  env.sky.set("twilight", { ease: 0 });
  assert.equal(env.mockDoc.body.children.length, 1);
  assert.equal(env.sky.get().glowDraws, 1);

  env.sky.dispose();
  assert.equal(env.sky.get().disposed, true);
  assert.equal(env.mockDoc.body.children.length, 0);
  assert.equal((env.listeners.get("click") || []).length, 0);
  const s1 = env.stats();
  assert.equal(s1.removedFromParent, 1);
  assert.ok(s1.matDisposed >= 1);

  // Calling dispose() a second time is safe and does not double-dispose
  env.sky.dispose();
  const s2 = env.stats();
  assert.equal(s2.removedFromParent, s1.removedFromParent);
  assert.equal(s2.matDisposed, s1.matDisposed);
  assert.equal(s2.geoDisposed, s1.geoDisposed);
});

// 6. Hard guardrails: locked v54.js SHA-256, WebGL2-only, zero silent empty catch{}, index.html wiring
test("guardrails: v54.js hash locked, no WebGPU, no silent empty catch{}, wired in index.html", () => {
  const v54Buf = fs.readFileSync(path.join(root, "v54.js"));
  const v54Hash = crypto.createHash("sha256").update(v54Buf).digest("hex");
  assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1");

  const skySrc = fs.readFileSync(path.join(root, "pe-sky.js"), "utf8");
  assert.equal(/webgpu/i.test(skySrc), false, "pe-sky.js must not reference WebGPU");
  assert.equal(/catch\s*(\([^)]*\))?\s*\{\s*\}/.test(skySrc), false, "pe-sky.js must not have empty catch{}");

  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.includes('<script src="pe-sky.js"></script>'), "index.html must load pe-sky.js");
  assert.ok(html.includes("PESky.update(i)"), "index.html frame loop must update PESky");
});


// 7. Touch button minimum size >= 48x48 CSS px (JOH-140 Check 7)
export function checkTouchButtonSizes(rootDir = root) {
  const declPath = path.join(rootDir, "tests/precheck-declarations.json");
  const decl = fs.existsSync(declPath) ? JSON.parse(fs.readFileSync(declPath, "utf8")) : {};
  const buttons = decl.touchButtons || [{ name: "sky", file: "pe-sky.js", id: "pe-sky-btn", minWidth: 48, minHeight: 48 }];
  const errors = [];
  for (const b of buttons) {
    const abs = path.join(rootDir, b.file);
    if (!fs.existsSync(abs)) { errors.push(`Touch button file missing: ${b.file}`); continue; }
    const src = fs.readFileSync(abs, "utf8");
    const wm = src.match(/width\s*:\s*(\d+)px/);
    const hm = src.match(/height\s*:\s*(\d+)px/);
    const w = wm ? Number(wm[1]) : 0;
    const h = hm ? Number(hm[1]) : 0;
    if (w < (b.minWidth || 48) || h < (b.minHeight || 48)) {
      errors.push(`${b.name} (${b.file}) declares ${w}x${h} CSS px, below minimum ${b.minWidth || 48}x${b.minHeight || 48}`);
    }
  }
  return { ok: errors.length === 0, checked: buttons.length, errors };
}

test("touch button size: sky button and declared touch buttons are >= 48x48 CSS px", () => {
  const res = checkTouchButtonSizes(root);
  assert.equal(res.ok, true, res.errors.join(" | "));
});

console.log(`JOH-134 dynamic sky: ${passed}/${total} passed`);
