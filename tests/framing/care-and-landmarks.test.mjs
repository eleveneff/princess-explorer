/**
 * Care-view and landmark framing checks for Princess Explorer.
 * Zero browser: real three.js r186 math from index.html, geometry from the
 * game's own builders / source constants.
 *
 * Run: node tests/framing/care-and-landmarks.test.mjs
 *
 * Known issues on current main (be79aeb) are marked expectFail. When PR #33
 * (JOH-114) lands, those checks should start passing; remove the matching
 * expectFail wrappers so the suite stays honest.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {
  REPO_ROOT,
  VIEWPORTS,
  loadThreeFromIndex,
  makeCamera,
  makeDomStubs,
  boxFromObject,
  boxFromCenterSize,
  checkFraming,
  fmtReport,
  sampleBoxEdges,
  checkRayOcclusion
} from "./frame-check.mjs";

const t0 = performance.now();
const read = (p) => fs.readFileSync(path.join(REPO_ROOT, p), "utf8");
const exists = (p) => fs.existsSync(path.join(REPO_ROOT, p));
const html = read("index.html");
const v54 = read("v54.js");
const sunridge = read("sunridge.js");

const THREE = loadThreeFromIndex();
const VIEW_LIST = [VIEWPORTS.ipad, VIEWPORTS.desktop];

let passed = 0;
let knownFails = 0;
const notes = [];

function test(name, fn) {
  fn();
  passed++;
  console.log("PASS:", name);
}

function expectFail(name, comment, fn) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  if (!err) {
    throw new Error(
      "UNEXPECTED PASS: " + name +
      " — known issue appears fixed. Remove this expectFail. " + comment
    );
  }
  knownFails++;
  console.log("KNOWN-FAIL:", name);
  console.log("         ", comment);
  console.log("         ", String(err.message || err).split("\n")[0]);
}

function num(src, re) {
  const m = src.match(re);
  return m ? Number(m[1]) : null;
}

function careDefs() {
  const start = html.indexOf("const DEFS = [");
  const end = html.indexOf("function centerOf", start);
  assert.ok(start >= 0 && end > start, "care DEFS block missing from index.html");
  const block = html.slice(start, end);
  const defs = {};
  for (const m of block.matchAll(/\{\s*id:\s*"(\w+)"[^}]*\}/g)) {
    const id = m[1];
    defs[id] = {
      id,
      ang: num(m[0], /ang:\s*(-?[\d.]+)/),
      rad: num(m[0], /rad:\s*(-?[\d.]+)/),
      front: num(m[0], /front:\s*(-?[\d.]+)/) ?? 4.4,
      side: num(m[0], /side:\s*(-?[\d.]+)/) ?? 0
    };
  }
  return defs;
}

function spreadFromV54() {
  const block = v54.match(/const SPREAD = \{([\s\S]*?)\};/);
  assert.ok(block, "v54.js SPREAD missing");
  const spread = {};
  for (const m of block[1].matchAll(/(\w+)\s*:\s*\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g)) {
    spread[m[1]] = { x: Number(m[2]), z: Number(m[3]) };
  }
  return spread;
}

function applySpread(def, spread) {
  const p = spread[def.id];
  if (!p) {
    const a = def.ang * Math.PI / 180;
    return { ...def, cx: Math.cos(a) * def.rad, cz: Math.sin(a) * def.rad };
  }
  let ang = Math.atan2(p.z, p.x) * 180 / Math.PI;
  if (ang < 0) ang += 360;
  return { ...def, ang, rad: Math.hypot(p.x, p.z), cx: p.x, cz: p.z };
}

function spotOf(d) {
  const a = d.ang * Math.PI / 180;
  const R = d.rad + (d.front || 4.4);
  const side = d.side || 0;
  return {
    x: Math.cos(a) * R + Math.sin(a) * side,
    y: 0,
    z: Math.sin(a) * R - Math.cos(a) * side
  };
}

/**
 * Care camera from index.html aimRing() + snapCamera():
 *   camera = princess + setCam offset
 *   lookAt princess + (0, 1.6, 0), FOV 55
 * PR #33 overrides corgi/stable when those branches are present in source.
 */
