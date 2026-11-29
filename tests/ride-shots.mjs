/**
 * Eye-height shots of the swan ride. Not part of the pass/fail suite.
 * Run: node tests/ride-shots.mjs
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
  const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm" };
  const type = types[ext] || "application/octet-stream";
  res.writeHead(200, { "content-type": type });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8818, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.goto("http://127.0.0.1:8818/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v55, { timeout: 30000 });

async function frame(fn) {
  const info = await page.evaluate(fn);
  await page.evaluate(() => {
    const welcome = document.querySelectorAll("div");
    welcome.forEach((el) => {
      if ((el.textContent || "").indexOf("Welcome!") >= 0 && el.children.length < 4) el.style.display = "none";
    });
    const PE = window.PrincessExplorer;
    if (PE.camera) PE.camera.userData.v54lag = null;
    const swan = PE.scene.getObjectByName("v54-ride-swan");
    if (swan && PE.v54.riding && PE.v54.riding()) swan.visible = true;
    PE.renderer.render(PE.scene, PE.camera);
    const pose = PE.v54.pose && PE.v54.pose();
    const ch = PE.v55.channel && PE.v55.channel();
    const swanNow = PE.scene.getObjectByName("v54-ride-swan") || PE.scene.getObjectByName("v55-channel-swan");
    let at = null;
    if (swanNow) {
      const v = new PE.gfx43.THREE.Vector3();
      swanNow.getWorldPosition(v);
      at = { x: +v.x.toFixed(1), y: +v.y.toFixed(1), z: +v.z.toFixed(1), kids: swanNow.children.length };
    }
    const THREE = PE.gfx43.THREE;
    const ndc = {};
    ["v54-shot-log", "v54-shot-rock", "v54-lily-2"].forEach((name) => {
      const o = PE.scene.getObjectByName(name);
      if (!o) return;
      const v = o.getWorldPosition(new THREE.Vector3()).project(PE.camera);
      ndc[name] = { x: +v.x.toFixed(2), y: +v.y.toFixed(2) };
    });
    return { pose, ch, swan: !!(swanNow && swanNow.visible), at, cam: { x: PE.camera.position.x, y: PE.camera.position.y, z: PE.camera.position.z }, ndc };
  }).then((info2) => console.log(JSON.stringify(info || info2)));
}

await frame(() => {
  const PE = window.PrincessExplorer;
  const intro = document.getElementById("intro");
  if (intro) intro.classList.add("hidden");
  PE.state().score = 200;
  PE.state().v45 = PE.state().v45 || { care: { owned: {} } };
  PE.state().v45.care.owned.swans = 1;
  PE.state().v54 = PE.state().v54 || {};
  PE.state().v54.frost = 1;
  PE.state().v54.cove = 1;
  PE.state().v55 = PE.state().v55 || { world: "home", gate: 1, passport: {} };
  PE.state().v55.gate = 1;
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.release();
  const far = PE.v54.samples().find((s) => s.u > 0.58 && s.u < 0.68);
  PE.v54.start(far ? far.u : 0.62);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.8);
  PE.v54.press("KeyW", false);
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "r5-swan-chase-cruise.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.camera) PE.camera.userData.v54holdCam = null;
  const rock = PE.v54.nearest(19, 18);
  PE.v54.start(Math.max(0.02, rock.s.u - 0.02));
  const pose = PE.v54.pose();
  const THREE = PE.gfx43.THREE;
  const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 2.6, 10), new THREE.MeshLambertMaterial({ color: "#6b3f22" }));
  log.rotation.z = Math.PI / 2;
  log.rotation.y = pose.yaw;
  log.scale.set(2.2, 2.2, 2.2);
  log.position.set(pose.x + tx * 5.5, 0.5, pose.z + tz * 5.5);
  log.name = "v54-shot-log";
  PE.scene.add(log);
  const stone = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), new THREE.MeshLambertMaterial({ color: "#6e655c" }));
  stone.scale.set(1.3, 0.7, 1.1);
  stone.position.set(pose.x + tx * 7.2 + tz * 1.5, 0.32, pose.z + tz * 7.2 - tx * 1.5);
  stone.name = "v54-shot-rock";
  PE.scene.add(stone);
});
await page.screenshot({ path: path.join(shot, "r5-swan-obstacle-dodge.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.camera) PE.camera.userData.v54holdCam = null;
  ["v54-shot-log", "v54-shot-rock"].forEach((name) => {
    const extra = PE.scene.getObjectByName(name);
    if (extra) extra.visible = false;
  });
  const pose = PE.v54.pose();
  const bag = PE.v54.bag();
  bag.finds = { "v54-lily-1": "lily", "v54-lily-3": "lily" };
  if (pose) {
    const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
    ["v54-lily-2", "v54-pickup-0", "v54-lily-3"].forEach((name, i) => {
      const lily = PE.scene.getObjectByName(name);
      if (!lily) return;
      lily.visible = true;
      lily.userData.holdPop = name === "v54-lily-3";
      lily.userData.pop = name === "v54-lily-3" ? 0.4 : 0;
      delete lily.userData.holdY;
      const ahead = 4.4 + i * 1.7;
      const side = (i - 1) * 0.8;
      lily.renderOrder = 8;
      lily.scale.set(1.05, 1.05, 1.05);
      lily.position.set(pose.x + tx * ahead - tz * side, 0.7, pose.z + tz * ahead + tx * side);
    });
  }
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "r5-swan-lily-collect.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  const cove = PE.v54.samples().find((s) => s.lock === "cove");
  PE.state().v54.cove = 0;
  PE.state().score = 40;
  if (PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) {
    const exit = document.getElementById("learn-exit");
    if (exit) exit.click();
  }
  PE.v54.start(Math.max(0, cove.u - 0.004));
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.35);
  PE.v54.press("KeyW", false);
});
await page.screenshot({ path: path.join(shot, "r5-swan-cove-lock.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  const exit = document.getElementById("learn-exit");
  if (exit) exit.click();
  const layer = document.getElementById("learn-layer");
  if (layer) layer.classList.remove("show");
  PE.state().v54.cove = 1;
  PE.v54.start(0.985);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.5);
  PE.v54.press("KeyA", true);
  PE.v54.steer(0.7);
  PE.v54.press("KeyA", false);
  PE.v54.press("KeyW", false);
  const pose = PE.v54.pose();
  PE.camera.userData.v54holdCam = {
    x: 2,
    y: 11,
    z: 42,
    lx: 2,
    ly: 0.2,
    lz: 56
  };
});
await page.screenshot({ path: path.join(shot, "r5-swan-coral-basin.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.camera) PE.camera.userData.v54holdCam = null;
  const exit = document.getElementById("learn-exit");
  if (exit) exit.click();
  PE.v54.stop();
  if (PE.care.boat.on()) PE.care.boat.stop();
  PE.v55.sail();
});
await new Promise((r) => setTimeout(r, 1400));
await page.evaluate(() => new Promise((resolve) => {
  const PE = window.PrincessExplorer;
  PE.v54.press("KeyA", true);
  let n = 0;
  function step() {
    n += 1;
    if (n < 110) requestAnimationFrame(step);
    else {
      PE.v54.press("KeyA", false);
      PE.renderer.render(PE.scene, PE.camera);
      resolve(PE.v55.channel());
    }
  }
  requestAnimationFrame(step);
}));
await page.screenshot({ path: path.join(shot, "r5-swan-channel-turn.png") });

await page.setViewport({ width: 390, height: 844 });
await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.v55.world() === "frostmere") PE.v55.leave();
});
await new Promise((r) => setTimeout(r, 1400));
await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.camera) PE.camera.userData.v54holdCam = null;
  PE.state().v54.frost = 1;
  PE.state().v54.cove = 1;
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.release();
  PE.v54.start(0.42);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.4);
  PE.v54.press("KeyW", false);
  document.body.classList.add("touch");
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "r5-swan-phone.png") });

await browser.close();
await new Promise((r) => server.close(r));
console.log("shots written");
