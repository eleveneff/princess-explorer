/**
 * iPad 1180x820 shots: save confirm, how-to card, bigger-text question.
 * Run: node tests/saves-shots.mjs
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
await new Promise((r) => server.listen(8875, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 }));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8875/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PESavePort && document.getElementById("howto"));
await page.evaluate(() => document.getElementById("intro")?.classList.add("hidden"));
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: path.join(shot, "ipad-howto.png") });

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("howto")?.classList.remove("show");
  document.getElementById("settings")?.classList.remove("hidden");
  document.getElementById("grown-open").click();
  document.getElementById("settings")?.classList.add("hidden");
  const ans = document.getElementById("grown-ans");
  ans.value = "96";
  document.getElementById("grown-go").click();
  PE.state().score = 42;
  if (!PE.state().shop) PE.state().shop = {};
  PE.state().shop.owned = Object.assign({}, PE.state().shop.owned, { "hat-sun": true, "dress-pink": true });
  PE.state().shop.equip = Object.assign({}, PE.state().shop.equip, { hat: "hat-sun" });
  if (!PE.state().v56) PE.state().v56 = { passport: {} };
  PE.state().v56.passport = Object.assign({}, PE.state().v56.passport, { cove: 1 });
  const text = window.PESavePort.exportSave(PE.state());
  document.getElementById("save-in").value = text;
  document.getElementById("save-check").click();
  const yes = document.getElementById("save-yes");
  const box = yes.getBoundingClientRect();
  const card = document.querySelector("#grown-panel .grown-card").getBoundingClientRect();
  window.__saveShot = { yesTop: Math.round(box.top), yesBottom: Math.round(box.bottom), cardBottom: Math.round(card.bottom), cardTop: Math.round(card.top) };
});
console.log(JSON.stringify(await page.evaluate(() => window.__saveShot)));
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: path.join(shot, "ipad-save-import.png") });

const question = await page.evaluate(() => {
  document.getElementById("grown-panel")?.classList.remove("show");
  document.getElementById("settings")?.classList.add("hidden");
  const PE = window.PrincessExplorer;
  PE.state().bigText = true;
  document.body.classList.add("pe-big-text");
  const ids = Object.keys(PE.LOCS || {});
  const id = ids.find((key) => {
    const loc = PE.LOCS[key];
    return loc && loc.readings && loc.readings.length && (PE.questionsFor(key) || []).length;
  }) || ids.find((key) => (PE.questionsFor(key) || []).length) || ids[0];
  PE.openPanel(id);
  const card = document.querySelector("#panel .card");
  const box = card.getBoundingClientRect();
  const zoom = parseFloat(getComputedStyle(card).zoom) || 1;
  const prompt = card.querySelector(".prompt");
  return {
    id,
    title: document.getElementById("panel-title").textContent,
    zoom,
    bottom: Math.round(box.bottom),
    top: Math.round(box.top),
    font: Math.round(parseFloat(getComputedStyle(prompt).fontSize) * zoom),
    text: prompt.textContent.slice(0, 90)
  };
});
console.log(JSON.stringify(question));
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: path.join(shot, "ipad-question-big.png") });
await browser.close();
server.close();