function careCameraPose(def, princess) {
  const a = def.ang * Math.PI / 180;
  const ox = Math.cos(a), oz = Math.sin(a);
  let fov = 55;
  let target = { x: princess.x, y: princess.y + 1.6, z: princess.z };
  let offset;

  const joh114Corgi = /nearId === "corgi"/.test(html) && /PE\.setCam\(\s*5\.07\s*,\s*3\.47\s*,\s*5\.22\s*\)/.test(html);
  const joh114StableCam = /nearId === "stable"/.test(html) && /PE\.setCam\(\s*-0\.68\s*,\s*4\.8\s*,\s*5\.40\s*\)/.test(html);
  const joh114StableLook = /nearId === "stable"\) return orig\(\s*28\.7\s*,\s*1\.7\s*,\s*18\.7\s*\)/.test(html);
  const joh114CorgiLook = /nearId === "corgi"\) return orig\(\s*22\.6\s*,\s*1\.55\s*,\s*-3\.8\s*\)/.test(html);

  if (def.id === "corgi" && joh114Corgi) {
    offset = { x: 5.07, y: 3.47, z: 5.22 };
    fov = 50;
    if (joh114CorgiLook) target = { x: 22.6, y: 1.55, z: -3.8 };
  } else if (def.id === "stable" && joh114StableCam) {
    offset = { x: -0.68, y: 4.8, z: 5.40 };
    if (joh114StableLook) target = { x: 28.7, y: 1.7, z: 18.7 };
  } else if (def.id === "swans") {
    const side = -1.15, out = 6.6, lift = 3.5;
    offset = {
      x: Math.sin(a) * side + Math.cos(a) * out,
      y: lift,
      z: -Math.cos(a) * side + Math.sin(a) * out
    };
    const c = { x: def.cx, z: def.cz };
    const tx = Math.sin(a), tz = -Math.cos(a);
    target = { x: c.x + ox * 1.35 + tx * 0.85, y: 1.15, z: c.z + oz * 1.35 + tz * 0.85 };
  } else {
    const dist = def.id === "court" ? 7.2 : 6.2;
    const lift = def.id === "court" ? 5.4 : 3.6;
    offset = { x: ox * dist - oz * 0.55, y: lift, z: oz * dist + ox * 0.55 };
    if (def.id === "stable" && joh114StableLook) target = { x: 28.7, y: 1.7, z: 18.7 };
  }

  return {
    position: { x: princess.x + offset.x, y: princess.y + offset.y, z: princess.z + offset.z },
    target,
    fov,
    offset
  };
}

const LAMBERT = new THREE.MeshLambertMaterial({ color: 0xffffff });
function mesh(geo, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(geo, LAMBERT);
  m.position.set(x, y, z);
  if (sx) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
  return m;
}

function placeCareGroup(id, def) {
  const g = new THREE.Group();
  g.name = "care-" + id;
  g.position.set(def.cx, 0, def.cz);
  if (id !== "stage") g.rotation.y = Math.PI / 2 - def.ang * Math.PI / 180;
  return g;
}

function addCareSign(g, id) {
  if (id === "swans") {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.4), LAMBERT);
    sign.name = "care-sign";
    sign.position.set(0.05, 1.28, 2.05);
    g.add(sign);
    return sign;
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.78), LAMBERT);
  sign.name = id === "stable" ? "care-stable-plaque" : "care-sign";
  if (id === "stable" && /sign\.name = "care-stable-plaque"/.test(html)) {
    sign.position.set(-2.55, 1.85, 3.15);
  } else {
    sign.position.set(0, id === "court" ? 2.4 : 4.4, 0.15);
  }
  g.add(sign);
  return sign;
}

function nudgeStableIfJoh114(g) {
  if (!/function nudgeStableClearOfGate/.test(html)) return;
  const dx = -7.4, dz = 0;
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const focus = g.getObjectByName("care-focus");
  if (focus) {
    focus.position.x += lx;
    focus.position.z += lz;
  }
  const sign = g.getObjectByName("care-stable-plaque");
  if (sign) {
    sign.position.x += lx;
    sign.position.z += lz;
  }
}

