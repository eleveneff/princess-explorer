/**
 * Walk pace, Biscuit follow, map Back, kingdom aim, play beacons, garden walk.
 * Run: node tests/fixes.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shotDir = "/cursor/stores/self/artifacts/fixes";
fs.mkdirSync(shotDir, { recursive: true });
const failures = [];
function check(name, ok, detail) {
  failures.push({ name, ok: !!ok });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
}
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200);
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8896, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--disable-background-timer-throttling"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e).slice(0, 180)));
await page.evaluateOnNewDocument(() => {
  const q = [];
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => { q.push(fn); return orig(fn); };
  window.__pump = (n, dt) => {
    let now = performance.now();
    const real = performance.now.bind(performance);
    performance.now = () => now;
    for (let i = 0; i < n; i++) {
      now += dt;
      const fns = q.splice(0, q.length);
      fns.forEach((fn) => { try { fn(now); } catch (err) { /* keep pumping */ } });
    }
    performance.now = real;
  };
});
await page.setViewport({ width: 1180, height: 820 });
await page.goto("http://127.0.0.1:8896/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.fixes && window.__pump);

const result = await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  const PE = window.PrincessExplorer;
  const coins = PE.state().score;
  const castle = PE.v3 && PE.v3.castle;
  if (castle && castle.inCastle && castle.exitCastle) castle.exitCastle();
  PE.princess.position.set(0, 0, 30);
  const dog = PE.scene.getObjectByName("v34-biscuit");
  if (dog) dog.position.set(0, 0, 38);
  PE.keys.KeyW = true;
  window.__pump(12, 50);
  PE.keys.KeyW = false;
  const walked = Math.hypot(PE.princess.position.x, PE.princess.position.z - 30);
  const gap = dog ? Math.hypot(dog.position.x - PE.princess.position.x, dog.position.z - PE.princess.position.z) : 99;
  const north = PE.fixes.aimKingdom;
  PE.camera.position.set(0, 6, -8);
  PE.princess.position.set(0, 0, 0);
  const old55 = PE.v55.world;
  PE.v55.world = () => "frostmere";
  const aimed = PE.fixes.aimKingdom(0, -1);
  PE.v55.world = old55;
  const home = { i: 0, s: -1 };
  document.getElementById("zoom").click();
  const back = document.getElementById("map-back");
  const shown = back && back.style.display !== "none" && back.getBoundingClientRect().height >= 64;
  back.click();
  const hidden = back.style.display === "none";
  PE.learn.play("garden");
  const layer = document.getElementById("learn-layer");
  if (layer) layer.classList.add("show");
  const covered = window.PEWorldCovered();
  const z0 = PE.princess.position.z;
  PE.keys.KeyW = true;
  window.__pump(8, 50);
  PE.keys.KeyW = false;
  const gardenMoved = Math.abs(PE.princess.position.z - z0) > 0.4;
  if (layer) layer.classList.remove("show");
  return {
    coinsSame: PE.state().score === coins,
    walked: +walked.toFixed(2),
    gap: +gap.toFixed(2),
    aimed,
    home,
    shown, hidden, covered, gardenMoved,
    errors: 0
  };
});
check("page loads", errors.length === 0, errors[0] || "");
check("coins stay put", result.coinsSame);
check("she walks faster than the old 7.5 pace", result.walked > 8, String(result.walked));
check("Sir Biscuit follows her", result.gap < 4, String(result.gap));
check("W follows the camera in a kingdom", result.aimed && result.aimed.s > 0.5, JSON.stringify(result.aimed));
check("map Back shows and returns to the ground", result.shown && result.hidden);
check("the garden planting screen does not block walking", result.gardenMoved && result.covered === false, JSON.stringify({ covered: result.covered, gardenMoved: result.gardenMoved }));

const beacon = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const layer = document.getElementById("learn-layer");
  if (layer) layer.classList.remove("show");
  document.getElementById("intro")?.classList.add("hidden");
  PE.fixes.hold = true;
  PE.v57.world = () => "blossomvale";
  PE.v57.proofs = () => [{ id: "bees", name: "Count the bees", x: 8, z: 22 }];
  PE.princess.position.set(11, 0, 22);
  PE.camera.position.set(14, 5, 28);
  PE.camera.lookAt(8, 0.3, 22);
  PE.gate.step(0.016, 1, 0.016);
  const ring = PE.scene.getObjectByName("fix-beacons");
  const text = document.getElementById("prompt-text");
  return { ring: !!(ring && ring.visible), text: text ? text.textContent : "" };
});
check("a play beacon and the E button show near a kingdom start", beacon.ring && /Tap to play/.test(beacon.text), JSON.stringify(beacon));
await page.screenshot({ path: path.join(shotDir, "beacon.png") });

await browser.close();
await new Promise((r) => server.close(r));
const failed = failures.filter((f) => !f.ok);
console.log(failures.length - failed.length + " passed, " + failed.length + " failed");
if (failed.length) process.exit(1);
