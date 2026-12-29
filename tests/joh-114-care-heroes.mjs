/* JOH-114: Pony Stable, pony, and Corgi Castle builders.
 * Fast Node check: builders produce merged geometry, named ride/treat nodes stay,
 * and stable/castle mesh counts stay at or below the pre-upgrade baselines
 * (stable 36 meshes, corgi 25 meshes).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  fromBufferAttribute(a, i) { this.x = a.getX(i); this.y = a.getY(i); this.z = a.getZ(i); return this; }
  applyMatrix4(m) {
    const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    return this;
  }
  applyMatrix3(m) {
    const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[3] * y + e[6] * z;
    this.y = e[1] * x + e[4] * y + e[7] * z;
    this.z = e[2] * x + e[5] * y + e[8] * z;
    return this;
  }
  length() { return Math.hypot(this.x, this.y, this.z); }
  divideScalar(s) { this.x /= s; this.y /= s; this.z /= s; return this; }
}
class Euler {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
}
class Quaternion {
  constructor() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; }
  setFromEuler(e) {
    const c1 = Math.cos(e.x / 2), c2 = Math.cos(e.y / 2), c3 = Math.cos(e.z / 2);
    const s1 = Math.sin(e.x / 2), s2 = Math.sin(e.y / 2), s3 = Math.sin(e.z / 2);
    this.x = s1 * c2 * c3 + c1 * s2 * s3;
    this.y = c1 * s2 * c3 - s1 * c2 * s3;
    this.z = c1 * c2 * s3 + s1 * s2 * c3;
    this.w = c1 * c2 * c3 - s1 * s2 * s3;
    return this;
  }
}
class Matrix3 {
  constructor() { this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
  getNormalMatrix() { return this; }
}
class Matrix4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  compose(pos, q, sc) {
    const te = this.elements;
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    te[0] = (1 - (yy + zz)) * sc.x; te[1] = (xy + wz) * sc.x; te[2] = (xz - wy) * sc.x; te[3] = 0;
    te[4] = (xy - wz) * sc.y; te[5] = (1 - (xx + zz)) * sc.y; te[6] = (yz + wx) * sc.y; te[7] = 0;
    te[8] = (xz + wy) * sc.z; te[9] = (yz - wx) * sc.z; te[10] = (1 - (xx + yy)) * sc.z; te[11] = 0;
    te[12] = pos.x; te[13] = pos.y; te[14] = pos.z; te[15] = 1;
    return this;
  }
  determinant() { return 1; }
}
class Color {
  constructor(hex = 0xffffff) {
    if (typeof hex === "string") hex = parseInt(hex.replace("#", ""), 16);
    this.hex = hex >>> 0;
    this.r = ((this.hex >> 16) & 255) / 255;
    this.g = ((this.hex >> 8) & 255) / 255;
    this.b = (this.hex & 255) / 255;
  }
  getHex() { return this.hex; }
  set(hex) { return Object.assign(this, new Color(hex)); }
}
class Float32BufferAttribute {
  constructor(arr, itemSize) {
    this.array = arr instanceof Float32Array ? arr : new Float32Array(arr);
    this.itemSize = itemSize;
    this.count = Math.floor(this.array.length / itemSize);
  }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  clone() { return new Float32BufferAttribute(this.array.slice(), this.itemSize); }
}
function triGeo(points) {
  const g = new BufferGeometry();
  const pos = [];
  const norm = [];
  for (let i = 0; i < points.length; i += 3) {
    pos.push(...points[i], ...points[i + 1], ...points[i + 2]);
    norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(norm, 3));
  return g;
}
class BufferGeometry {
  constructor() { this.attributes = {}; this.groups = []; this.index = null; this.userData = {}; }
  setAttribute(n, a) { this.attributes[n] = a; return this; }
  getAttribute(n) { return this.attributes[n] || null; }
  computeBoundingBox() {
    const p = this.getAttribute("position");
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    if (p) for (let i = 0; i < p.count; i++) {
      min.x = Math.min(min.x, p.getX(i)); max.x = Math.max(max.x, p.getX(i));
      min.y = Math.min(min.y, p.getY(i)); max.y = Math.max(max.y, p.getY(i));
      min.z = Math.min(min.z, p.getZ(i)); max.z = Math.max(max.z, p.getZ(i));
    }
    this.boundingBox = { min, max };
  }
  computeBoundingSphere() { this.computeBoundingBox(); this.boundingSphere = { radius: 1 }; }
  computeVertexNormals() {}
  toNonIndexed() { return this; }
  clone() { return this; }
  dispose() {}
}
class BoxGeometry extends BufferGeometry {
  constructor(w = 1, h = 1, d = 1) {
    super();
    const hx = w / 2, hy = h / 2, hz = d / 2;
    const src = triGeo([
      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz],
      [-hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
    ]);
    this.attributes = src.attributes;
  }
}
class SphereGeometry extends BoxGeometry { constructor(r = 1) { super(r * 2, r * 2, r * 2); } }
class CylinderGeometry extends BoxGeometry { constructor(rt = 1, rb = 1, h = 1) { super(Math.max(rt, rb) * 2, h, Math.max(rt, rb) * 2); } }
class ConeGeometry extends BoxGeometry { constructor(r = 1, h = 1) { super(r * 2, h, r * 2); } }
class TorusGeometry extends BoxGeometry { constructor(r = 1) { super(r * 2, r * 0.4, r * 2); } }
class MeshLambertMaterial {
  constructor(cfg = {}) { this.isMaterial = true; this.userData = {}; Object.assign(this, cfg); this.color = new Color(cfg.color || 0xffffff); }
}
class Object3D {
  constructor() {
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.children = [];
    this.userData = {};
    this.name = "";
    this.visible = true;
  }
  add(child) { this.children.push(child); child.parent = this; return this; }
  traverse(fn) { fn(this); this.children.forEach((c) => c.traverse ? c.traverse(fn) : fn(c)); }
  getObjectByName(name) {
    if (this.name === name) return this;
    for (const c of this.children) {
      const hit = c.getObjectByName ? c.getObjectByName(name) : null;
      if (hit) return hit;
    }
    return null;
  }
}
class Group extends Object3D {}
class Mesh extends Object3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = true; }
}

const THREE = {
  Vector3, Euler, Quaternion, Matrix3, Matrix4, Color, Float32BufferAttribute,
  BufferGeometry, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, TorusGeometry,
  MeshLambertMaterial, Group, Mesh
};

const sandbox = {
  console,
  PrincessExplorer: { gfx43: { THREE } },
  window: null
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(read("prop-kit.js"), sandbox, { filename: "prop-kit.js" });
vm.runInNewContext(read("pe-care-heroes.js"), sandbox, { filename: "pe-care-heroes.js" });

const heroes = sandbox.PrincessExplorer.careHeroes;
assert.equal(typeof heroes.fillStable, "function");
assert.equal(typeof heroes.fillCorgi, "function");
assert.equal(typeof heroes.ponyMesh, "function");

const pony = heroes.ponyMesh();
assert.equal(pony.name, "care-stable-pony");
const ponyMesh = pony.getObjectByName("care-stable-pony-mesh");
assert.ok(ponyMesh && ponyMesh.geometry.getAttribute("position").count > 0, "pony builder must produce geometry");
assert.ok(ponyMesh.material.vertexColors, "pony colors must survive merge");

const stable = new THREE.Group();
heroes.fillStable(stable);
assert.ok(stable.getObjectByName("care-stable-pony"), "stable keeps care-stable-pony");
assert.ok(stable.getObjectByName("care-stable-mesh"), "stable static pieces merge to one mesh");
const stableMeshes = heroes.meshCount(stable);
assert.ok(stableMeshes > 0, "stable produces meshes");
assert.ok(stableMeshes <= 36, "stable mesh count " + stableMeshes + " must stay at or below baseline 36");
const stablePos = stable.getObjectByName("care-stable-mesh").geometry.getAttribute("position");
assert.ok(stablePos && stablePos.count > 0, "stable builder must produce geometry");

const castle = new THREE.Group();
heroes.fillCorgi(castle);
assert.ok(castle.getObjectByName("care-corgi-mesh"), "castle static pieces merge to one mesh");
assert.ok(castle.getObjectByName("care-corgi-door"), "castle keeps a named care-corgi-door node");
assert.ok(castle.getObjectByName("care-corgi-banner"), "castle keeps a named care-corgi-banner node");
assert.ok(castle.getObjectByName("care-treat-0") && castle.getObjectByName("care-treat-1") && castle.getObjectByName("care-treat-2"), "treats stay named");
const castleMeshes = heroes.meshCount(castle);
assert.ok(castleMeshes > 0, "castle produces meshes");
assert.ok(castleMeshes <= 25, "castle mesh count " + castleMeshes + " must stay at or below baseline 25");

const indexHtml = read("index.html");
assert.match(indexHtml, /pe-care-heroes\.js/, "index.html must load pe-care-heroes.js");
assert.match(indexHtml, /care-stable-pony/, "ride still looks up care-stable-pony");
assert.doesNotMatch(indexHtml, /mesh\(BOX, MAT\.barn, 0, 1\.35, 0, 6\.4, 2\.5, 3\.8\)/, "plain box barn must be gone");

console.log("PASS joh-114-care-heroes: pony/stable/castle geometry, names, mesh counts stable=" + stableMeshes + " castle=" + castleMeshes);
