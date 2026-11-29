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
  const type = ext === ".js" ? "text/javascript" : ext === ".jpg" ? "image/jpeg" : "text/html";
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
    const pose = PE.v54.pose && PE.v54.pose();
    const swan = PE.scene.getObjectByName("v54-ride-swan");
    if (swan && pose) {
      swan.visible = true;
      const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
      PE.camera.userData.v54holdCam = {
        x: pose.x - tx * 7.4 + tz * 2.6,
        y: 4.35,
        z: pose.z - tz * 7.4 - tx * 2.6,
        lx: pose.x + tx * 1.4,
        ly: 1.2,
        lz: pose.z + tz * 1.4
      };
    } else if (PE.camera) PE.camera.userData.v54holdCam = null;
    PE.renderer.render(PE.scene, PE.camera);
    const ch = PE.v55.channel && PE.v55.channel();
    return { pose, ch, cam: { x: PE.camera.position.x, y: PE.camera.position.y, z: PE.camera.position.z } };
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
await page.screenshot({ path: path.join(shot, "swan-chase-cruise.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  const rock = PE.v54.samples().find((s) => s.u > 0.45 && s.u < 0.7) || PE.v54.samples()[40];
  PE.v54.start(Math.max(0.05, rock.u - 0.01));
  PE.v54.press("KeyA", true);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.45);
  PE.v54.press("KeyA", false);
  PE.v54.press("KeyW", false);
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "swan-obstacle-dodge.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
  const pose = PE.v54.pose();
  const lily = PE.scene.getObjectByName("v54-lily-2") || PE.scene.getObjectByName("v54-pickup-0");
  if (lily && pose) {
    lily.visible = true;
    lily.position.set(pose.x + Math.sin(pose.yaw) * 1.6, 0.5, pose.z + Math.cos(pose.yaw) * 1.6);
  }
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "swan-lily-collect.png") });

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
await page.screenshot({ path: path.join(shot, "swan-cove-lock.png") });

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
  PE.renderer.render(PE.scene, PE.camera);
});
await page.screenshot({ path: path.join(shot, "swan-coral-basin.png") });

await frame(() => {
  const PE = window.PrincessExplorer;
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
await page.screenshot({ path: path.join(shot, "swan-channel-turn.png") });

await page.setViewport({ width: 390, height: 844 });
await frame(() => {
  const PE = window.PrincessExplorer;
  if (PE.v55.world() === "frostmere") PE.v55.leave();
});
await new Promise((r) => setTimeout(r, 1400));
await frame(() => {
  const PE = window.PrincessExplorer;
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
await page.screenshot({ path: path.join(shot, "swan-phone.png") });

await browser.close();
await new Promise((r) => server.close(r));
console.log("shots written");
