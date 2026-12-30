/**
 * Save backup, settings switches, and card fit. Not a world walkthrough.
 * Run: node tests/saves-ipad.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";
import { allocateTempDir, cleanupTempDir, installProcessErrorHandlers } from "./lib/ci-runner.mjs";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PAGE_TIMEOUT_MS = 90000;
const failures = [];
function check(name, ok, detail = "") {
  failures.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}

let server = null;
let browser = null;
let ownedUserDataDir = null;
let cleaned = false;

async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  if (browser) {
    try { await browser.close(); } catch (e) { console.error("[saves-ipad] browser.close error:", String(e && e.message || e)); }
    browser = null;
  }
  if (server) {
    try { await new Promise((r) => server.close(() => r())); } catch (e) { console.error("[saves-ipad] server.close error:", String(e && e.message || e)); }
    server = null;
  }
  if (ownedUserDataDir) {
    cleanupTempDir(ownedUserDataDir);
    ownedUserDataDir = null;
  }
}

installProcessErrorHandlers("saves-ipad", cleanup);

let failed = 0;
try {
  server = http.createServer((req, res) => {
    const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
    const full = path.join(root, decodeURIComponent(file));
    if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
    const ext = path.extname(full);
    const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
    res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
    fs.createReadStream(full).pipe(res);
  });
  await new Promise((r, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", r);
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/index.html?quiet=1`;

  const envUserDataDir = process.env.PE_CHROME_USER_DATA_DIR;
  const userDataDir = envUserDataDir || (ownedUserDataDir = allocateTempDir("pe-chrome-saves-ipad-"));
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: "new",
    userDataDir,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 }));
  await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MS });
  await page.waitForFunction(() => window.PrincessExplorer && window.PESavePort && document.getElementById("howto"), { timeout: PAGE_TIMEOUT_MS });

  const first = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    document.getElementById("intro")?.classList.add("hidden");
    const how = document.getElementById("howto");
    return { shown: how.classList.contains("show"), flag: PE.state().howPlayed, text: how.innerText.slice(0, 220) };
  });
  check("the how-to card shows once on a new iPad save", first.shown === true && first.flag === 1 && /Joystick/.test(first.text) && /W/.test(first.text), JSON.stringify(first));

  await page.reload({ waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MS });
  await page.waitForFunction(() => window.PrincessExplorer && document.getElementById("howto-open"), { timeout: PAGE_TIMEOUT_MS });
  const second = await page.evaluate(() => {
    document.getElementById("intro")?.classList.add("hidden");
    const how = document.getElementById("howto");
    const again = !!(how && how.classList.contains("show"));
    document.getElementById("settings").classList.remove("hidden");
    document.getElementById("howto-open").click();
    return { again, fromSettings: document.getElementById("howto").classList.contains("show") };
  });
  check("the how-to stays hidden after the flag, and Settings can show it", second.again === false && second.fromSettings === true, JSON.stringify(second));

  const trip = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    const port = window.PESavePort;
    PE.state().score = 42;
    if (!PE.state().shop || typeof PE.state().shop !== "object") PE.state().shop = {};
    PE.state().shop.owned = Object.assign({}, PE.state().shop.owned, { "hat-sun": true });
    PE.state().shop.equip = Object.assign({}, PE.state().shop.equip, { hat: "hat-sun" });
    if (!PE.state().v56) PE.state().v56 = { passport: {} };
    if (!PE.state().v56.passport) PE.state().v56.passport = {};
    PE.state().v56.passport.cove = 1;
    PE.state().bigText = true;
    PE.state().reduceMotion = true;
    PE.save();
    const file = port.exportSave(PE.state());
    PE.state().score = 7;
    PE.state().shop.owned["hat-sun"] = false;
    PE.save();
    const read = port.readImport(file);
    const coins = read.ok ? read.summary.coins : 0;
    const wrote = read.ok ? port.commitImport(read.save) : { ok: false };
    return { read: read.ok, coins, items: read.summary && read.summary.items, stamp: read.summary && read.summary.stamps, wrote: wrote.ok, scoreNow: PE.state().score };
  });
  check("export then import restores coins, the hat, and the cove stamp", trip.read && trip.coins === 42 && trip.items.indexOf("hat-sun") >= 0 && trip.stamp.indexOf("v56:cove") >= 0 && trip.wrote, JSON.stringify(trip));

  await page.reload({ waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MS });
  await page.waitForFunction(() => window.PrincessExplorer && window.PESavePort && window.PrincessExplorer.state, { timeout: PAGE_TIMEOUT_MS });
  const back = await page.evaluate(() => {
    const s = window.PrincessExplorer.state();
    document.getElementById("intro")?.classList.add("hidden");
    return { score: s.score, hat: !!(s.shop && s.shop.owned && s.shop.owned["hat-sun"]), big: document.body.classList.contains("pe-big-text"), motion: document.body.classList.contains("pe-reduce-motion") };
  });
  check("a reload keeps the imported coins, hat, and the two switches", back.score === 42 && back.hat === true && back.big === true && back.motion === true, JSON.stringify(back));

  const bad = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    const port = window.PESavePort;
    const before = PE.state().score;
    const samples = ["{", "null", "[]", "{\"format\":\"other\"}", "{\"format\":\"princess-explorer-save\",\"formatVersion\":1}", "{\"format\":\"princess-explorer-save\",\"formatVersion\":1,\"save\":{\"score\":-5}}", "{\"score\":\"lots\"}"];
    const refused = samples.map((text) => port.readImport(text).ok);
    const future = port.readImport(JSON.stringify({
      format: "princess-explorer-save",
      formatVersion: 9,
      captainNote: "keep",
      save: { score: 3, shop: { owned: { "hat-sun": true } }, futureField: "yes" }
    }));
    const wiped = port.commitImport({ score: -5 });
    const wiped2 = port.commitImport(null);
    return {
      before, after: PE.state().score, refused, wiped: wiped.ok, wiped2: wiped2.ok,
      future: future.ok && future.save.futureField === "yes" && future.summary.coins === 3
    };
  });
  check("a bad file never replaces the current save", bad.refused.every((ok) => ok === false) && bad.wiped === false && bad.wiped2 === false && bad.after === bad.before && bad.future === true, JSON.stringify(bad));

  const fit = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    document.getElementById("howto")?.classList.remove("show");
    document.body.classList.add("pe-big-text");
    PE.learn.onWrong({
      skill: "reading",
      prompt: "What is the main idea of this long garden story about measuring the beds before the flowers open?",
      explain: "The main idea is what the whole bit is about.",
      choices: ["She measured before she planted.", "The boat left.", "The mountain was tall.", "A coin rolled away."],
      answer: 0
    });
    function visual(card, selector) {
      const box = card.getBoundingClientRect();
      const zoom = parseFloat(getComputedStyle(card).zoom) || 1;
      const node = card.querySelector(selector) || card;
      const font = parseFloat(getComputedStyle(node).fontSize) * zoom;
      return { bottom: Math.round(box.bottom), right: Math.round(box.right), top: Math.round(box.top), left: Math.round(box.left), font: Math.round(font * 10) / 10, zoom };
    }
    const teach = visual(document.getElementById("learn-card"), ".learn-prompt");
    const ids = Object.keys(PE.LOCS || {});
    const id = ids.find((key) => (PE.questionsFor(key) || []).length) || ids[0];
    if (id && PE.openPanel) PE.openPanel(id);
    const qcard = document.querySelector("#panel .card");
    const question = qcard ? visual(qcard, ".prompt") : null;
    const choices = qcard ? [...qcard.querySelectorAll(".choice")].map((el) => {
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom) };
    }) : [];
    return { h: window.innerHeight, w: window.innerWidth, teach, question, id, choices };
  });
  const teachOk = fit.teach && fit.teach.bottom <= fit.h + 1 && fit.teach.right <= fit.w + 1 && fit.teach.top >= -1 && fit.teach.zoom >= 1.2 && fit.teach.font >= 22;
  const questionOk = fit.question && fit.question.bottom <= fit.h + 1 && fit.question.right <= fit.w + 1 && fit.question.top >= -1 && fit.question.zoom >= 1.2 && fit.question.font >= 27;
  const choicesOk = fit.choices.length >= 4 && fit.choices.every((c) => c.top >= -1 && c.bottom <= fit.h + 1);
  check("bigger text keeps the teach card and the question card inside the iPad screen", teachOk && questionOk && choicesOk, JSON.stringify(fit));
  check("no page error", errors.length === 0, errors.join(" | "));

  failed = failures.filter((f) => !f.ok).length;
  console.log(failures.length - failed + " passed, " + failed + " failed");
} finally {
  await cleanup();
}
process.exit(failed ? 1 : 0);
