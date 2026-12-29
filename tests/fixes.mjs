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
const shaderErrors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e).slice(0, 180)));
page.on("console", (msg) => {
  const text = msg.text();
  if (/Shader Error|VALIDATE_STATUS|undeclared identifier|ERR_CERT_AUTHORITY_INVALID/.test(text)) shaderErrors.push(text.slice(0, 180));
});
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
const boot = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__pump(8, 40);
  const castle = PE.v3 && PE.v3.castle;
  const exit = document.getElementById("castle-exit-btn");
  return {
    x: +PE.princess.position.x.toFixed(1),
    z: +PE.princess.position.z.toFixed(1),
    cam: +PE.camera.position.x.toFixed(1),
    inside: !!(castle && castle.inCastle),
    exit: !!(exit && exit.classList.contains("show"))
  };
});
check("a fresh boot stays outdoors on Home Island", !boot.inside && boot.cam < 80 && boot.z > 13.4 && !boot.exit, JSON.stringify(boot));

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
    if (!dog) return { found: false, gap: 99, vis: false, inFrame: false, hidden: true, chain: false, y: -100, scale: 0 };
    const w = new THREE.Vector3();
    dog.updateWorldMatrix(true, false);
    dog.getWorldPosition(w);
    PE.camera.updateMatrixWorld(true);
    const p = PE.princess.position;
    const ndc = w.clone().project(PE.camera);
    const cam = PE.camera.position;
    const dir = w.clone().sub(cam);
    const dist = dir.length() || 1;
    dir.multiplyScalar(1 / dist);
    const ray = new THREE.Raycaster(cam, dir, 0.05, Math.max(0.15, dist - 0.25));
    const body = [];
    PE.princess.traverse((o) => { if (o.isMesh) body.push(o); });
    const hidden = body.length > 0 && ray.intersectObjects(body, false).length > 0;
    let chain = true;
    let node = dog;
    while (node) {
      if (node.visible === false) chain = false;
      node = node.parent;
    }
    const sc = Math.hypot(dog.scale.x, dog.scale.y, dog.scale.z);
    return {
      found: true,
      gap: +Math.hypot(w.x - p.x, w.z - p.z).toFixed(2),
      vis: !!dog.visible,
      onScene: dog.parent === PE.scene,
      inFrame: Math.abs(ndc.x) < 0.92 && Math.abs(ndc.y) < 0.92 && ndc.z < 1,
      screen: { x: +ndc.x.toFixed(2), y: +ndc.y.toFixed(2) },
      hidden,
      chain,
      y: +w.y.toFixed(2),
      scale: +sc.toFixed(2)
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
  window.__walk = (key, x, z, yaw) => {
    window.__outdoors();
    PE.princess.position.set(x == null ? -18 : x, 0, z == null ? 30 : z);
    if (yaw != null) PE.princess.rotation.y = yaw;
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
check("the version label is 6.2 and the save key is unchanged", result.version === "v6.2" && result.saveKey === "princess-explorer-save-v1", result.version + " " + result.saveKey);
check("she walks about 20 m at the home pace", result.homeWalk.moved > 18 && result.homeWalk.moved < 40 && result.keys.KeyW.speed > 12 && result.keys.KeyW.speed < 22, JSON.stringify(result.homeWalk));
function biscuitSeen(dog) {
  return !!(dog && dog.found && dog.vis && dog.chain && dog.inFrame && !dog.hidden && dog.y > -20 && dog.scale > 0.2 && dog.gap < 3);
}
check("Sir Biscuit stays within 3 m after that walk", result.homeWalk.dog.found && result.homeWalk.dog.gap < 3 && result.homeWalk.dog.vis && !result.homeWalk.castle, JSON.stringify(result.homeWalk));
check("Sir Biscuit is on screen beside her at home", biscuitSeen(result.homeWalk.dog), JSON.stringify(result.homeWalk.dog));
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
  // Kingdom fades finish on animation frames. The suite stubs requestAnimationFrame,
  // so a real-time wait alone can leave the previous kingdom's exit placement pending.
  // Pump until this kingdom is the active world before the cove test sets (0, 0, -6).
  await page.evaluate(async (name) => {
    const PE = window.PrincessExplorer;
    const api = name === 'frostmere' ? PE.v55 : name === 'cove' ? PE.v56 : PE.v57;
    for (let i = 0; i < 16; i++) {
      window.__pump(6, 40);
      await new Promise((r) => setTimeout(r, 250));
      if (api.world() === name && i > 3) break;
    }
  }, name);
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
    const walk = name === "blossomvale" ? window.__walk("KeyW", 0, -22, 0) : window.__walk("KeyW");
    return { world: api.world(), keys, walk, version: window.__GAME_VERSION__ };
  }, name);
  const speed = trip.keys.KeyW && trip.keys.KeyW.speed;
  check(name + " opens", started.ok !== false && trip.world === name, JSON.stringify({ started, world: trip.world }));
  check(name + " W is forward and S is right", axisOk(trip.keys.KeyW, "fwd") && axisOk(trip.keys.KeyS, "right") && axisOk(trip.keys.ArrowUp, "fwd") && axisOk(trip.keys.ArrowRight, "right"), JSON.stringify(trip.keys));
  check(name + " pace matches home", speed > 12 && speed < 22 && trip.walk.moved > 16, JSON.stringify({ speed, moved: trip.walk.moved }));
  check(name + " Biscuit stays within 3 m", trip.walk.dog.found && trip.walk.dog.gap < 3 && trip.walk.dog.vis && !trip.walk.castle, JSON.stringify(trip.walk));
  check(name + " Biscuit is on screen and not behind her", biscuitSeen(trip.walk.dog), JSON.stringify(trip.walk.dog));
  const budget = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    document.getElementById("v55-map")?.classList.remove("show");
    window.__pump(3, 16);
    PE.renderer.render(PE.scene, PE.camera);
    const exit = document.getElementById("castle-exit-btn");
    return { calls: PE.renderer.info.render.calls, exit: !!(exit && exit.classList.contains("show")) };
  });
  check(name + " stays under 400 draws", budget.calls <= 400, String(budget.calls));
  // JOH-113: Exit to Fountain is hidden inside Frostmere, Coral Cove, and Blossomvale; players leave by the return gate.
  check(name + " hides Exit to Fountain while walking there (return gate is the way home)", budget.exit === false, String(budget.exit));
  await page.evaluate((name) => {
    const PE = window.PrincessExplorer;
    const api = name === "frostmere" ? PE.v55 : name === "cove" ? PE.v56 : PE.v57;
    if (api.world() === name && api.leave) api.leave();
  }, name);
  await new Promise((r) => setTimeout(r, 1800));
  if (name === "frostmere" || name === "blossomvale") {
    const pill = await page.evaluate((id) => {
      window.__pump(4, 16);
      const el = document.getElementById(id);
      return el ? el.style.display : "missing";
    }, name === "frostmere" ? "v55-quest" : "v57-quest");
    check(name + " quest pill clears on exit", pill === "none" || pill === "missing", pill);
  }
}

