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
  let id = 0;
  window.requestAnimationFrame = (fn) => { q.push(fn); return ++id; };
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

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  window.__clear = () => ["KeyW", "KeyA", "KeyS", "KeyZ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].forEach((k) => { PE.keys[k] = false; });
  window.__basis = () => {
    const p = PE.princess.position;
    const c = PE.camera.position;
    let fx = p.x - c.x, fz = p.z - c.z;
    const len = Math.hypot(fx, fz) || 1;
    fx /= len; fz /= len;
    return { fx, fz, rx: -fz, rz: fx };
  };
  window.__dog = () => {
    const dog = PE.scene.getObjectByName("v34-biscuit");
    if (!dog) return { found: false, gap: 99, vis: false };
    const w = new THREE.Vector3();
    dog.updateWorldMatrix(true, false);
    dog.getWorldPosition(w);
    const p = PE.princess.position;
    return {
      found: true,
      gap: +Math.hypot(w.x - p.x, w.z - p.z).toFixed(2),
      vis: !!dog.visible,
      onScene: dog.parent === PE.scene
    };
  };
  window.__outdoors = () => {
    document.getElementById("intro")?.classList.add("hidden");
    const c = PE.v3 && PE.v3.castle;
    if (c && c.exitCastle) c.exitCastle();
    if (c) c.inCastle = false;
    const moat = PE.scene.getObjectByName("v34-moat");
    if (moat) moat.visible = true;
    PE.princess.position.set(-18, 0, 30);
    window.__clear();
    window.__pump(4, 16);
    if (c && c.inCastle && c.exitCastle) { c.exitCastle(); c.inCastle = false; PE.princess.position.set(-18, 0, 30); }
  };
  window.__nudge = (key) => {
    window.__clear();
    window.__pump(6, 16);
    const b = window.__basis();
    const x0 = PE.princess.position.x, z0 = PE.princess.position.z;
    PE.keys[key] = true;
    window.__pump(10, 50);
    PE.keys[key] = false;
    const dx = PE.princess.position.x - x0, dz = PE.princess.position.z - z0;
    const dist = Math.hypot(dx, dz);
    return {
      dist: +dist.toFixed(2),
      fwd: +((dx * b.fx + dz * b.fz)).toFixed(2),
      right: +((dx * b.rx + dz * b.rz)).toFixed(2),
      speed: +((dist / 0.5)).toFixed(2)
    };
  };
  window.__walk = (key) => {
    window.__outdoors();
    PE.princess.position.set(-18, 0, 30);
    window.__clear();
    const x0 = PE.princess.position.x, z0 = PE.princess.position.z;
    PE.keys[key] = true;
    window.__pump(24, 50);
    PE.keys[key] = false;
    return {
      moved: +Math.hypot(PE.princess.position.x - x0, PE.princess.position.z - z0).toFixed(2),
      dog: window.__dog(),
      castle: !!(PE.v3 && PE.v3.castle && PE.v3.castle.inCastle),
      end: { x: +PE.princess.position.x.toFixed(1), z: +PE.princess.position.z.toFixed(1) }
    };
  };
});