function buildStableMain(def) {
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const SPH = new THREE.SphereGeometry(1, 10, 8);
  const g = placeCareGroup("stable", def);
  const f = new THREE.Group();
  f.name = "care-focus";
  const barn = mesh(BOX, 0, 1.35, 0, 6.4, 2.5, 3.8);
  barn.name = "care-stable-barn";
  f.add(barn);
  for (let i = -6; i <= 6; i++) f.add(mesh(BOX, i * 0.46, 1.35, 1.92, 0.08, 2.4, 0.05));
  [[-1.55, 2.85, 0.62, 2.15], [1.55, 2.85, -0.62, 2.15], [-0.55, 3.55, 0.28, 1.7], [0.55, 3.55, -0.28, 1.7]].forEach(([x, y, rz, w]) => {
    const m = mesh(BOX, x, y, 0, w, 0.14, 4.15);
    m.rotation.z = rz;
    f.add(m);
  });
  f.add(mesh(BOX, 0.15, 1.05, 1.95, 1.7, 1.9, 0.08));
  const door = mesh(BOX, 1.35, 1.05, 2.35, 0.1, 1.85, 0.85);
  door.rotation.y = 0.7;
  f.add(door);
  const pony = new THREE.Group();
  pony.name = "care-stable-pony";
  pony.add(mesh(BOX, 0, 0.72, 0, 1.05, 0.42, 0.38));
  pony.add(mesh(BOX, 0.62, 0.95, 0, 0.32, 0.28, 0.26));
  pony.add(mesh(SPH, 0.5, 1.12, 0, 0.1));
  pony.add(mesh(BOX, -0.55, 0.78, 0, 0.18, 0.08, 0.08));
  [[-0.28, 0.14], [0.28, 0.14], [-0.28, -0.14], [0.28, -0.14]].forEach(([x, z]) => pony.add(mesh(BOX, x, 0.28, z, 0.1, 0.42, 0.1)));
  pony.add(mesh(SPH, 0.74, 0.98, 0.1, 0.05));
  pony.position.set(-2.3, 0, 3.15);
  pony.rotation.y = -Math.PI / 2;
  pony.scale.set(1.7, 1.7, 1.7);
  f.add(pony);
  g.add(f);
  addCareSign(g, "stable");
  g.updateMatrixWorld(true);
  return g;
}

function buildCorgiMain(def) {
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
  const CONE = new THREE.ConeGeometry(1, 1, 10);
  const g = placeCareGroup("corgi", def);
  const f = new THREE.Group();
  f.name = "care-focus";
  [[-1.2, -0.75], [1.2, -0.75], [-1.2, 0.75], [1.2, 0.75]].forEach(([x, z]) => {
    f.add(mesh(CYL, x, 1.2, z, 0.38, 2.3, 0.38));
    f.add(mesh(CONE, x, 2.65, z, 0.58, 0.85, 0.58));
    f.add(mesh(CYL, x, 2.2, z, 0.42, 0.08, 0.42));
  });
  f.add(mesh(BOX, 0, 0.65, 0, 1.8, 1.15, 1.5));
  f.add(mesh(CYL, 1.2, 2.4, 0.75, 0.04, 0.9, 0.04));
  const banner = mesh(BOX, 1.5, 2.75, 0.75, 0.42, 0.24, 0.04);
  banner.name = "care-corgi-banner";
  f.add(banner);
  const door = mesh(BOX, 0, 0.55, 0.8, 0.55, 0.8, 0.08);
  door.name = "care-corgi-door";
  f.add(door);
  g.add(f);
  addCareSign(g, "corgi");
  g.updateMatrixWorld(true);
  return g;
}

function loadCareHeroes() {
  if (!exists("pe-care-heroes.js") || !exists("prop-kit.js")) return null;
  const { document } = makeDomStubs();
  const sandbox = {
    console, Math, Number, Object, Array, String, Boolean, Date, JSON,
    document,
    PrincessExplorer: { gfx43: { THREE } },
    window: null
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read("prop-kit.js"), sandbox, { filename: "prop-kit.js" });
  vm.runInContext(read("pe-care-heroes.js"), sandbox, { filename: "pe-care-heroes.js" });
  return sandbox.PrincessExplorer.careHeroes || null;
}

function buildStable(def, heroes) {
  if (heroes && heroes.fillStable) {
    const g = placeCareGroup("stable", def);
    const f = new THREE.Group();
    f.name = "care-focus";
    heroes.fillStable(f);
    g.add(f);
    addCareSign(g, "stable");
    nudgeStableIfJoh114(g);
    g.updateMatrixWorld(true);
    return g;
  }
  return buildStableMain(def);
}

function buildCorgi(def, heroes) {
  if (heroes && heroes.fillCorgi) {
    const g = placeCareGroup("corgi", def);
    const f = new THREE.Group();
    f.name = "care-focus";
    heroes.fillCorgi(f);
    g.add(f);
    addCareSign(g, "corgi");
    g.updateMatrixWorld(true);
    return g;
  }
  return buildCorgiMain(def);
}

