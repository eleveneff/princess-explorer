import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const v47Path = path.resolve(__dirname, "..", "v47.js");
const v47Src = fs.readFileSync(v47Path, "utf8");

function loadAdaptive(initialV47State) {
  const bankStart = v47Src.indexOf("  function item(");
  const bankEnd = v47Src.indexOf("  let clockMs = 0;");
  assert.ok(bankStart > 0 && bankEnd > bankStart, "Could not locate BANK section in v47.js");

  const logicStart = v47Src.indexOf("  function coins()");
  const logicEnd = v47Src.indexOf("  function quiet()");
  assert.ok(logicStart > 0 && logicEnd > logicStart, "Could not locate adaptive logic section in v47.js");

  const state = initialV47State ? { score: 100, v47: initialV47State } : { score: 100 };
  let saves = 0;

  const ctx = vm.createContext({
    console,
    Date,
    Math,
    Set,
    Array,
    Object,
    String,
    Number,
    location: { search: "" },
    window: { __PE_QUIET: true },
    PE: {
      state: () => state,
      save: () => { saves += 1; },
      renderHUD: () => {}
    },
    clockDate: "2026-12-23",
    clockMs: 0,
    pending: []
  });

  vm.runInContext(
    `${v47Src.slice(bankStart, bankEnd)}\n${v47Src.slice(logicStart, logicEnd)}\nthis.__api = { BANK, bag, skillRow, qStatRow, record, adaptiveLevel, pick };`,
    ctx
  );
  return { ...ctx.__api, state, getSaves: () => saves };
}

let passed = 0;

// Test 1: Fresh save starts on starter/tier-1 ("confidence") questions
{
  const h = loadAdaptive();
  const q1 = h.pick("area", "confidence", new Set());
  assert.equal(q1.level, "confidence", "Fresh save must start on confidence tier");
  const q2 = h.pick("reading", "confidence", new Set());
  assert.equal(q2.level, "confidence", "Fresh save reading must start on confidence tier");
  assert.ok(h.BANK.filter((q) => q.skill === "reading" && q.level === "stretch").length >= 3, "Reading bank must have >=3 stretch variants");
  assert.ok(h.BANK.filter((q) => q.skill === "area" && q.level === "stretch").length >= 4, "Area bank must have >=4 stretch variants");
  passed++;
}

// Test 2: No immediate back-to-back duplicate repeats across consecutive picks
{
  const h = loadAdaptive();
  let prev = "";
  for (let i = 0; i < 6; i++) {
    const q = h.pick("area", "confidence", new Set());
    assert.notEqual(q.prompt, prev, `Back-to-back duplicate at pick ${i}: ${q.prompt}`);
    prev = q.prompt;
  }
  passed++;
}

// Test 3: Demonstrated proficiency promotes selection to harder tiers while spacing in mastered review
{
  const h = loadAdaptive();
  // Build mastery=2 on "area" with 5 correct answers on first try
  for (let i = 0; i < 5; i++) {
    const q = h.pick("area", "confidence", new Set());
    h.record("area", true, q.prompt);
  }
  const row = h.skillRow("area");
  assert.equal(row.mastery, 2, "5 correct answers in a row should reach mastery=2");

  const levels = [];
  for (let i = 0; i < 6; i++) {
    const q = h.pick("area", "confidence", new Set());
    levels.push(q.level);
  }
  assert.ok(levels.includes("stretch"), "Mastered skill must promote to stretch tier");
  assert.ok(levels.includes("level"), "Mastered skill should include level tier");
  assert.ok(levels.includes("confidence"), "Mastered skill must still space in occasional confidence review");
  passed++;
}

// Test 4: Missing questions gently eases difficulty back down
{
  const h = loadAdaptive();
  // First reach mastery=2
  for (let i = 0; i < 5; i++) {
    h.record("money", true, `seed-${i}`);
  }
  assert.equal(h.skillRow("money").mastery, 2);

  // Two misses step mastery down gently from 2 -> 1 and pick eases down
  h.record("money", false, "miss-1");
  h.record("money", false, "miss-2");
  assert.equal(h.skillRow("money").mastery, 1, "Two consecutive misses should gently ease mastery down by 1");
  const easedFromStretch = h.adaptiveLevel("money", "stretch");
  assert.equal(easedFromStretch, "level", "Two consecutive misses should step stretch down to level");

  // Third miss eases directly to confidence for gentle rebuild
  h.record("money", false, "miss-3");
  assert.equal(h.adaptiveLevel("money", "stretch"), "confidence", "Three consecutive misses should ease to confidence");
  passed++;
}

// Test 5: Legacy save without proficiency fields loads cleanly with zero errors
{
  const legacy = {
    ver: 1,
    skills: {
      patterns: { c: 6, w: 1, n: 7 }, // legacy shape: no streak/missStreak/mastery
      measure: { c: 0, w: 0, n: 0 }
    },
    due: []
  };
  const h = loadAdaptive(legacy);
  const b = h.bag();
  assert.equal(typeof b.qstats, "object");
  assert.equal(typeof b.lastPrompt, "object");
  assert.equal(b.pickSeq, 0);

  const pRow = h.skillRow("patterns");
  assert.equal(pRow.mastery, 2, "Legacy high-accuracy skill should infer mastery=2 safely");
  assert.equal(pRow.streak, 0);
  assert.equal(pRow.missStreak, 0);

  const q = h.pick("patterns", "confidence", new Set());
  assert.ok(q && q.prompt, "Picking from legacy save must return a valid question");
  h.record("measure", true, q.prompt);
  assert.equal(h.skillRow("measure").c, 1);
  passed++;
}

// Test 6: Every prompt in BANK is 100% unique (prevents qstats/lastPrompt/used collisions)
{
  const h = loadAdaptive();
  const seen = new Map();
  const dups = [];
  for (let i = 0; i < h.BANK.length; i++) {
    const q = h.BANK[i];
    if (seen.has(q.prompt)) {
      dups.push({ prompt: q.prompt, first: seen.get(q.prompt), second: i });
    } else {
      seen.set(q.prompt, i);
    }
  }
  assert.deepEqual(dups, [], `Duplicate BANK prompts found: ${JSON.stringify(dups)}`);
  assert.equal(seen.size, h.BANK.length, "Unique prompt count must equal BANK.length");
  passed++;
}

console.log(`joh-adaptive-questions: ${passed}/6 passed`);
