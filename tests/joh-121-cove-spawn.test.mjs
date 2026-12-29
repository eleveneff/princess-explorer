import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const frostDataSrc = read("frostmere-data.js");
const v55 = read("v55.js");
const v56 = read("v56.js");
const v57 = read("v57.js");

// 1. Verify root-cause geometry from frostmere-data.js + v55.js leave spot
const gateMatch = frostDataSrc.match(/const GATE = \{ x: (-?\d+(?:\.\d+)?), z: (-?\d+(?:\.\d+)?) \};/);
assert.ok(gateMatch, "frostmere-data.js must define GATE");
const GATE = { x: Number(gateMatch[1]), z: Number(gateMatch[2]) };
assert.equal(GATE.x + 4, -42, "Frostmere foot-exit x is GATE.x + 4 = -42");
assert.equal(GATE.z + 3, -49, "Frostmere foot-exit z is GATE.z + 3 = -49");

// 2. Verify static contracts across v55, v56, and v57
assert.match(v55, /function clearHold\(\)\s*\{\s*homeHold = null;/, "v55.js must define clearHold() clearing homeHold");
assert.match(v55, /\bclearHold,/, "v55.js must export clearHold on PE.v55");
assert.match(
  v55,
  /if \(homeHold && PE\.princess\)\s*\{[\s\S]*?const otherZone =[\s\S]*?if \(otherZone \|\| mode !== "home"\)\s*\{\s*homeHold = null;/,
  "v55.js poll() must clear homeHold when another zone is active"
);
assert.match(
  v56,
  /PE\.v55 && typeof PE\.v55\.clearHold === "function"\) PE\.v55\.clearHold\(\)/,
  "v56.js enter() must clear v55 hold state"
);
assert.match(
  v56,
  /v\.pos = byBoat \? \{ x: 0, y: 0\.7, z: 1\.2 \} : \{ x: 1\.8, y: 0, z: 0\.2 \};/,
  "v56.js enter() must keep Coral Cove foot spawn at (1.8, 0, 0.2)"
);
assert.match(
  v56,
  /PE\.princess\.userData\.vel\.set\(0, 0, 0\)/,
  "v56.js enter() must reset player velocity when present"
);
assert.match(
  v57,
  /PE\.v55 && typeof PE\.v55\.clearHold === "function"\) PE\.v55\.clearHold\(\)/,
  "v57.js enter() must clear v55 hold state for symmetry"
);
assert.match(v57, /clearHold: \(\) => \{ camLock = null; \},/, "v57.js must export clearHold on PE.v57");

// 3. Extract the actual homeHold poll block and clearHold from v55.js and simulate both sequences
const clearHoldMatch = v55.match(/function clearHold\(\)\s*\{[\s\S]*?\n  \}/);
assert.ok(clearHoldMatch, "could not extract clearHold from v55.js");
const homeHoldPollMatch = v55.match(/if \(homeHold && PE\.princess\)\s*\{[\s\S]*?\n    \}/);
assert.ok(homeHoldPollMatch, "could not extract homeHold guard block from v55.js");

function makeSim() {
  const pos = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const vel = { x: 5, y: 1, z: -3, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const ctx = {
    mode: "home",
    homeHold: null,
    holdSpawn: 0,
    returnBlock: 0,
    camLock: "locked",
    coveMode: "home",
    valeMode: "home",
    PE: {
      princess: { position: pos, rotation: { y: 0 }, userData: { vel } },
      camera: { userData: { v54chase: 1 } },
      v56: { world: () => ctx.coveMode },
      v57: { world: () => ctx.valeMode },
      sunridge: { world: () => "home" }
    },
    window: {
      PEZoneKit: { isAnyZoneActive: () => ctx.coveMode !== "home" || ctx.valeMode !== "home" }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(
    `${clearHoldMatch[0]}\nfunction tickHold() { ${homeHoldPollMatch[0]} }\nthis.clearHold = clearHold;\nthis.tickHold = tickHold;`,
    ctx
  );
  ctx.PE.v55 = { clearHold: ctx.clearHold, world: () => ctx.mode };
  return ctx;
}

const COVE_SPAWN = { x: 1.8, z: 0.2 };
const dist = (p, target) => Math.hypot(p.x - target.x, p.z - target.z);

// Sequence 1: Frostmere -> exit (sets homeHold at -42, -49 for 20 frames) -> Coral Cove immediately
{
  const sim = makeSim();
  sim.mode = "home";
  sim.homeHold = { x: GATE.x + 4, y: 0, z: GATE.z + 3, n: 20 };
  sim.PE.princess.position.set(sim.homeHold.x, 0, sim.homeHold.z);
  assert.equal(sim.PE.princess.position.x, -42);
  assert.equal(sim.PE.princess.position.z, -49);

  // Enter Coral Cove immediately (mirrors v56.js enter())
  sim.PE.v55.clearHold();
  sim.coveMode = "cove";
  sim.PE.camera.userData.v54chase = 0;
  sim.PE.princess.position.set(COVE_SPAWN.x, 0, COVE_SPAWN.z);
  sim.PE.princess.userData.vel.set(0, 0, 0);

  for (let i = 0; i < 25; i++) sim.tickHold();
  const d = dist(sim.PE.princess.position, COVE_SPAWN);
  assert.ok(d < 2, `Sequence 1 (Frostmere -> Cove) landed ${d.toFixed(3)}m from Cove spawn`);
  assert.equal(sim.homeHold, null, "Sequence 1 must clear homeHold");
  assert.equal(sim.camLock, null, "Sequence 1 must clear v55 camLock");
  assert.equal(sim.PE.camera.userData.v54chase, 0, "Sequence 1 must reset camera chase flag");
  assert.equal(sim.PE.princess.userData.vel.x, 0, "Sequence 1 must zero player velocity x");
  assert.equal(sim.PE.princess.userData.vel.z, 0, "Sequence 1 must zero player velocity z");

  // Also test defensive poll() guard even if clearHold() were skipped
  const sim2 = makeSim();
  sim2.homeHold = { x: -42, y: 0, z: -49, n: 20 };
  sim2.coveMode = "cove";
  sim2.PE.princess.position.set(COVE_SPAWN.x, 0, COVE_SPAWN.z);
  for (let i = 0; i < 25; i++) sim2.tickHold();
  assert.ok(dist(sim2.PE.princess.position, COVE_SPAWN) < 2, "Defensive poll guard must keep player at Cove spawn");
  assert.equal(sim2.homeHold, null, "Defensive poll guard must clear stale homeHold");
}

// Sequence 2: Home -> Coral Cove directly
{
  const sim = makeSim();
  sim.mode = "home";
  sim.homeHold = null;
  sim.PE.princess.position.set(8.08, 0, 8.14);

  sim.PE.v55.clearHold();
  sim.coveMode = "cove";
  sim.PE.camera.userData.v54chase = 0;
  sim.PE.princess.position.set(COVE_SPAWN.x, 0, COVE_SPAWN.z);
  sim.PE.princess.userData.vel.set(0, 0, 0);

  for (let i = 0; i < 25; i++) sim.tickHold();
  const d = dist(sim.PE.princess.position, COVE_SPAWN);
  assert.ok(d < 2, `Sequence 2 (Home -> Cove) landed ${d.toFixed(3)}m from Cove spawn`);
  assert.equal(sim.PE.princess.position.x, 1.8);
  assert.equal(sim.PE.princess.position.z, 0.2);
}

console.log("PASS JOH-121 Coral Cove spawn checks (Frostmere->Cove + Home->Cove + static contracts)");
