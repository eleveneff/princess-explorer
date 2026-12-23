import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const html = fs.readFileSync(path.join(repoRoot, "index.html"), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${name}`);
}

// Extract Ct config directly from index.html
const ctMatch = html.match(/Ct=(\{[^}]+\})/);
assert.ok(ctMatch, "Ct config not found in index.html");
const Ct = vm.runInNewContext(`(${ctMatch[1]})`);

// Extract zx helper directly from index.html
const zxMatch = html.match(/function zx\(n,e\)\{[^}]+\}/);
assert.ok(zxMatch, "zx helper not found in index.html");

// Minimal ml(n) compatible with legacy saves missing day/stars fields
function ml(n) {
  if (!n.v4) n.v4 = {};
  if (typeof n.v4.stars !== "number") n.v4.stars = 0;
  if (typeof n.v4.starsEarned !== "number") n.v4.starsEarned = 0;
  if (!n.v4.day) n.v4.day = {};
  if (typeof n.v4.day.stars !== "number") n.v4.day.stars = 0;
  return n.v4.day;
}

const zx = vm.runInNewContext(`(${zxMatch[0]})`, { Ct, ml });

function timedStars(answered, correct) {
  return (
    (answered >= Ct.TIMED_STAR_ANS ? 1 : 0) +
    (correct >= Ct.TIMED_STAR_OK ? 1 : 0) +
    (correct >= Ct.TIMED_STAR_TOP ? 1 : 0)
  );
}

test("Ct config uses friendlier builder-star thresholds and higher daily cap", () => {
  assert.equal(Ct.STARS_DAY, 10);
  assert.equal(Ct.TIMED_STAR_ANS, 2);
  assert.equal(Ct.TIMED_STAR_OK, 3);
  assert.equal(Ct.TIMED_STAR_TOP, 5);
  assert.equal(Ct.COACH_STAR_OK, 2);
  assert.equal(Ct.VOCAB_STAR_OK, 3);
});

test("Timed Challenge awarding formula matches index.html source", () => {
  assert.match(
    html,
    /let _e=\(Re>=Ct\.TIMED_STAR_ANS\?1:0\)\+\(X>=Ct\.TIMED_STAR_OK\?1:0\)\+\(X>=Ct\.TIMED_STAR_TOP\?1:0\);/
  );
  assert.equal(timedStars(1, 1), 0);
  assert.equal(timedStars(2, 1), 1);
  assert.equal(timedStars(3, 3), 2);
  assert.equal(timedStars(5, 5), 3);
  assert.equal(timedStars(6, 6), 3);
});

test("Coach and Word Wizard award +1 builder star when meeting threshold", () => {
  assert.match(
    html,
    /g\.mode==="coach"&&\(be\.bonus=hd\(V,"coach",Ct\.COACH_DAY,Ct\.COACH_FINISH\),be\.coins\+=be\.bonus,V\.v4\.coach\.sets\+\+,X>=Ct\.COACH_STAR_OK&&\(be\.starsWanted=1,be\.stars=zx\(V,1\)\),be\.changes=/
  );
  assert.match(
    html,
    /g\.mode==="vocab"&&\(be\.learned=ae\(\),X>=Ct\.VOCAB_STAR_OK&&\(be\.starsWanted=1,be\.stars=zx\(V,1\)\)\)/
  );
});

test("Daily builder-star cap of 10 enforced cleanly by zx()", () => {
  const save = { v4: { stars: 0, starsEarned: 0, day: { stars: 0 } } };
  assert.equal(zx(save, 3), 3);
  assert.equal(zx(save, 3), 3);
  assert.equal(zx(save, 3), 3);
  assert.equal(zx(save, 3), 1); // capped at 10 total today
  assert.equal(zx(save, 1), 0);
  assert.equal(save.v4.day.stars, 10);
  assert.equal(save.v4.stars, 10);
  assert.equal(save.v4.starsEarned, 10);
});

test("Legacy save without stars/day.stars increments cleanly", () => {
  const legacy = { score: 42 };
  const awarded = zx(legacy, 2);
  assert.equal(awarded, 2);
  assert.equal(legacy.v4.stars, 2);
  assert.equal(legacy.v4.starsEarned, 2);
  assert.equal(legacy.v4.day.stars, 2);
});

test("UI helper copy reflects Coach, Word Wizard, and Timed star earning", () => {
  assert.match(html, /\\u2B50 get \$\{Ct\.TIMED_STAR_TOP\}\+ right/);
  assert.match(html, /Earn \\u\{1F31F\} in Coach, Word Wizard, or Timed Challenge/);
  assert.match(html, /data-a="\$\{V\.stars&&q\.v4\.stars\?"build":"hub"\}"/);
  assert.match(html, /builder star for Build Your World!/);
});

console.log(`ALL ${passed}/${passed} builder-star checks passed.`);
