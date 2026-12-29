/**
 * JOH-130: Frostmere gate E key / #act button / touch-aware prompt / frost-quests polling.
 * Pure Node (no browser required). Run: node tests/joh-130-frostmere-gate.test.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const v55 = fs.readFileSync(path.join(root, "v55.js"), "utf8");
const frostQuests = fs.readFileSync(path.join(root, "tests/frost-quests.mjs"), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${passed}. ${name}`);
}

// 1. Keydown handler opens Frostmere from home when E/e is pressed inside the gate ring.
test("v55.js keydown handler calls tryUse() on E/e when mode === 'home'", () => {
  const start = v55.indexOf('window.addEventListener("keydown", (ev) => {\n    if (mode === "home"');
  const fallbackStart = v55.indexOf('window.addEventListener("keydown", (ev) => {\n    if (mode !== "frostmere") return;');
  const idx = start !== -1 ? start : fallbackStart;
  assert.ok(idx !== -1, "v55.js primary keydown listener not found");
  const end = v55.indexOf("}, true);", idx);
  assert.ok(end !== -1, "v55.js keydown listener closing '}, true);' not found");
  const snippet = v55.slice(idx, end + 9);

  let mode = "home";
  let useCalls = 0;
  let leaveCalls = 0;
  let tryUseResult = true;
  let handler = null;
  const ctx = {
    window: { addEventListener: (type, fn, cap) => { if (type === "keydown" && cap === true) handler = fn; } },
    tryUse: () => { useCalls += 1; return tryUseResult; },
    homeInputBlocked: () => false,
    leave: () => { leaveCalls += 1; },
  };
  Object.defineProperty(ctx, "mode", { get: () => mode, set: (v) => { mode = v; } });
  vm.runInNewContext(snippet, ctx);
  assert.equal(typeof handler, "function", "keydown handler must be registered with capture=true");

  // Inside gate ring (tryUse returns true): E and e open gate and consume event
  for (const key of ["e", "E"]) {
    let prevented = false, stopped = false;
    useCalls = 0;
    tryUseResult = true;
    handler({ key, preventDefault: () => { prevented = true; }, stopPropagation: () => { stopped = true; } });
    assert.equal(useCalls, 1, `Pressing '${key}' at home must call tryUse()`);
    assert.equal(prevented, true, `Pressing '${key}' at home when tryUse() succeeds must preventDefault()`);
    assert.equal(stopped, true, `Pressing '${key}' at home when tryUse() succeeds must stopPropagation()`);
  }

  // Outside gate ring or insufficient coins (tryUse returns false): event is NOT blocked
  {
    let prevented = false, stopped = false;
    useCalls = 0;
    tryUseResult = false;
    handler({ key: "E", preventDefault: () => { prevented = true; }, stopPropagation: () => { stopped = true; } });
    assert.equal(useCalls, 1, "Pressing 'E' at home must check tryUse()");
    assert.equal(prevented, false, "When tryUse() returns false at home, event must not be prevented");
    assert.equal(stopped, false, "When tryUse() returns false at home, event must not be stopped");
  }

  // Non-E keys at home are untouched
  {
    let prevented = false, stopped = false;
    useCalls = 0;
    tryUseResult = true;
    handler({ key: "x", preventDefault: () => { prevented = true; }, stopPropagation: () => { stopped = true; } });
    assert.equal(useCalls, 0, "Pressing 'x' at home must not call tryUse()");
    assert.equal(leaveCalls, 0, "Pressing 'x' at home must not call leave()");
    assert.equal(prevented, false, "Pressing 'x' at home must not preventDefault()");
    assert.equal(stopped, false, "Pressing 'x' at home must not stopPropagation()");
  }
});

// 2. #act E-button click handler is wired in capture mode and only acts as a home fallback.
test("v55.js #act E-button click handler invokes tryUse() in capture phase without duplicating forwarded keys", () => {
  const zkSrc = fs.readFileSync(path.join(root, "pe-zone-kit.js"), "utf8");
  const start = v55.indexOf('const act = document.getElementById("act");\n    if (act && !act._v55 && window.PEZoneKit && window.PEZoneKit.bindActFallback)');
  assert.ok(start !== -1, "v55.js must wire #act click listener via PEZoneKit.bindActFallback with _v55 guard");
  const end = v55.indexOf("\n    }", start);
  assert.ok(end !== -1);
  const snippet = v55.slice(start, end + "\n    }".length);

  let clicks = 0;
  let captured = null;
  let blocked = false;
  const listeners = {};
  const actEl = {
    _v55: 0,
    addEventListener: (type, fn, cap) => { listeners[type] = fn; if (type === "click") captured = cap; },
  };
  const win = {
    document: { body: { classList: { contains: () => false } }, getElementById: (id) => (id === "act" ? actEl : null) },
    getComputedStyle: () => ({ display: "none", visibility: "hidden" }),
  };
  win.window = win;
  vm.runInNewContext(zkSrc, { window: win, document: win.document, console, setTimeout, clearTimeout, performance, THREE: null });
  vm.runInNewContext(snippet, {
    window: win,
    document: win.document,
    homeInputBlocked: () => blocked,
    tryUse: () => { clicks += 1; return true; },
  });
  assert.equal(captured, true, "#act click listener must use capture=true");
  assert.equal(actEl._v55, 1, "#act._v55 guard must be set");
  const click = (detail) => listeners.click({ detail, preventDefault() {}, stopPropagation() {} });
  click(1);
  assert.equal(clicks, 1, "A direct fallback click on #act must invoke tryUse()");
  listeners.pointerdown();
  click(1);
  assert.equal(clicks, 1, "Pointer taps already forwarded as E must not invoke tryUse() again");
  click(0);
  assert.equal(clicks, 1, "Accessible clicks already forwarded as E must not invoke tryUse() again");
  blocked = true;
  click(1);
  assert.equal(clicks, 1, "Blocked clicks must not invoke tryUse()");
});

// 3. Touch-aware prompt helper matches JOH-124 L2() pattern and hides <kbd> on touch
test("v55.js touch-aware isTouch()/actionVerb()/actionLabel() and body.touch kbd hiding", () => {
  const fnMatch = v55.match(/function isTouch\(\) \{[\s\S]*?\n  \}\s*function actionVerb\(\) \{[\s\S]*?\n  \}\s*function actionLabel\(\) \{[\s\S]*?\n  \}/);
  assert.ok(fnMatch, "v55.js must define isTouch(), actionVerb(), and actionLabel()");
  const helperSrc = fnMatch[0];

  assert.ok(/ontouchstart/.test(helperSrc), "isTouch() must check ontouchstart (JOH-124 L2 parity)");
  assert.ok(/pointer:\s*coarse/.test(helperSrc), "isTouch() must check (pointer: coarse)");
  assert.ok(/maxTouchPoints/.test(helperSrc), "isTouch() must check navigator.maxTouchPoints > 0");

  // Desktop environment
  const desktopCtx = {
    window: { matchMedia: () => ({ matches: false }) },
    navigator: { maxTouchPoints: 0 },
    lesson: null, channel: null, mode: "home", interior: false, talk: 0,
    PE: { princess: null },
    gateOpen: () => false, nearHomeGate: () => true, nearAurora: () => false, nearDoor: () => false,
    nearReturn: () => false, nearProof: () => null, nearSpot: () => null,
  };
  vm.runInNewContext(helperSrc, desktopCtx);
  assert.equal(desktopCtx.actionVerb(), "Press E", "Desktop actionVerb must be 'Press E'");
  assert.equal(desktopCtx.actionLabel(), "Press E to unlock", "Desktop gate label must be 'Press E to unlock'");
  assert.ok(!/<kbd>/i.test(desktopCtx.actionLabel()), "actionLabel must not emit raw <kbd> tags into #act-hint textContent");

  // Touch environment (via maxTouchPoints > 0)
  const touchCtx = {
    window: { matchMedia: () => ({ matches: false }) },
    navigator: { maxTouchPoints: 5 },
    lesson: null, channel: null, mode: "home", interior: false, talk: 0,
    PE: { princess: null },
    gateOpen: () => false, nearHomeGate: () => true, nearAurora: () => false, nearDoor: () => false,
    nearReturn: () => false, nearProof: () => null, nearSpot: () => null,
  };
  vm.runInNewContext(helperSrc, touchCtx);
  assert.equal(touchCtx.actionVerb(), "Tap", "Touch actionVerb must be 'Tap'");
  assert.equal(touchCtx.actionLabel(), "Tap to unlock", "Touch gate label must be 'Tap to unlock'");
  assert.ok(!/<kbd>/i.test(touchCtx.actionLabel()), "Touch actionLabel must not contain <kbd>");

  const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(
    /body\.touch :is\([^)]+\) kbd \{ display: none; \}/.test(indexHtml) && !/body\.touch #v55-note kbd/.test(v55),
    "index.html must define one shared body.touch <kbd> hide rule"
  );
});

// 4. tests/frost-quests.mjs polls instead of fixed 1400ms sleep
test("tests/frost-quests.mjs polls for frostmere world instead of fixed 1400ms wait", () => {
  assert.ok(!/setTimeout\s*\(\s*r\s*,\s*1400\s*\)/.test(frostQuests), "tests/frost-quests.mjs must not use fixed 1400ms sleep");
  assert.ok(/v55\.world\(\)/.test(frostQuests) && /=== "frostmere"/.test(frostQuests), "tests/frost-quests.mjs must poll for v55.world() === 'frostmere'");
});

// 5. Coin cost strings & WebGL2 hygiene preserved
test("v55.js preserves coin gate cost copy and has zero WebGPU APIs", () => {
  assert.ok(
    v55.includes("Unlock Frostmere: 40 coins (you have "),
    "v55.js coin gate cost copy must stay intact"
  );
  assert.ok(!/\bnavigator\.gpu\b|\bWebGPURenderer\b/i.test(v55), "v55.js must remain strictly WebGL2 (no WebGPU)");
  assert.ok(!/catch\s*\([^)]*\)\s*\{\s*\}/.test(frostQuests), "tests/frost-quests.mjs must have zero silent empty catch blocks");
});

// Exercise the actual guard used by both home input paths.
test("home input guard blocks modals and other kingdoms", () => {
  const zkSrc = fs.readFileSync(path.join(root, "pe-zone-kit.js"), "utf8");
  const start = v55.indexOf("  function homeInputBlocked(ev) {");
  const end = v55.indexOf('  window.addEventListener("keydown", (ev) => {', start);
  assert.ok(start !== -1 && end !== -1);
  const elements = {};
  const worlds = { cove: "home", blossom: "home", sun: "home" };
  const PE = {
    v56: { world: () => worlds.cove },
    v57: { world: () => worlds.blossom },
    sunridge: { world: () => worlds.sun },
  };
  const win = {
    PrincessExplorer: PE,
    getComputedStyle: (el) => ({ display: el.display, visibility: "visible" }),
    document: {
      body: { classList: { contains: () => false } },
      getElementById: (id) => elements[id] || null,
    },
  };
  win.window = win;
  vm.runInNewContext(zkSrc, { window: win, document: win.document, console, setTimeout, clearTimeout, performance, THREE: null });
  const ctx = { mode: "home", parked: null, PE, window: win, document: win.document };
  vm.runInNewContext(v55.slice(start, end), ctx);
  assert.equal(ctx.homeInputBlocked(), false);
  for (const id of ["panel", "mg", "learn-layer", "v55-map", "settings", "shop", "howto", "intro"]) {
    elements[id] = { display: "flex", hidden: false, classList: { contains: () => false } };
    assert.equal(ctx.homeInputBlocked(), true, id + " must block the home gate");
    elements[id].display = "none";
    assert.equal(ctx.homeInputBlocked(), false, id + " closed must allow the home gate");
  }
  for (const [key, value] of [["cove", "cove"], ["blossom", "blossomvale"], ["sun", "sunridge"]]) {
    worlds[key] = value;
    assert.equal(ctx.homeInputBlocked(), true, value + " must block the home gate");
    worlds[key] = "home";
  }
  ctx.mode = "frostmere";
  assert.equal(ctx.homeInputBlocked(), true);
});

console.log(`joh-130-frostmere-gate: ${passed}/${passed} passed`);