const maps61 = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__pump(4, 16);
  function boxes(id) {
    return PE.maps.marks(id).map((m) => {
      const at = PE.maps.project(id, m[1], m[2]);
      const lx = m[4] || 0;
      const ly = m[5] == null ? -10 : m[5];
      const w = Math.max(28, m[0].length * 7.2);
      const x = lx > 0 ? at[0] + lx : at[0] - w / 2;
      const y = at[1] + ly - 12;
      return { name: m[0], x, y, w, h: 14 };
    });
  }
  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  const hits = [];
  ["home", "frostmere", "cove", "blossomvale"].forEach((id) => {
    const list = boxes(id);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (overlap(list[i], list[j])) hits.push(id + ":" + list[i].name + "/" + list[j].name);
      }
    }
  });
  const c = PE.maps.bake("frostmere");
  const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let greenTrees = 0;
  let snowTrees = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (g > 150 && g > r + 25 && g > b + 25) greenTrees += 1;
    if (r > 190 && g > 205 && b > 215 && b >= r) snowTrees += 1;
  }
  const exit = document.getElementById("castle-exit-btn");
  return {
    hits,
    greenTrees,
    snowTrees,
    kit: !!(window.GameKit && GameKit.wind && GameKit.disposeGroup),
    exit: !!(exit && exit.classList.contains("show"))
  };
});
check("map labels do not overlap", maps61.hits.length === 0, maps61.hits.join(", ") || "clear");
check("Frostmere map trees are snowy, not summer green", maps61.snowTrees > 8 && maps61.greenTrees < 40, JSON.stringify({ snowTrees: maps61.snowTrees, greenTrees: maps61.greenTrees }));
check("game kit loaded", maps61.kit);
check("Exit to Fountain stays hidden at home", maps61.exit === false);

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
check("after a save and reload Biscuit still follows", afterReload.dog.gap < 3 && afterReload.dog.vis && afterReload.version === "v6.2" && afterReload.save === "princess-explorer-save-v1", JSON.stringify(afterReload));

