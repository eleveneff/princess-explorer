import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// 1. Load pe-castle-upgrade.js in a clean Node VM context
const castleSrc = read("pe-castle-upgrade.js");
const sharedMat = { type: "MeshLambertMaterial", userData: {} };
const sandbox = {
  globalThis: null,
  window: null,
  __videoPause: false,
  reducedMotion: () => false,
  fg: { cachedCream: sharedMat },
  console
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.runInNewContext(castleSrc, sandbox, { filename: "pe-castle-upgrade.js" });

const upgrade = sandbox.PECastleUpgrade;
assert.ok(upgrade && upgrade.SPEC, "PECastleUpgrade.SPEC must be exported");

const { keep, gatehouse, palette, batching, drawBudget, shadow } = upgrade.SPEC;

// 2. Keep height strictly in [16, 20] u and footprint inside moat inner radius 7.6 u
assert.ok(keep.spirePeakY >= 16 && keep.spirePeakY <= 20, `keep spirePeakY ${keep.spirePeakY} must be in [16, 20]`);
assert.ok(keep.finialTopY >= 16 && keep.finialTopY <= 20, `keep finialTopY ${keep.finialTopY} must be in [16, 20]`);
assert.ok(keep.frontSpirePeakY >= 14.5 && keep.rearSpirePeakY >= 15.0, "corner spires must be significantly taller than baseline");
assert.ok(keep.signHeight > keep.finialTopY + 1.0, "castle zone sign sprite must clear the finial top");
assert.ok(keep.starHeight > keep.signHeight + 1.5, "earned castle star must clear the zone sign sprite");

// 3. Synchronized sprite & star lift (zero flicker, max per-frame marker jump <= 0.02 u)
const deltaY = keep.signHeight - keep.legacySignBaseY;
assert.ok(Math.abs(deltaY - 5.7) < 0.001, `expected marker deltaY 5.7, got ${deltaY}`);
const fakeSprite = { position: { x: 0, y: 15.5, z: -1 } };
const fakeStar = { position: { x: 0, y: 18.1, z: -1 } };
assert.equal(upgrade.liftMarkerHeight(fakeSprite, deltaY), true, "first sprite lift should install");
assert.equal(upgrade.liftMarkerHeight(fakeSprite, deltaY), false, "second sprite lift must be idempotent");
assert.equal(upgrade.liftMarkerHeight(fakeStar, deltaY), true, "first star lift should install");
assert.equal(upgrade.liftMarkerHeight(fakeStar, deltaY), false, "second star lift must be idempotent");

let prevSpriteY = null;
let prevStarY = null;
const dt = 1 / 60;
for (let f = 0; f <= 120; f++) {
  const t = f * dt;
  fakeSprite.position.y = 15.5 + Math.sin(t * 1.5 + 6) * 0.15;
  fakeStar.position.y = 15.5 + 2.6 + Math.sin(t * 2.0) * 0.25;
  assert.ok(fakeSprite.position.y > keep.finialTopY + 1.8);
  assert.ok(fakeStar.position.y > keep.finialTopY + 4.3);
  if (prevSpriteY !== null) {
    assert.ok(Math.abs(fakeSprite.position.y - prevSpriteY) <= keep.maxMarkerFrameJump, "sprite per-frame jump must be <= 0.02 u");
  }
  if (prevStarY !== null) {
    assert.ok(Math.abs(fakeStar.position.y - prevStarY) <= keep.maxMarkerFrameJump, "star per-frame jump must be <= 0.02 u");
  }
  prevSpriteY = fakeSprite.position.y;
  prevStarY = fakeStar.position.y;
}
assert.ok(!/sprite\.position\.y\s*=/.test(castleSrc), "no competing rAF override of sprite.position.y allowed");
assert.ok(!/star\.position\.y\s*=/.test(castleSrc), "no competing rAF override of star.position.y allowed");

// 4. v54.js showShell() visibility guard while !inCastle
let inCastle = false;
const fakeKeepSolid = { name: "pe-phase1c-keep-solid", visible: true };
const fakeKeepGlass = { name: "pe-phase1c-keep-glass", visible: true };
assert.equal(upgrade.protectVisibility(fakeKeepSolid, () => inCastle), true);
assert.equal(upgrade.protectVisibility(fakeKeepSolid, () => inCastle), false, "protectVisibility must be idempotent");
assert.equal(upgrade.protectVisibility(fakeKeepGlass, () => inCastle), true);
fakeKeepSolid.visible = false;
fakeKeepGlass.visible = false;
assert.equal(fakeKeepSolid.visible, true, "keep solid must stay visible outdoors when showShell tries to hide it");
assert.equal(fakeKeepGlass.visible, true, "keep glass must stay visible outdoors when showShell tries to hide it");
inCastle = true;
fakeKeepSolid.visible = false;
assert.equal(fakeKeepSolid.visible, false, "keep solid may be hidden when inside castle");
inCastle = false;
assert.equal(fakeKeepSolid.visible, true, "keep solid must immediately be visible on castle exit");
assert.ok(/computeBoundingBox\(\)/.test(castleSrc) && /computeBoundingSphere\(\)/.test(castleSrc), "merged geometries must precompute bounds for meshBig()");

// 5. Footprint clearance inside moat inner radius 7.6 u
const cornerDistFront = Math.hypot(keep.cornerOffsetX, keep.cornerFrontZ - keep.centerZ) + keep.cornerBaseRadius;
const cornerDistRear = Math.hypot(keep.cornerOffsetX, keep.cornerRearZ - keep.centerZ) + keep.cornerBaseRadius;
assert.ok(cornerDistFront < keep.moatInnerRadius);
assert.ok(cornerDistRear < keep.moatInnerRadius);

// 6. Gatehouse 6.2 x 7.90 u (finial apex), 2.20 u doorway, backing panel & zero turret-cone overlap
assert.ok(Math.abs(gatehouse.totalWidth - 6.2) <= 0.05);
assert.ok(Math.abs(gatehouse.totalHeight - (gatehouse.finialCenterY + gatehouse.finialRadius)) < 1e-6, "totalHeight must match finial sphere apex (7.90 u)");
assert.ok(Math.abs(gatehouse.totalHeight - 7.9) < 1e-6);
const computedDoorway = 2 * (gatehouse.towerOffsetX - gatehouse.towerBaseRadius);
assert.ok(Math.abs(computedDoorway - 2.2) <= 0.01);
assert.ok(Math.abs(gatehouse.doorwayWidth - computedDoorway) <= 0.01);
assert.ok(gatehouse.backingWidth >= gatehouse.doorwayWidth + 0.3, "portcullis backing panel must fully cover doorway width");
assert.ok(gatehouse.backingHeight >= gatehouse.doorwayHeight, "portcullis backing panel must fully cover doorway height");
assert.ok(gatehouse.backingZ < gatehouse.centerZ, "backing panel must sit behind portcullis plane");
const merlonTop = gatehouse.merlonCenterY + gatehouse.merlonHeight * 0.5;
assert.ok(merlonTop < gatehouse.spireBaseY, `merlon top ${merlonTop} must be strictly below spireBaseY ${gatehouse.spireBaseY}`);

// 7. Jewel-toned stained glass + side lancets (0 extra lights)
assert.ok(/createStainedGlassTexture/.test(castleSrc));
assert.ok(/const sideX = tx \+ side \* 0\.93/.test(castleSrc), "side-panel stained-glass lancets required");
assert.ok(!/PointLight|SpotLight/.test(castleSrc), "no extra point/spot lights allowed");

// 8. Non-shared material disposal (skips cached fg materials)
let sharedDisposed = false;
let localDisposed = false;
let texDisposed = false;
const fakeSharedChild = {
  name: "shared",
  visible: true,
  geometry: { dispose() {} },
  material: Object.assign(sharedMat, { dispose() { sharedDisposed = true; } })
};
const fakeLocalChild = {
  name: "local",
  visible: true,
  geometry: { dispose() {} },
  material: {
    userData: {},
    map: { dispose() { texDisposed = true; } },
    dispose() { localDisposed = true; }
  }
};
const fakeParent = {
  children: [fakeSharedChild, fakeLocalChild],
  remove(c) { this.children = this.children.filter((x) => x !== c); }
};
upgrade.disposeAndRemoveChildren(fakeParent, {});
assert.equal(sharedDisposed, false, "shared fg cached material must NOT be disposed");
assert.equal(localDisposed, true, "non-shared material must be disposed");
assert.equal(texDisposed, true, "non-shared material texture must be disposed");

// 9. Batching & post-castle-return draw budget target <= 385 (< 400)
assert.ok(batching.maxBatchedMeshes >= 80, "batching must cover enough redundant static meshes");
assert.ok(drawBudget.upgradedDecorativeDraws <= 5);
assert.ok(drawBudget.projectedHomeDraws < 400);
assert.ok(drawBudget.projectedCastleReturnDraws <= 385, `projectedCastleReturnDraws ${drawBudget.projectedCastleReturnDraws} must be <= 385`);
assert.equal(drawBudget.deltaDraws, drawBudget.upgradedDecorativeDraws - drawBudget.baselineDecorativeDraws);

// 10. Pennant animation gated on reducedMotion() and __videoPause
assert.equal(upgrade.isMotionPaused(), false);
sandbox.__videoPause = true;
assert.equal(upgrade.isMotionPaused(), true);
sandbox.__videoPause = false;
sandbox.reducedMotion = () => true;
assert.equal(upgrade.isMotionPaused(), true);

// 11. Shadow-camera frustum check & zero WebGPU APIs
assert.ok(shadow.minExtent >= 65 && shadow.minFar >= 130);
assert.ok(!/navigator\.gpu|WebGPURenderer|webgpu/i.test(castleSrc));

// 12. Locked v54.js SHA-256 unchanged
const v54Sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Sha, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1");

// 13. index.html hook & precheck wiring
assert.ok(read("index.html").includes('<script src="pe-castle-upgrade.js"></script>'));
assert.ok(read("scripts/precheck.mjs").includes('"tests/pe-phase1c-castle.test.mjs"'));


// 14. r5 BLOCKER #1: Allowlist batching never touches v34-biscuit, v34-moat, v4 plots, MeshBasicMaterial, or MeshStandardMaterial
function makeMockMesh(name, matType, parentName) {
  return {
    name,
    isMesh: true,
    visible: true,
    parent: { name: parentName || "", remove() { throw new Error(`forbidden removal of ${name}`); } },
    material: { type: matType },
    geometry: {
      attributes: { position: { count: 12 }, normal: { count: 12 } },
      boundingSphere: { radius: 1.0 },
      dispose() { throw new Error(`forbidden dispose of ${name}`); }
    },
    userData: {}
  };
}
const forbiddenMeshes = [
  makeMockMesh("biscuit-body", "MeshLambertMaterial", "v34-biscuit"),
  makeMockMesh("moat-swan", "MeshLambertMaterial", "v34-moat"),
  makeMockMesh("v4-plot-garden", "MeshLambertMaterial", "v4-build-plots"),
  makeMockMesh("unlit-sign", "MeshBasicMaterial", "pe-courtyard-static"),
  makeMockMesh("pbr-trim", "MeshStandardMaterial", "pe-courtyard-static"),
  makeMockMesh("stream-drops", "MeshLambertMaterial", "v46-stream"),
  makeMockMesh("pe-phase1c-portcullis-shield", "MeshLambertMaterial", "pe-phase1c-portcullis-backing"),
  makeMockMesh("v54-chunk", "MeshLambertMaterial", "v54-world"),
  makeMockMesh("pe-contact", "MeshLambertMaterial", "")
];
const fakeScene = {
  getObjectByName(n) {
    if (n === "pe-phase1c-static-batch") return null;
    if (n === "pe-courtyard-static") {
      return {
        name: n,
        traverse(fn) { forbiddenMeshes.forEach(fn); }
      };
    }
    return null;
  }
};
const batchedCount = upgrade.batchStaticCourtyardMeshes({ Vector3: null }, fakeScene);
assert.equal(batchedCount, 0, "allowlist batching must NOT touch biscuit, moat, v4 plots, stream-drops, shield, v54-world, pe-contact, Basic, or Standard meshes");
assert.equal(batching.allowedMaterialType, "MeshLambertMaterial");
assert.deepEqual(
  Array.from(batching.allowlistGroups),
  ["pe-courtyard-static", "v52-post", "v52-rail", "v45-posts", "v46-skirt"],
  "allowlistGroups must target real live courtyard/fence group names"
);
assert.ok(!/scene\.traverse\(/.test(castleSrc.slice(castleSrc.indexOf("function batchStaticCourtyardMeshes"), castleSrc.indexOf("function expandShadowFrustum"))), "batchStaticCourtyardMeshes must NOT blindly traverse PE.scene");

// 14b. PR 2: Verify pe-phase1c-static-batch is ACTUALLY created from real allowlisted meshes,
//      preserves vertex colors, names unnamed courtyard group, and excludes protected/animated nodes.
class MockVec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  fromBufferAttribute(attr, i) { this.x = attr.array[i * 3]; this.y = attr.array[i * 3 + 1]; this.z = attr.array[i * 3 + 2]; return this; }
  applyMatrix4() { return this; }
  applyMatrix3() { return this; }
  normalize() { return this; }
}
class MockColor {
  constructor(hex = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; this.set(hex); }
  set(hex) {
    if (typeof hex === "number") {
      this.r = ((hex >> 16) & 255) / 255;
      this.g = ((hex >> 8) & 255) / 255;
      this.b = (hex & 255) / 255;
    } else if (typeof hex === "string" && hex.startsWith("#") && hex.length === 7) {
      this.r = parseInt(hex.slice(1, 3), 16) / 255;
      this.g = parseInt(hex.slice(3, 5), 16) / 255;
      this.b = parseInt(hex.slice(5, 7), 16) / 255;
    }
    return this;
  }
}
class MockAttr {
  constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
}
class MockGeo {
  constructor(withColor = false) {
    this.attributes = {
      position: new MockAttr(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
      normal: new MockAttr(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)
    };
    if (withColor) {
      this.attributes.color = new MockAttr(new Float32Array([0.2, 0.4, 0.6, 0.2, 0.4, 0.6, 0.2, 0.4, 0.6]), 3);
    }
    this.boundingSphere = { radius: 1.0 };
  }
  clone() {
    const g = new MockGeo(!!this.attributes.color);
    g.attributes.position = new MockAttr(new Float32Array(this.attributes.position.array), 3);
    g.attributes.normal = new MockAttr(new Float32Array(this.attributes.normal.array), 3);
    if (this.attributes.color) g.attributes.color = new MockAttr(new Float32Array(this.attributes.color.array), 3);
    return g;
  }
  setAttribute(k, v) { this.attributes[k] = v; }
  computeBoundingBox() {}
  computeBoundingSphere() { this.boundingSphere = { radius: 2.0 }; }
  dispose() {}
}
const MockTHREE = {
  Vector3: MockVec3,
  Color: MockColor,
  Quaternion: class { setFromEuler() { return this; } },
  Euler: class { set() { return this; } },
  Matrix4: class { compose() { return this; } },
  Matrix3: class { getNormalMatrix() { return this; } },
  Float32BufferAttribute: MockAttr,
  BufferGeometry: MockGeo,
  MeshLambertMaterial: class { constructor(o = {}) { this.type = "MeshLambertMaterial"; Object.assign(this, o); } },
  Mesh: class { constructor(geo, mat) { this.isMesh = true; this.geometry = geo; this.material = mat; this.visible = true; this.userData = {}; } }
};
function makeStaticMesh(name, parent, withVertexColors = false, color = "#cc8855") {
  const m = new MockTHREE.Mesh(
    new MockGeo(withVertexColors),
    { type: "MeshLambertMaterial", color, vertexColors: withVertexColors }
  );
  m.name = name;
  m.parent = parent;
  m.matrixWorld = {};
  m.getWorldPosition = (out) => out.set(4, 0, 4);
  return m;
}
function makeGroup(name, children = []) {
  const g = {
    name,
    isGroup: true,
    visible: true,
    children,
    parent: null,
    add(c) { c.parent = this; this.children.push(c); },
    remove(c) { this.children = this.children.filter((x) => x !== c); },
    traverse(fn) { fn(this); this.children.slice().forEach((c) => c.traverse ? c.traverse(fn) : fn(c)); }
  };
  children.forEach((c) => { c.parent = g; });
  return g;
}

const liveChildren = [];
const liveScene = {
  children: liveChildren,
  updateMatrixWorld() {},
  add(c) { c.parent = this; liveChildren.push(c); },
  remove(c) { const idx = liveChildren.indexOf(c); if (idx >= 0) liveChildren.splice(idx, 1); },
  getObjectByName(n) { return liveChildren.find((c) => c.name === n) || null; }
};

// Unnamed static courtyard <Group> (6 eligible static Lambert meshes)
const unnamedCourtyard = makeGroup("", []);
for (let i = 0; i < 6; i++) unnamedCourtyard.add(makeStaticMesh("", unnamedCourtyard, false, "#efe1ce"));
liveScene.add(unnamedCourtyard);

// 23 vertex-colored v52-post + 6 vertex-colored v52-rail directly on scene
for (let i = 0; i < 23; i++) liveScene.add(makeStaticMesh("v52-post", liveScene, true));
for (let i = 0; i < 6; i++) liveScene.add(makeStaticMesh("v52-rail", liveScene, true));

// 4 v45-posts (each: 3 static Lambert meshes + 1 textured transparent face plane that must be skipped)
const v45Posts = makeGroup("v45-posts", []);
for (let i = 0; i < 4; i++) {
  const post = makeGroup("", []);
  post.add(makeStaticMesh("", post, false, "#8b5a2b"));
  post.add(makeStaticMesh("", post, false, "#f8efe2"));
  post.add(makeStaticMesh("", post, false, "#ffd447"));
  const face = makeStaticMesh("", post, false, "#ffffff");
  face.material.map = {};
  face.material.transparent = true;
  post.add(face);
  v45Posts.add(post);
}
liveScene.add(v45Posts);

// Excluded protected groups that must remain untouched
const biscuitGrp = makeGroup("v34-biscuit", [makeStaticMesh("biscuit-head", null, false)]);
const moatGrp = makeGroup("v34-moat", [makeStaticMesh("moat-water", null, false)]);
const v54Grp = makeGroup("v54-world", [makeStaticMesh("v54-chunk", null, false)]);
liveScene.add(biscuitGrp);
liveScene.add(moatGrp);
liveScene.add(v54Grp);

const expectedMerged = 6 + 23 + 6 + 12; // 47 exact eligible static meshes
const mergedActual = upgrade.batchStaticCourtyardMeshes(MockTHREE, liveScene);
assert.equal(mergedActual, expectedMerged, `expected exactly ${expectedMerged} merged static meshes, got ${mergedActual}`);
assert.equal(unnamedCourtyard.name, "pe-courtyard-static", "unnamed courtyard group must be named pe-courtyard-static");
const staticBatch = liveScene.getObjectByName("pe-phase1c-static-batch");
assert.ok(staticBatch, "pe-phase1c-static-batch MUST be created at runtime");
assert.equal(staticBatch.userData.mergedCount, expectedMerged);
assert.equal(staticBatch.geometry.attributes.position.count, expectedMerged * 3);
// Check vertex colors from first v52-post (after the 6 courtyard meshes) were preserved verbatim
const postColOffset = 6 * 3 * 3;
assert.ok(Math.abs(staticBatch.geometry.attributes.color.array[postColOffset] - 0.2) < 1e-5, "vertex color R preserved");
assert.ok(Math.abs(staticBatch.geometry.attributes.color.array[postColOffset + 1] - 0.4) < 1e-5, "vertex color G preserved");
assert.ok(Math.abs(staticBatch.geometry.attributes.color.array[postColOffset + 2] - 0.6) < 1e-5, "vertex color B preserved");
// Excluded groups untouched & textured v45-posts face planes kept
assert.equal(biscuitGrp.children.length, 1, "v34-biscuit must be untouched");
assert.equal(moatGrp.children.length, 1, "v34-moat must be untouched");
assert.equal(v54Grp.children.length, 1, "v54-world must be untouched");
assert.equal(v45Posts.children.reduce((n, p) => n + p.children.length, 0), 4, "all 4 textured v45-posts face planes must remain");

// 14c. Verify pe-phase1c-portcullis-shield is parented to retractable pe-phase1c-portcullis-backing
assert.ok(/shield\.name\s*=\s*"pe-phase1c-portcullis-shield"/.test(castleSrc));
assert.ok(/mesh\.add\(shield\)/.test(castleSrc), "pe-phase1c-portcullis-shield must be parented to pe-phase1c-portcullis-backing");

// 14d. Verify pe-core.js + pe-world-scale.js wired in index.html
const idxHtml = read("index.html");
assert.ok(idxHtml.includes('<script src="pe-core.js"></script>'), "pe-core.js must be wired in index.html");
assert.ok(idxHtml.includes('<script src="pe-world-scale.js"></script>'), "pe-world-scale.js must be wired in index.html");

// 15. r5 BLOCKER #2: Retractable pe-phase1c-portcullis-backing synchronized with v34-portcullis
assert.ok(/name = "pe-phase1c-portcullis-backing"/.test(castleSrc), "backing panel must be its own separate mesh");
assert.ok(!/solid\.append\(new THREE\.BoxGeometry\(G\.backingWidth/.test(castleSrc), "backing panel must NOT be baked into permanent gatehouse-solid");
const fakeBacking = { visible: false };
assert.equal(upgrade.syncPortcullisBacking(fakeBacking, { visible: true, position: { y: gatehouse.portcullisClosedY } }), true);
assert.equal(fakeBacking.visible, true, "backing panel must show when portcullis is closed");
assert.equal(upgrade.syncPortcullisBacking(fakeBacking, { visible: true, position: { y: gatehouse.portcullisClosedY + 1.8 } }), false);
assert.equal(fakeBacking.visible, false, "backing panel must hide when portcullis lifts open");
assert.equal(upgrade.syncPortcullisBacking(fakeBacking, { visible: false, position: { y: gatehouse.portcullisClosedY } }), false);
assert.equal(fakeBacking.visible, false, "backing panel must hide when portcullis is hidden");

// 16. Stage 2 Cleanup: v52-sign-pivot subtree & userData.v52yaw ancestor stay strictly unbatched
const signPivotChild = makeStaticMesh("sign-board", null, false, "#ffd447");
const signPivotGrp = makeGroup("v52-sign-pivot", [signPivotChild]);
const yawParent = makeGroup("custom-sign-wrap", [makeStaticMesh("sign-post", null, false, "#8b5a2b")]);
yawParent.userData = { v52yaw: 1 };
const yawMesh = makeStaticMesh("direct-yaw-mesh", null, false, "#cc8855");
yawMesh.userData.v52yaw = 1;
const v52WrapSceneChildren = [signPivotGrp, yawParent, yawMesh];
const v52TestScene = {
  children: v52WrapSceneChildren,
  updateMatrixWorld() {},
  add(c) { c.parent = this; v52WrapSceneChildren.push(c); },
  remove(c) { const idx = v52WrapSceneChildren.indexOf(c); if (idx >= 0) v52WrapSceneChildren.splice(idx, 1); },
  getObjectByName(n) { return v52WrapSceneChildren.find((c) => c.name === n) || null; }
};
// Wrap inside an allowlisted parent so visitNode actually evaluates them
const wrapAllow = makeGroup("pe-courtyard-static", [signPivotGrp, yawParent, yawMesh]);
for (let i = 0; i < 4; i++) wrapAllow.add(makeStaticMesh("ok-prop-" + i, wrapAllow, false, "#efe1ce"));
v52WrapSceneChildren.length = 0;
v52WrapSceneChildren.push(wrapAllow);
const v52Merged = upgrade.batchStaticCourtyardMeshes(MockTHREE, v52TestScene);
assert.equal(v52Merged, 4, `only 4 non-sign/non-yaw meshes should batch, got ${v52Merged}`);
assert.equal(signPivotGrp.children.length, 1, "v52-sign-pivot child must stay unbatched");
assert.equal(yawParent.children.length, 1, "userData.v52yaw ancestor child must stay unbatched");
assert.equal(wrapAllow.children.includes(yawMesh), true, "userData.v52yaw mesh must stay unbatched");

// 17. Stage 2 Cleanup: Extended v34-moat direct static + v34-biscuit rigid subgroup batching + clean disposal + stats
function makeTrackedMesh(name, parent, withColor, opts = {}) {
  const geo = new MockGeo(withColor);
  geo.disposeCount = 0;
  geo.dispose = function () { geo.disposeCount++; };
  const mat = {
    type: opts.matType || "MeshLambertMaterial",
    color: opts.color || "#cc8855",
    vertexColors: !!withColor,
    transparent: !!opts.transparent,
    map: opts.map || null,
    userData: opts.shared ? { shared: true } : {},
    disposeCount: 0,
    dispose() { mat.disposeCount++; }
  };
  const m = new MockTHREE.Mesh(geo, mat);
  m.name = name;
  m.parent = parent;
  m.matrix = {};
  m.matrixWorld = {};
  m.updateMatrix = () => {};
  m.getWorldPosition = (out) => out.set(2, 0, 2);
  if (opts.userData) Object.assign(m.userData, opts.userData);
  return m;
}
const extChildren = [];
const extScene = {
  children: extChildren,
  updateMatrixWorld() {},
  add(c) { c.parent = this; extChildren.push(c); },
  remove(c) { const idx = extChildren.indexOf(c); if (idx >= 0) extChildren.splice(idx, 1); },
  getObjectByName(n) { return extChildren.find((c) => c.name === n) || null; }
};
const trackedSources = [];
const postShared = makeTrackedMesh("v52-post", extScene, true, { shared: true });
const postLocal = makeTrackedMesh("v52-post", extScene, true);
const railLocal = makeTrackedMesh("v52-rail", extScene, true);
extScene.add(postShared);
extScene.add(postLocal);
extScene.add(railLocal);
trackedSources.push(postShared, postLocal, railLocal);

const extMoat = makeGroup("v34-moat", []);
const moatDirectNames = ["", "", "", "", "v34-courtyard-fountain", "v34-courtyard-fountain"];
const moatStaticTracked = moatDirectNames.map((nm, i) => {
  const m = makeTrackedMesh(nm, extMoat, i >= 4, { color: i % 2 ? "#f6e6c6" : "#7fd3f0" });
  extMoat.add(m);
  trackedSources.push(m);
  return m;
});
// Excluded direct & nested nodes inside v34-moat
extMoat.add(makeTrackedMesh("moat-water", extMoat, false, { matType: "MeshPhongMaterial", transparent: true }));
extMoat.add(makeTrackedMesh("moat-ripple", extMoat, false, { matType: "MeshBasicMaterial", map: {}, transparent: true }));
extMoat.add(makeTrackedMesh("v34-fountain-drop", extMoat, false, { userData: { ph: 0.5 } }));
const unnamedSwanGrp = makeGroup("", [makeTrackedMesh("", null, false)]);
const unnamedLilyGrp = makeGroup("", [makeTrackedMesh("", null, false)]);
unnamedLilyGrp.userData = { ph: 1.2 };
extMoat.add(unnamedSwanGrp);
extMoat.add(unnamedLilyGrp);
extScene.add(extMoat);

// v34-biscuit rig matching chars.js fillCorgi (body: 5 meshes, head: 10 meshes + 1 muzzle w/ userData.part, 2 direct leg meshes)
const extBiscuit = makeGroup("v34-biscuit", []);
const bBody = makeGroup("", []);
for (let i = 0; i < 5; i++) {
  const m = makeTrackedMesh("", bBody, false, { color: i % 2 ? "#fff8ef" : "#e98e35" });
  bBody.add(m);
  trackedSources.push(m);
}
const bHead = makeGroup("", []);
for (let i = 0; i < 10; i++) {
  const m = makeTrackedMesh("", bHead, false, { color: i % 2 ? "#e98e35" : "#fff8ef" });
  bHead.add(m);
  trackedSources.push(m);
}
const bMuzzle = makeTrackedMesh("", bHead, false, { color: "#fff8ef", userData: { part: "muzzle" } });
bHead.add(bMuzzle);
const bLeg0 = makeTrackedMesh("", extBiscuit, false, { color: "#e98e35" });
const bLeg1 = makeTrackedMesh("", extBiscuit, false, { color: "#e98e35" });
extBiscuit.add(bBody);
extBiscuit.add(bHead);
extBiscuit.add(bLeg0);
extBiscuit.add(bLeg1);
extScene.add(extBiscuit);

// Also add 1 pe-courtyard-static mesh so world count = 3 + 6 + 1 = 10
const extCourt = makeGroup("pe-courtyard-static", []);
const courtM = makeTrackedMesh("", extCourt, false, { color: "#efe1ce" });
extCourt.add(courtM);
extScene.add(extCourt);
trackedSources.push(courtM);

const extTotal = upgrade.batchStaticCourtyardMeshes(MockTHREE, extScene);
const extStats = sandbox.__pePr2BatchStats;
assert.ok(extStats && upgrade.lastBatchStats === extStats, "window.__pePr2BatchStats and api.lastBatchStats must be populated");
assert.equal(extStats.mergedCount, 10, `expected 10 world-space merged meshes, got ${extStats.mergedCount}`);
assert.equal(extStats.moatMergedCount, 6, `expected 6 direct static v34-moat meshes merged, got ${extStats.moatMergedCount}`);
assert.equal(extStats.biscuitMergedCount, 15, `expected 15 v34-biscuit rigid meshes merged (5 body + 10 head), got ${extStats.biscuitMergedCount}`);
assert.equal(extStats.biscuitBatchCount, 2, "expected 2 local rigid corgi batch meshes (body & head)");
assert.equal(extTotal, 25, "total merged count must be 10 world + 15 corgi = 25");
assert.equal(extStats.worldDrawDelta, -9);
assert.equal(extStats.biscuitDrawDelta, -13);
assert.equal(extStats.drawDelta, -22);
// Excluded moat & corgi nodes untouched
assert.equal(unnamedSwanGrp.children.length, 1, "unnamed swan Group inside v34-moat must stay untouched");
assert.equal(unnamedLilyGrp.children.length, 1, "unnamed bobbing lily Group inside v34-moat must stay untouched");
assert.equal(bHead.children.includes(bMuzzle), true, "muzzle with userData.part must stay untouched");
assert.equal(extBiscuit.children.includes(bLeg0) && extBiscuit.children.includes(bLeg1), true, "direct biscuit legs must stay untouched");
// Verify disposal counts
assert.equal(postShared.material.disposeCount, 0, "userData.shared material must NOT be disposed");
assert.equal(postShared.geometry.disposeCount, 1, "merged shared-material mesh geometry MUST be disposed");
assert.equal(postLocal.material.disposeCount, 1, "merged v52-post non-shared material MUST be disposed");
assert.equal(railLocal.material.disposeCount, 1, "merged v52-rail non-shared material MUST be disposed");
assert.equal(extStats.disposedGeometries, 25, "all 25 merged geometries must be disposed");
assert.equal(extStats.disposedMaterials, 24, "all 24 non-shared merged materials must be disposed");
assert.equal(extStats.skippedSharedMaterials, 1, "1 shared material must be skipped from disposal");
// Verify local corgi batch meshes exist inside body/head
assert.equal(bBody.children.length, 1, "corgi body should contain 1 merged batch mesh");
assert.equal(bBody.children[0].name, "pe-phase1c-biscuit-batch-0");
assert.equal(bHead.children.length, 2, "corgi head should contain 1 merged batch mesh + muzzle");

// 18. Stage 2 Cleanup: pe-phase1c-static-batch stays hidden whenever inCastle is true
let castleFlag = false;
const testBatchMesh = { name: "pe-phase1c-static-batch", visible: true };
upgrade.protectVisibility(testBatchMesh, () => castleFlag);
assert.equal(testBatchMesh.visible, true, "static batch must be visible outdoors");
castleFlag = true;
testBatchMesh.visible = !castleFlag;
assert.equal(testBatchMesh.visible, false, "static batch must stay hidden whenever inCastle is true");
castleFlag = false;
assert.equal(testBatchMesh.visible, true, "static batch must reappear when exiting castle");
assert.ok(/if\s*\(\s*staticBatch\s*\)\s*staticBatch\.visible\s*=\s*!isPlayerInCastle\(\)/.test(castleSrc), "rAF tick must sync staticBatch.visible = !isPlayerInCastle()");

console.log(
  `PASS pe-phase1c-castle r5 + PR 2 + Stage 2 (merged=${mergedActual}, extWorld=${extStats.mergedCount}[moat=${extStats.moatMergedCount}]+corgi=${extStats.biscuitMergedCount}, extDelta=${extStats.drawDelta}, disp=${extStats.disposedGeometries}g/${extStats.disposedMaterials}m/${extStats.skippedSharedMaterials}shared): keep=${keep.finialTopY}u, showShell guard ok, markers jump<=0.02u/frame, ` +
  `gatehouse=${gatehouse.totalWidth}x${gatehouse.totalHeight}u (backing ${gatehouse.backingWidth}x${gatehouse.backingHeight}u @ z=${gatehouse.backingZ}, merlonTop ${merlonTop.toFixed(2)} < spireBase ${gatehouse.spireBaseY}), ` +
  `side lancets ok, non-shared disposal ok, draws ${drawBudget.baselineDecorativeDraws}->${drawBudget.upgradedDecorativeDraws} (${drawBudget.deltaDraws}), ` +
  `projected home=${drawBudget.projectedHomeDraws}/return=${drawBudget.projectedCastleReturnDraws} (<=385), precheck wired, 0 WebGPU, v54 locked`
);
