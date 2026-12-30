// JOH-149: Verify v57.js and pe-zone-kit.js disposeTree() release InstancedMesh GPU resources.
// Pure-Node zero-browser pre-check.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const v57Src = fs.readFileSync(path.join(ROOT, "v57.js"), "utf8");
const kitSrc = fs.readFileSync(path.join(ROOT, "pe-zone-kit.js"), "utf8");

function extractFunction(src, name) {
  const re = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{`);
  const m = re.exec(src);
  assert.ok(m, `Could not find function ${name}`);
  let idx = m.index;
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

  const root = {
    parent: { remove(child) { if (child === root) calls.removed = true; } },
    traverse(fn) { nodes.forEach(fn); },
  };
  return { root, calls };
}

// 1. Test v57.js disposeTree
const v57DisposeFn = extractFunction(v57Src, "disposeTree");
const v57Ctx = vm.createContext({ Set, Array, Object });
vm.runInContext(v57DisposeFn, v57Ctx);
{
  const { root, calls } = makeMockTree();
  v57Ctx.disposeTree(root);
  assert.equal(calls.inst, 3, `v57 disposeTree must call .dispose() on all 3 non-shared InstancedMesh nodes (got ${calls.inst})`);
  assert.equal(calls.sharedInst, 0, "v57 disposeTree must skip shared InstancedMesh nodes");
  assert.ok(calls.geo >= 3, `v57 disposeTree must dispose non-shared geometries (got ${calls.geo})`);
  assert.ok(calls.mat >= 4, `v57 disposeTree must dispose non-shared materials (got ${calls.mat})`);
  assert.ok(calls.tex >= 1, `v57 disposeTree must dispose textures (got ${calls.tex})`);
  assert.equal(calls.removed, true, "v57 disposeTree must detach root from parent");
}

// 2. Test pe-zone-kit.js disposeTree
const kitDisposeFn = extractFunction(kitSrc, "disposeTree");
const kitCtx = vm.createContext({ Set, Array, Object, TEX_SLOTS: ["map", "alphaMap", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap", "bumpMap", "aoMap", "lightMap", "specularMap", "envMap"] });
vm.runInContext(kitDisposeFn, kitCtx);
{
  const { root, calls } = makeMockTree();
  kitCtx.disposeTree(root);
  assert.equal(calls.inst, 3, `PEZoneKit disposeTree must call .dispose() on all 3 non-shared InstancedMesh nodes (got ${calls.inst})`);
  assert.equal(calls.sharedInst, 0, "PEZoneKit disposeTree must skip shared InstancedMesh nodes");
  assert.ok(calls.geo >= 3, `PEZoneKit disposeTree must dispose non-shared geometries (got ${calls.geo})`);
  assert.ok(calls.mat >= 4, `PEZoneKit disposeTree must dispose non-shared materials (got ${calls.mat})`);
  assert.ok(calls.tex >= 1, `PEZoneKit disposeTree must dispose textures (got ${calls.tex})`);
}

// 3. Verify v57.js leave() and dispose() call disposeTree(world)
assert.match(v57Src, /function leave\([\s\S]*?disposeTree\(world\)/, "v57.js leave() must call disposeTree(world)");
assert.match(v57Src, /dispose:\s*\(\)\s*=>\s*\{[\s\S]*?disposeTree\(world\)/, "v57.js PE.v57.dispose() must call disposeTree(world)");

console.log("PASS joh-149-instanced-dispose: v57.js & pe-zone-kit.js disposeTree release all non-shared InstancedMesh buffers");
