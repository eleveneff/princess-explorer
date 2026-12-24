import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const zoneKitPath = path.resolve(repoRoot, "pe-zone-kit.js");
const zoneKitCode = fs.readFileSync(zoneKitPath, "utf8");
const indexHtml = fs.readFileSync(path.resolve(repoRoot, "index.html"), "utf8");
const v53Code = fs.readFileSync(path.resolve(repoRoot, "v53.js"), "utf8");

function makeHarness({ width = 1024, height = 768, activeWorld = "home", inCastle = false, riding = false, withSnapCamera = true, scene = null, v53 = null } = {}) {
  const calls = {
    setCam: [],
    snapCamera: 0,
    lookAt: [],
    clearViewOffset: 0,
    updateProjectionMatrix: 0,
    camPosSet: []
  };

  function Object3D() {}
  Object3D.prototype.lookAt = function (x, y, z) {
    calls.lookAt.push([x, y, z]);
  };

  const camera = Object.assign(new Object3D(), {
    fov: 78,
    near: 0.5,
    far: 1200,
    aspect: 1.0,
    view: { enabled: true },
    position: {
      x: 100,
      y: 50,
      z: -40,
      set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
        calls.camPosSet.push([x, y, z]);
      }
    },
    userData: {
      v54fov: 50,
      v55fov: 52,
      v54chase: 1,
      v54lag: { x: 1, y: 2, z: 3 },
      v54yaw: 1.23,
      v63camLift: 4.5,
      v51hold: true,
      v52own: true
    },
    clearViewOffset() {
      calls.clearViewOffset++;
      this.view.enabled = false;
    },
    updateProjectionMatrix() {
      calls.updateProjectionMatrix++;
    }
  });

  const princess = { position: { x: 8.08, y: 0.25, z: 8.14 } };
  const api = {
    camera,
    princess,
    gfx43: { THREE: { Object3D } },
    scene: scene || { traverse() {} },
    v3: { castle: { inCastle } },
    v53,
    v54: { riding: () => riding },
    v55: { world: () => activeWorld === "frostmere" ? "frostmere" : "home" },
    setCam(x, y, z) {
      calls.setCam.push([x, y, z]);
    },
    ...(withSnapCamera ? { snapCamera() { calls.snapCamera++; } } : {})
  };

  const windowObj = {
    innerWidth: width,
    innerHeight: height,
    PrincessExplorer: api
  };

  const ctx = vm.createContext({
    window: windowObj,
    document: { getElementById: () => null },
    setTimeout: () => 1,
    clearTimeout: () => {},
    queueMicrotask,
    Promise,
    console
  });

  vm.runInContext(zoneKitCode, ctx);
  return { PEZoneKit: windowObj.PEZoneKit, api, camera, princess, calls };
}

function makeCourtyardScene() {
  const mkNode = (name, visible, draws = 0, extra = {}) => ({ name, visible, draws, userData: {}, ...extra });
  const castleExt = Array.from({ length: 43 }, (_, i) => mkNode(`castle-ext-${i}`, false, 1));
  const moat = mkNode("v34-moat", false, 256);
  const moatWater = mkNode("moat-water", false, 1);
  const fountainW = mkNode("v34-courtyard-fountain", false, 1, { x: -6.1, material: { opacity: 1, transparent: false, depthWrite: true } });
  const fountainE = mkNode("v34-courtyard-fountain", false, 1, { x: 6.1, material: { opacity: 1, transparent: false, depthWrite: true } });
  const skirt = mkNode("v46-skirt", false, 1);
  const stream = mkNode("v46-stream", false, 1);
  const lawn = mkNode("v45-lawn", false, 1);
  const nodes = [...castleExt, moat, moatWater, fountainW, fountainE, skirt, stream, lawn];
  const cloaked = [...castleExt]; // simulated v53.js cloaked list
  const v53 = {
    uncloakCalls: 0,
    uncloak() {
      this.uncloakCalls++;
      cloaked.forEach((o) => { o.visible = true; });
    }
  };
  const scene = {
    nodes,
    traverse(fn) { nodes.forEach(fn); },
    visibleDraws() {
      return nodes.reduce((sum, n) => sum + (n.visible ? n.draws : 0), 0);
    },
    totalDraws() {
      return nodes.reduce((sum, n) => sum + n.draws, 0);
    }
  };
  return { scene, v53, castleExt, moat, moatWater, fountainW, fountainE, skirt, stream, lawn };
}