function buildSwans(def) {
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
  const g = placeCareGroup("swans", def);
  const f = new THREE.Group();
  f.name = "care-focus";
  [0.15, 0.52, 0.89, 1.26, 1.63].forEach((z) => f.add(mesh(BOX, 0, 0.32, z, 1.85, 0.08, 0.28)));
  [[-0.82, 0.12], [0.82, 0.12], [-0.82, 1.68], [0.82, 1.68]].forEach(([x, z]) => {
    f.add(mesh(CYL, x, 0.62, z, 0.07, 1.05, 0.07));
  });
  const boat = new THREE.Group();
  boat.name = "care-swan-boat";
  boat.add(mesh(BOX, 0, 0.42, -0.05, 2.15, 0.1, 0.82));
  boat.add(mesh(new THREE.SphereGeometry(1, 10, 8), 0, 0.7, -0.15, 0.72, 0.4, 0.88));
  boat.scale.set(0.75, 0.75, 0.75);
  boat.position.set(1.45, 0.02, -1.05);
  f.add(boat);
  g.add(f);
  addCareSign(g, "swans");
  g.updateMatrixWorld(true);
  return g;
}

function loadEastGate() {
  const { document } = makeDomStubs();
  const sandbox = {
    console, Math, Number, Object, Array, String, Boolean, Date, JSON,
    document,
    PrincessExplorer: { gfx43: { THREE } },
    window: null
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read("pe-colonial-props.js"), sandbox, { filename: "pe-colonial-props.js" });
  const g = sandbox.PEColonialProps.buildEastGate({
    name: "sunridge-home-gate",
    title: "Sunridge",
    sub: "Colonial Town · 40 coins",
    unlocked: false
  });
  assert.ok(g, "buildEastGate must return a group");
  const gx = num(sunridge, /GATE\s*=\s*\{\s*x\s*:\s*(-?[\d.]+)/);
  const gz = num(sunridge, /GATE\s*=\s*\{\s*x\s*:\s*-?[\d.]+\s*,\s*z\s*:\s*(-?[\d.]+)/);
  g.position.set(gx, 0, gz);
  g.rotation.y = -Math.PI / 2;
  g.updateMatrixWorld(true);
  return { group: g, x: gx, z: gz };
}

/** Posts + lintel only, matching pe-colonial-props.js buildEastGate constants. */
function gatePostsAndLintelBox(gateX, gateZ) {
  const holder = new THREE.Group();
  holder.position.set(gateX, 0, gateZ);
  holder.rotation.y = -Math.PI / 2;
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  [-2.1, 2.1].forEach((sx) => holder.add(mesh(BOX, sx, 1.9, 0, 0.95, 3.8, 0.95)));
  holder.add(mesh(BOX, 0, 3.7, 0, 5.6, 0.55, 0.65));
  holder.updateMatrixWorld(true);
  return boxFromObject(THREE, holder);
}

/**
 * Princess stand-in. snapCamera looks at y+1.6; chars.js gown/skirt reads
 * about 0.9 m wide and a bit over 2 m tall with the crown.
 */
function princessBox(p) {
  return boxFromCenterSize(THREE, p.x, p.y + 1.06, p.z, 0.96, 2.12, 0.76);
}

/** Sir Biscuit stand-in from chars.js fillCorgi (k=1.18), parked beside the princess. */
function biscuitBox(p) {
  return boxFromCenterSize(THREE, p.x + 0.85, p.y + 0.42, p.z + 0.15, 0.7, 0.84, 1.05);
}

function findNamed(root, names) {
  for (const name of names) {
    const hit = root.getObjectByName(name);
    if (hit) return hit;
  }
  return null;
}

function barnOf(stable) {
  return findNamed(stable, ["care-stable-mesh", "care-stable-barn"]) || stable.getObjectByName("care-focus");
}

function doorOf(corgi) {
  return findNamed(corgi, ["care-corgi-door"]) || corgi.getObjectByName("care-focus");
}

function bannerOf(corgi) {
  const named = findNamed(corgi, ["care-corgi-banner"]);
  if (named) return named;
  // PR #33 merges banner into care-corgi-mesh; fall back to the castle focus.
  return corgi.getObjectByName("care-corgi-mesh") || corgi.getObjectByName("care-focus");
}

// ---------- helper self-check ----------
test("helper projects a known box and reports overlap / depth / size", () => {
  const cam = makeCamera(THREE, {
    position: { x: 0, y: 2, z: 8 },
    target: { x: 0, y: 1, z: 0 },
    fov: 55,
    width: 1194,
    height: 834
  });
  const target = boxFromCenterSize(THREE, 0, 1, 0, 2, 2, 2);
  const occluder = boxFromCenterSize(THREE, 0, 1, 3, 1.2, 1.2, 1.2);
  const report = checkFraming(THREE, cam, VIEWPORTS.ipad, target, occluder);
  assert.equal(report.fullyOnScreen, true, "centered 2m box should sit fully on the iPad frame");
  assert.ok(report.viewportFraction > 0.04, "centered box should fill more than 4% of the viewport");
  assert.ok(report.overlapRatio > 0.2, "near occluder should cover a large share of the target");
  assert.equal(report.occluderInFront, true, "box at z=3 is in front of box at z=0 from camera z=8");
  const behind = checkFraming(THREE, cam, VIEWPORTS.ipad, boxFromCenterSize(THREE, 0, 1, 12, 1, 1, 1));
  assert.equal(behind.fullyOnScreen, false, "box behind the camera is not on screen");
});

const defs = careDefs();
const spread = spreadFromV54();
const stableDef = applySpread(defs.stable, spread);
const corgiDef = applySpread(defs.corgi, spread);
const swansDef = applySpread(defs.swans, spread);
const heroes = loadCareHeroes();
const stable = buildStable(stableDef, heroes);
const corgi = buildCorgi(corgiDef, heroes);
const swans = buildSwans(swansDef);
const gate = loadEastGate();
const gateBox = gatePostsAndLintelBox(gate.x, gate.z);
const joh114 = !!(heroes && /nudgeStableClearOfGate/.test(html));

notes.push("stable center (" + stableDef.cx + ", " + stableDef.cz + ") spot " + JSON.stringify(spotOf(stableDef)));
notes.push("corgi center (" + corgiDef.cx + ", " + corgiDef.cz + ") spot " + JSON.stringify(spotOf(corgiDef)));
notes.push("gate (" + gate.x + ", " + gate.z + ") heroes=" + !!heroes + " joh114=" + joh114);
notes.push("geometry: stable/corgi reconstructed from index.html builders" + (heroes ? " + pe-care-heroes.js" : "") + "; gate from pe-colonial-props.js buildEastGate; posts/lintel from the same constants");

function forViews(fn) {
  for (const vp of VIEW_LIST) fn(vp);
}

// ---------- 1. Pony Stable care view ----------
test("Pony Stable sign and care-stable-pony are fully on screen, pony ≥ 4% of viewport", () => {
  const princess = spotOf(stableDef);
  const pose = careCameraPose(stableDef, princess);
  const sign = stable.getObjectByName("care-stable-plaque") || stable.getObjectByName("care-sign");
  const pony = stable.getObjectByName("care-stable-pony");
  assert.ok(sign, "Stable sign missing");
  assert.ok(pony, "care-stable-pony missing");
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    const signR = checkFraming(THREE, cam, vp, boxFromObject(THREE, sign));
    const ponyR = checkFraming(THREE, cam, vp, boxFromObject(THREE, pony));
    console.log("   ", fmtReport("stable-sign", signR));
    console.log("   ", fmtReport("stable-pony", ponyR));
    assert.equal(signR.fullyOnScreen, true, vp.name + " Stable sign must be fully on screen");
    assert.equal(ponyR.fullyOnScreen, true, vp.name + " care-stable-pony must be fully on screen");
    assert.ok(ponyR.viewportFraction >= 0.04, vp.name + " pony viewport fraction " + ponyR.viewportFraction.toFixed(4) + " < 0.04");
  });
});

