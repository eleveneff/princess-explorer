import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const v47 = fs.readFileSync(path.join(root, "v47.js"), "utf8");
const v54 = fs.readFileSync(path.join(root, "v54.js"), "utf8");
const v55 = fs.readFileSync(path.join(root, "v55.js"), "utf8");
const v63 = fs.readFileSync(path.join(root, "v63.js"), "utf8");

// 0. Confirm index.html runs the inlined v45 block rather than <script src="v45.js">
assert.ok(!/<script[^>]+src=["']v45\.js["']/i.test(indexHtml), "index.html must not reference unreferenced v45.js");

// Extract the live inlined v45 script block from index.html (after saveport.js, before game-kit.js)
const v45Start = indexHtml.indexOf('<script src="saveport.js"></script>');
const v45End = indexHtml.indexOf('<script src="vendor/game-kit/game-kit.js"></script>');
assert.ok(v45Start > 0 && v45End > v45Start, "Could not locate inline v45 block boundaries in index.html");
const liveV45 = indexHtml.slice(v45Start, v45End);

// 1. Verify BOTH #care-prompt.onclick and KeyE route act(nearId) through showCareResult AND preserve swans branch
assert.equal(
  (liveV45.match(/showCareResult\(nearId,\s*act\(nearId\)\)/g) || []).length,
  2,
  "Expected exactly 2 showCareResult(nearId, act(nearId)) wirings in index.html inline v45 (#care-prompt.onclick and KeyE)"
);
assert.equal(
  (liveV45.match(/nearId\s*===\s*"swans"\s*&&\s*own\("swans"\)\s*&&\s*PE\.v63\s*&&\s*PE\.v63\.swan\s*&&\s*PE\.v63\.swan\.enter\s*&&\s*PE\.v63\.swan\.enter\(\)/g) || []).length,
  2,
  "Expected inline swans -> PE.v63.swan.enter() branch preserved in BOTH #care-prompt.onclick and KeyE"
);
assert.ok(
  /c\.onclick\s*=\s*\(\)\s*=>\s*\{[\s\S]{0,240}nearId\s*===\s*"swans"[\s\S]{0,160}PE\.v63\.swan\.enter\(\)[\s\S]{0,40}else if \(nearId\)\s*\{\s*showCareResult\(nearId,\s*act\(nearId\)\);\s*\}/.test(liveV45),
  "#care-prompt.onclick must preserve swans branch before showCareResult(nearId, act(nearId))"
);
assert.ok(
  /if\s*\(nearId\s*===\s*"swans"[\s\S]{0,160}PE\.v63\.swan\.enter\(\)\)\s*\{\s*renderNear\(\);\s*return;\s*\}\s*showCareResult\(nearId,\s*act\(nearId\)\);/.test(liveV45),
  "KeyE handler must preserve swans branch before showCareResult(nearId, act(nearId))"
);

// 2. Verify iPad >= 44x44px touch targets & upper-middle card placement in index.html inline v45 CSS
assert.ok(liveV45.includes("#care-activity-card{") && liveV45.includes("top:42%;transform:translate(-50%,-50%);"), "Care card must sit cleanly centered/upper-middle");
assert.ok(liveV45.includes("#care-activity-card .care-choice-btn,#care-activity-card .care-close-btn{min-width:48px;min-height:48px;"), "Choice and close buttons must be >= 48x48 px");
assert.ok(liveV45.includes("#care-activity-toast{") && liveV45.includes("min-height:44px;min-width:44px;"), "Toast must be >= 44x44 px");

// 3. Extract act(), answerCare(), and showCareResult() helpers from index.html inline v45 into a VM harness
const startIdx = liveV45.indexOf("  let careToastTimer = 0;");
const endIdx = liveV45.indexOf("  function say(text) {");
assert.ok(startIdx > 0 && endIdx > startIdx, "Could not locate care UI helpers in index.html inline v45");
const careUiSnippet = liveV45.slice(startIdx, endIdx);

const actStart = liveV45.indexOf("  const play = { ride: null");
const actEnd = liveV45.indexOf("  function angDiff(a, b) {");
assert.ok(actStart > 0 && actEnd > actStart, "Could not locate act()/answerCare() in index.html inline v45");
const actSnippet = liveV45.slice(actStart, actEnd);

const elements = new Map();
function makeEl(tag, id = "") {
  const el = {
    tag,
    id,
    innerHTML: "",
    textContent: "",
    attrs: {},
    classes: new Set(),
    onclick: null,
    classList: {
      add(c) { el.classes.add(c); },
      remove(c) { el.classes.delete(c); },
      contains(c) { return el.classes.has(c); }
    },
    setAttribute(k, v) { el.attrs[k] = v; }
  };
  return el;
}

const defs = {
  terrace: { id: "terrace", name: "Royal Garden Terrace" },
  tea: { id: "tea", name: "Tea Party Pavilion" },
  observatory: { id: "observatory", name: "Star Observatory" },
  maze: { id: "maze", name: "Rose Maze" },
  nook: { id: "nook", name: "Secret Library Nook" },
  corgi: { id: "corgi", name: "Corgi Corner" }
};

const ctx = vm.createContext({
  console,
  setTimeout: () => 1,
  clearTimeout: () => {},
  document: {
    body: {
      appendChild(el) { if (el.id) elements.set(el.id, el); }
    },
    getElementById(id) { return elements.get(id) || null; },
    createElement(tag) { return makeEl(tag); }
  },
  PE: {
    scene: { getObjectByName: () => null },
    state: () => ({ score: 100 }),
    LOCS: { castle: { readings: [{ passage: "Once upon a royal morning, a star shone over the tower." }] } }
  },
  own: () => true,
  coins: () => 100,
  def: (id) => defs[id] || null,
  noteAnswer: () => {},
  persist: () => {}
});

vm.runInContext(`${actSnippet}\n${careUiSnippet}\nthis.__test = { act, answerCare, showCareResult, play };`, ctx);
const { act, showCareResult, play } = ctx.__test;

let passed = 0;

// Test Observatory, Terrace, and Tea Room question card -> answerCare -> explain feedback
for (const [id, expectedExplain] of [
  ["observatory", "The pattern is star, star, moon."],
  ["terrace", "3 groups of 4 is 12."],
  ["tea", "1 place out of 4 is 1/4."]
]) {
  const res = act(id);
  const shown = showCareResult(id, res);
  assert.equal(shown.ui, "question");
  const card = elements.get("care-activity-card");
  assert.ok(card.classList.contains("show"));
  assert.ok(card.innerHTML.includes(play.q.q.prompt));
  assert.ok(card.innerHTML.includes('data-care-choice="0"'));
  // Click choice 0 (correct answer)
  card.onclick({ target: { closest: () => ({ dataset: { careChoice: "0" } }) } });
  assert.ok(card.innerHTML.includes("Great job!"));
  assert.ok(card.innerHTML.includes(expectedExplain));
  assert.equal(play.q, null);
  passed++;
}

// Test Rose Maze all 3 clues + completion message
const expectedClues = [
  "Follow the pink rose.",
  "The opening faces the castle.",
  "The last rose is in the center."
];
for (let i = 0; i < 3; i++) {
  const res = act("maze");
  const shown = showCareResult("maze", res);
  assert.equal(shown.ui, "clue");
  assert.equal(res.clue, expectedClues[i]);
  const card = elements.get("care-activity-card");
  assert.ok(card.innerHTML.includes(expectedClues[i]));
  if (i === 2) {
    assert.equal(res.done, true);
    assert.ok(card.innerHTML.includes("Rose Maze Complete!"));
    assert.ok(card.innerHTML.includes("You finished the Rose Maze!"));
  } else {
    assert.equal(res.done, false);
  }
  passed++;
}

// Test Secret Library Nook silent return -> toast
{
  const res = act("nook");
  const shown = showCareResult("nook", res);
  assert.equal(shown.ui, "toast");
  const toast = elements.get("care-activity-toast");
  assert.ok(toast.classList.contains("show"));
  assert.ok(toast.textContent.includes("Secret bookcase open:"));
  assert.ok(toast.textContent.includes("Once upon a royal morning"));
  passed++;
}

// Test Corgi silent return -> toast
{
  const res = act("corgi");
  const shown = showCareResult("corgi", res);
  assert.equal(shown.ui, "toast");
  const toast = elements.get("care-activity-toast");
  assert.ok(toast.textContent.includes("Gave Biscuit a treat! (1/3)"));
  passed++;
}

// Test Frostmere boat cost clarity across v47, v54, v55, v63
assert.ok(v47.includes("60 coins total (20 lock + 40 gate)"), "v47 Frost Lock modal must state 60 total by boat");
assert.ok(v47.includes("40 coins on foot at Aurora Gate"), "v47 Frost Lock modal must state 40 on foot");
assert.equal(
  (v54.match(/Frost Lock is 20 coins \(60 coins total by boat: 20 lock \+ 40 gate; 40 coins on foot at Aurora Gate\)\./g) || []).length,
  2,
  "v54 must update both Frost Lock prompt lines"
);
assert.ok(v55.includes("Unlock Frostmere: 40 coins on foot (60 coins total by boat: 20 lock + 40 gate)"), "v55 Aurora Gate note must clarify boat vs on-foot cost");
assert.ok(v63.includes("Unlock Frostmere: 60 coins total by boat, or 40 on foot (20 lock + 40 gate). Not enough coins."), "v63 Swan Boat river-end note must lead with 60 coins total by boat, or 40 on foot");
passed++;

// Test BOTH live v63.js Frost Lock low-coin paths (E/near-lock handler ~line 87 and holdLock ~line 1673)
// AND verify Cove Lock still keeps "The lock is 20 coins."
const FROST_LOCK_MSG = "Frost Lock is 20 coins (60 coins total by boat: 20 lock + 40 gate; 40 coins on foot at Aurora Gate).";
const COVE_LOCK_MSG = "The lock is 20 coins.";
assert.equal(
  (v63.match(/if \(coins\(\) < 20\) note\(id === "frost" \? "Frost Lock is 20 coins \(60 coins total by boat: 20 lock \+ 40 gate; 40 coins on foot at Aurora Gate\)\." : "The lock is 20 coins\."\);/g) || []).length,
  2,
  "v63.js must update both Frost Lock low-coin paths (line 87 and line 1673) for frost only"
);

// Extract & execute v63.js E/near-lock handler loop (around line 87) and holdLock (around line 1673) in VM
{
  const keyMatch = v63.match(/\["frost", "cove"\]\.forEach\(\(id\) => \{[\s\S]*?\n\s*\}\);/);
  assert.ok(keyMatch, "Could not locate v63.js E/near-lock loop");
  const holdStart = v63.indexOf("  function holdLock(stop) {");
  const holdEnd = v63.indexOf("  function scoop(pose) {");
  assert.ok(holdStart > 0 && holdEnd > holdStart, "Could not locate v63.js holdLock()");
  const holdSnippet = v63.slice(holdStart, holdEnd);

  const notes = [];
  const samples = [
    { u: 0.25, x: 10, z: 20 },
    { u: 0.75, x: 50, z: 60 }
  ];
  const v63Ctx = vm.createContext({
    Math,
    river: { held: false },
    holdUntilWindow: () => {},
    ping: () => {},
    samples,
    lockIndex: (id) => (id === "frost" ? 0 : 1),
    saveBag: () => ({ frost: 0, cove: 0 }),
    boatPose: () => v63Ctx.__pose,
    coins: () => 5,
    note: (msg) => notes.push(msg),
    PE: { learn: { lock: { open: () => { throw new Error("Should not open lock with < 20 coins"); } }, ui: { open: () => false } } },
    __pose: { x: 10, z: 20 }
  });
  vm.runInContext(`${holdSnippet}\nthis.__runKeyLoop = () => { const pose = boatPose(); ${keyMatch[0]} };\nthis.__holdLock = holdLock;`, v63Ctx);

  // Path 1: E/near-lock handler at Frost Lock (x:10,z:20)
  notes.length = 0;
  v63Ctx.__pose = { x: 10, z: 20 };
  v63Ctx.__runKeyLoop();
  assert.deepEqual(notes, [FROST_LOCK_MSG], "v63.js line 87 E-key path must show Frost Lock cost breakdown");

  // Path 1: E/near-lock handler at Cove Lock (x:50,z:60)
  notes.length = 0;
  v63Ctx.__pose = { x: 50, z: 60 };
  v63Ctx.__runKeyLoop();
  assert.deepEqual(notes, [COVE_LOCK_MSG], "v63.js line 87 E-key path must keep Cove Lock wording");

  // Path 2: holdLock nearest Frost Lock (stop=0.25)
  notes.length = 0;
  v63Ctx.river.held = false;
  v63Ctx.__holdLock(0.25);
  assert.deepEqual(notes, [FROST_LOCK_MSG], "v63.js line 1673 holdLock must show Frost Lock cost breakdown");

  // Path 2: holdLock nearest Cove Lock (stop=0.75)
  notes.length = 0;
  v63Ctx.river.held = false;
  v63Ctx.__holdLock(0.75);
  assert.deepEqual(notes, [COVE_LOCK_MSG], "v63.js line 1673 holdLock must keep Cove Lock wording");

  passed++;
}

console.log(`joh-care-ui-frostmere-cost: ${passed}/10 passed`);
