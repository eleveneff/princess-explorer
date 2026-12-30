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
assert.ok(linerCalls.length >= 5, `Expected >= 5 addLiner calls in v56.js, found ${linerCalls.length}`);
for (const call of linerCalls) {
  assert.match(call, /"[+-][xyz]"/, `Invalid openFace in ${call}`);
  assert.ok(call.includes("#2c2219"), `Expected #2c2219 liner color in ${call}`);
}

// 5. WebGL2 hygiene & controls invariant
assert.ok(!/preserveDrawingBuffer\s*:\s*true/i.test(v56), "preserveDrawingBuffer:true forbidden");
assert.ok(!/webgpu/i.test(v56), "WebGPU reference forbidden in v56.js");

console.log(
  `PASS joh-56-coral-cove (disposeTree InstancedMesh+detach ok, tabletop=${tabletopY.toFixed(3)}, linerTop=${linerTopY.toFixed(3)}, cloth=${clothY.toFixed(3)}, ${linerCalls.length} liners, dock post yMin=${postBottomY.toFixed(2)} < lagoon ${lagoonY.toFixed(2)}, v54 locked)`
);
