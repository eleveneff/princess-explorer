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
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:8812/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v54);
const got = await page.$("button");
const boot = await page.evaluate(() => {
  document.querySelectorAll("button").forEach((b) => { if ((b.textContent || "").indexOf("Got it") >= 0) b.click(); });
  const intro = document.getElementById("intro");
  if (intro) intro.classList.add("hidden");
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.state().v54 = Object.assign({ frost: 1, cove: 1, found: 0 }, PE.state().v54 || {});
  if (PE.care.own && !PE.care.own("swans")) PE.care.commit("swans");
  if (!PE.care.boat.on()) PE.care.act("swans");
  document.querySelectorAll("button").forEach((b) => { if ((b.textContent || "").trim() === "Exit") b.click(); });
  const samples = PE.v54.samples();
  const safe = samples.find((s) => Math.hypot(s.x + 46, s.z + 52) > 20 && Math.hypot(s.x - 2, s.z - 56) > 18 && !s.lock) || samples[4];
  if (PE.v3 && PE.v3.castle && PE.v3.castle.inCastle && PE.v3.castle.exitCastle) PE.v3.castle.exitCastle();
  let started = PE.v54.start(safe.u);
  if (!started || !started.ok) {
    if (PE.care.own && !PE.care.own("swans")) PE.care.commit("swans");
    PE.care.act("swans");
    started = PE.v54.start(safe.u);
  }
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.4);
  const pose = PE.v54.pose();
  if (!pose) return PE.renderer.domElement.toDataURL("image/png");
  const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
  const rx = tz, rz = -tx;
  PE.camera.userData.v54holdCam = {
    x: pose.x - tx * 8.2 + rx * 2.1, y: 3.6, z: pose.z - tz * 8.2 + rz * 2.1,
    lx: pose.x + tx * 8, ly: 0.55, lz: pose.z + tz * 8
  };
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "ride-action.png"), Buffer.from(boot.split(",")[1], "base64"));
await page.screenshot({ path: path.join(out, "ipad-view.png") });
const action = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  if (!PE.v54.riding()) {
    const samples = PE.v54.samples();
    const safe = samples.find((s) => Math.hypot(s.x + 46, s.z + 52) > 20 && Math.hypot(s.x - 2, s.z - 56) > 18 && !s.lock) || samples[4];
    if (!PE.care.boat.on()) PE.care.act("swans");
    PE.v54.start(safe.u);
  }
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
  const samples = PE.v54.samples();
  let best = samples[0];
  samples.forEach((s) => { if (Math.hypot(s.x + 26, s.z + 34) < Math.hypot(best.x + 26, best.z + 34)) best = s; });
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.release();
  PE.v54.start(Math.max(0, best.u - 0.015));
  PE.renderer.render(PE.scene, PE.camera);
  const rock = PE.scene.getObjectByName("v54-rocks");
  const foam = PE.scene.getObjectByName("v54-foam");
  const spot = rock && rock.userData.spots && rock.userData.spots[0];
  const p = spot ? new PE.gfx43.THREE.Vector3(spot.x, 0.4, spot.z) : new PE.gfx43.THREE.Vector3(best.x, 0.4, best.z);
  const swan = PE.scene.getObjectByName("v54-ride-swan");
  if (swan) swan.visible = false;
  PE.camera.position.set(p.x + 4.2, 2.8, p.z + 4.2);
  PE.camera.lookAt(p.x, 0.3, p.z);
  if (foam) foam.visible = true;
  const ring = PE.scene.getObjectByName("v54-warn");
  if (ring) {
    ring.visible = true;
    ring.position.set(p.x - 2.1, 0.32, p.z);
  }
  PE.renderer._v54raw(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "rocks-foam.png"), Buffer.from(rocks.split(",")[1], "base64"));
const dog = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  if (!PE.v54.riding()) {
    const samples = PE.v54.samples();
    const safe = samples.find((s) => Math.hypot(s.x + 46, s.z + 52) > 20 && !s.lock) || samples[4];
    if (!PE.care.boat.on()) PE.care.act("swans");
    PE.v54.start(safe.u);
    PE.renderer.render(PE.scene, PE.camera);
  }
  const swan = PE.scene.getObjectByName("v54-ride-swan");
  if (swan) swan.visible = true;
  const biscuit = PE.scene.getObjectByName("v54-biscuit");
  if (biscuit) {
    const p = biscuit.getWorldPosition(new PE.gfx43.THREE.Vector3());
    PE.camera.position.set(p.x + 1.25, p.y + 0.55, p.z + 1.2);
    PE.camera.lookAt(p.x, p.y + 0.22, p.z);
  }
  PE.renderer._v54raw(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
});
fs.writeFileSync(path.join(out, "biscuit.png"), Buffer.from(dog.split(",")[1], "base64"));
for (const name of ["Gentle", "Cruise", "Swift"]) {
  await page.evaluate((label) => {
    document.querySelectorAll("button").forEach((b) => { if ((b.textContent || "").trim() === "Exit") b.click(); });
    const PE = window.PrincessExplorer;
    const buttons = document.querySelectorAll("#v54-tiers button");
    buttons.forEach((b) => {
      const on = b.textContent === label;
      b.style.outline = on ? "4px solid #2a6b8a" : "";
      b.style.background = on ? "#ffe08a" : "#fffaf2";
      if (on) b.click();
    });
    PE.v54.release();
    if (PE.learn && PE.learn.ui && PE.learn.ui.close) PE.learn.ui.close();
    if (!PE.v54.riding()) {
      const samples = PE.v54.samples();
      const safe = samples.find((s) => Math.hypot(s.x + 46, s.z + 52) > 20 && !s.lock) || samples[4];
      if (!PE.care.boat.on()) PE.care.act("swans");
      PE.v54.start(safe.u);
    }
    PE.v54.press("KeyW", true);
    PE.v54.steer(label === "Swift" ? 1.1 : label === "Gentle" ? 0.35 : 0.7);
    const pose = PE.v54.pose();
    if (pose) {
      const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
      const rx = tz, rz = -tx;
      PE.camera.userData.v54holdCam = {
        x: pose.x - tx * 8.2 + rx * 2.1, y: 3.6, z: pose.z - tz * 8.2 + rz * 2.1,
        lx: pose.x + tx * 8, ly: 0.55, lz: pose.z + tz * 8
      };
    }
    PE.renderer.render(PE.scene, PE.camera);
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
  const samples = PE.v54.samples();
  const safe = samples.find((s) => Math.hypot(s.x + 46, s.z + 52) > 22 && Math.hypot(s.x - 2, s.z - 56) > 20 && !s.lock) || samples[6];
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.release();
  PE.v54.start(safe.u);
  PE.v54.press("KeyW", true);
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
