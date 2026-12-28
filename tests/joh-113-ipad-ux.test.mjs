import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

// 1. 48px touch targets in v47.js and v56.js
const v47 = read("v47.js");
assert.match(v47, /#learn-card button\{[^}]*min-height:48px/, "v47 #learn-card button must have min-height:48px");
assert.match(v47, /#learn-card\.short button\{[^}]*min-height:48px/, "v47 #learn-card.short button must have min-height:48px");

const v56 = read("v56.js");
assert.match(
  v56,
  /#v56-card button,#v56-lesson button,#v56-log button\{[^}]*min-height:48px/,
  "v56 Cove lesson buttons must have min-height:48px"
);

// 2. Care overlay walk lock in index.html worldCovered() and inputreset.js watch list
const indexHtml = read("index.html");
assert.match(
  indexHtml,
  /function worldCovered\(\)\{function up\(id\)\{[^}]*\}[^}]*up\("care-activity-card"\)/,
  "index.html worldCovered() must include up(\"care-activity-card\")"
);

const inputReset = read("inputreset.js");
assert.match(
  inputReset,
  /const watch = \[[^\]]*"care-activity-card"[^\]]*\];/,
  "inputreset.js watch list must include \"care-activity-card\""
);

// 3. Touch-aware prompts in v55.js (Frostmere spots) and index.html DT() (throne/interior)
const v55 = read("v55.js");
assert.match(
  v55,
  /if \(spot\) return String\(spot\.prompt \|\| ""\)\.replace\(\/\^Press E\\b\/i,\s*act\);/,
  "v55.js actionLabel() must replace leading 'Press E' in spot.prompt with actionVerb()"
);

assert.match(
  indexHtml,
  /xt\("prompt-text"\)\.innerHTML=L2\(\)\?bg\[zi\]\[0\]\.replace\(\/Press <kbd>E<\\\/kbd> or tap to \/i,"Tap to "\):bg\[zi\]\[0\]/,
  "index.html DT() must emit clean 'Tap to ...' copy without 'Press E' when L2() touch mode is active"
);

// Simulate prompt formatting logic directly for coarse touch vs desktop
const throneRaw = "\u{1F451} <b>Royal Throne</b><br>Press <kbd>E</kbd> or tap to sit";
const throneTouch = throneRaw.replace(/Press <kbd>E<\/kbd> or tap to /i, "Tap to ");
assert.equal(throneTouch, "\u{1F451} <b>Royal Throne</b><br>Tap to sit");
assert.ok(!/Press <kbd>E<\/kbd>/i.test(throneTouch), "touch throne prompt must not contain Press E");

const frostSpotTouch = "Press E to touch the ice".replace(/^Press E\b/i, "Tap");
assert.equal(frostSpotTouch, "Tap to touch the ice");
const frostSpotDesk = "Press E to touch the ice".replace(/^Press E\b/i, "Press E");
assert.equal(frostSpotDesk, "Press E to touch the ice");

// 4. Hide #castle-exit-btn inside Frostmere, Cove, and Blossomvale
assert.ok(
  !/if \(mode === "frostmere"\) \{\s*exitEarly\.classList\.add\("show"\)/.test(v55) &&
  !/if \(mode === "frostmere"\) \{\s*exit\.classList\.add\("show"\)/.test(v55),
  "v55.js must not show #castle-exit-btn inside Frostmere"
);
assert.ok(
  !/if \(mode === "cove"\) exit\.classList\.add\("show"\)/.test(v56),
  "v56.js must not show #castle-exit-btn inside Cove"
);
const v57 = read("v57.js");
assert.ok(
  !/if \(mode === "blossomvale"\) \{\s*exit\.classList\.add\("show"\)/.test(v57),
  "v57.js must not show #castle-exit-btn inside Blossomvale"
);

// 5. Frostmere spawn camera stays inside return arch, but not once she walks back past it
assert.match(
  v55,
  /const clampSpawn = !interior && Math\.abs\(camX\) < 4\.5 && p\.z > -45\.5 && rawZ < -43\.2;/,
  'v55.js frameCam() must still clamp the spawn camera out of the return-gate marker'
);
assert.match(
  v55,
  /const camZ = clampSpawn \? -43\.2 : rawZ;/,
  'v55.js frameCam() must keep spawn camera z at -43.2 while she is still in front of that plane'
);
assert.match(
  v55,
  /behind < 2\.6 \? rawZ : camZ/,
  'v55.js frameCam() must release the z clamp before the camera falls in front of her'
);

// 6. hud-fit.mjs covers 1194x834 (iPad landscape) and 1440x900 (desktop)
const hudFit = read("tests/hud-fit.mjs");
assert.match(hudFit, /width:\s*1194,\s*height:\s*834/, "tests/hud-fit.mjs must include 1194x834");
assert.match(hudFit, /width:\s*1440,\s*height:\s*900/, "tests/hud-fit.mjs must include 1440x900");

console.log("PASS JOH-113 iPad UX unit checks (6/6)");
