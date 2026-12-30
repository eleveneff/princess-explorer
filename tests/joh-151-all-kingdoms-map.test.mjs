import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// 1. v54.js SHA-256 lock
const v54Hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1", "v54.js hash must remain locked");

// 2. Load pe-zone-kit.js in a minimal VM sandbox to exercise PEZoneKit.maps directly
const kitSrc = read("pe-zone-kit.js");
let spent = 0;
let teleported = 0;
const mockPE = {
  princess: { position: { x: 10, z: -6 }, rotation: { y: Math.PI / 2 } },
  v55: {
    world: () => "home",
    price: () => 40,
    unlocked: () => false,
    quest: () => ({ read: 1, thermo: 0 }),
    chain: () => ["read", "thermo", "clouds", "cycle", "chart", "depth"],
    proofs: () => [{ id: "thermo", name: "Thermometer", x: 12, z: -16 }, { id: "clouds", name: "Clouds", x: -12, z: -10 }]
  },
  v56: {
    world: () => "home",
    price: () => 40,
    unlocked: () => true,
    quest: () => ({ chart: 1, measure: 0 })
  },
  v57: {
    world: () => "home",
    price: () => 40,
    unlocked: () => false,
    quest: () => ({ read: 1, bees: 1, cycle: 0 }),
    chain: () => ["read", "bees", "cycle", "orchard", "chain", "burrow"]
  },
  sunridge: {
    world: () => "home",
    price: () => 40,
    unlocked: () => false,
    bag: () => ({ reads: { colonies: 1, daily: 0 } }),
    stops: () => [
      { id: "colonies", title: "The Thirteen Colonies & the Flag", x: 0, z: -0.6 },
      { id: "daily", title: "Daily Life in Colonial Town", x: -10.5, z: 6.2 }
    ]
  },
  wallet: { spend: () => { spent++; return false; } },
  teleport: () => { teleported++; }
};

const sandbox = {
  window: {
    PrincessExplorer: mockPE,
    matchMedia: () => ({ matches: false })
  },
  document: {
    body: { classList: { contains: () => false } },
    head: { appendChild: () => {} },
    getElementById: () => null,
    createElement: () => ({})
  },
  setTimeout,
  clearTimeout,
  Math,
  console
};
vm.runInNewContext(kitSrc, sandbox, { filename: "pe-zone-kit.js" });

const maps = sandbox.window.PEZoneKit.maps;
assert.ok(maps, "PEZoneKit.maps must exist");

// 3. Exactly 6 tabs in required order
assert.deepEqual(
  Array.from(maps.TABS, (t) => t.label),
  ["Home", "Frostmere", "Coral Cove", "Blossomvale", "Sunridge", "Kingdoms"]
);

// 4. Projection accuracy & bounds for all 5 kingdoms.
// Terrain plates are baked at 324×204 inner pixels; projection must keep that aspect
// so drawImage cannot stretch the bitmap onto the 5:3 canvas.
assert.equal(typeof maps.plateRect, "function", "maps.plateRect must expose the letterboxed terrain rect");
const plate = maps.plateRect();
assert.ok(Math.abs((plate.w / plate.h) - (324 / 204)) < 0.01, "plateRect must preserve baked 324×204 aspect");
for (const id of ["home", "frostmere", "cove", "blossomvale", "sunridge"]) {
  const b = maps.LANDS[id];
  assert.ok(b, "LANDS missing " + id);
  const tl = maps.project(id, b.minX, b.minZ);
  const br = maps.project(id, b.maxX, b.maxZ);
  assert.ok(Math.abs(tl[0] - plate.x) < 0.01 && Math.abs(tl[1] - plate.y) < 0.01, id + " top-left mismatch");
  assert.ok(Math.abs(br[0] - (plate.x + plate.w)) < 0.01 && Math.abs(br[1] - (plate.y + plate.h)) < 0.01, id + " bottom-right mismatch");
}