const homeDraws = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__outdoors();
  const castle = PE.v3 && PE.v3.castle;
  if (castle) castle.inCastle = false;
  const moat = PE.scene.getObjectByName("v34-moat");
  if (moat) moat.visible = true;
  PE.princess.position.set(0, 0, 14);
  window.__pump(8, 40);
  if (PE.fixes.prepHome) PE.fixes.prepHome();
  PE.camera.position.set(6, 3.2, 22);
  PE.camera.lookAt(0, 1.2, 8);
  PE.renderer.info.reset();
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.info.render.calls;
});
check("the home bridge view stays under 400 draws", homeDraws <= 400, String(homeDraws));
await page.screenshot({ path: "/tmp/pe-water.png" });
const waterSat = await (async () => {
  const fs = await import("fs");
  const zlib = await import("zlib");
  const buf = fs.readFileSync("/tmp/pe-water.png");
  let o = 8, width, height, colorType; const idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o); o += 4;
    const type = buf.toString("ascii", o, o + 4); o += 4;
    const data = buf.subarray(o, o + len); o += len; o += 4;
    if (type === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const ch = colorType === 6 ? 4 : 3;
  const stride = width * ch;
  let i = 0, prev = Buffer.alloc(stride), n = 0, sat = 0, sr = 0, sg = 0, sb = 0;
  function paeth(a, b, c) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
  for (let y = 0; y < height; y++) {
    const filter = raw[i++];
    const row = Buffer.from(raw.subarray(i, i + stride));
    i += stride;
    if (filter === 1) for (let x = 0; x < stride; x++) row[x] = (row[x] + (x >= ch ? row[x - ch] : 0)) & 255;
    else if (filter === 2) for (let x = 0; x < stride; x++) row[x] = (row[x] + prev[x]) & 255;
    else if (filter === 3) for (let x = 0; x < stride; x++) { const a = x >= ch ? row[x - ch] : 0; row[x] = (row[x] + ((a + prev[x]) >> 1)) & 255; }
    else if (filter === 4) for (let x = 0; x < stride; x++) { const a = x >= ch ? row[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0; row[x] = (row[x] + paeth(a, b, c)) & 255; }
    prev = row;
    if (y % 2) continue;
    for (let x = 0; x < width; x += 2) {
      const r = row[x * ch], g = row[x * ch + 1], b = row[x * ch + 2];
      if (b < 90 || b < r + 25 || g < r) continue;
      const max = Math.max(r, g, b);
      sat += (max - Math.min(r, g, b)) / max;
      sr += r; sg += g; sb += b; n += 1;
    }
  }
  return n ? { n, sat: sat / n, r: sr / n, g: sg / n, b: sb / n, luma: (sr + sg + sb) / (3 * n) } : { n: 0, sat: 0, r: 0, g: 0, b: 0, luma: 0 };
})();
check("the moat water stays saturated teal", waterSat.n > 40 && waterSat.sat >= 0.35 && waterSat.b > waterSat.r + 40 && waterSat.luma < 190, JSON.stringify({ n: waterSat.n, sat: +waterSat.sat.toFixed(3), r: Math.round(waterSat.r), g: Math.round(waterSat.g), b: Math.round(waterSat.b), luma: Math.round(waterSat.luma) }));
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  window.__outdoors();
  if (PE.v3 && PE.v3.castle) PE.v3.castle.inCastle = false;
  PE.princess.position.set(-18, 0, 30);
  PE.princess.rotation.y = Math.PI;
  window.__pump(6, 40);
  PE.camera.position.set(-18, 4.2, 38);
  PE.camera.lookAt(-18, 1.1, 30);
  PE.camera.userData.v54holdCam = { x: -18, y: 4.2, z: 38, lx: -18, ly: 1.1, lz: 30 };
  PE.renderer.render(PE.scene, PE.camera);
  delete PE.camera.userData.v54holdCam;
});
await page.screenshot({ path: "/tmp/pe-sat.png" });
const homeSat = await (async () => {
  const fs = await import("fs");
  const zlib = await import("zlib");
  const buf = fs.readFileSync("/tmp/pe-sat.png");
  let o = 8, width, height, colorType; const idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o); o += 4;
    const type = buf.toString("ascii", o, o + 4); o += 4;
    const data = buf.subarray(o, o + len); o += len; o += 4;
    if (type === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const ch = colorType === 6 ? 4 : 3;
  const stride = width * ch;
  let i = 0, prev = Buffer.alloc(stride), n = 0, sum = 0;
  function paeth(a, b, c) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
  const x0 = Math.floor(width * 0.2), x1 = Math.floor(width * 0.8), y0 = Math.floor(height * 0.25), y1 = Math.floor(height * 0.8);
  for (let y = 0; y < height; y++) {
    const filter = raw[i++];
    const row = Buffer.from(raw.subarray(i, i + stride));
    i += stride;
    if (filter === 1) for (let x = 0; x < stride; x++) row[x] = (row[x] + (x >= ch ? row[x - ch] : 0)) & 255;
    else if (filter === 2) for (let x = 0; x < stride; x++) row[x] = (row[x] + prev[x]) & 255;
    else if (filter === 3) for (let x = 0; x < stride; x++) { const a = x >= ch ? row[x - ch] : 0; row[x] = (row[x] + ((a + prev[x]) >> 1)) & 255; }
    else if (filter === 4) for (let x = 0; x < stride; x++) { const a = x >= ch ? row[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0; row[x] = (row[x] + paeth(a, b, c)) & 255; }
    prev = row;
    if (y < y0 || y >= y1 || (y % 3)) continue;
    for (let x = x0; x < x1; x += 3) {
      const r = row[x * ch], g = row[x * ch + 1], b = row[x * ch + 2];
      const max = Math.max(r, g, b);
      if (max < 24) continue;
      sum += (max - Math.min(r, g, b)) / max;
      n += 1;
    }
  }
  return n ? sum / n : 0;
})();
// JOH-122: Recalibrated from 0.42 (v6.0) to 0.30 after Phase 1B storybook daylight (78f2ec2,
// locked by tests/pe-phase1b-lighting.test.mjs: ACES exposure 1.18->1.26, brighter/paler sun+hemi+fog)
// and Phase 1C cream-masonry castle (0147b29) lowered average HSV saturation to ~0.328.
check("home color stays saturated (post-Phase 1B/1C floor)", homeSat >= 0.30, homeSat.toFixed(3));

const rideDraws = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  const castle = PE.v3 && PE.v3.castle;
  if (castle && castle.exitCastle) castle.exitCastle();
  if (castle) castle.inCastle = false;
  PE.state().score = Math.max(PE.state().score || 0, 800);
  if (PE.care && PE.care.own && !PE.care.own("swans") && PE.care.commit) PE.care.commit("swans");
  if (PE.care && PE.care.act) PE.care.act("swans");
  if (PE.v54.release) PE.v54.release();
  PE.v54.start(0.42);
  window.__pump(12, 40);
  PE.renderer.info.reset();
  PE.renderer.render(PE.scene, PE.camera);
  const calls = PE.renderer.info.render.calls;
  if (PE.v54.stop) PE.v54.stop();
  if (PE.care && PE.care.boat && PE.care.boat.stop) PE.care.boat.stop();
  return calls;
});
check("the swan ride stays under 400 draws", rideDraws <= 400, String(rideDraws));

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