function stableGateOcclusion() {
  const princess = spotOf(stableDef);
  const pose = careCameraPose(stableDef, princess);
  const sign = stable.getObjectByName("care-stable-plaque") || stable.getObjectByName("care-sign");
  const pony = stable.getObjectByName("care-stable-pony");
  const barn = barnOf(stable);
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    for (const [label, obj] of [["barn", barn], ["sign", sign], ["pony", pony]]) {
      const r = checkFraming(THREE, cam, vp, boxFromObject(THREE, obj), gateBox);
      console.log("   ", fmtReport("gate vs " + label, r));
      assert.ok(r.overlapRatio <= 0.05, vp.name + " gate overlap with " + label + " is " + (r.overlapRatio * 100).toFixed(2) + "% > 5%");
      if (r.overlapRatio > 0) {
        assert.equal(r.occluderInFront, false, vp.name + " gate posts/lintel sit in front of " + label);
      }
    }
  });
}

if (joh114) {
  test("Sunridge East Gate posts/lintel overlap barn, sign, pony ≤ 5% and are not in front", stableGateOcclusion);
} else {
  expectFail(
    "Sunridge East Gate posts/lintel overlap barn, sign, pony ≤ 5% and are not in front",
    "JOH-114 / PR #33: nudge care-focus and care-stable-plaque by (-7.4, 0) so the gate clears the stable. Flip by removing this expectFail after that lands.",
    stableGateOcclusion
  );
}