// 5. Facing vector convention matches index.html atan2(dx, dz)
const f0 = maps.facingVector(0);
assert.ok(Math.abs(f0[0] - 0) < 1e-9 && Math.abs(f0[1] - 1) < 1e-9, "rotY=0 should face +Z");
const f90 = maps.facingVector(Math.PI / 2);
assert.ok(Math.abs(f90[0] - 1) < 1e-9 && Math.abs(f90[1] - 0) < 1e-9, "rotY=PI/2 should face +X");
const fNeg = maps.facingVector(Math.PI);
assert.ok(Math.abs(fNeg[0] - 0) < 1e-9 && Math.abs(fNeg[1] + 1) < 1e-9, "rotY=PI should face -Z");

// 6. Visited/unvisited checkmarks & next objective across all playable kingdoms
const frostData = maps.getSpots("frostmere");
assert.equal(frostData.spots.find((s) => s.id === "read").done, true);
assert.equal(frostData.spots.find((s) => s.id === "thermo").done, false);
assert.equal(frostData.next.id, "thermo");

const coveData = maps.getSpots("cove");
assert.equal(coveData.spots.find((s) => s.id === "chart").done, true);
assert.equal(coveData.spots.find((s) => s.id === "measure").done, false);
assert.equal(coveData.next.id, "measure");
assert.ok(coveData.spots.find((s) => s.id === "compass"), "Coral Cove map must include the compass station");

mockPE.v56.quest = () => ({ chart: 1, measure: 1, tide: 1, shell: 1, compass: 0 });
const coveCompassNext = maps.getSpots("cove");
assert.equal(coveCompassNext.next.id, "compass", "Cove heading must follow the live compass waypoint");

const valeData = maps.getSpots("blossomvale");
assert.equal(valeData.spots.find((s) => s.id === "read").done, true);
assert.equal(valeData.spots.find((s) => s.id === "bees").done, true);
assert.equal(valeData.spots.find((s) => s.id === "cycle").done, false);
assert.equal(valeData.next.id, "cycle");

const srData = maps.getSpots("sunridge");
assert.equal(srData.spots.find((s) => s.id === "colonies").done, true);
assert.equal(srData.spots.find((s) => s.id === "daily").done, false);
assert.equal(srData.next.id, "daily");

// 7. Label collision avoidance keeps labels inside frame without overlapping when pins cluster
const clustered = [
  { label: "Stop A", px: 300, py: 200 },
  { label: "Stop B", px: 304, py: 202 },
  { label: "Stop C", px: 310, py: 198 }
];
const layout = maps.placeLabels(clustered, maps.CANVAS_W, maps.CANVAS_H, maps.PAD);
assert.equal(layout.length, 3);
for (let i = 0; i < layout.length; i++) {
  const r = layout[i].rect;
  assert.ok(r.x >= maps.PAD && r.x + r.w <= maps.CANVAS_W - maps.PAD, "label x inside frame");
  assert.ok(r.y >= maps.PAD && r.y + r.h <= maps.CANVAS_H - maps.PAD, "label y inside frame");
  for (let j = i + 1; j < layout.length; j++) {
    const b = layout[j].rect;
    const ox = Math.max(0, Math.min(r.x + r.w, b.x + b.w) - Math.max(r.x, b.x));
    const oy = Math.max(0, Math.min(r.y + r.h, b.y + b.h) - Math.max(r.y, b.y));
    assert.equal(ox * oy, 0, "clustered labels must not overlap");
  }
}

// 8. Kingdoms cost info reads live APIs with zero spend/teleport
assert.deepEqual({ ...maps.kingdomCostInfo("frostmere") }, { name: "Frostmere", tab: "frost", playable: true, unlocked: false, price: 40 });
assert.deepEqual({ ...maps.kingdomCostInfo("cove") }, { name: "Coral Cove", tab: "cove", playable: true, unlocked: true, price: 40 });
assert.deepEqual({ ...maps.kingdomCostInfo("sunridge") }, { name: "Sunridge", tab: "sunridge", playable: true, unlocked: false, price: 40 });
assert.equal(spent, 0, "must never spend coins");
assert.equal(teleported, 0, "must never teleport");

