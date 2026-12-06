/**
 * Before/after iPad shots for the close-up polish pass.
 * Run: node tests/polish-shots.mjs before|after
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const tag = process.argv[2] === "after" || process.argv[2] === "faces" ? "after" : "before";
const facesOnly = process.argv[2] === "faces";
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
await new Promise((r) => server.listen(8891, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8891/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.princess);
await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  const PE = window.PrincessExplorer;
  PE.state().howPlayed = 1;
  const prev = PE.renderer.render.bind(PE.renderer);
  const lock = { on: false, px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, dog: null };
  PE.renderer.render = function (scene, camera) {
    if (lock.on) {
      camera.position.set(lock.px, lock.py, lock.pz);
      camera.lookAt(lock.lx, lock.ly, lock.lz);
      const dog = PE.scene.getObjectByName("v34-biscuit");
      if (dog && lock.dog) {
        dog.position.set(lock.dog[0], lock.dog[1], lock.dog[2]);
        dog.rotation.y = lock.dog[3];
      }
    }
    return prev(scene, camera);
  };
  window.__lockCam = (cfg) => Object.assign(lock, cfg, { on: true });
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function snap(name, setup) {
  const info = await page.evaluate(setup);
  await wait(350);
  await page.screenshot({ path: path.join(shot, tag + "-" + name + ".png") });
  console.log(tag, name, JSON.stringify(info));
}
await snap("face-front", () => {
  const PE = window.PrincessExplorer;
  const castle = PE.v3 && PE.v3.castle;
  if (castle && castle.inCastle && castle.exitCastle) castle.exitCastle();
  const y = PE.groundH ? +PE.groundH(6.1, 5.9) || 0 : 0;
  PE.princess.position.set(6.1, y, 5.9);
  PE.princess.rotation.y = 0;
  const dog = PE.scene.getObjectByName("v34-biscuit");
  window.__lockCam({ px: 6.35, py: y + 1.25, pz: 8.9, lx: 6.5, ly: y + 0.85, lz: 6.15, dog: [7.35, y, 7.15, -0.8] });
  return { y, calls: PE.renderer.info.render.calls };
});
await snap("face-threeq", () => {
  const PE = window.PrincessExplorer;
  const y = PE.princess.position.y;
  PE.princess.rotation.y = 1.15;
  const dog = PE.scene.getObjectByName("v34-biscuit");
  window.__lockCam({ px: 8.1, py: y + 1.2, pz: 7.9, lx: 6.4, ly: y + 0.9, lz: 6.0, dog: [7.15, y, 6.85, 0.9] });
  return { calls: PE.renderer.info.render.calls };
});
if (facesOnly) {
  await browser.close();
  server.close();
  process.exit(0);
}
const frost = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  window.__lockCam({ on: false });
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  return PE.v55.use();
});
console.log("enter frost", frost);
await wait(1600);
await snap("frost", () => {
  const PE = window.PrincessExplorer;
  PE.v55.look("ground");
  PE.renderer.render(PE.scene, PE.camera);
  return { world: PE.v55.world(), calls: PE.renderer.info.render.calls };
});
await page.evaluate(() => window.PrincessExplorer.v55.leave(true));
await wait(1400);
const cove = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__lockCam({ on: false });
  const g = PE.v56.gate();
  PE.princess.position.set(g.x + 1.2, 0, g.z + 1.2);
  return PE.v56.use();
});
console.log("enter cove", cove);
await wait(1600);
await snap("cove", () => {
  const PE = window.PrincessExplorer;
  PE.v56.look("exterior");
  PE.renderer.render(PE.scene, PE.camera);
  return { world: PE.v56.world(), calls: PE.renderer.info.render.calls };
});
await page.evaluate(() => window.PrincessExplorer.v56.leave(true));
await wait(1400);
await snap("swan", () => {
  const PE = window.PrincessExplorer;
  window.__lockCam({ on: false });
  if (PE.v54.look) PE.v54.look("bridge");
  const boat = PE.scene.getObjectByName("care-swan-boat") || PE.scene.getObjectByName("v54-ride-swan");
  const p = new PE.gfx43.THREE.Vector3();
  if (boat) boat.getWorldPosition(p);
  else p.set(0, 0, 11);
  window.__lockCam({ on: true, px: p.x + 7.2, py: p.y + 2.1, pz: p.z + 1.4, lx: p.x, ly: p.y + 1.15, lz: p.z });
  return { calls: PE.renderer.info.render.calls, boat: !!boat, x: +p.x.toFixed(1), z: +p.z.toFixed(1) };
});
await browser.close();
server.close();
