/* Standalone verification for JOH-53 R2:
 * - prop-kit.js hero-prop slice (getLinerMaterial, scaledBevel, addRailOrBracket, addLanternReflectionHook)
 * - customProgramCacheKey chaining preservation
 * - index.html live inline v45 buildStream() RGB-luminance alphaMap + ribbonMesh mouth fan-cap fade
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// Minimal Three.js mock sufficient for prop-kit.js unit verification
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  fromBufferAttribute(a, i) { this.x = a.getX(i); this.y = a.getY(i); this.z = a.getZ(i); return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  multiplyScalar(k) { this.x *= k; this.y *= k; this.z *= k; return this; }
  divideScalar(k) { return this.multiplyScalar(1 / k); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  crossVectors(a, b) {
    this.x = a.y * b.z - a.z * b.y;
    this.y = a.z * b.x - a.x * b.z;
    this.z = a.x * b.y - a.y * b.x;
    return this;
  }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  applyMatrix4(m) {
    const e = m.elements;
    const x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14];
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
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z) || 1;
    this.x /= l; this.y /= l; this.z /= l;
    return this;
  }
}
class Color {
  constructor(v = 0xffffff) { this.hex = typeof v === "number" ? v : parseInt(String(v).replace("#", ""), 16) || 0xffffff; }
  setHex(h) { this.hex = h; return this; }
  getHex() { return this.hex; }
  get r() { return ((this.hex >> 16) & 255) / 255; }
  get g() { return ((this.hex >> 8) & 255) / 255; }
  get b() { return (this.hex & 255) / 255; }
}
class Euler { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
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
class Matrix4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  compose(p, q, s) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const e = this.elements;
    e[0] = (1 - (yy + zz)) * s.x; e[1] = (xy + wz) * s.x; e[2] = (xz - wy) * s.x; e[3] = 0;
    e[4] = (xy - wz) * s.y; e[5] = (1 - (xx + zz)) * s.y; e[6] = (yz + wx) * s.y; e[7] = 0;
    e[8] = (xz + wy) * s.z; e[9] = (yz - wx) * s.z; e[10] = (1 - (xx + yy)) * s.z; e[11] = 0;
    e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
    return this;
  }
  determinant() {
    const e = this.elements;
    return e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]);
  }
}
class Matrix3 {
  constructor() { this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
  getNormalMatrix(m4) {
    const me = m4.elements;
    this.elements = [me[0], me[1], me[2], me[4], me[5], me[6], me[8], me[9], me[10]];
    return this;
  }
}
class BufferAttribute {
  constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; this.count = arr.length / itemSize; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
}
class Float32BufferAttribute extends BufferAttribute {
  constructor(arr, itemSize) { super(new Float32Array(arr), itemSize); }
}
class BufferGeometry {
  constructor() { this.attributes = {}; this.groups = []; this.index = null; }
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return this.attributes[k] || null; }
  clearGroups() { this.groups.length = 0; }
  computeBoundingBox() {}
  computeBoundingSphere() {}
  computeVertexNormals() {}
  dispose() {}
}
class MeshLambertMaterial {
  constructor(opts = {}) {
    this.isMaterial = true;
    this.color = opts.color instanceof Color ? opts.color : new Color(opts.color);
    this.flatShading = !!opts.flatShading;
    this.vertexColors = !!opts.vertexColors;
    this.userData = {};
    this.disposed = 0;
  }
  dispose() { this.disposed += 1; }
}
class Mesh {
  constructor(geo, mat) { this.geometry = geo; this.material = mat; this.isMesh = true; this.userData = {}; this.name = ""; }
}

const warnings = [];
const sandbox = {
  window: {},
  console: { warn: (...a) => warnings.push(a.join(" ")), error: () => {}, log: () => {} },
  Math, Number, Object, Array, Float32Array, String, Boolean, Error, isFinite
};
sandbox.window = sandbox;
sandbox.window.PrincessExplorer = {
  gfx43: {
    THREE: { Vector3, Color, Euler, Quaternion, Matrix4, Matrix3, BufferAttribute, Float32BufferAttribute, BufferGeometry, MeshLambertMaterial, Mesh }
  }
};

const propKitCode = fs.readFileSync(path.join(ROOT, "prop-kit.js"), "utf8");
vm.runInNewContext(propKitCode, sandbox, { filename: "prop-kit.js" });
const pk = sandbox.window.PrincessExplorer.propKit;

// 1. getLinerMaterial() singleton + disposal idempotence
pk.dispose();
const l1 = pk.getLinerMaterial();
const l2 = pk.getLinerMaterial();
assert.ok(l1 && l1.isMaterial, "getLinerMaterial returns a Material");
assert.equal(l1, l2, "getLinerMaterial is a shared singleton");
assert.equal(l1.color.getHex(), pk.PALETTE.liner, "color matches PALETTE.liner (#2c2219)");
assert.equal(l1.flatShading, true, "flatShading must be true");
pk.dispose();
assert.equal(l1.disposed, 1, "dispose releases sharedLiner once");
pk.dispose();
assert.equal(l1.disposed, 1, "second dispose is idempotent");

// 2. scaledBevel() caps at 15% of min dimension and sanitizes invalid inputs
assert.ok(Math.abs(pk.scaledBevel(0.1, 1.0, 1.0, 0.05) - 0.015) < 1e-6);
assert.ok(Math.abs(pk.scaledBevel(2.0, 2.0, 2.0, 0.04) - 0.04) < 1e-6);
assert.ok(Math.abs(pk.scaledBevel(0.2, 0.2, 0.2, -1) - Math.min(pk.MIN_BEVEL, 0.03)) < 1e-6);

// 3. addRailOrBracket() creates chamfered box with default boxUV and no NaN
const railBatch = pk.createBatch();
pk.addRailOrBracket(railBatch, 0.12, 0.12, 1.4, 0, 0, 0, pk.PALETTE.woodDark);
const railMesh = pk.batchToMesh(railBatch, null, "hero-rail");
const posAttr = railMesh.geometry.getAttribute("position");
const uvAttr = railMesh.geometry.getAttribute("uv");
assert.ok(uvAttr && uvAttr.count === posAttr.count, "addRailOrBracket emits boxUV attribute");
for (let i = 0; i < posAttr.array.length; i++) assert.ok(Number.isFinite(posAttr.array[i]), "finite position");
for (let i = 0; i < uvAttr.array.length; i++) assert.ok(Number.isFinite(uvAttr.array[i]), "finite uv");

// 4. addLanternReflectionHook() guards invalid material, chains existing customProgramCacheKey, and is idempotent
const w0 = warnings.length;
pk.addLanternReflectionHook({ isMaterial: false });
assert.ok(warnings.length > w0, "invalid material warns");

const mat = new MeshLambertMaterial({ color: pk.PALETTE.stone });
mat.customProgramCacheKey = () => "existing-key";
pk.addLanternReflectionHook(mat, { color: "#ffcf73", strength: 0.3, z1: -12, z2: 12, radius: 5.5 });
assert.ok(mat.customProgramCacheKey().startsWith("existing-key:pk-arch-lantern-"), "must preserve existing customProgramCacheKey");
const hookFn = mat.onBeforeCompile;
pk.addLanternReflectionHook(mat, { strength: 0.99 });
assert.equal(mat.onBeforeCompile, hookFn, "hook installation must be idempotent");
const fakeShader = {
  uniforms: {},
  vertexShader: "#include <worldpos_vertex>\nvoid main(){}",
  fragmentShader: "#include <emissivemap_fragment>\nvoid main(){}"
};
mat.onBeforeCompile(fakeShader, null);
assert.ok(fakeShader.uniforms.uPkLanternCol && fakeShader.uniforms.uPkLanternStr);
assert.ok(fakeShader.vertexShader.includes("varying float vPkWorldZ"));
assert.ok(fakeShader.fragmentShader.includes("totalEmissiveRadiance +="));

// 5. index.html live inline v45 buildStream() assertions
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
assert.ok(html.includes('poolGrad.addColorStop(0, "#ffffff")'), "alphaMap must paint white RGB center");
assert.ok(html.includes('poolGrad.addColorStop(1, "#000000")'), "alphaMap must paint black RGB rim");
assert.ok(html.includes("MAT.brookPool = new THREE.MeshLambertMaterial"), "MAT.brookPool must exist in index.html");
assert.ok(html.includes("MAT.brookPoolShine = new THREE.MeshPhongMaterial"), "MAT.brookPoolShine must exist in index.html");
assert.ok(html.includes("up[up.length - 1].fade = 0.08"), "up stream mouth fan cap must taper fade");
assert.ok(html.includes("down[0].fade = 0.08"), "down stream mouth fan cap must taper fade");

console.log("ALL JOH-53 R2 STANDALONE SLICE & INDEX.HTML STREAM TESTS PASSED (5/5 checks)");
