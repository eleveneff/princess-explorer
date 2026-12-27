/**
 * JOH-84 R4 pure-Node functional tests:
 * Executes the real pe-lesson-engine.js helpers in a Node vm sandbox:
 * - Option B: route icon (boat/lantern) + halo render statically at Stop 1, no SMIL <animateMotion>
 * - Distinct route IDs across multiple lessons; mover data-route-id matches <path id>
 * - prefers-reduced-motion: reduce renders the same static Stop-1 icon
 * - colon(?:y|ies) matches "Thirteen Colonies" so it renders an interactive route map
 * - Quote-aware sentence splitter does not split on ? or ! inside quotation marks
 * - highlightSentence skips highlighting instead of defaulting to sentence 0 when no tokens match
 * - v54.js matches 1b63bbf baseline (no InstancedMesh rideCull regression)
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = fs.readFileSync(path.join(root, "pe-lesson-engine.js"), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${name}`);
}

function loadEngineHelpers(reduceMotion = false) {
  // Slice helper block out of pe-lesson-engine.js and run it in an isolated vm context
  const start = src.indexOf("    function splitSentences(text)");
  const end = src.indexOf("    function render()");
  assert.ok(start > 0 && end > start, "Could not locate pe-lesson-engine.js helper block");
  const escFn = 'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}';
  const code = `
    var prefix = "sr";
    ${escFn}
    ${src.slice(start, end)}
    ({ splitSentences, passageHtml, highlightSentence, visualHtml });
  `;
  const ctx = {
    window: {
      matchMedia: () => ({ matches: reduceMotion })
    }
  };
  return vm.runInNewContext(code, ctx);
}

const lessons = [
  { id: "tea-party", title: "Boston Tea Party", fact: "Colonists protested at Boston Harbor in 1773." },
  { id: "paul-revere", title: "Paul Revere's Ride", fact: "Lanterns warned the fort and valley bridge riders." },
  { title: "Thirteen Colonies", fact: "The Thirteen Colonies joined together along the Atlantic coast." }
];

function firstStop(html) {
  const m = html.match(/<path id="[^"]+" class="le-route-path" d="M([-\d.]+),([-\d.]+)/);
  assert.ok(m, "route path must start with M x,y");
  return { x: +m[1], y: +m[2] };
}

function assertStaticAtStop1(html, title) {
  assert.ok(html.includes('class="le-visual"'), "Expected map SVG for " + title);
  assert.ok(!html.includes("<animateMotion"), "Option B: no SMIL <animateMotion> for " + title);
  assert.ok(!html.includes("<mpath"), "Must not use <mpath> for " + title);
  const gMatch = html.match(/<g class="le-route-mover"([^>]*)>([\s\S]*?)<\/g>/);
  assert.ok(gMatch, "Missing .le-route-mover <g> for " + title);
  const kids = [...gMatch[2].matchAll(/<(circle|text)\b([^>]*)>/g)];
  assert.deepEqual(kids.map((k) => k[1]), ["circle", "text"], "Mover must contain halo <circle> then icon <text> for " + title);
  const stop = firstStop(html);
  const cx = +(/\bcx="([-\d.]+)"/.exec(kids[0][2]) || [])[1], cy = +(/\bcy="([-\d.]+)"/.exec(kids[0][2]) || [])[1];
  const tx = +(/\bx="([-\d.]+)"/.exec(kids[1][2]) || [])[1], ty = +(/\by="([-\d.]+)"/.exec(kids[1][2]) || [])[1];
  assert.equal(cx, stop.x, "Halo cx must sit on Stop 1 for " + title);
  assert.equal(cy, stop.y, "Halo cy must sit on Stop 1 for " + title);
  assert.equal(tx, stop.x, "Icon x must sit on Stop 1 for " + title);
  assert.ok(Math.abs(ty - (stop.y + 5)) < 0.01, "Icon y must sit on Stop 1 for " + title);
  assert.match(kids[0][2], /fill="#fff4c2"/, "Halo fill for " + title);
}

check("1. Route icon (boat/lantern) + halo render statically at Stop 1, with no <animateMotion>", () => {
  const h = loadEngineHelpers(false);
  for (const item of lessons) assertStaticAtStop1(h.visualHtml(item), item.title);
});

check("2. Route IDs are unique/distinct per lesson and mover data-route-id matches <path id>", () => {
  const h = loadEngineHelpers(false);
  const seen = new Set();
  for (const item of lessons) {
    const html = h.visualHtml(item);
    const routePath = html.match(/<path id="([^"]+)" class="le-route-path" d="([^"]+)"/);
    const gData = html.match(/class="le-route-mover" data-route-id="([^"]+)"/);
    assert.ok(routePath && gData, "Missing route bindings for " + item.title);
    assert.equal(gData[1], routePath[1], "Mover data-route-id must match <path id> for " + item.title);
    assert.ok(!seen.has(routePath[1]), "Duplicate routeId: " + routePath[1]);
    seen.add(routePath[1]);
  }
});

check("3. prefers-reduced-motion: reduce renders the same static Stop-1 icon (no <animateMotion>)", () => {
  for (const item of lessons) {
    const normal = loadEngineHelpers(false).visualHtml(item);
    const reduced = loadEngineHelpers(true).visualHtml(item);
    assertStaticAtStop1(reduced, item.title + " (reduced)");
    assert.equal(reduced, normal, "Reduced-motion markup must equal normal static markup for " + item.title);
  }
});

check("4. Thirteen Colonies keyword matches hasGeo and renders a route map", () => {
  const h = loadEngineHelpers(false);
  const html = h.visualHtml({ title: "Thirteen Colonies", fact: "Early self-rule grew across the Thirteen Colonies." });
  assert.ok(html.includes('class="le-visual"'), "Thirteen Colonies lesson must render a map");
  assert.ok(html.includes('id="sr-route-thirteen-colonies"'), "Title slug routeId generated when item.id is absent");
});

check("5. Quote-aware sentence splitter splits quote-ending sentences followed by a new sentence", () => {
  const h = loadEngineHelpers(false);
  const s = h.splitSentences('He asked, "Are we ready?" Then they cheered! Finally they left.');
  assert.equal(s.length, 3, `Expected 3 sentences, got ${JSON.stringify(s)}`);
  assert.equal(s[0], 'He asked, "Are we ready?"');
  assert.equal(s[1], ' Then they cheered!');
  assert.equal(s[2], ' Finally they left.');
  const mid = h.splitSentences('She asked, "Wait! Ready?" and smiled.');
  assert.equal(mid.length, 1, `Mid-sentence quote should stay intact, got ${JSON.stringify(mid)}`);
});

check("6. highlightSentence clears .le-hl and skips highlighting when no tokens match", () => {
  const h = loadEngineHelpers(false);
  const makeSent = (txt) => ({
    textContent: txt,
    classes: new Set(["le-hl"]),
    classList: {
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    }
  });
  const sents = [makeSent("First sentence about mountains."), makeSent("Second sentence about rivers.")];
  sents.forEach((s) => { s.classList._s = s.classes; });
  const card = { querySelectorAll: () => sents };
  h.highlightSentence(card, "unrelated xylophone zebra");
  assert.equal(sents[0].classes.has("le-hl"), false, "Must not falsely highlight sentence 0 on zero matches");
  assert.equal(sents[1].classes.has("le-hl"), false);

  h.highlightSentence(card, "rivers");
  assert.equal(sents[0].classes.has("le-hl"), false);
  assert.equal(sents[1].classes.has("le-hl"), true, "Should highlight matching sentence 1");
});

check("7. v54.js has zero diff vs 1b63bbf (eliminates +3 InstancedMesh rideCull regression)", () => {
  let hasBase = false;
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", "1b63bbf^{commit}"], { cwd: root, stdio: "ignore" });
    hasBase = true;
  } catch {
    hasBase = false;
  }
  if (hasBase) {
    const diff = execFileSync("git", ["diff", "1b63bbf", "--", "v54.js"], { cwd: root, encoding: "utf8" });
    assert.equal(diff.trim(), "", "v54.js should match 1b63bbf verbatim");
  } else {
    // Shallow-clone fallback: verify exact SHA-256 of 1b63bbf:v54.js
    const bytes = fs.readFileSync(path.join(root, "v54.js"));
    const sha = crypto.createHash("sha256").update(bytes).digest("hex");
    assert.equal(sha, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1", "v54.js SHA-256 must match 1b63bbf baseline");
  }
});

console.log(`joh-84-r4: ${passed}/7 passed`);