async function runTests() {
  let passed = 0;

  // Test 1: cleanupReturnState resets stale flags, FOV, near/far/aspect, viewOffset, setCam, suppresses castle auto-enter, and defers snap
  {
    const h = makeHarness({ width: 1194, height: 834 });
    h.princess.position = { x: 90, y: 0, z: -90 };
    const report = h.PEZoneKit.guards.cleanupReturnState("frostmere");

    assert.equal(report.cameraReset.reset, true);
    assert.equal(report.cameraReset.fovRestored, true);
    assert.equal(report.cameraReset.viewOffsetCleared, true);
    assert.equal(report.cameraReset.projUpdated, true);
    assert.equal(report.cameraReset.snapScheduled, true);
    assert.equal(report.cameraReset.snapped, false);
    assert.equal(h.camera.fov, 50);
    assert.equal(h.camera.near, 0.1);
    assert.equal(h.camera.far, 400);
    assert.ok(Math.abs(h.camera.aspect - (1194 / 834)) < 1e-6);
    assert.equal(h.camera.userData.v54chase, 0);
    assert.equal(h.camera.userData.v54lag, null);
    assert.equal(h.camera.userData.v54yaw, null);
    assert.equal(h.camera.userData.v63camLift, 0);
    assert.equal("v51hold" in h.camera.userData, false);
    assert.equal(h.camera.userData.v52own, false);
    assert.equal(h.calls.clearViewOffset, 1);
    assert.deepEqual(h.calls.setCam[0], [0, 8, 11.5]);
    assert.equal(h.PEZoneKit.cameraBus.canAutoEnterCastle(), false);

    h.princess.position = { x: 8.08, y: 0.25, z: 8.14 };
    await Promise.resolve();
    assert.equal(h.calls.snapCamera, 1);
    assert.equal(h.calls.lookAt.length, 1);
    assert.deepEqual(h.calls.lookAt[0], [8.08, 1.85, 8.14]);
    passed++;
  }

  // Test 2: Fallback camera position when api.snapCamera is missing
  {
    const h = makeHarness({ width: 1024, height: 768, withSnapCamera: false });
    h.camera.userData.v54fov = undefined;
    h.camera.fov = 72;
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.snapped, true);
    assert.equal(h.camera.fov, 52);
    assert.deepEqual(h.calls.camPosSet[0], [8.08, 8.25, 19.64]);
    assert.deepEqual(h.calls.lookAt[0], [8.08, 1.85, 8.14]);
    passed++;
  }

  // Test 3: Guard skips snap when still in castle
  {
    const h = makeHarness({ inCastle: true });
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.reset, true);
    assert.equal(out.snapped, false);
    assert.equal(h.calls.snapCamera, 0);
    passed++;
  }

  // Test 4: Guard skips snap when riding Swan Boat
  {
    const h = makeHarness({ riding: true });
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.reset, true);
    assert.equal(out.snapped, false);
    assert.equal(h.calls.snapCamera, 0);
    passed++;
  }

  // Test 5: Guard skips snap when another zone is still active
  {
    const h = makeHarness({ activeWorld: "frostmere" });
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.reset, true);
    assert.equal(out.snapped, false);
    assert.equal(h.calls.snapCamera, 0);
    passed++;
  }

  // Test 6: Guard skips snap when princess coordinates contain NaN
  {
    const h = makeHarness({ width: 2732, height: 2048 });
    h.princess.position = { x: NaN, y: 0, z: 8.14 };
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.reset, true);
    assert.equal(out.snapped, false);
    assert.equal(h.calls.snapCamera, 0);
    assert.ok(Math.abs(h.camera.aspect - (2732 / 2048)) < 1e-6);
    passed++;
  }

  // Test 7: skipCameraReset option suppresses camera reset
  {
    const h = makeHarness();
    const report = h.PEZoneKit.guards.cleanupReturnState("cove", { skipCameraReset: true });
    assert.equal(report.cameraReset, undefined);
    assert.equal(h.camera.fov, 78);
    assert.equal(h.camera.userData.v54chase, 1);
    passed++;
  }

  // Test 8: Castle exit restores v51fov (64 -> 55), clears v51fov, and snaps courtyard camera
  {
    const h = makeHarness({ width: 1194, height: 834, inCastle: false });
    h.camera.fov = 64;
    h.camera.userData.v51fov = 55;
    h.camera.userData.v54fov = 50;
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.reset, true);
    assert.equal(out.fovRestored, true);
    assert.equal(out.snapped, true);
    assert.equal(h.camera.fov, 55);
    assert.equal("v51fov" in h.camera.userData, false);
    assert.equal(h.calls.snapCamera, 1);
    assert.deepEqual(h.calls.lookAt[0], [8.08, 1.85, 8.14]);
    passed++;
  }

  // Test 9: Default FOV falls back to 55 when v51fov/v54fov/v55fov are absent (64 -> 55)
  {
    const h = makeHarness({ width: 1024, height: 768 });
    h.camera.fov = 64;
    delete h.camera.userData.v51fov;
    delete h.camera.userData.v54fov;
    delete h.camera.userData.v55fov;
    const out = h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });
    assert.equal(out.fovRestored, true);
    assert.equal(h.camera.fov, 55);
    passed++;
  }

  // Test 10 (R3): cleanupReturnState("castle") uncloaks v53 and restores ALL courtyard scenery + draw count + FOV 55
  {
    const cs = makeCourtyardScene();
    assert.equal(cs.scene.visibleDraws(), 0);
    const h = makeHarness({ width: 1024, height: 768, inCastle: false, scene: cs.scene, v53: cs.v53 });
    h.camera.fov = 64;
    h.camera.userData.v51fov = 55;
    h.PEZoneKit.guards.cleanupReturnState("castle", { scene: cs.scene, skipCameraReset: true });
    h.PEZoneKit.guards.resetCourtyardCamera(h.api, { snapNow: true });

    assert.equal(cs.v53.uncloakCalls, 1);
    assert.equal(cs.castleExt.filter((m) => m.visible).length, 43);
    assert.equal(cs.moat.visible, true);
    assert.equal(cs.moatWater.visible, true);
    assert.equal(cs.fountainW.visible, true);
    assert.equal(cs.fountainE.visible, true);
    assert.equal(cs.skirt.visible, true);
    assert.equal(cs.stream.visible, true);
    assert.equal(cs.lawn.visible, true);
    assert.equal(cs.scene.visibleDraws(), cs.scene.totalDraws());
    assert.equal(h.camera.fov, 55);
    assert.equal("v51fov" in h.camera.userData, false);
    passed++;
  }

  // Test 11 (R3): All 3 castle exits route through BT() and BT() restores scenery + camera
  {
    // Button (#castle-exit-btn -> Rg() -> BT())
    assert.match(indexHtml, /function Rg\(n\)\{[\s\S]{0,200}Ie\.castle\.exitCastle\(\),BT\(\)/);
    // E / tap Castle Door (H2("exit") -> (e.exitCastle(),BT()))
    assert.match(indexHtml, /n==="exit"\?\(Rg\(\)\|\|\(e\.exitCastle\(\),BT\(\)\)\):/);
    // BT() uncloaks v53, shows T2, calls cleanupReturnState("castle"), Ip(), resetCourtyardCamera(PE, { snapNow: !0 })
    assert.match(
      indexHtml,
      /function BT\(\)\{[\s\S]{0,950}v53\.uncloak\(\),typeof T2!="undefined"&&T2&&\(T2\.visible=!0\),[\s\S]{0,200}cleanupReturnState\("castle",\{scene:Vt,skipCameraReset:!0\}\),Ip\(\),[\s\S]{0,200}resetCourtyardCamera\(window\.PrincessExplorer,\{snapNow:!0\}\)[\s\S]{0,250}\}function Rg\(/
    );
    // Window export for v53 hall door
    assert.match(indexHtml, /returnToFountain:BT,/);
    // Hall door exit in v53.js calls PE.returnToFountain() and exposes api.uncloak
    assert.match(v53Code, /api\.uncloak = function \(\) \{ if \(cloaked\.length \|\| nightBuried\) cloakWorld\(false\); \};/);
    assert.match(v53Code, /if \(typeof PE\.returnToFountain === "function"\) \{\s*PE\.returnToFountain\(\);/);
    passed++;
  }

  console.log(`joh-exit-fountain-cam: ${passed}/11 passed`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
