/**
 * Review shots for Coral Cove. Not part of the pass/fail suite.
 * Run: node tests/cove-shots.mjs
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
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8844, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"]
});
const page = await browser.newPage();
await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:8844/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v56);
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("start")?.click();
  document.querySelectorAll("div").forEach((el) => {
    if ((el.textContent || "").indexOf("Welcome!") >= 0 && el.children.length < 4) el.style.display = "none";
  });
  PE.state().score = 80;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  PE.v56.sail();
});
await new Promise((r) => setTimeout(r, 1200));
async function glSnap(name, fn) {
  await page.evaluate((code) => {
    eval(code);
    document.querySelectorAll("div").forEach((el) => {
      if ((el.textContent || "").indexOf("Welcome!") >= 0 && el.children.length < 6) el.style.display = "none";
    });
  }, "(" + fn.toString() + ")()");
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(shot, name) });
}
await glSnap("cove-arrival.png", () => window.PrincessExplorer.v56.look("arrival"));
await glSnap("cove-lagoon.png", () => window.PrincessExplorer.v56.look("aerial"));
await glSnap("cove-aerial.png", () => {
  window.PrincessExplorer.v56.look("map");
  window.PrincessExplorer.v56.map();
});
await page.evaluate(() => document.getElementById("v56-map").classList.remove("show"));
await glSnap("cove-lesson-reading.png", () => {
  window.PrincessExplorer.v56.look("lesson");
  window.PrincessExplorer.v56.openLesson("reading");
});
await glSnap("cove-lesson-math.png", () => window.PrincessExplorer.v56.openLesson("math"));
await glSnap("cove-quest-log.png", () => {
  const el = document.getElementById("v56-lesson");
  if (el) el.classList.remove("show");
  window.PrincessExplorer.v56.look("arrival");
  window.PrincessExplorer.v56.log();
});
await glSnap("cove-compass.png", () => {
  document.getElementById("v56-log").classList.remove("show");
  window.PrincessExplorer.v56.look("compass");
});
await glSnap("cove-tide.png", () => {
  window.PrincessExplorer.v56.look("tide");
  window.PrincessExplorer.v56.tide();
});
await glSnap("cove-shrine.png", () => {
  const PE = window.PrincessExplorer;
  const card = document.getElementById("v56-card");
  if (card) card.classList.remove("show");
  const v = PE.state().v56;
  v.quest = { chart: 1, measure: 1, compass: 1, tide: 1, stamp: 1 };
  v.shrine = 1;
  v.passport.cove = 1;
  const shrine = PE.scene.getObjectByName("v56-shrine");
  if (shrine) shrine.visible = true;
  PE.v56.look("shrine");
});
await page.setViewport({ width: 390, height: 360, deviceScaleFactor: 1 });
await glSnap("cove-phone.png", () => {
  ["v56-log", "v56-card", "v56-lesson", "v56-map"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) { el.classList.remove("show"); el.style.display = "none"; }
  });
  window.PrincessExplorer.v56.look("phone");
});
const pace = await page.evaluate(() => new Promise((resolve) => {
  const PE = window.PrincessExplorer;
  PE.v56.look("arrival");
  const samples = [];
  let last = performance.now();
  let n = 0;
  function frame(t) {
    samples.push(t - last);
    last = t;
    if (PE.renderer) PE.renderer.render(PE.scene, PE.camera);
    n += 1;
    if (n < 30) requestAnimationFrame(frame);
    else {
      const dts = samples.slice(4);
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      resolve({ fps: Math.round(1000 / avg), calls: PE.renderer.info.render.calls });
    }
  }
  requestAnimationFrame(frame);
}));
console.log("cove fps", pace.fps, "draw calls", pace.calls);
console.log("cove shots written");
await browser.close();
server.close();
