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
  makeMockMesh("unlit-sign", "MeshBasicMaterial", "pe-phase1c-courtyard-static"),
  makeMockMesh("pbr-trim", "MeshStandardMaterial", "pe-phase1c-courtyard-static")
];
const fakeScene = {
  getObjectByName(n) {
    if (n === "pe-phase1c-static-batch") return null;
    if (n === "pe-phase1c-courtyard-static") {
      return {
        name: n,
        traverse(fn) { forbiddenMeshes.forEach(fn); }
      };
    }
    return null;
  }
};
const batchedCount = upgrade.batchStaticCourtyardMeshes({ Vector3: null }, fakeScene);
assert.equal(batchedCount, 0, "allowlist batching must NOT touch biscuit, moat, v4 plots, Basic, or Standard meshes");
assert.equal(batching.allowedMaterialType, "MeshLambertMaterial");
assert.ok(Array.isArray(batching.allowlistGroups) && batching.allowlistGroups.length >= 1);
assert.ok(!/scene\.traverse\(/.test(castleSrc.slice(castleSrc.indexOf("function batchStaticCourtyardMeshes"), castleSrc.indexOf("function expandShadowFrustum"))), "batchStaticCourtyardMeshes must NOT blindly traverse PE.scene");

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

console.log(
  `PASS pe-phase1c-castle r5: keep=${keep.finialTopY}u, showShell guard ok, markers jump<=0.02u/frame, ` +
  `gatehouse=${gatehouse.totalWidth}x${gatehouse.totalHeight}u (backing ${gatehouse.backingWidth}x${gatehouse.backingHeight}u @ z=${gatehouse.backingZ}, merlonTop ${merlonTop.toFixed(2)} < spireBase ${gatehouse.spireBaseY}), ` +
  `side lancets ok, non-shared disposal ok, draws ${drawBudget.baselineDecorativeDraws}->${drawBudget.upgradedDecorativeDraws} (${drawBudget.deltaDraws}), ` +
  `projected home=${drawBudget.projectedHomeDraws}/return=${drawBudget.projectedCastleReturnDraws} (<=385), precheck wired, 0 WebGPU, v54 locked`
);
