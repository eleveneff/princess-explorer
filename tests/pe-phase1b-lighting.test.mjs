import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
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

const indexHtml = read("index.html");
const fixesJs = read("fixes.js");
const v53Js = read("v53.js");
const v55Js = read("v55.js");
const v56Js = read("v56.js");
const v57Js = read("v57.js");

check("ACES exposure lifted to 1.26 with storybookDaylight lights in index.html kx", () => {
  assert.match(indexHtml, /e\.toneMapping=n\.ACESFilmicToneMapping,e\.toneMappingExposure=1\.26\b/);
  assert.doesNotMatch(indexHtml, /e\.toneMappingExposure=1\.18\b/);
  assert.match(
    indexHtml,
    /s&&\(s\.color\.set\("#f0f9ff"\),s\.groundColor\.set\("#bfe29f"\),s\.intensity=1\.32\),i\.color\.set\("#ffedd2"\),i\.intensity=2\.05;let p=new n\.DirectionalLight\("#d7e7ff",\.42\)/
  );
  assert.match(indexHtml, /M2=new _o\("#f0f9ff","#bfe29f",1\.32\)/);
  assert.match(indexHtml, /Cl=new To\("#ffedd2",2\.05\)/);
});

check("sky dome, Rx horizon, and initial fog share #eef7ff horizon hex (zero grey drift)", () => {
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

  assert.match(indexHtml, /Vt\.background=new tt\("#b3e0fa"\)/i);
  assert.match(indexHtml, /PE\.scene\.fog\.near = 78; PE\.scene\.fog\.far = 225;/);
  assert.ok(hexLuminance(skyHorizon) > 0.94, "horizon should stay bright storybook sky-white");
});

check("fixes.js bootOutdoors restores bright #5eb2f2 home sky without old #5aa6ea", () => {
  assert.match(fixesJs, /PE\.scene\.background = new THREE\.Color\("#5eb2f2"\)/);
  assert.match(fixesJs, /PE\.renderer\.setClearColor\("#5eb2f2"\)/);
  assert.doesNotMatch(fixesJs, /#5aa6ea/i);
  assert.doesNotMatch(fixesJs, /#9ec8f5/i);
});

check("v53.js balcony exit fallback restores bright #eef7ff fog without old #9ec8f5", () => {
  assert.match(v53Js, /PE\.scene\.fog = new THREE\.Fog\("#eef7ff", 78, 225\)/);
  assert.doesNotMatch(v53Js, /#9ec8f5/i);
});

for (const [name, src] of [
  ["v55.js", v55Js],
  ["v56.js", v56Js],
  ["v57.js", v57Js],
]) {
  check(`${name} restoreHome() restores #eef7ff fog and #5eb2f2 sky without old hex leaks`, () => {
    const fn = extractRestoreHome(src, name);
    assert.match(fn, /new THREE\.Fog\("#eef7ff", 78, 225\)/);
    assert.match(fn, /new THREE\.Color\("#5eb2f2"\)/);
    assert.match(fn, /setClearColor\("#5eb2f2"\)/);
    assert.doesNotMatch(fn, /#9ec8f5/i);
    assert.doesNotMatch(fn, /#5aa6ea/i);
  });
}

check("zero extra draw calls introduced across tracked diff vs dec5e62", () => {
  const diff = execFileSync(
    "git",
    ["diff", "dec5e62", "--", "index.html", "fixes.js", "v53.js", "v55.js", "v56.js", "v57.js"],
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
  assert.equal(delta, 0, `expected 0 net added meshes/lights, got ${delta}`);
});

check("v54.js SHA-256 remains locked and untouched", () => {
  const expected = "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1";
  const actual = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
  assert.equal(actual, expected);
});

console.log(`ALL ${passed} PHASE 1B LIGHTING CHECKS PASSED`);