// ---------- 2. Corgi Castle care view ----------
test("Corgi Castle is on screen at the care camera", () => {
  const princess = spotOf(corgiDef);
  const pose = careCameraPose(corgiDef, princess);
  const castle = corgi.getObjectByName("care-corgi-mesh") || corgi.getObjectByName("care-focus");
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    const r = checkFraming(THREE, cam, vp, boxFromObject(THREE, castle));
    console.log("   ", fmtReport("corgi-castle", r));
    assert.equal(r.inFrustum, true, vp.name + " castle must intersect the care frustum");
    assert.ok(r.viewportFraction >= 0.03, vp.name + " castle too small on screen: " + r.viewportFraction);
    assert.equal(r.behind, false, vp.name + " castle is behind the care camera");
  });
});

test("Corgi Castle banner overlap with player/princess ≤ 15%", () => {
  const princess = spotOf(corgiDef);
  const pose = careCameraPose(corgiDef, princess);
  const banner = bannerOf(corgi);
  const pBox = princessBox(princess);
  const dBox = biscuitBox(princess);
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    const bannerBox = boxFromObject(THREE, banner);
    const vsP = checkFraming(THREE, cam, vp, bannerBox, pBox);
    const vsD = checkFraming(THREE, cam, vp, bannerBox, dBox);
    console.log("   ", fmtReport("banner vs princess", vsP));
    console.log("   ", fmtReport("banner vs biscuit", vsD));
    assert.ok(vsP.overlapRatio <= 0.15, vp.name + " banner overlap princess " + (vsP.overlapRatio * 100).toFixed(2) + "%");
    assert.ok(vsD.overlapRatio <= 0.15, vp.name + " banner overlap biscuit " + (vsD.overlapRatio * 100).toFixed(2) + "%");
  });
});

function corgiDoorOcclusion() {
  const princess = spotOf(corgiDef);
  const pose = careCameraPose(corgiDef, princess);
  const door = doorOf(corgi);
  const pBox = princessBox(princess);
  const dBox = biscuitBox(princess);
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    const doorBox = boxFromObject(THREE, door);
    const vsP = checkFraming(THREE, cam, vp, doorBox, pBox);
    const vsD = checkFraming(THREE, cam, vp, doorBox, dBox);
    console.log("   ", fmtReport("door vs princess", vsP));
    console.log("   ", fmtReport("door vs biscuit", vsD));
    assert.ok(vsP.overlapRatio <= 0.15, vp.name + " door overlap princess " + (vsP.overlapRatio * 100).toFixed(2) + "% > 15%");
    assert.ok(vsD.overlapRatio <= 0.15, vp.name + " door overlap biscuit " + (vsD.overlapRatio * 100).toFixed(2) + "% > 15%");
  });
}

if (joh114) {
  test("Corgi Castle door arch overlap with player/princess ≤ 15%", corgiDoorOcclusion);
} else {
  expectFail(
    "Corgi Castle door arch overlap with player/princess ≤ 15%",
    "JOH-114 / PR #33: corgi care camera PE.setCam(5.07, 3.47, 5.22), FOV 50, lookAt (22.6, 1.55, -3.8). Flip by removing this expectFail after that lands.",
    corgiDoorOcclusion
  );
}

