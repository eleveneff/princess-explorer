/**
 * iPad shots for the swan ride.
 * Run: node tests/swan-shots.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = "/opt/cursor/artifacts/swan";
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200);
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8812, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8812/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v54);
const got = await page.$("button");
await page.evaluate(() => {
  document.querySelectorAll("button").forEach((b) => { if ((b.textContent || "").indexOf("Got it") >= 0) b.click(); });
  const intro = document.getElementById("intro");
  if (intro) intro.classList.add("hidden");
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.state().v54 = Object.assign({ frost: 1, cove: 1, found: 0 }, PE.state().v54 || {});
  if (PE.care.own && !PE.care.own("swans")) PE.care.commit("swans");
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.start(0.35);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.4);
});
await page.screenshot({ path: path.join(out, "ipad-view.png") });
const action = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v54.steer(0.2);
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "ride-action.png"), Buffer.from(action.split(",")[1], "base64"));
const turn = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v54.press("KeyA", true);
  PE.v54.steer(0.6);
  PE.v54.press("KeyA", false);
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "turn.png"), Buffer.from(turn.split(",")[1], "base64"));
const warn = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const hazards = PE.v54.hazards ? PE.v54.hazards() : null;
  const pose = PE.v54.pose();
  if (pose && PE.v54.start) {
    const samples = PE.v54.samples();
    const rock = samples.find((s) => s.u > 0.2 && s.u < 0.8);
    if (rock) PE.v54.start(Math.max(0, rock.u - 0.02));
  }
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.05);
  const ring = PE.scene.getObjectByName("v54-warn");
  if (ring && pose) {
    ring.visible = true;
    ring.position.set(pose.x + 3, 0.3, pose.z + 1);
  }
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "warning-ring.png"), Buffer.from(warn.split(",")[1], "base64"));
const rocks = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const rock = PE.scene.getObjectByName("v54-rocks");
  const foam = PE.scene.getObjectByName("v54-foam");
  if (rock) {
    const m = new PE.gfx43.THREE.Matrix4();
    rock.getMatrixAt(0, m);
    const p = new PE.gfx43.THREE.Vector3().setFromMatrixPosition(m);
    rock.localToWorld(p);
    PE.camera.position.set(p.x + 2.2, 1.35, p.z + 1.8);
    PE.camera.lookAt(p.x, 0.45, p.z);
  }
  if (foam) foam.visible = true;
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "rocks-foam.png"), Buffer.from(rocks.split(",")[1], "base64"));
const dog = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const biscuit = PE.scene.getObjectByName("v54-biscuit");
  if (biscuit) {
    const p = biscuit.getWorldPosition(new PE.gfx43.THREE.Vector3());
    PE.camera.position.set(p.x + 0.7, p.y + 0.45, p.z + 0.85);
    PE.camera.lookAt(p.x, p.y + 0.25, p.z);
  }
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "biscuit.png"), Buffer.from(dog.split(",")[1], "base64"));
for (const name of ["Gentle", "Cruise", "Swift"]) {
  await page.evaluate((label) => {
    const buttons = document.querySelectorAll("#v54-tiers button");
    buttons.forEach((b) => { if (b.textContent === label) b.click(); });
  }, name);
  await page.screenshot({ path: path.join(out, "tier-" + name.toLowerCase() + ".png") });
}
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const note = document.getElementById("v54-note");
  if (note) { note.style.display = "block"; note.textContent = "Lilies complete"; }
  const chip = document.getElementById("v54-lilies");
  if (chip) { chip.style.display = "block"; chip.textContent = "Lilies 4/4"; }
});
await page.screenshot({ path: path.join(out, "recap.png") });
const pace = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const pose = PE.v54.pose();
  PE.v54.release();
  PE.v54.steer(0.05);
  for (let i = 0; i < 8; i++) PE.renderer.render(PE.scene, PE.camera);
  const n = 20;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) PE.renderer.render(PE.scene, PE.camera);
  return { fps: Math.round(1000 / ((performance.now() - t0) / n)), calls: PE.renderer.info.render.calls };
});
console.log("PACE", JSON.stringify(pace));
await browser.close();
server.close();
