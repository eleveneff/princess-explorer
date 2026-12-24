import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const v52 = fs.readFileSync(path.join(root, "v52.js"), "utf8");
const v53 = fs.readFileSync(path.join(root, "v53.js"), "utf8");
const v45 = fs.readFileSync(path.join(root, "v45.js"), "utf8");
const v55 = fs.readFileSync(path.join(root, "v55.js"), "utf8");
const v55Test = fs.readFileSync(path.join(root, "tests/v55.mjs"), "utf8");
const propKit = fs.readFileSync(path.join(root, "prop-kit.js"), "utf8");
const lessonEngine = fs.readFileSync(path.join(root, "pe-lesson-engine.js"), "utf8");

let passed = 0;
function ok(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Care UI flow: defer "Let's learn it" until OK on "Good try!" + hide #care-prompt while card is open
ok("index.html: wrong care answer defers PE.learn.onWrong until OK on Good try! card", () => {
  const start = indexHtml.indexOf("  function noteAnswer(id, ok, type, deferLearn)");
  assert.ok(start > 0, "noteAnswer deferLearn parameter missing");
  const v45Start = indexHtml.indexOf('<script src="saveport.js"></script>');
  const v45End = indexHtml.indexOf('<script src="vendor/game-kit/game-kit.js"></script>');
  const liveV45 = indexHtml.slice(v45Start, v45End);

  const noteSnippet = liveV45.slice(
    liveV45.indexOf("  function noteAnswer(id, ok, type, deferLearn)"),
    liveV45.indexOf("  const DEFS = [")
  );
  const actSnippet = liveV45.slice(
    liveV45.indexOf("  const play = { ride: null"),
    liveV45.indexOf("  function angDiff(a, b) {")
  );
  const uiSnippet = liveV45.slice(
    liveV45.indexOf("  let careToastTimer = 0;"),
    liveV45.indexOf("  function say(text) {")
  );

  const elements = new Map();
  const learnCalls = [];
  function makeEl(id = "") {
    const el = {
      id,
      innerHTML: "",
      textContent: "",
      style: { display: "" },
      classes: new Set(),
      onclick: null,
      setAttribute() {},
      classList: {
        add(c) { el.classes.add(c); },
        remove(c) { el.classes.delete(c); },
        contains(c) { return el.classes.has(c); }
      }
    };
    return el;
  }
  const carePrompt = makeEl("care-prompt");
  elements.set("care-prompt", carePrompt);

  const ctx = vm.createContext({
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    bag: () => ({ miss: {}, recent: [], quest: { flags: {} } }),
    own: () => true,
    coins: () => 100,
    def: (id) => ({ id, name: "Star Observatory" }),
    persist: () => {},
    renderNear: () => {
      const card = elements.get("care-activity-card");
      if (card && card.classes.has("show")) carePrompt.style.display = "none";
      else carePrompt.style.display = "block";
    },
    document: {
      body: { appendChild(el) { if (el.id) elements.set(el.id, el); } },
      getElementById(id) { return elements.get(id) || null; },
      createElement() { return makeEl(); }
    },
    PE: {
      scene: { getObjectByName: () => null },
      state: () => ({ score: 100 }),
      learn: { onWrong: (p) => learnCalls.push(p) }
    }
  });
  vm.runInContext(`${noteSnippet}\n${actSnippet}\n${uiSnippet}\nthis.__t = { act, showCareResult, play };`, ctx);
  const { act, showCareResult } = ctx.__t;
  const res = act("observatory");
  showCareResult("observatory", res);
  const card = elements.get("care-activity-card");
  assert.ok(card.classList.contains("show"));
  assert.equal(learnCalls.length, 0);

  // Wrong choice (index 1)
  card.onclick({ target: { closest: () => ({ dataset: { careChoice: "1" } }) } });
  assert.ok(card.innerHTML.includes("Good try!"));
  assert.equal(learnCalls.length, 0, "PE.learn.onWrong must wait for OK tap");
  assert.equal(carePrompt.style.display, "none", "#care-prompt must stay hidden while care card is open");

  // Tap OK
  card.onclick({ target: { closest: () => ({ dataset: { careClose: "1" } }) } });
  assert.equal(card.classList.contains("show"), false);
  assert.equal(learnCalls.length, 1, "PE.learn.onWrong must fire after OK tap");
  assert.equal(learnCalls[0].source, "v45");
});

// 2. renderNear checks care-activity-card.show directly
ok("index.html: renderNear() hides #care-prompt when #care-activity-card is shown", () => {
  assert.ok(indexHtml.includes('const cardEl = document.getElementById("care-activity-card");'));
  assert.ok(indexHtml.includes("if (cardOpen) { if (exit) exit.style.display = \"none\"; btn.style.display = \"none\"; return; }"));
});

// 3. Stale tests/v55.mjs lines 72 & 83 match v55.js foot/boat prompt strings
ok("tests/v55.mjs: matches v55.js exact foot/boat Frostmere unlock prompts", () => {
  const shortMsg = "Unlock Frostmere: 40 coins on foot (60 coins total by boat: 20 lock + 40 gate). Not enough coins.";
  const openMsg = "Unlock Frostmere: 40 coins on foot (60 coins total by boat: 20 lock + 40 gate)";
  assert.ok(v55.includes(shortMsg) && v55Test.includes(shortMsg));
  assert.ok(v55.includes(openMsg) && v55Test.includes(openMsg));
});

// 4. JOH-77 R3 exit polish across index.html + v53.js
ok("JOH-77 R3: uniform 1.2s fade on #fountain-fade, Rg(), H2(exit), and v53 hall-door exit", () => {
  assert.ok(indexHtml.includes("transition:opacity 1.2s ease"));
  assert.ok(indexHtml.includes("setTimeout(e,1200)"));
  assert.ok(indexHtml.includes('n==="exit"?(Rg()||(e.exitCastle(),BT()))'));
  assert.ok(indexHtml.includes("Ie.castle.castleIn.group&&(Ie.castle.castleIn.group.visible=!1)"));
  assert.ok(v53.includes("c.castleIn.group.visible = false"));
  assert.ok(v53.includes("PE.exitToFountain()"));
});

// 5. v52.js brook / v52-pool rim & stream-mouth polish
ok("v52.js: adds v52-pool-foam collar ring and named v52-pool-sand", () => {
  assert.ok(v52.includes('foam.name = "v52-pool-foam"'));
  assert.ok(v52.includes('sand.name = "v52-pool-sand"'));
});

// 6. prop-kit.js addCBox string/palette guard
ok("prop-kit.js: addCBox validates string palette keys and hex colors", () => {
  assert.ok(propKit.includes('propKit.addCBox: unknown color/palette key'));
});

// 7. v45.js deprecation notice and zero script references in index.html
ok("v45.js: carries @deprecated UNUSED notice and is not loaded by index.html", () => {
  assert.ok(v45.startsWith("/* @deprecated UNUSED"));
  assert.ok(!/<script[^>]+src=["']v45\.js["']/i.test(indexHtml));
});

// 8. Geography/history interactive SVG map & reduced-motion support in pe-lesson-engine.js
ok("pe-lesson-engine.js: renders interactive animated SVG map with reduced-motion support", () => {
  assert.ok(lessonEngine.includes("function visualHtml(item)"));
  assert.ok(lessonEngine.includes("le-pin-pulse"));
  assert.ok(lessonEngine.includes("prefers-reduced-motion:reduce"));
  assert.ok(lessonEngine.includes("data-map-note"));
});

console.log(`joh-84-r2: ${passed}/${passed} passed`);