const result = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const coins = PE.state().score;
  window.__outdoors();
  const keys = {};
  ["KeyW", "KeyZ", "KeyA", "KeyS", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].forEach((k) => {
    if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
    PE.princess.position.set(-18, 0, 30);
    PE.princess.rotation.y = Math.PI;
    PE.camera.position.set(-18, 4, 36);
    PE.camera.lookAt(-18, 1, 30);
    keys[k] = window.__nudge(k);
  });
  window.__outdoors();
  if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
  PE.princess.position.set(-18, 0, 30);
  const homeWalk = window.__walk("KeyS");
  window.__outdoors();
  PE.camera.position.set(0, 6, -8);
  PE.princess.position.set(0, 0, 0);
  const old55 = PE.v55.world;
  PE.v55.world = () => "frostmere";
  const castleOn = !!(PE.v3 && PE.v3.castle && PE.v3.castle.inCastle);
  const aimed = castleOn ? null : PE.fixes.aimKingdom(0, -1);
  const strafe = castleOn ? null : PE.fixes.aimKingdom(1, 0);
  PE.v55.world = old55;
  if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
  PE.princess.position.set(-18, 0, 30);
  window.__pump(12, 50);
  document.getElementById("zoom").click();
  const back = document.getElementById("map-back");
  const shown = back && back.style.display !== "none" && back.getBoundingClientRect().height >= 64;
  const mapDog = window.__dog();
  back.click();
  const hidden = back.style.display === "none";
  PE.learn.play("garden");
  const layer = document.getElementById("learn-layer");
  if (layer) layer.classList.remove("show");
  const covered = window.PEWorldCovered();
  window.__outdoors();
  if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
  PE.princess.position.set(-18, 0, 30);
  const z0 = PE.princess.position.z;
  PE.keys.KeyW = true;
  window.__pump(8, 50);
  PE.keys.KeyW = false;
  const gardenMoved = Math.abs(PE.princess.position.z - z0) > 0.4;
  const joy = document.getElementById("joy");
  let stick = null;
  if (joy) {
    joy.style.display = "block";
    joy.style.width = "120px";
    joy.style.height = "120px";
    const r = joy.getBoundingClientRect();
    if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
    PE.princess.position.set(-18, 0, 30);
    PE.camera.position.set(-18, 4, 36);
    PE.camera.lookAt(-18, 1, 30);
    window.__pump(4, 16);
    const b = window.__basis();
    const x0 = PE.princess.position.x, z0 = PE.princess.position.z;
    joy.dispatchEvent(new PointerEvent("pointerdown", { clientX: r.left + r.width / 2, clientY: r.top + 8, pointerId: 1, bubbles: true }));
    window.__pump(8, 50);
    joy.dispatchEvent(new PointerEvent("pointerup", { clientX: r.left + r.width / 2, clientY: r.top + 8, pointerId: 1, bubbles: true }));
    const dx = PE.princess.position.x - x0, dz = PE.princess.position.z - z0;
    stick = { dist: +Math.hypot(dx, dz).toFixed(2), fwd: +((dx * b.fx + dz * b.fz)).toFixed(2) };
  }
  if (PE.save) PE.save();
  return {
    coinsSame: PE.state().score === coins,
    version: window.__GAME_VERSION__,
    saveKey: Object.keys(localStorage).find((k) => k.indexOf("princess-explorer-save") === 0) || "",
    keys, homeWalk, aimed, strafe, shown, hidden, mapDog, covered, gardenMoved, stick
  };
});
function axisOk(move, axis) {
  if (!move || move.dist < 4) return false;
  if (axis === "fwd") return move.fwd > move.dist * 0.7;
  if (axis === "back") return move.fwd < -move.dist * 0.7;
  if (axis === "right") return move.right > move.dist * 0.7;
  return move.right < -move.dist * 0.7;
}
check("page loads", errors.length === 0, errors[0] || "");
check("coins stay put", result.coinsSame);
check("the version label is 6.0 and the save key is unchanged", result.version === "v6.0" && result.saveKey === "princess-explorer-save-v1", result.version + " " + result.saveKey);
check("she walks about 20 m at the home pace", result.homeWalk.moved > 18 && result.homeWalk.moved < 40 && result.keys.KeyW.speed > 12 && result.keys.KeyW.speed < 22, JSON.stringify(result.homeWalk));
check("Sir Biscuit stays within 3 m after that walk", result.homeWalk.dog.found && result.homeWalk.dog.gap < 3 && result.homeWalk.dog.vis && !result.homeWalk.castle, JSON.stringify(result.homeWalk));
check("W and up go forward, Z and down go back", axisOk(result.keys.KeyW, "fwd") && axisOk(result.keys.ArrowUp, "fwd") && axisOk(result.keys.KeyZ, "back") && axisOk(result.keys.ArrowDown, "back"), JSON.stringify(result.keys));
check("A and left go left, S and right go right", axisOk(result.keys.KeyA, "left") && axisOk(result.keys.ArrowLeft, "left") && axisOk(result.keys.KeyS, "right") && axisOk(result.keys.ArrowRight, "right"), JSON.stringify(result.keys));
check("kingdom W is camera-forward and S is camera-right", result.aimed && result.aimed.s > 0.5 && result.strafe && result.strafe.i < -0.5, JSON.stringify({ aimed: result.aimed, strafe: result.strafe }));
check("map Back shows and returns to the ground", result.shown && result.hidden);
check("Biscuit is still with her on the map", result.mapDog.gap < 3, JSON.stringify(result.mapDog));
check("the garden planting screen does not block walking", result.gardenMoved && result.covered === false, JSON.stringify({ covered: result.covered, gardenMoved: result.gardenMoved }));
check("the joystick sends her forward", result.stick && result.stick.dist > 2 && result.stick.fwd > 1, JSON.stringify(result.stick));

