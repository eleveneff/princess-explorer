#!/usr/bin/env node
/**
 * JOH-140 Check 8: Partial-cylinder radius & per-triangle winding verifier.
 * - Preserves horizontal winding verification.
 * - For registered curved stands/rings (`curvedStands` in tests/precheck-declarations.json):
 *   asserts every outer vertex satisfies `r >= rInner - 0.1` (catching capped partial cylinders).
 * - For registered custom FrontSide meshes (`customFrontSideMeshes`):
 *   asserts `(b - a) x (c - a) . n > 0` for every triangle (both indexed & non-indexed),
 *   preserving `DoubleSide` exemptions.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(u, v) { return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }
function dot(u, v) { return u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; }

/**
 * Verify all vertices of a curved stand/ring satisfy r >= rInner - tol (default 0.1).
 */
export function checkCurvedStandRadius({ name = "stand", vertices, rInner, tol = 0.1, axis = "xz" }) {
  const violations = [];
  for (let i = 0; i + 2 < vertices.length; i += 3) {
    const x = vertices[i];
    const y = vertices[i + 1];
    const z = vertices[i + 2];
    const r = axis === "xy" ? Math.hypot(x, y) : Math.hypot(x, z);
    if (r < rInner - tol) {
      violations.push(`${name} vertex #${i / 3} r=${r.toFixed(3)} < rInner(${rInner}) - ${tol}`);
      if (violations.length >= 10) break;
    }
  }
  return { ok: violations.length === 0, violations };
}

/**
 * Check per-triangle winding against vertex normals for indexed or non-indexed meshes:
 *   ((b - a) x (c - a)) . n > 0
 * DoubleSide materials (side === 2 or "DoubleSide") are exempt.
 */
export function checkMeshTriangleWinding({ name = "mesh", positions, normals, index = null, side = 0 }) {
  if (side === 2 || side === "DoubleSide") {
    return { ok: true, exempt: true, checked: 0, violations: [] };
  }
  if (!positions || !normals || positions.length !== normals.length) {
    return { ok: false, exempt: false, checked: 0, violations: [`${name}: missing or mismatched positions/normals`] };
  }
  const getV = (idx) => [positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2]];
  const getN = (idx) => [normals[idx * 3], normals[idx * 3 + 1], normals[idx * 3 + 2]];
  const count = index ? index.length : Math.floor(positions.length / 3);
  const violations = [];
  let checked = 0;

  for (let t = 0; t + 2 < count; t += 3) {
    const ia = index ? index[t] : t;
    const ib = index ? index[t + 1] : t + 1;
    const ic = index ? index[t + 2] : t + 2;
    const a = getV(ia), b = getV(ib), c = getV(ic);
    const fn = cross(sub(b, a), sub(c, a));
    const na = getN(ia), nb = getN(ib), nc = getN(ic);
    const avgN = [(na[0] + nb[0] + nc[0]) / 3, (na[1] + nb[1] + nc[1]) / 3, (na[2] + nb[2] + nc[2]) / 3];
    const align = dot(fn, avgN);
    checked++;
    if (align <= 0) {
      violations.push(`${name} tri #${t / 3} (${ia},${ib},${ic}) reversed winding: ((b-a)x(c-a)).n=${align.toFixed(6)}`);
      if (violations.length >= 10) break;
    }
  }
  return { ok: violations.length === 0, exempt: false, checked, violations };
}

export function checkRegisteredGeometryDeclarations({ root = DEFAULT_ROOT, declarationsPath = null } = {}) {
  const dp = declarationsPath || path.join(root, "tests/precheck-declarations.json");
  const decl = fs.existsSync(dp) ? JSON.parse(fs.readFileSync(dp, "utf8")) : {};
  const stands = decl.curvedStands || [];
  const meshes = decl.customFrontSideMeshes || [];
  const errors = [];
  for (const s of stands) {
    if (!Array.isArray(s.vertices) || typeof s.rInner !== "number") {
      errors.push(`curvedStands entry "${s.name || "unnamed"}" missing vertices or rInner`);
      continue;
    }
    const r = checkCurvedStandRadius(s);
    if (!r.ok) errors.push(...r.violations);
  }
  for (const m of meshes) {
    const r = checkMeshTriangleWinding(m);
    if (!r.ok) errors.push(...r.violations);
  }
  return { ok: errors.length === 0, standsChecked: stands.length, meshesChecked: meshes.length, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  }

  test("1. curved stand radius check catches capped partial cylinder inside rInner - 0.1", () => {
    const validRing = [10, 0, 0, 0, 0, 10, -10, 0, 0, 0, 0, -10];
    assert.equal(checkCurvedStandRadius({ name: "ring", vertices: validRing, rInner: 10 }).ok, true);

    const cappedCyl = [10, 0, 0, 0, 0, 0 /* center cap vertex */, 0, 0, 10];
    const bad = checkCurvedStandRadius({ name: "capped", vertices: cappedCyl, rInner: 10 });
    assert.equal(bad.ok, false);
    assert.match(bad.violations[0], /r=0\.000/);
  });

  test("2. per-triangle winding catches 1 reversed vertical triangle (indexed & non-indexed) and exempts DoubleSide", () => {
    // Non-indexed outward vertical quad facing +Z (2 triangles)
    const posOk = [
      0, 0, 0,  1, 0, 0,  1, 1, 0,
      0, 0, 0,  1, 1, 0,  0, 1, 0
    ];
    const normZ = [
      0, 0, 1,  0, 0, 1,  0, 0, 1,
      0, 0, 1,  0, 0, 1,  0, 0, 1
    ];
    assert.equal(checkMeshTriangleWinding({ name: "quad-ok", positions: posOk, normals: normZ }).ok, true);

    // Reverse 2nd triangle only
    const posBad = [
      0, 0, 0,  1, 0, 0,  1, 1, 0,
      0, 0, 0,  0, 1, 0,  1, 1, 0
    ];
    const resNonIdx = checkMeshTriangleWinding({ name: "quad-bad", positions: posBad, normals: normZ });
    assert.equal(resNonIdx.ok, false);
    assert.equal(resNonIdx.violations.length, 1);

    // Indexed version with 1 reversed triangle
    const vPos = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
    const vNorm = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    assert.equal(checkMeshTriangleWinding({ name: "idx-ok", positions: vPos, normals: vNorm, index: [0, 1, 2, 0, 2, 3] }).ok, true);
    assert.equal(checkMeshTriangleWinding({ name: "idx-bad", positions: vPos, normals: vNorm, index: [0, 1, 2, 0, 3, 2] }).ok, false);

    // DoubleSide exempt
    const exempt = checkMeshTriangleWinding({ name: "idx-ds", positions: vPos, normals: vNorm, index: [0, 1, 2, 0, 3, 2], side: 2 });
    assert.equal(exempt.ok, true);
    assert.equal(exempt.exempt, true);
  });

  test("3. repo registered curved stands and custom FrontSide meshes pass", () => {
    const res = checkRegisteredGeometryDeclarations({ root: DEFAULT_ROOT });
    assert.equal(res.ok, true, res.errors.join(" | "));
    console.log(`   curvedStands: ${res.standsChecked}, customFrontSideMeshes: ${res.meshesChecked}`);
  });

  console.log(`joh-140-mesh-winding: ${passed}/${passed} passed`);
}
