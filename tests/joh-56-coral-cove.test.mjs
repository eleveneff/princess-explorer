// JOH-56: Coral Cove (v56.js) disposeTree() InstancedMesh/detach proof,
// cottage tabletop/liner/cloth seating, propKit bounds & waterline math, and v54 lock.
// Pure-Node zero-browser pre-check.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const v56 = read("v56.js");

function extractFunction(src, name) {
  const re = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{`);
  const m = re.exec(src);
  assert.ok(m, `Could not find function ${name}`);
  const idx = m.index;
  let depth = 0;
  let started = false;
  for (let i = idx; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") { depth++; started = true; }
    else if (ch === "}") {
      depth--;
      if (started && depth === 0) return src.slice(idx, i + 1);
    }
  }
  throw new Error(`Unclosed function ${name}`);
}

function makeMockTree() {
  const calls = { geo: 0, mat: 0, tex: 0, inst: 0, sharedInst: 0, sharedGeo: 0, removed: false };
  const makeNode = (opts = {}) => ({
    userData: opts.shared ? { shared: true } : {},
    isInstancedMesh: !!opts.instanced,
    geometry: opts.geo
      ? {
          userData: opts.sharedGeo ? { shared: true } : {},
          dispose() { if (opts.sharedGeo) calls.sharedGeo++; else calls.geo++; },
        }
      : null,
    material: opts.mat
      ? {
          userData: {},
          map: opts.tex ? { userData: {}, dispose() { calls.tex++; } } : null,
          dispose() { calls.mat++; },
        }
      : null,
    dispose: opts.instanced
      ? function () { if (opts.shared) calls.sharedInst++; else calls.inst++; }
      : undefined,
  });

  const nodes = [
    makeNode({ instanced: true, geo: true, mat: true, tex: true }),
    makeNode({ instanced: true, geo: true, mat: true }),
    makeNode({ instanced: true, geo: true, mat: true, shared: true }),
    makeNode({ instanced: false, geo: true, mat: true }),
    makeNode({ instanced: true, geo: true, sharedGeo: true, mat: true }),
  ];

  const rootNode = {
    parent: { remove(child) { if (child === rootNode) calls.removed = true; } },
    traverse(fn) { nodes.forEach(fn); },
  };
  return { rootNode, calls };
}

// 1. Locked v54.js SHA-256
const v54Hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1", "v54.js lock violated");

// 2. Runtime proof: v56.js disposeTree() disposes non-shared InstancedMesh + detaches root
const disposeFn = extractFunction(v56, "disposeTree");
const ctx = vm.createContext({
  Set,
  Array,
  Object,
  TEX_SLOTS: ["map", "alphaMap", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "lightMap"],
  coveTexSet: new Set(),
});
vm.runInContext(disposeFn, ctx);
{
  const { rootNode, calls } = makeMockTree();
  ctx.disposeTree(rootNode);
  assert.equal(calls.inst, 3, `v56 disposeTree must call .dispose() on all 3 non-shared InstancedMesh nodes (got ${calls.inst})`);
  assert.equal(calls.sharedInst, 0, "v56 disposeTree must skip shared InstancedMesh nodes");
  assert.ok(calls.geo >= 3, `v56 disposeTree must dispose non-shared geometries (got ${calls.geo})`);
  assert.ok(calls.mat >= 4, `v56 disposeTree must dispose non-shared materials (got ${calls.mat})`);
  assert.ok(calls.tex >= 1, `v56 disposeTree must dispose textures (got ${calls.tex})`);
  assert.equal(calls.removed, true, "v56 disposeTree must detach root from parent");
}
assert.match(v56, /function leave\([\s\S]*?disposeTree\(world\)/, "v56.js leave() must call disposeTree(world)");
assert.match(v56, /dispose:\s*\(\)\s*=>\s*\{[\s\S]*?disposeTree\(world\)/, "v56.js PE.v56.dispose() must call disposeTree(world)");

// 3. Cottage tabletop, recessed liner, and cloth seating (world Y)
const topM = v56.match(/addCBox\(tb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*[\d.]+,\s*0,\s*([\d.]+),\s*0,\s*"#c8965d"/);
const tablePosM = v56.match(/table\.position\.set\(\s*0,\s*([\d.]+),\s*-0\.6\s*\)/);
const linerM = v56.match(/addLiner\(tb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0,\s*([\d.]+),\s*0,\s*"\+y",\s*([\d.]+),\s*"#2c2219",\s*([\d.]+)\)/);
const clothM = v56.match(/const cloth = add\(room,\s*new THREE\.PlaneGeometry\(([\d.]+),\s*([\d.]+)\),\s*flat\("#ffffff",\s*mapTexture\(\)\),\s*0,\s*([\d.]+),\s*-0\.6\)/);
assert.ok(topM && tablePosM && linerM && clothM, "v56-table slab, position, liner, or cloth not found");

const tableOffsetY = Number(tablePosM[1]);
const tabletopY = Number(topM[4]) + Number(topM[2]) / 2 + tableOffsetY;
const linerH = Number(linerM[2]) - Number(linerM[6]); // openFace = "+y" subtracts inset once on Y
const linerTopY = Number(linerM[4]) + linerH / 2 + tableOffsetY;
const clothY = Number(clothM[3]);

assert.ok(Math.abs(tabletopY - 0.820) < 1e-6, `Expected tabletop y=0.820, got ${tabletopY}`);
assert.ok(linerTopY <= tabletopY + 1e-6, `v56-table liner top (${linerTopY.toFixed(4)}) must not protrude above tabletop (${tabletopY.toFixed(4)})`);
assert.ok(clothY >= 0.823 && clothY <= 0.826, `cottage cloth y=${clothY} must sit flush in [0.823, 0.826] above tabletop y=${tabletopY}`);
assert.ok(Number(clothM[1]) < Number(topM[1]) && Number(clothM[2]) < Number(topM[3]), "cloth footprint must fit within tabletop");

// 4. Waterline & propKit liner hygiene on dock, pools, door, shrine
const lagoonM = v56.match(/CircleGeometry\(16,\s*56\),\s*flat\("#ffffff",\s*lagoonTex\(\)\),\s*0,\s*([\d.]+),\s*12/);
const dockPostM = v56.match(/addCBox\(db,\s*0\.18,\s*([\d.]+),\s*0\.18,\s*0\.028,\s*px,\s*([\d.]+),\s*pz,\s*"#6b4632"/);
assert.ok(lagoonM && dockPostM, "lagoon surface or dock post not found");
const lagoonY = Number(lagoonM[1]);
const postBottomY = Number(dockPostM[2]) - Number(dockPostM[1]) / 2;
assert.ok(postBottomY < lagoonY, `dock posts bottom y=${postBottomY} must plunge below lagoon surface y=${lagoonY}`);

const linerCalls = [...v56.matchAll(/addLiner\([^)]*\)/g)].map((m) => m[0]);
assert.ok(linerCalls.length >= 6, `Expected >= 6 addLiner calls in v56.js, found ${linerCalls.length}`);
for (const call of linerCalls) {
  assert.match(call, /"[+-][xyz]"/, `Invalid openFace in ${call}`);
  assert.ok(call.includes("#2c2219"), `Expected #2c2219 liner color in ${call}`);
}

// 4b. Round 2 dock, tide pools & shrine child-within-parent, flush seating, and waterline math
// Dock: shore apron steps bridge sand to pier deck; side curbs sit flush; mooring collar/liner/knob fit inside cap
const step1M = v56.match(/addCBox\(db,\s*1\.58,\s*([\d.]+),\s*0\.34,\s*0\.020,\s*0,\s*([\d.]+),\s*-0\.02,\s*"#d8a872"/);
const step2M = v56.match(/addCBox\(db,\s*1\.58,\s*([\d.]+),\s*0\.30,\s*0\.020,\s*0,\s*([\d.]+),\s*0\.14,\s*"#c89054"/);
const curbM = v56.match(/addCBox\(db,\s*0\.10,\s*([\d.]+),\s*6\.16,\s*0\.014,\s*cx,\s*([\d.]+),\s*3\.35,\s*"#9c683c"/);
const moorCapM = v56.match(/addCBox\(db,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.018,\s*px,\s*([\d.]+),\s*pz,\s*"#b6814e"/);
const moorLinerM = v56.match(/addLiner\(db,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*px,\s*([\d.]+),\s*pz,\s*"\+y",\s*0\.018,\s*"#2c2219",\s*([\d.]+)\)/);
const moorKnobM = v56.match(/addCBox\(db,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.020,\s*px,\s*([\d.]+),\s*pz,\s*"#f0d078"/);
assert.ok(step1M && step2M && curbM && moorCapM && moorLinerM && moorKnobM, "Round 2 dock parts missing");
const step1MinY = Number(step1M[2]) - Number(step1M[1]) / 2;
const step1MaxY = Number(step1M[2]) + Number(step1M[1]) / 2;
const step2MinY = Number(step2M[2]) - Number(step2M[1]) / 2;
assert.ok(step1MinY <= 0.035, `dock shore step 1 yMin=${step1MinY} must seat into sand <= 0.035`);
assert.ok(step2MinY <= step1MaxY + 1e-6, "dock shore steps must overlap with zero gap");
const curbMinY = Number(curbM[2]) - Number(curbM[1]) / 2;
assert.ok(Math.abs(curbMinY - 0.37) < 1e-6, `dock curb yMin=${curbMinY} must sit flush on plank top 0.37`);
const moorCapW = Number(moorCapM[1]);
const moorCapTopY = Number(moorCapM[4]) + Number(moorCapM[2]) / 2;
const moorLinerW = Number(moorLinerM[1]) - Number(moorLinerM[5]) * 2;
const moorLinerTopY = Number(moorLinerM[4]) + (Number(moorLinerM[2]) - Number(moorLinerM[5])) / 2;
const moorKnobW = Number(moorKnobM[1]);
const moorKnobMinY = Number(moorKnobM[4]) - Number(moorKnobM[2]) / 2;
assert.ok(0.22 < moorCapW, "mooring collar (0.22) must fit inside post cap");
assert.ok(moorLinerW < 0.15 && moorLinerTopY < 0.67, "mooring liner must fit inside collar cavity and below collar top 0.67");
assert.ok(moorKnobW < moorLinerW && moorKnobMinY > moorCapTopY, "mooring bollard knob must fit inside liner and sit above cap");

// Tide pools (main): recessed cavity + visible stepped depth water + seated shells (no buried water/liner)
const poolBaseM = v56.match(/addCBox\(pb,\s*3\.20,\s*([\d.]+),\s*2\.20,\s*0\.035,\s*0,\s*([\d.]+),\s*0,\s*"#d8c4a0"/);
const poolRimM = v56.match(/addCBox\(pb,\s*3\.20,\s*([\d.]+),\s*0\.26,\s*0\.035,\s*0,\s*([\d.]+),\s*-0\.97,\s*"#e8d8bc"/);
const poolLinerM = v56.match(/addLiner\(pb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0,\s*([\d.]+),\s*0,\s*"\+y",\s*0\.04,\s*"#2c2219",\s*([\d.]+)\)/);
const poolShallowM = v56.match(/addCBox\(pb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.012,\s*0,\s*([\d.]+),\s*0,\s*"#6ad6d8"/);
const poolDeepM = v56.match(/addCBox\(pb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.010,\s*0,\s*([\d.]+),\s*0,\s*"#268ea4"/);
assert.ok(poolBaseM && poolRimM && poolLinerM && poolShallowM && poolDeepM, "Round 2 main tide pool parts missing");
const poolBaseTop = Number(poolBaseM[2]) + Number(poolBaseM[1]) / 2;
const poolRimTop = Number(poolRimM[2]) + Number(poolRimM[1]) / 2;
const poolLinerIW = Number(poolLinerM[1]) - Number(poolLinerM[5]) * 2;
const poolLinerID = Number(poolLinerM[3]) - Number(poolLinerM[5]) * 2;
const poolLinerTop = Number(poolLinerM[4]) + (Number(poolLinerM[2]) - Number(poolLinerM[5])) / 2;
const shallowTop = Number(poolShallowM[4]) + Number(poolShallowM[2]) / 2;
const deepTop = Number(poolDeepM[4]) + Number(poolDeepM[2]) / 2;
assert.ok(poolLinerIW < 2.68 && poolLinerID < 1.68, "main pool liner must fit inside 2.68x1.68 rim cavity");
assert.ok(poolBaseTop < shallowTop && shallowTop < deepTop && deepTop < poolLinerTop && poolLinerTop < poolRimTop,
  `main pool depth stack violated: base=${poolBaseTop}, shallow=${shallowTop}, deep=${deepTop}, liner=${poolLinerTop}, rim=${poolRimTop}`);
// Seated shell inside shallow shelf
const scallopM = v56.match(/addCBox\(pb,\s*0\.18,\s*([\d.]+),\s*0\.18,\s*0\.020,\s*-0\.98,\s*([\d.]+),\s*-0\.45,\s*"#f4a3b8"/);
assert.ok(scallopM, "seated tide pool shell missing");
const shellMinY = Number(scallopM[2]) - Number(scallopM[1]) / 2;
const shellMaxY = Number(scallopM[2]) + Number(scallopM[1]) / 2;
assert.ok(shellMinY <= shallowTop && shellMaxY > shallowTop, `pool shell must sit in shallow water (y=${shellMinY}..${shellMaxY} vs water ${shallowTop})`);

// Secondary tidal pocket: recessed liner & stepped water visible above base and below rim
const secLinerM = v56.match(/addLiner\(pb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*-2\.05,\s*([\d.]+),\s*0\.85,\s*"\+y",\s*0\.035,\s*"#2c2219",\s*([\d.]+)\)/);
const secShallowM = v56.match(/addCBox\(pb,\s*0\.98,\s*([\d.]+),\s*0\.68,\s*0\.010,\s*-2\.05,\s*([\d.]+),\s*0\.85,\s*"#6ad6d8"/);
const secDeepM = v56.match(/addCBox\(pb,\s*0\.58,\s*([\d.]+),\s*0\.38,\s*0\.008,\s*-2\.05,\s*([\d.]+),\s*0\.85,\s*"#3aa6ba"/);
assert.ok(secLinerM && secShallowM && secDeepM, "Round 2 secondary tide pocket parts missing");
const secLinerTop = Number(secLinerM[4]) + (Number(secLinerM[2]) - Number(secLinerM[5])) / 2;
const secShallowTop = Number(secShallowM[2]) + Number(secShallowM[1]) / 2;
const secDeepTop = Number(secDeepM[2]) + Number(secDeepM[1]) / 2;
assert.ok(secShallowTop < secDeepTop && secDeepTop < secLinerTop && secLinerTop < 0.25, "secondary tide pocket depth stack invalid");

// Boardwalk step planks grounded into sand
for (const m of v56.matchAll(/addCBox\(pb,\s*0\.92,\s*([\d.]+),\s*0\.34,\s*0\.018,\s*[\d.]+,\s*([\d.]+),\s*[\d.]+,\s*"#(?:c4894f|d6a168)"/g)) {
  const stepMin = Number(m[2]) - Number(m[1]) / 2;
  assert.ok(stepMin <= 0.035, `pool boardwalk step yMin=${stepMin} must ground into sand`);
}

// Shrine: tiered plinth, cradle collar inside cap, liner inside collar, pearl diagonal inside liner, pylons seated on Tier 1, glow halo
const shTier1M = v56.match(/addCBox\(sb,\s*2\.36,\s*([\d.]+),\s*2\.36,\s*0\.045,\s*0,\s*([\d.]+),\s*0,\s*"#f6e4c4"/);
const shCapM = v56.match(/addCBox\(sb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.025,\s*0,\s*([\d.]+),\s*0,\s*"#f4e3c5"/);
const shLinerM = v56.match(/addLiner\(sb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0,\s*([\d.]+),\s*0,\s*"\+y",\s*0\.022,\s*"#2c2219",\s*([\d.]+)\)/);
const shPearlM = v56.match(/addCBox\(sb,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*0\.080,\s*0,\s*([\d.]+),\s*0,\s*"#fffdf8",\s*0,\s*Math\.PI\s*\/\s*4/);
const shPylonM = v56.match(/addCBox\(sb,\s*0\.28,\s*([\d.]+),\s*0\.28,\s*0\.032,\s*px,\s*([\d.]+),\s*-0\.35,\s*"#f4e3c5"/);
assert.ok(shTier1M && shCapM && shLinerM && shPearlM && shPylonM, "Round 2 shrine parts missing");
const shTier1Top = Number(shTier1M[2]) + Number(shTier1M[1]) / 2;
const shCapW = Number(shCapM[1]);
const shLinerIW = Number(shLinerM[1]) - Number(shLinerM[5]) * 2;
const shLinerMinY = Number(shLinerM[4]) - (Number(shLinerM[2]) - Number(shLinerM[5])) / 2;
const shLinerTop = Number(shLinerM[4]) + (Number(shLinerM[2]) - Number(shLinerM[5])) / 2;
const pearlDiag = Number(shPearlM[1]) * Math.SQRT2;
const pearlMinY = Number(shPearlM[4]) - Number(shPearlM[2]) / 2;
const pylonMinY = Number(shPylonM[2]) - Number(shPylonM[1]) / 2;
assert.ok(0.60 < shCapW, "shrine cradle collar (0.60) must fit inside cornice cap");
assert.ok(shLinerIW < 0.46 && shLinerTop < 0.70, "shrine liner must fit inside 0.46 collar cavity and below top 0.70");
assert.ok(pearlDiag < shLinerIW && pearlMinY > shLinerMinY, `shrine pearl (diag=${pearlDiag.toFixed(3)}, yMin=${pearlMinY.toFixed(3)}) must fit inside liner (cavity=${shLinerIW.toFixed(3)}, floor=${shLinerMinY.toFixed(3)})`);
assert.ok(Math.abs(pylonMinY - shTier1Top) < 1e-6, `shrine pylon yMin=${pylonMinY} must sit flush on Tier 1 top=${shTier1Top}`);
assert.ok(!v56.includes("v56-shrine-glow"), "separate v56-shrine-glow mesh must not be added (0 extra meshes rule)");
assert.ok(v56.includes('shrineMat.userData = { shared: false }'), "shrine cloned material must be non-shared so disposeTree() cleans it up");
assert.ok(v56.includes('shrineMat.emissive.set("#fff4c4")'), "shrine warm pearl emissive glow missing");

// 5. WebGL2 hygiene & controls invariant
assert.ok(!/preserveDrawingBuffer\s*:\s*true/i.test(v56), "preserveDrawingBuffer:true forbidden");
assert.ok(!/webgpu/i.test(v56), "WebGPU reference forbidden in v56.js");

console.log(
  `PASS joh-56-coral-cove (disposeTree InstancedMesh+detach ok, tabletop=${tabletopY.toFixed(3)}, linerTop=${linerTopY.toFixed(3)}, cloth=${clothY.toFixed(3)}, ${linerCalls.length} liners, dock post yMin=${postBottomY.toFixed(2)} < lagoon ${lagoonY.toFixed(2)}, R2 dock/pools/shrine bounds ok, v54 locked)`
);