// 9. Source checks: shared CSS, reduced motion, no static "You" in v56, no hardcoded White Channel heading
assert.match(kitSrc, /min-width:48px;min-height:48px/, "tap targets must be >= 48x48");
assert.match(kitSrc, /console\.warn\(/, "bake() catch must warn instead of failing silently");
assert.match(kitSrc, /\.pe-map-legend\{[^"]*font:700 14px/, "legend labels must be at least 14px");
assert.match(kitSrc, /\.pe-map-compass\{[^"]*font:700 14px/, "footer heading must be at least 14px");
assert.match(kitSrc, /prefers-reduced-motion:reduce/, "open animation must respect prefers-reduced-motion");
assert.match(kitSrc, /pe-map-pop 165ms/, "open animation must be ~150-180ms");
assert.doesNotMatch(kitSrc, /Heading: White Channel/, "must not hardcode White Channel footer");
assert.doesNotMatch(kitSrc, /preserveDrawingBuffer/, "must not touch preserveDrawingBuffer");
assert.match(read("v55.js"), /PEZoneKit\.maps\.render/, "v55.js must delegate to shared map kit");
assert.match(read("v56.js"), /PEZoneKit\.maps\.render/, "v56.js must delegate to shared map kit");
assert.match(read("v57.js"), /PEZoneKit\.maps\.render/, "v57.js must delegate to shared map kit");
assert.doesNotMatch(read("v56.js"), /fillText\("You", 455, 310\)/, "v56.js static You text must be removed");
assert.match(read("fixes.js"), /sunridge:\s*\{/, "fixes.js LANDS must include sunridge");
assert.match(read("sunridge.js"), /map:\s*function/, "sunridge.js must expose map()");

// 10. You label is placed with the same collision avoidance as station labels
const youLayout = maps.placeLabels(
  [
    { label: "Castle", px: 330, py: 210 },
    { label: "Swan dock", px: 330, py: 248 },
    { label: "You", px: 330, py: 248 }
  ],
  maps.CANVAS_W,
  maps.CANVAS_H,
  maps.PAD
);
for (let i = 0; i < youLayout.length; i++) {
  for (let j = i + 1; j < youLayout.length; j++) {
    const a = youLayout[i].rect;
    const b = youLayout[j].rect;
    const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    assert.equal(ox * oy, 0, "You label must not overlap nearby station labels");
  }
}

// 11. Home learning stations come from the live zones and existing badges
mockPE.zones = {
  fencing: { spot: { x: -20.35, z: -11.75 } },
  tennis: { spot: { x: 0, z: -23.5 } },
  dojo: { spot: { x: 20.35, z: -11.75 } },
  garden: { spot: { x: 20.35, z: 11.75 } },
  art: { spot: { x: 0, z: 23.5 } },
  meadow: { spot: { x: -20.35, z: 11.75 } }
};
mockPE.state = () => ({ badges: { fencing: true } });
const homeStations = maps.getSpots("home").spots.filter((s) => s.kind === "station");
assert.equal(homeStations.length, 6);
for (const [id, zone] of Object.entries(mockPE.zones)) {
  const station = homeStations.find((s) => s.id === "home-" + id);
  assert.ok(station, "Home map must include " + id);
  assert.equal(station.x, zone.spot.x);
  assert.equal(station.z, zone.spot.z);
  assert.equal(station.done, id === "fencing");
}
delete mockPE.zones;
delete mockPE.state;
assert.equal(maps.getSpots("home").spots.length, 6, "Home landmarks remain when zone data is unavailable");

console.log("PASS joh-151-all-kingdoms-map (6 tabs, projection, facing, visited checkmarks, collision avoidance, preview-only, v54 lock)");
