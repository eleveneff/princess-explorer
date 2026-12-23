/* Node unit tests for prop-kit.js (JOH-67 hardening).
 * Verifies all 6 Cursor review items from JOH-49 plus Gemini hardening additions:
 * 1. Negative-determinant winding flip (mirrored scale renders 44/44 outward faces)
 * 2. mergeStatic defaults to world matrices (child in Group at x=10 stays at x=10)
 * 3. mergeStatic eligibility: skips InstancedMesh, multiplies vertex colors, handles
 *    material arrays, records userData.sources, never disposes shared geometries
 * 4. Bevel scaling with part thickness + clearGroups() on bevel=0 fallback
 * 5. addLiner warns on unknown openFace + insets slightly to avoid z-fighting
 * 6. Deep-frozen PE.propKit & PALETTE
 * 7. boxProjectUV helper & UV preservation/emission for textured materials
 * 8. Empty-input warn/no-op & non-positive dimension clamps (zero NaN normals)
 * 9. dispose() cleans up cached shared material
 * 10. Strictly WebGL2 (no WebGPU / TSL tokens in prop-kit.js executable code)
 *
 * Run: node tests/prop-kit.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kitPath = path.resolve(__dirname, "..", "prop-kit.js");
const kitSource = fs.readFileSync(kitPath, "utf8");

// --- Minimal faithful Three.js math/geometry mock for headless Node verification ---
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  fromBufferAttribute(attr, i) {
    this.x = attr.getX(i); this.y = attr.getY(i); this.z = attr.getZ(i);
    return this;
  }
  applyMatrix4(m) {
    const e = m.elements;
    const x = this.x, y = this.y, z = this.z;
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return this;
  }
  applyMatrix3(m) {
    const e = m.elements;
    const x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[3] * y + e[6] * z;
    this.y = e[1] * x + e[4] * y + e[7] * z;
    this.z = e[2] * x + e[5] * y + e[8] * z;
    return this;
  }
  length() { return Math.hypot(this.x, this.y, this.z); }
  divideScalar(s) { this.x /= s; this.y /= s; this.z /= s; return this; }
  normalize() { const l = this.length(); return l > 0 ? this.divideScalar(l) : this; }
}

class Euler {
  constructor(x = 0, y = 0, z = 0, order = "XYZ") {
    this.x = x; this.y = y; this.z = z; this.order = order;
  }
}

class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  setFromEuler(euler) {
    const { x, y, z } = euler;
    const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
    const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    this.x = s1 * c2 * c3 + c1 * s2 * s3;
    this.y = c1 * s2 * c3 - s1 * c2 * s3;
    this.z = c1 * c2 * s3 + s1 * s2 * c3;
    this.w = c1 * c2 * c3 - s1 * s2 * s3;
    return this;
  }
}

class Matrix3 {
  constructor() { this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
  set(n11, n12, n13, n21, n22, n23, n31, n32, n33) {
    const te = this.elements;
    te[0] = n11; te[1] = n21; te[2] = n31;
    te[3] = n12; te[4] = n22; te[5] = n32;
    te[6] = n13; te[7] = n23; te[8] = n33;
    return this;
  }
  getNormalMatrix(m4) {
    const me = m4.elements;
    const n11 = me[0], n21 = me[1], n31 = me[2];
    const n12 = me[4], n22 = me[5], n32 = me[6];
    const n13 = me[8], n23 = me[9], n33 = me[10];
    const t11 = n33 * n22 - n32 * n23;
    const t12 = n32 * n13 - n33 * n12;
    const t13 = n23 * n12 - n22 * n13;
    const det = n11 * t11 + n21 * t12 + n31 * t13;
    if (det === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    const inv = 1 / det;
    // Transpose of inverse (matches Three.js Matrix3.getNormalMatrix)
    return this.set(
      t11 * inv,
      (n31 * n23 - n33 * n21) * inv,
      (n32 * n21 - n31 * n22) * inv,
      t12 * inv,
      (n33 * n11 - n31 * n13) * inv,
      (n31 * n12 - n32 * n11) * inv,
      t13 * inv,
      (n21 * n13 - n23 * n11) * inv,
      (n22 * n11 - n21 * n12) * inv
    );
  }
}

class Matrix4 {
  constructor() {
    this.elements = [
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ];
  }
  copy(m) {
    this.elements = m.elements.slice();
    return this;
  }
  compose(pos, q, sc) {
    const te = this.elements;
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = sc.x, sy = sc.y, sz = sc.z;
    te[0] = (1 - (yy + zz)) * sx;
    te[1] = (xy + wz) * sx;
    te[2] = (xz - wy) * sx;
    te[3] = 0;
    te[4] = (xy - wz) * sy;
    te[5] = (1 - (xx + zz)) * sy;
    te[6] = (yz + wx) * sy;
    te[7] = 0;
    te[8] = (xz + wy) * sz;
    te[9] = (yz - wx) * sz;
    te[10] = (1 - (xx + yy)) * sz;
    te[11] = 0;
    te[12] = pos.x;
    te[13] = pos.y;
    te[14] = pos.z;
    te[15] = 1;
    return this;
  }
  multiplyMatrices(a, b) {
    const ae = a.elements, be = b.elements, te = this.elements;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        te[j * 4 + i] =
          ae[0 * 4 + i] * be[j * 4 + 0] +
          ae[1 * 4 + i] * be[j * 4 + 1] +
          ae[2 * 4 + i] * be[j * 4 + 2] +
          ae[3 * 4 + i] * be[j * 4 + 3];
      }
    }
    return this;
  }
  determinant() {
    const te = this.elements;
    const n11 = te[0], n12 = te[4], n13 = te[8];
    const n21 = te[1], n22 = te[5], n23 = te[9];
    const n31 = te[2], n32 = te[6], n33 = te[10];
    return (
      n11 * (n22 * n33 - n23 * n32) -
      n12 * (n21 * n33 - n23 * n31) +
      n13 * (n21 * n32 - n22 * n31)
    );
  }
}

class Color {
  constructor(hex = 0xffffff) {
    this.hex = hex;
    this.r = ((hex >> 16) & 255) / 255;
    this.g = ((hex >> 8) & 255) / 255;
    this.b = (hex & 255) / 255;
  }
  getHex() { return this.hex; }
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

class BufferGeometry {
  constructor() {
    this.attributes = {};
    this.groups = [];
    this.index = null;
    this.userData = {};
    this.boundingBox = null;
    this.boundingSphere = null;
    this.disposed = 0;
  }
  setAttribute(name, attr) { this.attributes[name] = attr; return this; }
  getAttribute(name) { return this.attributes[name] || null; }
  addGroup(start, count, materialIndex = 0) {
    this.groups.push({ start, count, materialIndex });
  }
  clearGroups() { this.groups = []; }
  computeBoundingBox() {
    const p = this.getAttribute("position");
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    if (p) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (x < min.x) min.x = x; if (x > max.x) max.x = x;
        if (y < min.y) min.y = y; if (y > max.y) max.y = y;
        if (z < min.z) min.z = z; if (z > max.z) max.z = z;
      }
    }
    this.boundingBox = { min, max };
  }
  computeBoundingSphere() {
    this.computeBoundingBox();
    const { min, max } = this.boundingBox;
    const cx = (min.x + max.x) * 0.5, cy = (min.y + max.y) * 0.5, cz = (min.z + max.z) * 0.5;
    const r = Math.hypot(max.x - cx, max.y - cy, max.z - cz);
    this.boundingSphere = { center: new Vector3(cx, cy, cz), radius: r };
  }
  computeVertexNormals() {
    const p = this.getAttribute("position");
    const n = new Float32Array(p.count * 3);
    for (let i = 0; i + 2 < p.count; i += 3) {
      const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i);
      const bx = p.getX(i + 1), by = p.getY(i + 1), bz = p.getZ(i + 1);
      const cx = p.getX(i + 2), cy = p.getY(i + 2), cz = p.getZ(i + 2);
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) {
        n[(i + k) * 3] = nx; n[(i + k) * 3 + 1] = ny; n[(i + k) * 3 + 2] = nz;
      }
    }
    this.setAttribute("normal", new Float32BufferAttribute(n, 3));
  }
  toNonIndexed() {
    const g = this.clone();
    g.index = null;
    return g;
  }
  clone() {
    const g = new BufferGeometry();
    for (const [k, v] of Object.entries(this.attributes)) g.setAttribute(k, v.clone());
    g.groups = this.groups.map((grp) => ({ ...grp }));
    g.userData = { ...this.userData };
    return g;
  }
  dispose() { this.disposed++; }
}

class BoxGeometry extends BufferGeometry {
  constructor(w = 1, h = 1, d = 1) {
    super();
    const hx = w * 0.5, hy = h * 0.5, hz = d * 0.5;
    const pos = [];
    const norm = [];
    const pushF = (a, b, c, dPt, n) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
      for (let i = 0; i < 6; i++) norm.push(...n);
    };
    pushF([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [1, 0, 0]);
    pushF([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-1, 0, 0]);
    pushF([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], [0, 1, 0]);
    pushF([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, -1, 0]);
    pushF([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1]);
    pushF([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1]);
    this.setAttribute("position", new Float32BufferAttribute(pos, 3));
    this.setAttribute("normal", new Float32BufferAttribute(norm, 3));
    // Match real Three.js BoxGeometry: 6 face groups of 6 vertices each
    for (let f = 0; f < 6; f++) this.addGroup(f * 6, 6, f);
  }
}

class Material {
  constructor(cfg = {}) {
    this.isMaterial = true;
    Object.assign(this, cfg);
    this.userData = {};
    this.disposed = 0;
  }
  dispose() { this.disposed++; }
}

class MeshLambertMaterial extends Material {}

class Object3D {
  constructor() {
    this.position = new Vector3();
    this.rotation = new Euler();
    this.scale = new Vector3(1, 1, 1);
    this.matrixWorld = new Matrix4();
    this.parent = null;
    this.children = [];
    this.userData = {};
    this.matrixAutoUpdate = true;
    this.matrixWorldUpdatedCount = 0;
    this.name = "";
    this.uuid = Math.random().toString(16).slice(2, 10);
  }
  add(child) {
    child.parent = this;
    this.children.push(child);
    return this;
  }
  updateMatrixWorld() {
    this.matrixWorldUpdatedCount++;
    this.updateWorldMatrix(true);
  }
  updateWorldMatrix(updateParents = false) {
    if (updateParents && this.parent) this.parent.updateWorldMatrix(true);
    const local = new Matrix4().compose(this.position, new Quaternion().setFromEuler(this.rotation), this.scale);
    if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, local);
    else this.matrixWorld.copy(local);
  }
}

class Group extends Object3D {}

class Mesh extends Object3D {
  constructor(geometry, material) {
    super();
    this.geometry = geometry;
    this.material = material;
    this.isMesh = true;
  }
}

class InstancedMesh extends Mesh {
  constructor(geometry, material, count) {
    super(geometry, material);
    this.isInstancedMesh = true;
    this.count = count;
  }
}

const THREE = {
  Vector3, Euler, Quaternion, Matrix3, Matrix4, Color,
  Float32BufferAttribute, BufferGeometry, BoxGeometry,
  Material, MeshLambertMaterial, Group, Mesh, InstancedMesh
};

const warnings = [];
const sandbox = {
  window: { THREE },
  console: {
    log: console.log,
    error: console.error,
    warn: (...args) => warnings.push(args.join(" "))
  }
};
vm.runInNewContext(kitSource, sandbox, { filename: "prop-kit.js" });
const pk = sandbox.window.PrincessExplorer.propKit;

function countWinding(geo, center = [0, 0, 0]) {
  const p = geo.getAttribute("position");
  let outward = 0, inward = 0, zeroArea = 0, nanCount = 0;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i);
    const bx = p.getX(i + 1), by = p.getY(i + 1), bz = p.getZ(i + 1);
    const cx = p.getX(i + 2), cy = p.getY(i + 2), cz = p.getZ(i + 2);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len)) { nanCount++; continue; }
    if (len < 1e-12) { zeroArea++; continue; }
    const mx = (ax + bx + cx) / 3 - center[0];
    const my = (ay + by + cy) / 3 - center[1];
    const mz = (az + bz + cz) / 3 - center[2];
    if (nx * mx + ny * my + nz * mz > 0) outward++;
    else inward++;
  }
  return { outward, inward, zeroArea, nanCount, total: p.count / 3 };
}

function assertNoNaN(geo, label) {
  for (const name of ["position", "normal", "color", "uv"]) {
    const attr = geo.getAttribute(name);
    if (!attr) continue;
    for (let i = 0; i < attr.array.length; i++) {
      assert.ok(Number.isFinite(attr.array[i]), `${label}: non-finite in ${name}[${i}]`);
    }
  }
}

// --- Test 0: Strictly WebGL2 (no WebGPU/TSL executable tokens) ---
const codeOnly = kitSource.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.equal(/\b(WebGPURenderer|navigator\.gpu|THREE\.TSL|from\s+["']three\/tsl)/i.test(codeOnly), false, "No WebGPU/TSL code allowed");

// --- Test 1: Deep-frozen API & PALETTE (Item 7) ---
assert.equal(Object.isFrozen(pk), true, "propKit API must be frozen");
assert.equal(Object.isFrozen(pk.PALETTE), true, "PALETTE must be frozen");
assert.equal(Object.isFrozen(pk.LINER_FACES), true, "LINER_FACES must be frozen");
assert.throws(() => { pk.MIN_BEVEL = 99; }, TypeError);
assert.throws(() => { pk.PALETTE.wood = 0x000000; }, TypeError);

// --- Test 2: Negative-determinant winding flip (Item 1) ---
{
  const b = pk.createBatch();
  pk.pushGeo(b, pk.cBox(1, 2, 0.5), pk.PALETTE.wood, 0, 0, 0, 0, 0, 0, -1, 1, 1);
  const m = pk.batchToMesh(b, null, "mirrored");
  const w = countWinding(m.geometry);
  assert.deepEqual(w, { outward: 44, inward: 0, zeroArea: 0, nanCount: 0, total: 44 }, "Mirrored scale (-1,1,1) must stay 44/44 outward");
  assertNoNaN(m.geometry, "mirrored");

  // Also test negative determinant via Group parent scale in mergeStatic
  const g = new Group();
  g.scale.set(-1, 1, 1);
  const child = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(0xff0000) }));
  child.name = "mirrored-child";
  g.add(child);
  const merged = pk.mergeStatic([child], "mirrored-group");
  const wm = countWinding(merged.geometry);
  assert.deepEqual(wm, { outward: 44, inward: 0, zeroArea: 0, nanCount: 0, total: 44 }, "mergeStatic negative-det parent group must stay 44/44 outward");
}

// --- Test 3: mergeStatic defaults to world matrices (Item 2) ---
{
  const g = new Group();
  g.position.set(10, 2, -3);
  const child = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.stone) }));
  child.name = "child-at-x10";
  g.add(child);
  const merged = pk.mergeStatic([child], "world-default");
  assert.ok(Math.abs(merged.geometry.boundingSphere.center.x - 10) < 1e-4, "Default mergeStatic must preserve parent group x=10");
  assert.ok(Math.abs(merged.geometry.boundingSphere.center.y - 2) < 1e-4, "Default mergeStatic must preserve parent group y=2");
  assert.ok(Math.abs(merged.geometry.boundingSphere.center.z + 3) < 1e-4, "Default mergeStatic must preserve parent group z=-3");

  // Explicit opt-out useWorldMatrix: false keeps local origin
  const g2 = new Group();
  g2.position.set(10, 0, 0);
  const child2 = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.stone) }));
  g2.add(child2);
  const localOnly = pk.mergeStatic([child2], "local-optout", { useWorldMatrix: false });
  assert.ok(Math.abs(localOnly.geometry.boundingSphere.center.x) < 1e-4, "useWorldMatrix: false should stay local at x=0");
}

// --- Test 4: mergeStatic eligibility checks (Item 3) ---
{
  const inst = new InstancedMesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(0xffffff) }), 4);
  inst.name = "skip-inst";

  // Existing vertex color multiplication
  const vcGeo = new BoxGeometry(1, 1, 1);
  vcGeo.clearGroups();
  const vcArr = new Float32Array(vcGeo.getAttribute("position").count * 3);
  for (let i = 0; i < vcArr.length; i += 3) { vcArr[i] = 0.5; vcArr[i + 1] = 0.5; vcArr[i + 2] = 0.5; }
  vcGeo.setAttribute("color", new Float32BufferAttribute(vcArr, 3));
  const vcMesh = new Mesh(vcGeo, new MeshLambertMaterial({ color: new Color(0xff0000) }));
  vcMesh.name = "vc-mul";

  // Material array (6 faces with different colors)
  const arrGeo = new BoxGeometry(1, 1, 1);
  const arrMat = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff].map(
    (h) => new MeshLambertMaterial({ color: new Color(h) })
  );
  const arrMesh = new Mesh(arrGeo, arrMat);
  arrMesh.name = "mat-array";

  // Shared geometry: referenced by 2 meshes OR flagged userData.shared
  const sharedGeo = pk.cBox(0.5, 0.5, 0.5);
  const s1 = new Mesh(sharedGeo, new MeshLambertMaterial({ color: new Color(pk.PALETTE.wood) }));
  s1.name = "shared-1";
  const s2 = new Mesh(sharedGeo, new MeshLambertMaterial({ color: new Color(pk.PALETTE.brass) }));
  s2.position.set(2, 0, 0);
  s2.name = "shared-2";

  const flaggedShared = pk.cBox(0.5, 0.5, 0.5);
  flaggedShared.userData.shared = true;
  const s3 = new Mesh(flaggedShared, new MeshLambertMaterial({ color: new Color(pk.PALETTE.iron) }));
  s3.name = "flagged-shared";

  const merged = pk.mergeStatic([inst, vcMesh, arrMesh, s1, s2, s3], "elig-check");
  assert.ok(merged, "Merged mesh should be produced");
  const names = Array.from(merged.userData.sources, (s) => s.name);
  assert.deepEqual(names, ["vc-mul", "mat-array", "shared-1", "shared-2", "flagged-shared"], "InstancedMesh skipped and userData.sources recorded");

  // Vertex color multiplication check: first mesh had 0.5 * 1.0 = 0.5 on red, 0 on green/blue
  const col = merged.geometry.getAttribute("color");
  assert.ok(Math.abs(col.getX(0) - 0.5) < 1e-5 && Math.abs(col.getY(0)) < 1e-5 && Math.abs(col.getZ(0)) < 1e-5, "Existing vertex colors must multiply with material color");

  // Material array check: face 1 (index 6..11 of arrMesh, starting after 36 verts of vcMesh) is 0x00ff00
  const greenVertIdx = 36 + 6;
  assert.ok(Math.abs(col.getX(greenVertIdx)) < 1e-5 && Math.abs(col.getY(greenVertIdx) - 1) < 1e-5, "Material array face colors must be preserved");

  // Shared geometries must NOT be disposed; unshared geometries SHOULD be disposed
  assert.equal(sharedGeo.disposed, 0, "Geometry shared by 2 meshes must not be disposed");
  assert.equal(flaggedShared.disposed, 0, "Geometry flagged userData.shared must not be disposed");
  assert.equal(vcGeo.disposed, 1, "Unshared geometry should be disposed");
  assert.equal(arrGeo.disposed, 1, "Unshared geometry should be disposed");
}

// --- Test 5: Bevel scaling & fallback clearGroups (Item 4) ---
{
  const thinPost = pk.cBox(0.05, 1.0, 0.05);
  assert.equal(thinPost.getAttribute("position").count / 3, 44, "Thin post keeps 44 tris");
  // Expected default bevel = min(0.025, 0.15 * 0.05) = 0.0075 (not 0.025 which would eat 100% of 0.05)
  const p = thinPost.getAttribute("position");
  let maxInnerX = 0;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(p.getX(i));
    if (ax < 0.0249 && ax > maxInnerX) maxInnerX = ax;
  }
  const actualBevel = 0.025 - maxInnerX;
  assert.ok(Math.abs(actualBevel - 0.0075) < 1e-4, `Thin post default bevel should be ~0.0075, got ${actualBevel}`);

  const plain = pk.cBox(1, 1, 1, 0);
  assert.equal(plain.getAttribute("position").count / 3, 12, "bevel=0 fallback produces 12 tris");
  assert.equal(plain.groups.length, 0, "bevel=0 fallback must clear geometry groups");
}

// --- Test 6: addLiner validation & inset z-fighting guard (Item 5) ---
{
  const warnBefore = warnings.length;
  const b = pk.createBatch();
  pk.addLiner(b, 1.0, 2.0, 0.5, 0, 0, 0, "diagonal-invalid");
  assert.ok(warnings.length > warnBefore && warnings[warnings.length - 1].includes("unknown openFace"), "Invalid openFace must log console.warn");
  const m = pk.batchToMesh(b, null, "liner-fallback");
  assert.equal(m.geometry.getAttribute("position").count / 3, 60, "5 walls = 60 tris on fallback to +y");
  // Default inset 0.002 shrinks X from [-0.5, 0.5] to [-0.498, 0.498]
  assert.ok(m.geometry.boundingBox.max.x < 0.499, "Liner should be inset slightly to prevent z-fighting");
}

// --- Test 7: boxProjectUV & UV preservation on textured material (Item 8) ---
{
  const geo = pk.cBox(2, 1, 1, 0.02, { boxUV: true, uvScale: 0.5 });
  const uv = geo.getAttribute("uv");
  assert.ok(uv && uv.count === 44 * 3, "cBox with boxUV emits UV attribute");
  assertNoNaN(geo, "cBox-boxUV");

  const texMesh = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.wood), map: { id: "wood-tex" } }));
  const mergedTex = pk.mergeStatic([texMesh], "textured-merge");
  assert.ok(mergedTex.geometry.getAttribute("uv"), "mergeStatic preserves/emits UVs when source material has map");
  assertNoNaN(mergedTex.geometry, "textured-merge");
}

// --- Test 8: Empty-input warn/no-op & non-positive dimension guards (Item 9) ---
{
  const w0 = warnings.length;
  assert.equal(pk.mergeStatic([]), null, "Empty mergeStatic returns null");
  assert.ok(warnings.length > w0 && warnings[warnings.length - 1].includes("empty"), "Empty mergeStatic logs warning");

  const w1 = warnings.length;
  const bad = pk.cBox(0, -2, NaN);
  assert.ok(warnings.length >= w1 + 3, "Non-positive/NaN dims log warnings");
  assertNoNaN(bad, "clamped-cBox");
}

// --- Test 9: dispose() cleans up cached shared material ---
{
  const m1 = pk.lambertMaterial();
  const m2 = pk.lambertMaterial();
  assert.equal(m1, m2, "lambertMaterial caches shared instance");
  pk.dispose();
  assert.equal(m1.disposed, 1, "dispose() disposes cached shared material");
  const m3 = pk.lambertMaterial();
  assert.notEqual(m3, m1, "lambertMaterial recreates after dispose()");
  pk.dispose();
}

// --- Test 10: JOH-51 next-touch hardening & smoke assertions ---
{
  // 10a. addLiner wallThick NaN/negative guard
  const w0 = warnings.length;
  const bNan = pk.createBatch();
  pk.addLiner(bNan, 1.0, 1.0, 1.0, 0, 0, 0, "+y", NaN);
  assert.ok(warnings.length > w0 && warnings.slice(w0).some((w) => w.includes("wallThick")), "NaN wallThick must warn");
  const mNan = pk.batchToMesh(bNan, null, "liner-nan-thick");
  assertNoNaN(mNan.geometry, "liner-nan-thick");

  // 10b. addLiner sanitizeDim caller label
  const w1 = warnings.length;
  const bDim = pk.createBatch();
  pk.addLiner(bDim, -1, 1, 1);
  assert.ok(warnings.slice(w1).some((w) => w.startsWith("propKit.addLiner:")), "addLiner dim warning must use propKit.addLiner label");

  // 10c. negative/NaN bevel warns and falls back to 0; bevel=0 stays silent
  const w2 = warnings.length;
  const silentZero = pk.cBox(1, 1, 1, 0);
  assert.equal(silentZero.groups.length, 0);
  assert.equal(warnings.length, w2, "Explicit bevel=0 must not warn");
  const negBevel = pk.cBox(1, 1, 1, -0.05);
  assert.equal(negBevel.getAttribute("position").count / 3, 12);
  assert.ok(warnings.slice(w2).some((w) => w.includes("bevel")), "Negative bevel must warn");
  const nanBevel = pk.cBox(1, 1, 1, NaN);
  assert.equal(nanBevel.getAttribute("position").count / 3, 12);
  assert.ok(warnings.slice(w2).filter((w) => w.includes("bevel")).length >= 2, "NaN bevel must warn");

  // 10d. Invalid opts.material warns and falls back to lambertMaterial()
  const w3 = warnings.length;
  const srcMesh = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.stone) }));
  const fallbackMerged = pk.mergeStatic([srcMesh], "bad-mat", { material: { color: 0xff0000 } });
  assert.ok(warnings.slice(w3).some((w) => w.includes("invalid material")), "Invalid material must warn");
  assert.equal(fallbackMerged.material.isMaterial, true, "Fallback material must be a valid Material");

  // 10e. matrixAutoUpdate === false triggers updateMatrixWorld(true)
  const frozenParent = new Group();
  frozenParent.position.set(7, 0, -4);
  const frozenChild = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.wood) }));
  frozenChild.matrixAutoUpdate = false;
  frozenParent.add(frozenChild);
  const frozenMerged = pk.mergeStatic([frozenChild], "frozen-matrix");
  assert.equal(frozenChild.matrixWorldUpdatedCount, 1, "matrixAutoUpdate=false must call updateMatrixWorld(true)");
  assert.ok(Math.abs(frozenMerged.geometry.boundingSphere.center.x - 7) < 1e-4, "matrixAutoUpdate=false must preserve parent transform x=7");
  assert.ok(Math.abs(frozenMerged.geometry.boundingSphere.center.z + 4) < 1e-4, "matrixAutoUpdate=false must preserve parent transform z=-4");

  // 10f. Direct boxProjectUV finite non-NaN + zero/NaN scale safety
  const uvGeo = pk.boxProjectUV(pk.cBox(1.5, 0.8, 0.6), NaN);
  assert.ok(uvGeo.getAttribute("uv"), "boxProjectUV sets uv attribute");
  assertNoNaN(uvGeo, "boxProjectUV-NaN-scale");

  // 10g. Mirrored Object3D triple-negative scale (-1,-1,-1) smoke assertion
  const mNeg3 = new Mesh(pk.cBox(1, 1, 1), new MeshLambertMaterial({ color: new Color(pk.PALETTE.brass) }));
  mNeg3.scale.set(-1, -1, -1);
  const mergedNeg3 = pk.mergeStatic([mNeg3], "neg3-smoke");
  assert.deepEqual(countWinding(mergedNeg3.geometry), { outward: 44, inward: 0, zeroArea: 0, nanCount: 0, total: 44 }, "Scale (-1,-1,-1) must stay 44/44 outward");
  assertNoNaN(mergedNeg3.geometry, "neg3-smoke");

  // 10h. dispose() return-to-baseline idempotence
  const shared = pk.lambertMaterial();
  pk.dispose();
  assert.equal(shared.disposed, 1, "First dispose releases shared material");
  pk.dispose();
  assert.equal(shared.disposed, 1, "Second dispose is idempotent (no double-dispose)");
}

// Runtime note: Three.js r186 (0.186.1) is bundled minified inline inside index.html
// rather than as a standalone ESM file in assets/vendor/three/. In Node, this suite runs
// against the faithful Three.js math/geometry mock above; run tests/joh-51-qa-gate.mjs
// on a Playwright host to verify live Three.js r186 WebGL2 rendering.
console.log("ALL JOH-67 + JOH-51 PROP-KIT UNIT TESTS PASSED (11/11 suites, mode: Node Three.js mock; real r186 is inline in index.html)");
