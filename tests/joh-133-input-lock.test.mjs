/**
 * JOH-133: Shared input lock (PEZoneKit.isInputBlocked / bindActFallback),
 * duplicate-tap protection across v55/v56/v57, touch CSS, and Frostmere UX checks.
 * Pure Node (no browser required). Run: node tests/joh-133-input-lock.test.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const zoneKitSrc = read("pe-zone-kit.js");
const indexHtml = read("index.html");
const v55 = read("v55.js");
const v56 = read("v56.js");
const v57 = read("v57.js");
const sunridge = read("sunridge.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${passed}. ${name}`);
}

function loadZoneKit(overrides = {}) {
  const elements = overrides.elements || {};
  const bodyClasses = new Set(overrides.bodyClasses || []);
  const pe = overrides.PE || {};
  const win = {
    PrincessExplorer: pe,
    PEWorldCovered: overrides.PEWorldCovered || (() => false),
    getComputedStyle: (el) => ({
      display: el.display || "block",
      visibility: el.visibility || "visible",
    }),
    document: {
      body: { classList: { contains: (c) => bodyClasses.has(c) } },
      getElementById: (id) => elements[id] || null,
    },
    THREE: null,
  };
  win.window = win;
  vm.runInNewContext(zoneKitSrc, {
    window: win,
    document: win.document,
    console,
    setTimeout,
    clearTimeout,
    performance,
    THREE: null,
  });
  return win.PEZoneKit;
}

// 1. Shared input lock blocks repeat keys, modifiers, and editable targets
test("isInputBlocked blocks repeat keys, modifier shortcuts, and editable targets", () => {
  const zk = loadZoneKit();
  assert.equal(zk.isInputBlocked({ ev: { key: "e" }, mode: "home", selfZone: "frostmere" }), false);
  assert.equal(zk.isInputBlocked({ ev: { key: "e", repeat: true }, mode: "home", selfZone: "frostmere" }), true);
  assert.equal(zk.isInputBlocked({ ev: { key: "e", ctrlKey: true }, mode: "home", selfZone: "frostmere" }), true);
  assert.equal(zk.isInputBlocked({ ev: { key: "e", metaKey: true }, mode: "home", selfZone: "frostmere" }), true);
  assert.equal(zk.isInputBlocked({ ev: { key: "e", altKey: true }, mode: "home", selfZone: "frostmere" }), true);
  for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) {
    assert.equal(zk.isInputBlocked({ ev: { key: "e", target: { tagName } }, mode: "home", selfZone: "frostmere" }), true);
  }
  assert.equal(zk.isInputBlocked({ ev: { key: "e", target: { tagName: "DIV", isContentEditable: true } }, mode: "home", selfZone: "frostmere" }), true);
});

// 2. Shared input lock blocks overlays, PEWorldCovered, learn-on/a35, other kingdoms, and castle
test("isInputBlocked blocks overlays, covered worlds, other kingdoms, and castle", () => {
  for (const id of ["panel", "mg", "learn-layer", "v55-map", "v56-map", "v57-map", "settings", "shop", "howto", "intro", "v55-lesson", "v56-card", "v57-play", "sunridge-lesson"]) {
    const zk = loadZoneKit({ elements: { [id]: { hidden: false, classList: { contains: () => false }, display: "block" } } });
    assert.equal(zk.isInputBlocked({ mode: "home", selfZone: "frostmere" }), true, `overlay #${id} must block input`);
  }
  // learn-layer in garden mode does not block
  {
    const zk = loadZoneKit({
      PE: { learn: { mode: () => "garden" } },
      elements: { "learn-layer": { hidden: false, classList: { contains: () => false }, display: "block" } },
    });
    assert.equal(zk.isInputBlocked({ mode: "home", selfZone: "frostmere" }), false);
  }
  assert.equal(loadZoneKit({ PEWorldCovered: () => true }).isInputBlocked({ mode: "home", selfZone: "frostmere" }), true);
  assert.equal(loadZoneKit({ bodyClasses: ["learn-on"] }).isInputBlocked({ mode: "home", selfZone: "frostmere" }), true);
  assert.equal(loadZoneKit({ bodyClasses: ["a35"] }).isInputBlocked({ mode: "home", selfZone: "frostmere" }), true);
  assert.equal(loadZoneKit({ PE: { v3: { castle: { inCastle: true } } } }).isInputBlocked({ mode: "home", selfZone: "frostmere" }), true);
  assert.equal(loadZoneKit({ PE: { v56: { world: () => "cove" } } }).isInputBlocked({ mode: "home", selfZone: "frostmere" }), true);
  assert.equal(loadZoneKit({ PE: { v57: { world: () => "blossomvale" } } }).isInputBlocked({ mode: "home", selfZone: "cove" }), true);
  assert.equal(loadZoneKit({ PE: { sunridge: { world: () => "sunridge" } } }).isInputBlocked({ mode: "home", selfZone: "blossomvale" }), true);
  assert.equal(loadZoneKit({ PE: { v55: { world: () => "frostmere" } } }).isInputBlocked({ mode: "home", selfZone: "sunridge" }), true);
});

// 3. bindActFallback prevents duplicate actions on forwarded pointerdown / detail=0 clicks
test("bindActFallback fires exactly once for fallback clicks and skips forwarded taps", () => {
  const zk = loadZoneKit();
  const listeners = {};
  const act = {
    addEventListener: (type, fn, cap) => {
      assert.equal(cap, true, `${type} listener must use capture phase`);
      listeners[type] = fn;
    },
  };
  let calls = 0;
  let blocked = false;
  assert.equal(zk.bindActFallback(act, "_test", () => blocked, () => { calls += 1; return true; }), true);
  assert.equal(zk.bindActFallback(act, "_test", () => blocked, () => { calls += 1; return true; }), false, "second bind must be skipped");

  const click = (detail) => listeners.click({ detail, preventDefault() {}, stopPropagation() {} });
  click(1);
  assert.equal(calls, 1, "direct fallback click must invoke onUse once");
  listeners.pointerdown();
  click(1);
  assert.equal(calls, 1, "pointerdown-forwarded click must not duplicate onUse");
  listeners.pointercancel();
  click(0);
  assert.equal(calls, 1, "detail=0 forwarded click must not duplicate onUse");
  blocked = true;
  click(1);
  assert.equal(calls, 1, "blocked fallback click must not invoke onUse");
});

// 4. All four worlds wire into PEZoneKit.isInputBlocked and v55/v56/v57 use bindActFallback
test("v55, v56, v57, and sunridge all delegate to shared PEZoneKit input lock", () => {
  assert.ok(v55.includes("PEZoneKit.isInputBlocked"), "v55 must use PEZoneKit.isInputBlocked");
  assert.ok(v56.includes("PEZoneKit.isInputBlocked"), "v56 must use PEZoneKit.isInputBlocked");
  assert.ok(v57.includes("PEZoneKit.isInputBlocked"), "v57 must use PEZoneKit.isInputBlocked");
  assert.ok(sunridge.includes("PEZoneKit.isInputBlocked"), "sunridge must use PEZoneKit.isInputBlocked");
  assert.ok(v55.includes("PEZoneKit.bindActFallback"), "v55 must use PEZoneKit.bindActFallback");
  assert.ok(v56.includes("PEZoneKit.bindActFallback"), "v56 must use PEZoneKit.bindActFallback");
  assert.ok(v57.includes("PEZoneKit.bindActFallback"), "v57 must use PEZoneKit.bindActFallback");
});

// 5. Shared body.touch kbd rule, 2-line #act .e-hint, and isTouch() follows body.touch
test("shared body.touch <kbd> rule replaces element-specific hides and #act .e-hint wraps", () => {
  assert.ok(/body\.touch :is\([^)]+\) kbd \{ display: none; \}/.test(indexHtml), "index.html must define shared body.touch kbd hide rule");
  assert.ok(!/body\.touch #v55-note kbd/.test(v55), "v55.js must not keep the 4 element-specific kbd hides");
  assert.ok(/white-space:\s*normal/.test(indexHtml) && /-webkit-line-clamp:\s*2/.test(indexHtml), "#act .e-hint must allow 2 lines");
  assert.ok(v55.includes('document.body.classList.contains("touch")'), "v55.js isTouch() must check body.touch");
});

// 6. Game feel copy, short labels, unlock chime/burst, and hygiene
test("JOH-133 Frostmere unlock note, short hints, and WebGL2 hygiene", () => {
  assert.ok(v55.includes("Unlock Frostmere: 40 coins (you have "), "unlock note must show coins the child has");
  assert.ok(v55.includes("need "), "unlock note must show coins still needed");
  assert.ok(v55.includes("Tap to enter Frostmere"), "post-unlock note must show 'Tap to enter Frostmere'");
  assert.ok(v55.includes("Touch ice"), "Frostmere action hint must use short label 'Touch ice'");
  assert.ok(v55.includes("playUnlockChime") && v55.includes("spawnUnlockBurst"), "first unlock must trigger chime and snowflake burst");
  assert.ok(v55.includes("motionPaused()"), "effects must respect reduced-motion");
  assert.ok(!/\bnavigator\.gpu\b|\bWebGPURenderer\b/i.test(zoneKitSrc + v55 + v56 + v57 + sunridge), "must remain strictly WebGL2");
});

console.log(`${passed}/${passed} JOH-133 shared input-lock tests passed`);