// ---------- 3. JOH-83 prompt separation ----------
test("Sunridge East Gate vs Pony Stable prompts stay at JOH-83 positions", () => {
  const gateR = num(sunridge, /GATE_R\s*=\s*([\d.]+)/);
  const careR = num(html, /let\s+best\s*=\s*null\s*,\s*dist\s*=\s*([\d.]+)\s*;/) ?? 3.4;
  const stableSpot = spotOf(stableDef);
  assert.ok(Math.abs(gate.x - 34) < 0.05 && Math.abs(gate.z - 18) < 0.05, "East Gate must stay at (34, 18), got (" + gate.x + ", " + gate.z + ")");
  assert.ok(Math.hypot(stableSpot.x - 36.2, stableSpot.z - 20.4) < 0.25, "Pony Stable spot must stay near (36.2, 20.4), got (" + stableSpot.x.toFixed(2) + ", " + stableSpot.z.toFixed(2) + ")");
  const dist = Math.hypot(gate.x - stableSpot.x, gate.z - stableSpot.z);
  assert.ok(dist > 2.5, "gate and stable spots collapsed: " + dist.toFixed(2) + " m");
  assert.ok(gateR + careR > dist, "prompt circles should still overlap so the JOH-83 guard remains necessary");
  assert.match(sunridge, /stableHasPriority\s*\(/, "JOH-83 stableHasPriority guard missing");
  assert.match(sunridge, /!\s*stableHasPriority\s*\(/, "JOH-83 gate path must skip when stable has priority");
  // A princess at each spot is closer to that spot than to the other.
  assert.ok(Math.hypot(stableSpot.x - gate.x, stableSpot.z - gate.z) > 0.5);
  console.log("    gate", gate.x, gate.z, "stable", stableSpot.x.toFixed(2), stableSpot.z.toFixed(2), "dist", dist.toFixed(2), "radii", gateR, careR);
});

// ---------- 4. Swan dock care view ----------
test("Swan dock boat and sign are on screen at the swan care camera", () => {
  const princess = spotOf(swansDef);
  const pose = careCameraPose(swansDef, princess);
  const boat = swans.getObjectByName("care-swan-boat");
  const sign = swans.getObjectByName("care-sign");
  forViews((vp) => {
    const cam = makeCamera(THREE, { ...pose, width: vp.width, height: vp.height });
    const boatR = checkFraming(THREE, cam, vp, boxFromObject(THREE, boat));
    const signR = checkFraming(THREE, cam, vp, boxFromObject(THREE, sign));
    console.log("   ", fmtReport("swan-boat", boatR));
    console.log("   ", fmtReport("swan-sign", signR));
    assert.equal(boatR.behind, false, vp.name + " swan boat behind camera");
    assert.equal(boatR.inFrustum, true, vp.name + " swan boat outside frustum");
    assert.ok(boatR.viewportFraction > 0.005, vp.name + " swan boat too small: " + boatR.viewportFraction);
    assert.equal(signR.inFrustum, true, vp.name + " swan sign outside frustum");
    assert.equal(signR.behind, false, vp.name + " swan sign behind camera");
  });
});


// ---------- 5. Subdivided-edge framing (JOH-140 Check 6) ----------
test("Subdivided-edge ray occlusion catches narrow mid-edge occluders across all viewports", () => {
  const targetBox = boxFromCenterSize(THREE, 0, 2, 0, 4, 2, 0.4);
  const edgePts = sampleBoxEdges(THREE, targetBox, [0.25, 0.5, 0.75]);
  assert.equal(edgePts.length, 8 + 12 * 3, "expected 8 corners + 36 subdivided edge samples");
  const narrowMidOccluder = boxFromCenterSize(THREE, 0, 2, 3, 0.2, 2.2, 0.2);
  forViews((vp) => {
    const cam = makeCamera(THREE, { position: { x: 0, y: 2, z: 8 }, target: { x: 0, y: 2, z: 0 }, width: vp.width, height: vp.height });
    const clear = checkRayOcclusion(THREE, cam, targetBox, []);
    assert.equal(clear.ok, true, vp.name + " unobstructed target must pass ray occlusion");
    const blocked = checkRayOcclusion(THREE, cam, targetBox, [narrowMidOccluder]);
    assert.equal(blocked.ok, false, vp.name + " narrow mid-edge occluder must fail ray occlusion");
  });
});

const ms = performance.now() - t0;
console.log("care-and-landmarks: " + passed + " passed, " + knownFails + " known-fail, " + ms.toFixed(0) + " ms");
for (const n of notes) console.log("  note:", n);
if (ms > 2000) {
  console.error("framing suite exceeded 2 s budget");
  process.exit(1);
}
