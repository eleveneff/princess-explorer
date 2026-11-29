/**
 * Camera clearance, body overlap, real keys, touch, and draw calls for the swan ride.
 * Run: node tests/ride-clearance.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const failures = [];
function check(name, ok, detail = "") {
  failures.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  const ext = path.extname(full);
  const type = ext === ".js" ? "text/javascript" : ext === ".jpg" ? "image/jpeg" : "text/html";
  res.writeHead(200, { "content-type": type });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8816, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
page._errors = [];
page.on("pageerror", (e) => page._errors.push(String(e.message || e)));
page.on("response", (r) => {
  const url = r.url();
  if (r.status() >= 400 && /\/assets\//.test(url)) page._errors.push(r.status() + " " + url);
});
page.on("console", (m) => {
  const text = m.text();
  const gl = /WebGL/i.test(text) && !/PCFSoftShadowMap|swiftshader|apple-mobile/i.test(text);
  if ((m.type() === "warning" || m.type() === "error") && gl) page._errors.push(m.type() + ": " + text);
});
await page.setViewport({ width: 1280, height: 720 });
await page.goto("http://127.0.0.1:8816/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v55, { timeout: 30000 });

const touch = await page.evaluate(() => {
  const scene = document.getElementById("scene");
  const confetti = document.getElementById("confetti");
  const style = (el) => (el ? getComputedStyle(el).touchAction : "");
  return { scene: style(scene), confetti: style(confetti), canvases: [...document.querySelectorAll("canvas")].every((c) => getComputedStyle(c).touchAction === "none") };
});
check("canvases use touch-action none", touch.scene === "none" && touch.confetti === "none" && touch.canvases, JSON.stringify(touch));

const sweep = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  const intro = document.getElementById("intro");
  if (intro) intro.classList.add("hidden");
  PE.state().score = 80;
  PE.state().v45 = PE.state().v45 || { care: { owned: {} } };
  PE.state().v45.care.owned.swans = 1;
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.state().v54.frost = 1;
  PE.state().v54.cove = 1;
  function nearestMesh() {
    const cam = PE.camera.position;
    let best = 1e9;
    let name = "";
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    PE.scene.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const n = o.name || (o.parent && o.parent.name) || "";
      if (/sky|cloud|confetti/i.test(n)) return;
      box.setFromObject(o);
      if (box.isEmpty()) return;
      box.getSize(size);
      if (Math.max(size.x, size.y, size.z) > 40) return;
      const d = box.distanceToPoint(cam);
      if (d < best) { best = d; name = n || o.geometry.type; }
    });
    return { d: +best.toFixed(2), name };
  }
  function overlap() {
    const p = PE.princess.position;
    const body = new THREE.Box3(new THREE.Vector3(p.x - 0.34, p.y + 0.2, p.z - 0.34), new THREE.Vector3(p.x + 0.34, p.y + 1.45, p.z + 0.34));
    const hits = [];
    const box = new THREE.Box3();
    PE.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let n = o;
      let name = "";
      while (n) {
        if (n === PE.princess || /swan|princess|biscuit|corgi/i.test(n.name || "")) return;
        if (n.name) name = n.name;
        n = n.parent;
      }
      if (!/rock|log|dock|bridge|pine|tree|gate|sign/i.test(name)) return;
      box.setFromObject(o);
      if (!box.isEmpty() && box.intersectsBox(body)) hits.push(name);
    });
    return hits.slice(0, 4);
  }
  const spots = [];
  function shot(label) {
    PE.renderer.render(PE.scene, PE.camera);
    const near = nearestMesh();
    const calls = PE.renderer.info.render.calls;
    spots.push({ label, near, calls, overlap: overlap(), y: +PE.camera.position.y.toFixed(2) });
  }
  PE.v54.release();
  PE.princess.position.set(0, 0, 12);
  PE.camera.position.set(0, 8, 23);
  PE.camera.lookAt(0, 1.4, 12);
  shot("spawn");
  const frost = PE.v54.samples().find((s) => s.lock === "frost");
  PE.v54.start(Math.max(0, frost.u - 0.02));
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.2);
  PE.v54.press("KeyW", false);
  shot("frost-lock");
  const cove = PE.v54.samples().find((s) => s.lock === "cove");
  PE.v54.start(Math.max(0, cove.u - 0.02));
  shot("cove-lock");
  PE.v54.start(0.985);
  PE.v54.press("KeyW", true);
  PE.v54.steer(0.8);
  PE.v54.press("KeyW", false);
  shot("basin");
  PE.v54.stop();
  if (PE.care.boat.on()) PE.care.boat.stop();
  const dock = PE.scene.getObjectByName("v54-cove-dock");
  if (dock && PE.princess) {
    PE.princess.position.set(dock.position.x + 1.4, 0, dock.position.z);
    PE.camera.position.set(dock.position.x + 1.4, 3.2, dock.position.z + 5);
    PE.camera.lookAt(dock.position.x, 1, dock.position.z);
  }
  shot("cove-dock");
  return { spots, basin: spots.find((s) => s.label === "basin") };
});
sweep.spots.forEach((s) => {
  check(s.label + " camera stays 0.6 m off the nearest mesh", s.near.d >= 0.6, JSON.stringify(s));
  check(s.label + " body does not overlap a prop", s.overlap.length === 0, JSON.stringify(s.overlap));
});
const ground = sweep.spots.find((s) => s.label === "frost-lock");
const aerialCalls = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v54.look("aerial");
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.info.render.calls;
});
check("river chase frame stays within 400 draw calls", ground && ground.calls <= 400, String(ground && ground.calls));
check("aerial frame stays within 400 draw calls", aerialCalls <= 400, String(aerialCalls));

await page.evaluate(() => window.PrincessExplorer.v54.release());
await page.click("#scene");
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().v54.frost = 1;
  PE.state().v54.cove = 1;
  if (!PE.care.boat.on()) PE.care.act("swans");
  PE.v54.start(0.4);
});
const origin = await page.evaluate(() => {
  const p = window.PrincessExplorer.v54.pose();
  return { x: p.x, z: p.z };
});
await page.keyboard.down("KeyW");
const midKey = await page.evaluate(() => new Promise((resolve) => {
  let n = 0;
  function step() {
    n += 1;
    if (n < 24) requestAnimationFrame(step);
    else resolve(window.PrincessExplorer.v54.axes());
  }
  requestAnimationFrame(step);
}));
await page.keyboard.up("KeyW");
const keyed = await page.evaluate((origin) => {
  const p = window.PrincessExplorer.v54.pose();
  return { moved: Math.hypot(p.x - origin.x, p.z - origin.z), axes: null };
}, origin);
keyed.axes = midKey;
check("a real W keypress moves the boat", keyed.moved > 1 && keyed.axes && keyed.axes.fwd === 1, JSON.stringify(keyed));

await page.evaluate(() => document.body.classList.add("touch"));
const box = await page.$eval("#joy", (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
const beforeTouch = await page.evaluate(() => {
  const p = window.PrincessExplorer.v54.pose();
  return { x: p.x, z: p.z };
});
await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2 - 50);
const held = await page.evaluate(() => new Promise((resolve) => {
  let n = 0;
  function step() {
    n += 1;
    if (n < 24) requestAnimationFrame(step);
    else resolve({
      knob: document.getElementById("joy-knob").style.transform,
      axes: window.PrincessExplorer.v54.axes()
    });
  }
  requestAnimationFrame(step);
}));
await page.mouse.up();
const touched = await page.evaluate((before) => {
  const p = window.PrincessExplorer.v54.pose();
  return { moved: Math.hypot(p.x - before.x, p.z - before.z) };
}, beforeTouch);
touched.held = held;
check("a real touch on the joystick moves the boat", touched.moved > 1 && touched.held && touched.held.axes && touched.held.axes.fwd === 1, JSON.stringify(touched));

await page.keyboard.down("KeyD");
await new Promise((r) => setTimeout(r, 250));
await page.keyboard.up("KeyD");
const side = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const a = PE.v54.pose().side;
  PE.v54.press("KeyD", true);
  PE.v54.steer(0.3);
  PE.v54.press("KeyD", false);
  return { before: a, after: PE.v54.pose().side };
});
check("D still does not steer", Math.abs(side.after - side.before) < 0.2, JSON.stringify(side));

check("no page errors", page._errors.length === 0, (page._errors || []).slice(0, 3).join(" | "));
await browser.close();
await new Promise((r) => server.close(r));
const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) process.exit(1);