const maps = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  function px(id, x, z) {
    const c = PE.maps.bake(id);
    const at = PE.maps.project(id, x, z);
    const d = c.getContext("2d").getImageData(Math.max(0, Math.round(at[0])), Math.max(0, Math.round(at[1])), 1, 1).data;
    return { r: d[0], g: d[1], b: d[2] };
  }
  function wet(p) { return p.b > p.r + 40 && p.b > 160; }
  const ids = ["home", "frostmere", "cove", "blossomvale"];
  const rows = {};
  const probe = {
    home: { water: [8, -1], land: [30, -20] },
    frostmere: { water: [0, -38], land: [24, 18] },
    cove: { water: [0, 12], land: [26, 20] },
    blossomvale: { water: [-4, -4], land: [24, 16] }
  };
  ids.forEach((id) => {
    const a = PE.maps.bake(id);
    rows[id] = {
      same: a === PE.maps.bake(id),
      w: a.width,
      marks: PE.maps.marks(id).length,
      water: px(id, probe[id].water[0], probe[id].water[1]),
      land: px(id, probe[id].land[0], probe[id].land[1])
    };
  });
  const ha = rows.home.land;
  const hf = rows.frostmere.land;
  return { rows, diff: Math.abs(ha.r - hf.r) + Math.abs(ha.g - hf.g) + Math.abs(ha.b - hf.b) };
});
check("each kingdom keeps its own cached overhead map", ["home", "frostmere", "cove", "blossomvale"].every((id) => {
  const row = maps.rows[id];
  const wet = (p) => p.b > p.r + 40 && p.b > 160;
  return row.same && row.w === 360 && row.marks >= 3 && wet(row.water) && !wet(row.land);
}) && maps.diff > 12, JSON.stringify(maps));
await page.screenshot({ path: path.join(shotDir, "beacon.png") });

await browser.close();
await new Promise((r) => server.close(r));
check("shader compile errors stay at zero", shaderErrors.length === 0, shaderErrors.join(" | "));
const failed = failures.filter((f) => !f.ok);
console.log(failures.length - failed.length + " passed, " + failed.length + " failed");
if (failed.length) process.exit(1);
