import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const v54 = fs.readFileSync(path.join(root, "v54.js"), "utf8");
const fixes = fs.readFileSync(path.join(root, "fixes.js"), "utf8");
const chars = fs.readFileSync(path.join(root, "chars.js"), "utf8");

let passed = 0;

// Test 1: No duplicate v54-biscuit mesh spawned in v54.js
assert.ok(!v54.includes('dog.name = "v54-biscuit"'), "v54.js must not spawn duplicate static v54-biscuit");
passed++;

// Test 2: Execute splash() in a mock Three.js VM to verify pool, sand, and 3 toy balls stay intact with 0 dog meshes
{
  const fnStart = v54.indexOf("  function splash() {");
  const fnEnd = v54.indexOf("\n  const goods = [];", fnStart);
  assert.ok(fnStart > 0 && fnEnd > fnStart, "Could not locate splash() in v54.js");

  class MockNode {
    constructor(geo, mat) {
      this.name = "";
      this.geo = geo;
      this.mat = mat;
      this.children = [];
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0 };
      this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    }
    add(child) { this.children.push(child); }
  }

  const rootGroup = new MockNode();
  const ctx = vm.createContext({
    Math,
    THREE: {
      Group: class extends MockNode {},
      Mesh: class extends MockNode {},
      CircleGeometry: class { constructor(r, s) { this.kind = "circle"; this.r = r; this.s = s; } },
      RingGeometry: class { constructor(a, b, s) { this.kind = "ring"; this.a = a; this.b = b; this.s = s; } },
      SphereGeometry: class { constructor(r) { this.kind = "sphere"; this.r = r; } },
      MeshLambertMaterial: class { constructor(o) { Object.assign(this, o); } }
    },
    root: rootGroup
  });

  vm.runInContext(`${v54.slice(fnStart, fnEnd)}\nsplash();`, ctx);
  assert.equal(rootGroup.children.length, 1);
  const g = rootGroup.children[0];
  assert.equal(g.name, "v54-splash");
  assert.equal(g.position.x, 16);
  assert.equal(g.position.z, 2);
  // Expect exactly 5 children: pool + sand ring + 3 toy balls (no duplicate corgi!)
  assert.equal(g.children.length, 5, `Expected 5 children in v54-splash (pool, sand, 3 balls), got ${g.children.length}`);
  assert.ok(!g.children.some((c) => c.name === "v54-biscuit"), "v54-splash must not contain v54-biscuit");
  assert.equal(g.children[0].geo.kind, "circle");
  assert.equal(g.children[1].geo.kind, "ring");
  assert.equal(g.children.filter((c) => c.geo && c.geo.kind === "sphere").length, 3);
  passed++;
}

// Test 3: Real companion v34-biscuit follow logic in fixes.js keeps warp recovery when gd > 8
assert.ok(fixes.includes('dogRef = PE.scene.getObjectByName("v34-biscuit")'), "fixes.js must continue tracking v34-biscuit");
assert.ok(fixes.includes("else if (gd > 8) dog.position.set(goalX, dog.position.y, goalZ);"), "fixes.js must retain >8m catch-up warp");
passed++;

// Test 4: chars.js safely skips absent v54-biscuit without throwing
assert.ok(chars.includes('if (!dog || dog.userData.fxCorgi || !PE.chars.fillCorgi) return;'), "chars.js must guard missing biscuit nodes");
passed++;

console.log(`joh-sir-biscuit-stuck: ${passed}/4 passed`);
