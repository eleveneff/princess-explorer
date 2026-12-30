#!/usr/bin/env node
/**
 * JOH-140 Check 9: Real traversal guard for draw/triangle estimators.
 * 1. Static scan banning literal/hard-coded draw/tri counts returned from
 *    estimator functions (e.g. `return { draws: 38, tris: 1000 }`).
 * 2. Runtime check running each estimator against a small synthetic scene
 *    and proving that adding a mesh raises the returned estimate.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const LITERAL_ESTIMATE_RE = /return\s*\{\s*draws\s*:\s*\d+\s*,\s*tris\s*:\s*\d+\s*[,}]/;

export function scanEstimatorSourceForLiterals(src, file = "estimator.js") {
  const violations = [];
  const lines = String(src || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (LITERAL_ESTIMATE_RE.test(lines[i])) {
      violations.push(`${file}:${i + 1} hard-coded draw/tri literal return: ${lines[i].trim()}`);
    }
  }
  return violations;
}

export function verifyEstimatorTraversesScene(estimatorFn, name = "estimator") {
  const makeMesh = (tris) => ({
    isMesh: true,
    visible: true,
    geometry: {
      index: { count: tris * 3 },
      attributes: { position: { count: tris * 3 } }
    },
    children: []
  });
  const sceneBase = {
    children: [makeMesh(10), makeMesh(20)],
    traverse(cb) {
      cb(this);
      for (const c of this.children) {
        cb(c);
        if (c.children) for (const gc of c.children) cb(gc);
      }
    }
  };
  const r1 = estimatorFn(sceneBase);
  sceneBase.children.push(makeMesh(50));
  const r2 = estimatorFn(sceneBase);
  const errors = [];
  if (!r1 || typeof r1.draws !== "number" || typeof r1.tris !== "number") {
    errors.push(`${name}: estimator must return { draws: number, tris: number }`);
    return { ok: false, errors };
  }
  if (r2.draws <= r1.draws) {
    errors.push(`${name}: adding a mesh did not increase draws (${r1.draws} -> ${r2.draws})`);
  }
  if (r2.tris <= r1.tris) {
    errors.push(`${name}: adding a mesh did not increase tris (${r1.tris} -> ${r2.tris})`);
  }
  return { ok: errors.length === 0, before: r1, after: r2, errors };
}

/**
 * Reference traversing estimator used by precheck self-test.
 */
export function countSceneDrawsAndTris(rootObj) {
  let draws = 0;
  let tris = 0;
  if (!rootObj || typeof rootObj.traverse !== "function") return { draws, tris };
  rootObj.traverse((obj) => {
    if (!obj || !obj.visible || !obj.isMesh || !obj.geometry) return;
    const count = obj.isInstancedMesh ? (obj.count || 0) : 1;
    if (count <= 0) return;
    draws += 1;
    const idx = obj.geometry.index;
    const pos = obj.geometry.attributes && obj.geometry.attributes.position;
    const vertCount = idx ? idx.count : (pos ? pos.count : 0);
    tris += Math.floor(vertCount / 3) * count;
  });
  return { draws, tris };
}

export function checkRegisteredEstimators({ root = DEFAULT_ROOT, declarationsPath = null } = {}) {
  const dp = declarationsPath || path.join(root, "tests/precheck-declarations.json");
  const decl = fs.existsSync(dp) ? JSON.parse(fs.readFileSync(dp, "utf8")) : {};
  const list = decl.drawTriEstimators || [];
  const errors = [];
  let scanned = 0;
  for (const rel of list) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) {
      errors.push(`Registered estimator file missing: ${rel}`);
      continue;
    }
    const src = fs.readFileSync(abs, "utf8");
    scanned++;
    errors.push(...scanEstimatorSourceForLiterals(src, rel));
  }
  return { ok: errors.length === 0, scanned, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  }

  test("1. static scan bans hard-coded { draws: N, tris: M } estimator returns", () => {
    const bad = scanEstimatorSourceForLiterals("function est() { return { draws: 38, tris: 1000 }; }", "mock-est.mjs");
    assert.equal(bad.length, 1);
    const good = scanEstimatorSourceForLiterals("function est(s) { return countSceneDrawsAndTris(s); }", "real-est.mjs");
    assert.equal(good.length, 0);
  });

  test("2. runtime traversal proof fails hard-coded estimator and passes real scene traversal", () => {
    const bad = verifyEstimatorTraversesScene(() => ({ draws: 38, tris: 1000 }), "hardcoded");
    assert.equal(bad.ok, false);
    const good = verifyEstimatorTraversesScene(countSceneDrawsAndTris, "countSceneDrawsAndTris");
    assert.equal(good.ok, true);
    assert.equal(good.after.draws - good.before.draws, 1);
    assert.equal(good.after.tris - good.before.tris, 50);
  });

  test("3. repo registered estimators pass literal-return scan", () => {
    const res = checkRegisteredEstimators({ root: DEFAULT_ROOT });
    assert.equal(res.ok, true, res.errors.join(" | "));
    console.log(`   registered estimators scanned: ${res.scanned}`);
  });

  console.log(`joh-140-estimator-traversal: ${passed}/${passed} passed`);
}
