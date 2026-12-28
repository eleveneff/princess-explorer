import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${name}`);
}

function loadWorldScale() {
  const fullPath = path.join(root, "pe-world-scale.js");
  const mod = { exports: {} };
  const sandbox = { module: mod, exports: mod.exports, Object, Math, Number, String, Error, parseFloat };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(fullPath, "utf8"), sandbox, { filename: fullPath });
  return mod.exports;
}

function extractRestoreHome(src, file) {
  const start = src.indexOf("function restoreHome()");
  assert.ok(start !== -1, `${file}: restoreHome() not found`);
  let depth = 0;
  let open = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") {
      depth++;
      open = true;
    } else if (ch === "}") {
      depth--;
      if (open && depth === 0) return src.slice(start, i + 1);
    }
  }
  assert.fail(`${file}: restoreHome() closing brace not found`);
}

function hexLuminance(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isShallowRepo() {
  const out = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: root, encoding: "utf8" }).trim();
  return out === "true";
}

function resolveDiffBase(preferredRev) {
  let hasCommit = false;
  try {
    execFileSync("git", ["cat-file", "-e", `${preferredRev}^{commit}`], { cwd: root, stdio: "ignore" });
    hasCommit = true;
  } catch (err) {
    if (isShallowRepo()) {
      return null;
    }
    const detail = err && err.message ? err.message.split("\n")[0] : String(err);
    throw new Error(`Required git base commit ${preferredRev} is unavailable in a non-shallow repository (${detail}).`);
  }
  if (hasCommit) {
    return execFileSync("git", ["merge-base", preferredRev, "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  }
  return null;
}

const indexHtml = read("index.html");
const fixesJs = read("fixes.js");
const v47Js = read("v47.js");
const v53Js = read("v53.js");
const v54Js = read("v54.js");
const v55Js = read("v55.js");
const v56Js = read("v56.js");
const v57Js = read("v57.js");
const PEWorldScale = loadWorldScale();

check("ACES exposure 1.26 and storybookDaylight lights (including fill .42 #d7e7ff) active in index.html kx", () => {
  assert.match(indexHtml, /e\.toneMapping=n\.ACESFilmicToneMapping,e\.toneMappingExposure=1\.26\b/);
  assert.doesNotMatch(indexHtml, /e\.toneMappingExposure=1\.18\b/);
  assert.match(
    indexHtml,
    /s&&\(s\.color\.set\("#f0f9ff"\),s\.groundColor\.set\("#bfe29f"\),s\.intensity=1\.32\),i\.color\.set\("#ffedd2"\),i\.intensity=2\.05;let p=new n\.DirectionalLight\("#d7e7ff",\.42\)/
  );
  assert.match(indexHtml, /M2=new _o\("#f0f9ff","#bfe29f",1\.32\)/);
  assert.match(indexHtml, /Cl=new To\("#ffedd2",2\.05\)/);

  const cfg = PEWorldScale.getConfig();
  const sd = cfg.lighting.storybookDaylight;
  assert.equal(sd.exposure, 1.26);
  assert.deepEqual(JSON.parse(JSON.stringify(sd.fill)), {
    color: "#d7e7ff",
    intensity: 0.42,
    position: { x: -30, y: 18, z: -25 },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(sd.sun)), {
    color: "#ffedd2",
    intensity: 2.05,
    position: { x: 25, y: 40, z: 18 },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(sd.hemi)), {
    color: "#f0f9ff",
    groundColor: "#bfe29f",
    intensity: 1.32,
  });
});

check("v47.js lighting traverse no longer overwrites sun/hemi to stale #ffc98a / #fff4e4 @ 1.2", () => {
  // Live values verified at v47.js:1839-1840 (#ffedd2 @ 2.05, #f0f9ff/#bfe29f @ 1.32);
  // v47.js:1842 fog #f4ead8 is overridden at runtime by v54.js:2533 (#c5e6fc).
  assert.doesNotMatch(v47Js, /o\.color\.set\("#ffc98a"\)/i);
  assert.doesNotMatch(v47Js, /o\.color\.set\("#fff4e4"\).*o\.intensity\s*=\s*1\.2\b/i);
  assert.match(
    v47Js,
    /if \(o\.isDirectionalLight && o\.intensity > 1\) \{ o\.color\.set\("#ffedd2"\); o\.intensity = 2\.05; \}/
  );
  assert.match(
    v47Js,
    /if \(o\.isHemisphereLight && o\.intensity > 1\) \{ o\.color\.set\("#f0f9ff"\); o\.groundColor\.set\("#bfe29f"\); o\.intensity = 1\.32; \}/
  );
});

check("v54.js runtime fog/sky lock boundary matches PEWorldScale BASE (#c5e6fc 72/175, bg #5aa6ea)", () => {
  // v54.js is intentionally SHA-locked; at runtime it drives overworld fog & sky every frame:
  //   v54.js:2533 fog color #c5e6fc, 2534-2535 near/far 72/175 (low) or 95/200 (high: y > 18)
  //   v54.js:2562-2563 background & clearColor #5aa6ea
  assert.match(v54Js, /PE\.scene\.fog\.color\.set\("#c5e6fc"\)/i);
  assert.match(v54Js, /PE\.scene\.fog\.near\s*=\s*high\s*\?\s*95\s*:\s*72;/);
  assert.match(v54Js, /PE\.scene\.fog\.far\s*=\s*high\s*\?\s*200\s*:\s*175;/);
  assert.match(v54Js, /new THREE\.Color\("#5aa6ea"\)/i);
  assert.match(v54Js, /PE\.renderer\.setClearColor\("#5aa6ea"\)/i);

  const cfg = PEWorldScale.getConfig();
  assert.equal(cfg.bg, "#5aa6ea");
  assert.deepEqual(JSON.parse(JSON.stringify(cfg.background)), { color: "#5aa6ea", clearColor: "#5aa6ea" });
  assert.deepEqual(JSON.parse(JSON.stringify(cfg.fog.baseInit)), { color: "#c5e6fc", near: 72, far: 175 });
  assert.deepEqual(JSON.parse(JSON.stringify(cfg.fog.overworld)), { color: "#c5e6fc", near: 72, far: 175 });
  assert.deepEqual(JSON.parse(JSON.stringify(cfg.fog.overworldHigh)), { color: "#c5e6fc", near: 95, far: 200 });
});

check("index.html initial sky dome, Rx horizon, and Vt.fog share bright #eef7ff before v54 runtime lock", () => {
  const skyMatch = indexHtml.match(/skyDome\("(#[0-9a-f]{6})","(#[0-9a-f]{6})","(#[0-9a-f]{6})",300\)/i);
  assert.ok(skyMatch, "skyDome call not found");
  const [, skyTop, skyMid, skyHorizon] = skyMatch;
  assert.equal(skyTop.toLowerCase(), "#5eb2f2");
  assert.equal(skyMid.toLowerCase(), "#b3e0fa");
  assert.equal(skyHorizon.toLowerCase(), "#eef7ff");

  const rxMatch = indexHtml.match(/horizon:f="(#[0-9a-f]{6})"/i);
  assert.ok(rxMatch, "Rx horizon default not found");
  assert.equal(rxMatch[1].toLowerCase(), skyHorizon.toLowerCase());

  const fogMatch = indexHtml.match(/Vt\.fog=new co\("(#[0-9a-f]{6})",(\d+),(\d+)\)/i);
  assert.ok(fogMatch, "Vt.fog call not found");
  assert.equal(fogMatch[1].toLowerCase(), skyHorizon.toLowerCase());
  assert.equal(Number(fogMatch[2]), 78);
  assert.equal(Number(fogMatch[3]), 225);
  assert.ok(hexLuminance(skyHorizon) > 0.94, "horizon should stay bright storybook sky-white");
  assert.match(indexHtml, /Vt\.background=new tt\("#b3e0fa"\)/);
  assert.match(indexHtml, /PE\.scene\.fog\.near = 78; PE\.scene\.fog\.far = 225;/);
});

check("fixes.js, v53.js, v55.js-v57.js exit/restoreHome paths remain clean", () => {
  assert.match(fixesJs, /PE\.scene\.background = new THREE\.Color\("#5eb2f2"\)/);
  assert.match(fixesJs, /PE\.renderer\.setClearColor\("#5eb2f2"\)/);
  assert.doesNotMatch(fixesJs, /#5aa6ea/i);
  assert.doesNotMatch(fixesJs, /#9ec8f5/i);

  assert.match(v53Js, /PE\.scene\.fog = new THREE\.Fog\("#eef7ff", 78, 225\)/);
  assert.doesNotMatch(v53Js, /#9ec8f5/i);

  for (const [name, src] of [
    ["v55.js", v55Js],
    ["v56.js", v56Js],
    ["v57.js", v57Js],
  ]) {
    const fn = extractRestoreHome(src, name);
    assert.match(fn, /new THREE\.Fog\("#eef7ff", 78, 225\)/);
    assert.match(fn, /new THREE\.Color\("#5eb2f2"\)/);
    assert.match(fn, /setClearColor\("#5eb2f2"\)/);
    assert.doesNotMatch(fn, /#9ec8f5/i);
    assert.doesNotMatch(fn, /#5aa6ea/i);
  }
});

check("zero extra draw calls introduced in tracked diff vs merge-base(dec5e62, HEAD)", () => {
  const baseRev = resolveDiffBase("dec5e62");
  if (!baseRev) {
    console.warn("SKIP: draw-call git-diff check skipped — base commit dec5e62 is absent in shallow clone.");
    return;
  }
  const diff = execFileSync(
    "git",
    ["diff", baseRev, "--", "index.html", "fixes.js", "v47.js", "v53.js", "v55.js", "v56.js", "v57.js"],
    { cwd: root, encoding: "utf8" }
  );
  const added = diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1));
  const removed = diff
    .split("\n")
    .filter((l) => l.startsWith("-") && !l.startsWith("---"))
    .map((l) => l.slice(1));
  const drawRe = /\bnew\s+(?:THREE\.|n\.)?(?:Mesh|InstancedMesh|BatchedMesh|Sprite|Points|DirectionalLight|HemisphereLight|PointLight|SpotLight)\b/g;
  const countMatches = (lines) => lines.reduce((sum, l) => sum + ((l.match(drawRe) || []).length), 0);
  const delta = countMatches(added) - countMatches(removed);
  assert.equal(delta, 0, `expected 0 net added meshes/lights vs ${baseRev}, got ${delta}`);
});

check("v54.js SHA-256 remains locked and untouched", () => {
  const expected = "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1";
  const actual = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
  assert.equal(actual, expected);
});

console.log(`ALL ${passed} PHASE 1B LIGHTING CHECKS PASSED`);
