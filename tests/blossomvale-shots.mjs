/**
 * iPad shots for Blossomvale.
 * Run: node tests/blossomvale-shots.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shot = "/opt/cursor/artifacts/blossomvale";
fs.mkdirSync(shot, { recursive: true });
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  const ext = path.extname(full);
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8895, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.setCacheEnabled(false);
await page.goto("http://127.0.0.1:8895/index.html?quiet=1&v=" + Date.now(), { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v57 && window.PrincessExplorer.princess);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function snap(name, setup, keepPrompt) {
  await page.evaluate(setup);
  await page.evaluate(() => {
    document.getElementById("howto")?.classList.remove("show");
  });
  await wait(280);
  await page.evaluate((keep) => {
    const bar = document.getElementById("prompt");
    const text = document.getElementById("prompt-text");
    if (!bar) return;
    const note = document.getElementById("v57-note");
    if (note) note.style.display = "none";
    if (keep && text) {
      bar.classList.remove("hidden");
      text.textContent = "Blossom Arch, 40 coins.";
    } else bar.classList.add("hidden");
  }, !!keepPrompt);
  await page.evaluate(() => {
    const name = window.__shot;
    const PE = window.PrincessExplorer;
    if (name && PE && PE.v57) PE.v57.look(name);
  });
  await wait(350);
  await page.screenshot({ path: path.join(shot, name + ".png") });
  console.log(name);
}
await snap("gate-approach", () => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  document.querySelectorAll("div").forEach((el) => {
    const text = el.textContent || "";
    if (text.indexOf("Welcome!") >= 0 && text.length < 180) el.style.display = "none";
  });
  PE.state().howPlayed = 1;
  PE.state().score = 80;
  const castle = PE.v3 && PE.v3.castle;
  if (castle && castle.inCastle && castle.exitCastle) castle.exitCastle();
  const lawn = PE.scene.getObjectByName("v54-world");
  if (lawn) lawn.visible = true;
  const g = PE.v57.gate();
  const span = Math.hypot(g.x, g.z) || 1;
  const ix = -g.x / span;
  const iz = -g.z / span;
  const y = PE.groundH ? +PE.groundH(g.x + ix * 2.2 + 1.8, g.z + iz * 2.2) || 0 : 0;
  PE.princess.position.set(g.x + ix * 2.2 + 1.8, y, g.z + iz * 2.2);
  PE.princess.rotation.y = Math.atan2(-iz, -ix);
  window.__shot = "gate";
  PE.v57.look("gate");
  PE.renderer.render(PE.scene, PE.camera);
}, true);
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.princess.position.set(PE.v57.gate().x, 0, PE.v57.gate().z);
  PE.v57.use();
});
await wait(1500);
await snap("meadow-overview", () => {
  const PE = window.PrincessExplorer;
  window.__shot = "aerial";
  PE.v57.look("aerial");
  PE.renderer.render(PE.scene, PE.camera);
});
await snap("flower-bed", () => {
  const PE = window.PrincessExplorer;
  window.__shot = "bed";
  PE.v57.look("bed");
  PE.renderer.render(PE.scene, PE.camera);
});
await snap("orchard-quest", () => {
  const PE = window.PrincessExplorer;
  window.__shot = "orchard";
  PE.v57.look("orchard");
  PE.renderer.render(PE.scene, PE.camera);
  const spot = PE.v57.proofs().find((s) => s.id === "orchard");
  PE.v57.openProof(spot.id);
});
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  while (PE.v57.lesson()) PE.v57.answer(PE.v57.key());
  PE.v57.cabin(true);
  PE.v57.openLesson();
});
await snap("treehouse-classroom", () => {
  const PE = window.PrincessExplorer;
  document.getElementById("v57-lesson").classList.remove("show");
  window.__shot = "class";
  PE.v57.look("class");
  PE.renderer.render(PE.scene, PE.camera);
});
await snap("reading-question", () => {
  const PE = window.PrincessExplorer;
  window.__shot = "class";
  PE.v57.look("class");
  PE.renderer.render(PE.scene, PE.camera);
  if (!PE.v57.lesson()) PE.v57.openLesson();
  const card = document.getElementById("v57-lesson");
  card.classList.add("show", "side");
});
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  while (PE.v57.lesson()) PE.v57.answer(PE.v57.key());
  PE.v57.cabin(false);
  PE.v57.openWing();
  while (PE.v57.lesson()) PE.v57.answer(PE.v57.key());
});
await wait(2800);
await snap("butterfly-game", () => {
  const PE = window.PrincessExplorer;
  const quest = document.getElementById("v57-quest");
  if (quest) quest.style.display = "none";
  const sign = PE.scene.getObjectByName("v57-wing-sign");
  if (sign) sign.visible = false;
  window.__shot = "wing";
  PE.v57.look("wing");
  if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
});
await snap("map", () => {
  const PE = window.PrincessExplorer;
  window.__shot = "";
  PE.v57.closePlay();
  PE.v57.map();
});
await browser.close();
server.close();
