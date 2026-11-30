/**
 * iPad 1180x820 shots for the Frostmere quest chain.
 * Run: node tests/frost-quest-shots.mjs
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
await new Promise((r) => server.listen(8878, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 }));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8878/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v55);
await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.state().howPlayed = 1;
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  PE.v55.use();
});
await new Promise((r) => setTimeout(r, 1600));
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("howto")?.classList.remove("show");
  PE.v55.cabin(true);
  PE.v55.look("talk");
  PE.v55.openLesson();
});
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: path.join(shot, "ipad-weather-lesson.png") });

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.answer((PE.v55.key() + 1) % 4);
});
await page.screenshot({ path: path.join(shot, "ipad-weather-teach.png") });

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("v55-next")?.click();
  const key = PE.v55.key();
  document.querySelector(`#v55-lesson button[data-p='${key}']`)?.click();
  while (PE.v55.lesson()) PE.v55.answer(PE.v55.key());
  PE.v55.cabin(false);
});

async function proofShot(id, file) {
  const info = await page.evaluate((which) => {
    const PE = window.PrincessExplorer;
    const THREE = PE.gfx43.THREE;
    document.getElementById("v55-map")?.classList.remove("show");
    while (PE.v55.lesson()) PE.v55.answer(PE.v55.key());
    PE.v55.cabin(false);
    PE.v55.release();
    const opened = PE.v55.openProof(which);
    const station = PE.scene.getObjectByName("v55-proof-" + which);
    const x = station.position.x;
    const y = station.position.y;
    const z = station.position.z;
    PE.princess.position.set(x - 1.7, y, z + 0.15);
    PE.princess.rotation.y = 0.55;
    const dog = PE.scene.getObjectByName("v34-biscuit");
    if (dog) dog.position.set(x - 2.5, y, z - 0.55);
    const cam = PE.camera;
    let chosen = null;
    for (const dist of [4.6, 5.2, 5.8, 6.6]) {
      cam.position.set(x - 1.15, y + 1.65, z + dist);
      cam.lookAt(x - 0.15, y + 1.25, z);
      cam.updateMatrixWorld(true);
      function ndc(px, py, pz) {
        const v = new THREE.Vector3(px, py, pz).project(cam);
        return { x: Math.round((v.x * 0.5 + 0.5) * 1000) / 1000, y: Math.round((-v.y * 0.5 + 0.5) * 1000) / 1000 };
      }
      const feet = ndc(PE.princess.position.x, y + 0.02, PE.princess.position.z);
      const head = ndc(PE.princess.position.x, y + 1.7, PE.princess.position.z);
      const prop = ndc(x, y + 1.55, z);
      const fit = feet.y > 0.4 && feet.y < 0.92 && head.y > 0.03 && head.y < feet.y - 0.1 && feet.x > 0.4 && prop.x > feet.x + 0.05 && prop.x < 0.94;
      chosen = { dist, feet, head, prop, fit, opened: opened.ok, side: document.getElementById("v55-lesson").classList.contains("side") };
      if (fit) break;
    }
    PE.v55.look("hold");
    PE.renderer.render(PE.scene, PE.camera);
    return chosen;
  }, id);
  console.log(id, JSON.stringify(info));
  await new Promise((r) => setTimeout(r, 280));
  await page.screenshot({ path: path.join(shot, file) });
}
await proofShot("thermo", "ipad-frost-thermo.png");
await proofShot("depth", "ipad-frost-depth.png");
await proofShot("clouds", "ipad-frost-clouds.png");
await proofShot("cycle", "ipad-frost-cycle.png");
await proofShot("chart", "ipad-frost-chart.png");

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  while (PE.v55.lesson()) PE.v55.answer(PE.v55.key());
  PE.v55.proofs().forEach((spot) => {
    if (PE.v55.quest()[spot.id]) return;
    PE.v55.openProof(spot.id);
    while (PE.v55.lesson()) PE.v55.answer(PE.v55.key());
  });
  PE.v55.map("frost");
});
await new Promise((r) => setTimeout(r, 200));
await page.screenshot({ path: path.join(shot, "ipad-weather-passport.png") });
await browser.close();
server.close();