for (const name of ["frostmere", "cove", "blossomvale"]) {
  const started = await page.evaluate((name) => {
    const PE = window.PrincessExplorer;
    window.__outdoors();
    PE.state().score = 400;
    const api = name === "frostmere" ? PE.v55 : name === "cove" ? PE.v56 : PE.v57;
    return { ok: api.enter(), world: api.world() };
  }, name);
  await new Promise((r) => setTimeout(r, 1500));
  const trip = await page.evaluate((name) => {
    const PE = window.PrincessExplorer;
    const api = name === "frostmere" ? PE.v55 : name === "cove" ? PE.v56 : PE.v57;
    if (name === "cove") {
      PE.princess.position.set(0, 0, -6);
      PE.princess.rotation.y = Math.PI;
    }
    window.__clear();
    window.__pump(16, 16);
    const keys = {};
    ["KeyZ", "KeyA", "KeyS", "ArrowUp", "ArrowRight", "KeyW"].forEach((k) => { keys[k] = window.__nudge(k); });
    const walk = window.__walk("KeyW");
    return { world: api.world(), keys, walk, version: window.__GAME_VERSION__ };
  }, name);
  const speed = trip.keys.KeyW && trip.keys.KeyW.speed;
  check(name + " opens", started.ok !== false && trip.world === name, JSON.stringify({ started, world: trip.world }));
  check(name + " W is forward and S is right", axisOk(trip.keys.KeyW, "fwd") && axisOk(trip.keys.KeyS, "right") && axisOk(trip.keys.ArrowUp, "fwd") && axisOk(trip.keys.ArrowRight, "right"), JSON.stringify(trip.keys));
  check(name + " pace matches home", speed > 12 && speed < 22 && trip.walk.moved > 16, JSON.stringify({ speed, moved: trip.walk.moved }));
  check(name + " Biscuit stays within 3 m", trip.walk.dog.found && trip.walk.dog.gap < 3 && trip.walk.dog.vis && !trip.walk.castle, JSON.stringify(trip.walk));
  await page.evaluate((name) => {
    const PE = window.PrincessExplorer;
    const api = name === "frostmere" ? PE.v55 : name === "cove" ? PE.v56 : PE.v57;
    if (api.world() === name && api.leave) api.leave();
  }, name);
  await new Promise((r) => setTimeout(r, 1400));
}

const restored = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__outdoors();
  PE.princess.position.set(-18, 0, 30);
  const s = PE.state();
  if (s.v55) s.v55.world = "home";
  if (s.v56) s.v56.world = "home";
  if (s.v57) s.v57.world = "home";
  if (PE.save) PE.save();
  return s.pos || null;
});
await page.reload({ waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.fixes && window.__pump);
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  window.__clear = () => ["KeyW", "KeyA", "KeyS", "KeyZ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].forEach((k) => { PE.keys[k] = false; });
  window.__dog = () => {
    const dog = PE.scene.getObjectByName("v34-biscuit");
    if (!dog) return { found: false, gap: 99 };
    const w = new THREE.Vector3();
    dog.updateWorldMatrix(true, false);
    dog.getWorldPosition(w);
    const p = PE.princess.position;
    return { found: true, gap: +Math.hypot(w.x - p.x, w.z - p.z).toFixed(2), vis: !!dog.visible };
  };
  window.__outdoors = () => {
    document.getElementById("intro")?.classList.add("hidden");
    const c = PE.v3 && PE.v3.castle;
    if (c && c.exitCastle) c.exitCastle();
    if (c) c.inCastle = false;
    window.__pump(8, 16);
  };
});
const afterReload = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__outdoors();
  if (PE.princess) PE.princess.position.set(-18, 0, 30);
  window.__clear();
  PE.keys.KeyW = true;
  window.__pump(30, 50);
  PE.keys.KeyW = false;
  if (PE.save) PE.save();
  return { dog: window.__dog(), version: window.__GAME_VERSION__, save: Object.keys(localStorage).find((k) => k.indexOf("princess-explorer-save") === 0) || "" };
});
check("after a save and reload Biscuit still follows", afterReload.dog.gap < 3 && afterReload.dog.vis && afterReload.version === "v6.0" && afterReload.save === "princess-explorer-save-v1", JSON.stringify(afterReload));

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
