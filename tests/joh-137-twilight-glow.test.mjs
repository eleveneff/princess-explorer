#!/usr/bin/env node
/**
 * Pure-Node verification for JOH-137: Twilight glow anchor lookup at home.
 * Ensures PESky creates a single merged `pe-sky-twilight-glow` mesh from the real
 * baked care meshes (`care-stable-mesh`, `care-corgi-mesh`, `care-corgi-door`),
 * respects the JOH-114 `care-focus` nudge, stays +0 outside twilight / +1 at twilight,
 * and keeps glow warm/subtle without violating locked guardrails.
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
const { createSky, hexToRgb } = sandbox.module.exports;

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
  return {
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
}

function makeMockTHREE(stats) {
  class Matrix4 {
    constructor() {
      this.elements = new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ]);
    }
    makeTranslation(x, y, z) {
      this.elements.set([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        x, y, z, 1
      ]);
      return this;
    }
    premultiply(m) {
      const a = m.elements;
      const b = this.elements;
      const out = new Float32Array(16);
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 4; row++) {
          out[col * 4 + row] =
            a[0 * 4 + row] * b[col * 4 + 0] +
            a[1 * 4 + row] * b[col * 4 + 1] +
            a[2 * 4 + row] * b[col * 4 + 2] +
            a[3 * 4 + row] * b[col * 4 + 3];
        }
      }
      this.elements.set(out);
      return this;
    }
  }

  class BufferAttribute {
    constructor(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
      this.count = Math.floor(array.length / itemSize);
    }
  }

  class BufferGeometry {
    constructor(positions) {
      this.attributes = positions ? { position: new BufferAttribute(positions, 3) } : {};
      this.index = null;
    }
    setAttribute(name, attr) {
      this.attributes[name] = attr;
    }
    applyMatrix4(m) {
      const pos = this.attributes.position;
      if (!pos) return this;
      const e = m.elements;
      const a = pos.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i], y = a[i + 1], z = a[i + 2];
        a[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        a[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        a[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      return this;
    }
    dispose() {
      stats.geoDisposed++;
    }
  }

  // Unit triangle placeholder geometry with 1 vertex at origin for exact centroid checks.
  const makeOriginGeo = () => new BufferGeometry(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0]));

  return {
    Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    Matrix4,
    SphereGeometry: class { constructor() { return makeOriginGeo(); } },
    BoxGeometry: class { constructor() { return makeOriginGeo(); } },
    BufferGeometry,
    BufferAttribute,
    MeshBasicMaterial: class {
      constructor(o) { Object.assign(this, o); }
      dispose() { stats.matDisposed++; }
    },
    Mesh: class {
      constructor(g, m) {
        this.geometry = g;
        this.material = m;
        this.visible = true;
        this.parent = null;
        this.userData = {};
      }
    }
  };
}

function makeEnv(objectList) {
  const stats = { geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 };
  const THREE = makeMockTHREE(stats);
  const objects = [...objectList];

  const scene = {
    background: makeColor("#b3e0fa"),
    fog: { color: makeColor("#eef7ff"), near: 78, far: 225, density: 0.004 },
    children: [],
    add(obj) {
      obj.parent = this;
      this.children.push(obj);
    },
    remove(obj) {
      obj.parent = null;
      this.children = this.children.filter((c) => c !== obj);
    },
    updateMatrixWorld() {
      stats.matrixUpdates++;
    },
    getObjectByName(name) {
      for (const obj of objects) {
        if (obj.name === name) return obj;
        if (typeof obj.getObjectByName === "function") {
          const hit = obj.getObjectByName(name);
          if (hit) return hit;
        }
      }
      return this.children.find((c) => c.name === name) || null;
    }
  };

  let zone = "home";
  const pe = {
    scene,
    renderer: { toneMappingExposure: 1.26 },
    hemi: { isHemisphereLight: true, color: makeColor("#f0f9ff"), groundColor: makeColor("#bfe29f"), intensity: 1.32 },
    sun: { isDirectionalLight: true, color: makeColor("#ffedd2"), intensity: 2.05 },
    gfx43: { THREE },
    v55: { world: () => (zone === "frostmere" ? "frostmere" : "home") },
    v56: { world: () => (zone === "cove" ? "cove" : "home") },
    v57: { world: () => (zone === "blossomvale" ? "blossomvale" : "home") },
    sunridge: { world: () => (zone === "sunridge" ? "sunridge" : "home") },
    v3: { castle: { get inCastle() { return zone === "castle"; } } }
  };

  const sky = createSky({ PE: pe, document: null });
  return {
    THREE,
    sky,
    scene,
    stats,
    addObject(o) { objects.push(o); },
    setZone(z) { zone = z; },
    glowMeshes() { return scene.children.filter((c) => c.name === "pe-sky-twilight-glow"); }
  };
}

function makeMatrix(THREE, x, y, z) {
  return new THREE.Matrix4().makeTranslation(x, y, z);
}

test("real baked mesh names (care-stable-mesh, care-corgi-mesh) create single merged glow mesh in twilight", () => {
  const stats = { geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 };
  const T = makeMockTHREE(stats);
  const env = makeEnv([
    { name: "care-stable-mesh", matrixWorld: makeMatrix(T, 10, 0, 20), updateMatrixWorld() {} },
    { name: "care-corgi-mesh", matrixWorld: makeMatrix(T, 30, 0, -5), updateMatrixWorld() {} }
  ]);

  env.sky.set("day", { ease: 0 });
  assert.equal(env.glowMeshes().length, 0);
  assert.equal(env.sky.get().glowDraws, 0);

  env.sky.set("twilight", { ease: 0 });
  const glows = env.glowMeshes();
  assert.equal(glows.length, 1, "expected exactly 1 merged glow mesh at home in twilight");
  assert.equal(glows[0].visible, true, "glow mesh must be visible in twilight");
  assert.equal(env.sky.get().glowDraws, 1, "twilight must add at most +1 draw call");
  assert.equal(glows[0].userData.peSkyGlow, 1);

  // Outside twilight -> 0 draws
  env.sky.set("golden", { ease: 0 });
  assert.equal(glows[0].visible, false);
  assert.equal(env.sky.get().glowDraws, 0);

  // Outside home -> 0 draws even in twilight
  env.sky.set("twilight", { ease: 0 });
  assert.equal(env.sky.get().glowDraws, 1);
  env.setZone("frostmere");
  env.sky.update(0.016);
  assert.equal(glows[0].visible, false);
  assert.equal(env.sky.get().glowDraws, 0);

  env.sky.dispose();
});

test("stable lantern glow follows nudged care-stable-mesh world matrix, not un-nudged care-stable", () => {
  const T = makeMockTHREE({ geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 });
  const stableGroup = {
    name: "care-stable",
    matrixWorld: makeMatrix(T, 35.83, 0, 20.16),
    updateMatrixWorld() {},
    getObjectByName(n) {
      if (n === "care-focus") {
        return {
          name: "care-focus",
          matrixWorld: makeMatrix(T, 28.43, 0, 20.16),
          updateMatrixWorld() {},
          getObjectByName(cn) {
            if (cn === "care-stable-mesh") {
              return { name: "care-stable-mesh", matrixWorld: makeMatrix(T, 28.43, 0, 20.16), updateMatrixWorld() {} };
            }
            return null;
          }
        };
      }
      return null;
    }
  };
  const env = makeEnv([stableGroup]);
  env.sky.set("twilight", { ease: 0 });
  const glows = env.glowMeshes();
  assert.equal(glows.length, 1, "glow mesh must be created for nudged stable");
  const arr = glows[0].geometry.attributes.position.array;
  // Stable lantern local coord is (-2.55, 1.58, 2.35) -> expected world x = 28.43 - 2.55 = 25.88
  assert.ok(Math.abs(arr[0] - 25.88) < 1e-3, `expected nudged lantern x ~25.88, got ${arr[0]}`);
  assert.ok(Math.abs(arr[1] - 1.16) < 1e-3, `expected visible lantern y ~1.16, got ${arr[1]}`);
  assert.ok(Math.abs(arr[2] - 22.51) < 1e-3, `expected lantern z ~22.51, got ${arr[2]}`);
  env.sky.dispose();
});

test("care-corgi-door anchor works when care-corgi-mesh is absent", () => {
  const T = makeMockTHREE({ geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 });
  const env = makeEnv([
    { name: "care-corgi-door", matrixWorld: makeMatrix(T, 26.53, 0, -4.82), updateMatrixWorld() {} }
  ]);
  env.sky.set("twilight", { ease: 0 });
  assert.equal(env.glowMeshes().length, 1, "expected glow mesh via care-corgi-door anchor");
  assert.equal(env.glowMeshes()[0].visible, true);
  assert.equal(env.sky.get().glowDraws, 1);
  env.sky.dispose();
});

test("partial build (stable first, corgi later) rebuilds a single merged glow mesh without leaking", () => {
  const T = makeMockTHREE({ geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 });
  const env = makeEnv([
    { name: "care-stable-mesh", matrixWorld: makeMatrix(T, 10, 0, 20), updateMatrixWorld() {} }
  ]);
  env.sky.set("twilight", { ease: 0 });
  assert.equal(env.glowMeshes().length, 1);
  const stableVerts = env.glowMeshes()[0].geometry.attributes.position.count;
  assert.equal(stableVerts, 3);

  env.addObject({ name: "care-corgi-mesh", matrixWorld: makeMatrix(T, 26, 0, -5), updateMatrixWorld() {} });
  env.sky.update(0.016);
  assert.equal(env.glowMeshes().length, 1, "rebuild must still leave exactly 1 glow mesh");
  const bothVerts = env.glowMeshes()[0].geometry.attributes.position.count;
  assert.equal(bothVerts, 15, "merged glow mesh must include stable lantern (3) + corgi lantern & 3 windows (12)");
  assert.equal(env.stats.matDisposed, 1, "previous glow material must be disposed on rebuild");
  env.sky.dispose();
});

test("glow stays warm and subtle, guardrails intact", () => {
  const T = makeMockTHREE({ geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 });
  const env = makeEnv([
    { name: "care-stable-mesh", matrixWorld: makeMatrix(T, 10, 0, 20), updateMatrixWorld() {} },
    { name: "care-corgi-mesh", matrixWorld: makeMatrix(T, 26, 0, -5), updateMatrixWorld() {} }
  ]);
  env.sky.set("twilight", { ease: 0 });
  const mat = env.glowMeshes()[0].material;
  assert.equal(mat.color, "#ffd980");
  assert.equal(mat.transparent, true);
  assert.equal(mat.depthWrite, false);
  assert.ok(mat.opacity > 0.5 && mat.opacity <= 0.85, `unexpected glow opacity ${mat.opacity}`);
  env.sky.dispose();

  const v54Buf = fs.readFileSync(path.join(root, "v54.js"));
  const v54Hash = crypto.createHash("sha256").update(v54Buf).digest("hex");
  assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1");

  const skySrc = fs.readFileSync(path.join(root, "pe-sky.js"), "utf8");
  assert.equal(/webgpu/i.test(skySrc), false);
  assert.equal(/catch\s*(\([^)]*\))?\s*\{\s*\}/.test(skySrc), false);

  const indexSrc = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(indexSrc.includes("hideLegacyStableBoard"), "JOH-114 hideLegacyStableBoard must remain intact");
  assert.ok(indexSrc.includes("care-corgi-door") || fs.readFileSync(path.join(root, "pe-care-heroes.js"), "utf8").includes("care-corgi-door"));
});


test("one-anchor twilight frames reuse the cached anchor lookup until the scene changes", () => {
  const stats = { geoDisposed: 0, matDisposed: 0, matrixUpdates: 0 };
  const T = makeMockTHREE(stats);
  const env = makeEnv([
    { name: "care-stable-mesh", matrixWorld: makeMatrix(T, 24.6, 0, 18), updateMatrixWorld() {} }
  ]);
  let lookups = 0;
  const original = env.scene.getObjectByName.bind(env.scene);
  env.scene.getObjectByName = function (name) {
    lookups++;
    return original(name);
  };
  env.sky.set("twilight", { ease: 0 });
  env.sky.update(0.016);
  const afterFirst = lookups;
  for (let i = 0; i < 8; i++) env.sky.update(0.016);
  assert.equal(lookups, afterFirst, "one-anchor twilight frames should not repeat getObjectByName, first " + afterFirst + " later " + lookups);
  const corgi = { name: "care-corgi-mesh", matrixWorld: makeMatrix(T, 22, 0, -4), updateMatrixWorld() {} };
  env.addObject(corgi);
  env.scene.children.push(corgi);
  env.sky.update(0.016);
  assert.ok(lookups > afterFirst, "a scene change should resolve anchors again");
  const glow = env.glowMeshes();
  assert.equal(glow.length, 1);
  assert.equal(glow[0].geometry.attributes.position.count, 15);
});

console.log(`JOH-137 twilight glow: ${passed}/${total} passed`);
