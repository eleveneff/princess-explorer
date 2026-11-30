/**
 * iPad shots for the quick-wins round. Not part of the pass/fail suite.
 * Run: node tests/quick-shots.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shot = "/opt/cursor/artifacts";
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  const ext = path.extname(full);
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8865, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8865/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.learn);
await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  window.PrincessExplorer.learn.onWrong({
    skill: "reading",
    prompt: "What is the main idea?",
    explain: "The main idea is what the whole bit is about.",
    choices: ["The seeds grew into flowers.", "A boat left the dock.", "The mountain was tall.", "A coin rolled away."],
    answer: 0
  });
});
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: path.join(shot, "ipad-teach.png") });

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const layer = document.getElementById("learn-layer");
  if (layer) layer.classList.remove("show");
  document.getElementById("intro")?.classList.add("hidden");
  if (PE.v3 && PE.v3.castle && PE.v3.castle.inCastle) PE.v3.castle.exitCastle();
  const settings = document.getElementById("settings");
  if (settings) {
    settings.classList.remove("hidden");
    settings.style.top = "120px";
    settings.style.right = "40px";
  }
  const btn = document.getElementById("sound");
  if (btn && !/off/i.test(btn.textContent)) btn.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: path.join(shot, "ipad-mute.png") });

async function waitPill(ms) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < ms) {
    last = await page.evaluate(() => {
      const el = document.getElementById("sport-pill");
      return el && el.classList.contains("show") ? el.textContent : "";
    });
    if (last) return last;
    await new Promise((r) => setTimeout(r, 200));
  }
  return last;
}
async function sport(id, file) {
  const info = await page.evaluate((which) => {
    const PE = window.PrincessExplorer;
    const settings = document.getElementById("settings");
    if (settings) settings.classList.add("hidden");
    const btn = document.getElementById("sound");
    if (btn && /off/i.test(btn.textContent)) btn.click();
    if (PE.v35.isOpen()) PE.v35.close();
    if (PE.v3 && PE.v3.castle && PE.v3.castle.inCastle) PE.v3.castle.exitCastle();
    const opened = PE.v35.open(which);
    PE.v35.start();
    return { opened, phase: PE.v35.phase };
  }, id);
  let label = await waitPill(12000);
  if (id === "jiujitsu" && !/PERFECT|GOOD/.test(label)) {
    const hit = await page.evaluate(() => {
      const PE = window.PrincessExplorer;
      const g = PE.v35.g;
      const tiles = g && g.tiles || [];
      let best = null;
      tiles.forEach((tile) => {
        if (!tile.userData || tile.userData.done) return;
        const dt = tile.userData.hitT - g.t;
        if (!best || Math.abs(dt) < Math.abs(best.dt)) best = { dir: tile.userData.dir, dt, tile };
      });
      if (!best) return { ok: false, tiles: tiles.length, phase: PE.v35.phase };
      best.tile.userData.hitT = g.t;
      const code = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[best.dir] || "ArrowUp";
      window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true, cancelable: true }));
      return { ok: true, dir: best.dir, phase: PE.v35.phase };
    });
    console.log("dojo hit", JSON.stringify(hit));
    label = await waitPill(4000);
  }
  console.log(id, JSON.stringify(info), "pill", label);
  await page.screenshot({ path: path.join(shot, file) });
}
await sport("fencing", "ipad-fencing.png");
await sport("tennis", "ipad-tennis.png");
await sport("jiujitsu", "ipad-dojo.png");

console.log("shots written");
await browser.close();
server.close();
