// JOH-54: Frostmere (v55.js) stylized hero props, landmark framing, lamp anchor, and InstancedMesh dispose checks.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const v55 = read("v55.js");

// 1. Locked v54.js SHA-256
const v54Hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Hash, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1", "v54.js lock violated");

// 2. All upgraded Frostmere hero props use PE.propKit chamfered batches + #2c2219 liners
const expectedBatches = [
  "v55-thermo-frame",
  "v55-depth-frame",
  "v55-clouds-stand",
  "v55-cycle-table",
  "v55-chart-easel",
  "v55-turn-posts",
  "v55-plaque-frame",
  "v55-gate-sign-frame",
  "v55-dock",
  "v55-arch-plinths",
  "v55-cabin-shell",
  "v55-cabin-furn",
];
for (const name of expectedBatches) {
  assert.ok(v55.includes(`"${name}"`), `Missing propKit batch mesh name: ${name}`);
}

// 3. Every addLiner() call in v55.js uses a valid directional openFace and #2c2219 liner
const linerCalls = [...v55.matchAll(/addLiner\([^)]*\)/g)].map((m) => m[0]);
assert.ok(linerCalls.length >= 12, `Expected >= 12 addLiner calls in v55.js, found ${linerCalls.length}`);
for (const call of linerCalls) {
  assert.match(call, /"[+-][xyz]"/, `Invalid openFace in ${call}`);
  assert.ok(call.includes("#2c2219"), `Expected #2c2219 liner color in ${call}`);
}

// 4. plaque() backing liner opens toward -z (matching signBoard rotation.y = Math.PI)
assert.match(
  v55,
  /addLiner\(pb,[^)]*"-z"[^)]*"#2c2219"/,
  "plaque() backing liner must open toward -z so it never occludes FrontSide signBoard text"
);

// 5. crystalArch() lamp globes anchored onto posts at z = 0.15 (not detached z = 2.4)
const archSlice = v55.slice(v55.indexOf("function crystalArch()"), v55.indexOf("function skyDome("));
assert.ok(archSlice.includes("d.position.set(x, 1.9, 0.15);"), "Aurora Gate lamp globes must sit atop posts at z=0.15");
assert.ok(!archSlice.includes("d.position.set(x, 1.9, 2.4);"), "Detached floating lamp globes at z=2.4 must be removed");

// 6. JOH-149 parity: v55.js disposeTree explicitly calls InstancedMesh.dispose()
assert.match(
  v55,
  /if\s*\(o\.isInstancedMesh\s*&&\s*typeof\s*o\.dispose\s*===\s*"function"\)\s*o\.dispose\(\);/,
  "v55.js disposeTree must call o.dispose() for non-shared InstancedMesh"
);

// 7. Return spawn, WebGL2 hygiene, and preserved element names
assert.ok(v55.includes("8.08") && v55.includes("8.14"), "Return spawn [8.08, 8.14] missing in v55.js");
for (const name of ["v55-thermo-bulb", "v55-thermo-column", "v55-depth-pole", "v55-drip", "v55-return-gate", "v55-gate-ring"]) {
  assert.ok(v55.includes(`"${name}"`), `Preserved mesh name missing: ${name}`);
}
assert.ok(!/preserveDrawingBuffer\s*:\s*true/i.test(v55), "preserveDrawingBuffer:true forbidden");
assert.ok(!/webgpu/i.test(v55), "WebGPU reference forbidden in v55.js");

// 8. Z-clearance bounds (QC r2 fixes)
const plaquePostM = v55.match(/addCBox\(pb,\s*([\d.]+),\s*[\d.]+,\s*([\d.]+),\s*[\d.]+,\s*px,\s*[\d.]+,\s*([-\d.]+),\s*"#6b4632"/);
assert.ok(plaquePostM, "plaque() post addCBox not found");
const plaquePostZMin = Number(plaquePostM[3]) - Number(plaquePostM[2]) / 2;
assert.ok(plaquePostZMin >= 0.0, `plaque() post pokes through -z sign plane at z=0: z_min=${plaquePostZMin}`);

const cloudShelfM = v55.match(/addCBox\(clb,\s*[\d.]+,\s*[\d.]+,\s*([\d.]+),\s*[\d.]+,\s*0,\s*[\d.]+,\s*([-\d.]+),\s*"#c49a6a"/);
const cloudLabelM = v55.match(/face\(labels,\s*2\.15,\s*0\.38,\s*0,\s*1\.22,\s*([-\d.]+)\)/);
assert.ok(cloudShelfM && cloudLabelM, "buildClouds() shelf or label face not found");
const cloudShelfZMax = Number(cloudShelfM[2]) + Number(cloudShelfM[1]) / 2;
const cloudLabelZ = Number(cloudLabelM[1]);
assert.ok(cloudShelfZMax < cloudLabelZ, `buildClouds() shelf z_max=${cloudShelfZMax} must be < label z=${cloudLabelZ}`);

assert.ok(v55.includes("face(marks, 0.78, 1.85, 0.46, 1.05, 0.07)"), "buildDepthPole marks plane must be at z=0.07");
assert.ok(v55.includes("face(words, 1.35, 0.24, 0, 0.72, 0.29)"), "buildCycle words plane must be at z=0.29");

console.log(`PASS joh-54-frostmere-props (${expectedBatches.length} propKit batches, ${linerCalls.length} valid liners, lamp anchor z=0.15, InstancedMesh dispose, v54 locked)`);
