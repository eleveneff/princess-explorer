/**
 * iPad shots for fencing and jiu jitsu.
 * Run: node tests/sport-shots.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200);
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8929, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8929/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function savePng(dir, name, data) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from(data.split(",")[1], "base64"));
  console.log(name);
}

async function openSport(id) {
  const opened = await page.evaluate((sport) => {
    const PE = window.PrincessExplorer;
    document.getElementById("intro")?.classList.add("hidden");
    document.getElementById("howto")?.classList.remove("show");
    document.getElementById("panel")?.classList.add("hidden");
    if (PE.v3 && PE.v3.castle && PE.v3.castle.exitCastle) PE.v3.castle.exitCastle();
    PE.state().howPlayed = 1;
    PE.state().score = 400;
    if (!PE.state().mg35) PE.state().mg35 = { lastDiff: {}, stars: {}, look: {}, today: {}, plays: {} };
    if (window.PESports && PESports.isOpen && PESports.isOpen()) PESports.close();
    return { ok: !!(window.PESports && PESports.open(sport)) };
  }, id);
  console.log("open", id, JSON.stringify(opened));
  await wait(500);
  const go = await page.$("#a35-go");
  if (go) await go.click();
  await wait(2600);
  await page.evaluate(() => {
    document.getElementById("a35-card")?.classList.add("hidden");
    document.getElementById("a35-hud")?.classList.remove("hidden");
  });
}

async function shoot(id, dir) {
  await openSport(id);
  const arenaName = id === "fencing" ? "v35-fencing" : "v35-jiujitsu";
  await page.evaluate((sport) => {
    const keep = sport === "fencing" ? "v-fence-bar" : "v-jiu-bar";
    ["v-fence-bar", "v-jiu-bar", "v-tennis-bar"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && id !== keep) el.style.display = "none";
    });
  }, id);
  await page.screenshot({ path: path.join(dir, "ipad-view.png") });
  console.log("ipad-view");
  savePng(dir, "court-overview", await page.evaluate((arenaName) => {
    const PE = window.PrincessExplorer;
    const arena = PE.scene.getObjectByName(arenaName);
    const origin = arena.getWorldPosition(new PE.gfx43.THREE.Vector3());
    PE.camera.position.set(origin.x + 5.2, 2.05, origin.z);
    PE.camera.lookAt(origin.x, 1.2, origin.z);
    PE.renderer.render(PE.scene, PE.camera);
    return PE.renderer.domElement.toDataURL("image/png");
  }, arenaName));
  for (const who of ["lila", "pip", "fern"]) {
    savePng(dir, "opponent-" + who, await page.evaluate((arenaName, name) => {
      const PE = window.PrincessExplorer;
      const arena = PE.scene.getObjectByName(arenaName);
      const mesh = arena.getObjectByName("opp-" + name);
      arena.userData.roster.forEach((m) => { m.visible = m === mesh; });
      const mask = mesh.getObjectByName("chars-mask");
      if (mask) {
        mask.rotation.x = name === "fern" ? -0.85 : 0;
        mask.position.set(0, name === "fern" ? 0.14 : 0, name === "fern" ? -0.06 : 0);
      }
      const p = mesh.getWorldPosition(new PE.gfx43.THREE.Vector3());
      PE.camera.position.set(p.x + 1.1, p.y + 1.35, p.z + 2.1);
      PE.camera.lookAt(p.x, p.y + 1.05, p.z);
      PE.renderer.render(PE.scene, PE.camera);
      return PE.renderer.domElement.toDataURL("image/png");
    }, arenaName, who));
  }
  savePng(dir, "action", await page.evaluate((arenaName, sport) => {
    const PE = window.PrincessExplorer;
    const arena = PE.scene.getObjectByName(arenaName);
    const origin = arena.getWorldPosition(new PE.gfx43.THREE.Vector3());
    const princess = PE.princess;
    const opp = arena.getObjectByName("opp-lila");
    arena.userData.roster.forEach((m) => { m.visible = m === opp; });
    if (sport === "fencing") {
      princess.position.set(origin.x, 0, origin.z + 1.2);
      princess.rotation.y = Math.PI;
      const arm = princess.userData.arms && princess.userData.arms[0];
      if (arm) arm.rotation.x = -1.45;
      if (opp) opp.position.set(0, 0, -1.4);
      const spark = arena.getObjectByName("v-fence-spark");
      if (spark) { spark.visible = true; spark.position.set(0, 1.3, 0); }
      const line = arena.getObjectByName("v-fence-line");
      if (line) { line.material.color.set("#fff6c8"); line.material.emissive.set("#ffe14a"); }
      if (window.PEMatch) {
        PEMatch.setMask(princess, false);
        PEMatch.setMask(opp, false);
      }
      PE.camera.position.set(origin.x + 1.7, 1.48, origin.z - 0.35);
      PE.camera.lookAt(origin.x, 1.42, origin.z + 0.9);
    } else {
      princess.position.set(origin.x - 0.7, 0, origin.z + 1.1);
      princess.rotation.set(0.12, Math.PI, 0);
      if (opp) { opp.position.set(0.15, 0, -1.35); opp.rotation.set(0.12, 0, 0); }
      PE.camera.position.set(origin.x + 4.4, 1.8, origin.z);
      PE.camera.lookAt(origin.x, 1.15, origin.z);
    }
    PE.renderer.render(PE.scene, PE.camera);
    return PE.renderer.domElement.toDataURL("image/png");
  }, arenaName, id));
  const barId = id === "fencing" ? "v-fence-bar" : "v-jiu-bar";
  await page.evaluate((barId, id) => {
    const bar = document.getElementById(barId);
    if (!bar) return;
    bar.style.display = "flex";
    bar.innerHTML = id === "fencing"
      ? "<span>You: 3</span><span>To 5</span><span>Lila: 2</span>"
      : "<span>Grip</span><span>Soft</span><span>Lila</span>";
  }, barId, id);
  await page.screenshot({ path: path.join(dir, "score-hud.png") });
  console.log("score-hud");
  await page.evaluate((id) => {
    const card = document.getElementById("a35-card");
    if (!card) return;
    card.classList.remove("hidden");
    card.innerHTML = id === "fencing"
      ? "<h2>Bout won</h2><p>You won 5–2</p><ul><li>Riposte touch</li><li>You lunged in</li></ul>"
      : "<h2>Practice with Lila</h2><ul><li>Friendly bow</li><li>Soft grip</li><li>Gentle pin</li></ul>";
  }, id);
  await page.screenshot({ path: path.join(dir, "recap.png") });
  console.log("recap");
  const pace = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    document.getElementById("a35-card")?.classList.add("hidden");
    const arena = PE.scene.getObjectByName("v35-fencing") || PE.scene.getObjectByName("v35-jiujitsu");
    if (arena) {
      const o = arena.getWorldPosition(new PE.gfx43.THREE.Vector3());
      PE.camera.position.set(o.x + 0.3, 3.1, o.z + 6.2);
      PE.camera.lookAt(o.x, 1.15, o.z - 1);
    }
    for (let i = 0; i < 12; i++) PE.renderer.render(PE.scene, PE.camera);
    const n = 24;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) PE.renderer.render(PE.scene, PE.camera);
    const ms = (performance.now() - t0) / n;
    return { fps: Math.round(1000 / ms), calls: PE.renderer.info.render.calls };
  });
  console.log("pace", id, JSON.stringify(pace));
}

const fenceDir = "/opt/cursor/artifacts/fencing";
const jiuDir = "/opt/cursor/artifacts/jiujitsu";
fs.mkdirSync(fenceDir, { recursive: true });
fs.mkdirSync(jiuDir, { recursive: true });
await shoot("fencing", fenceDir);
await shoot("jiujitsu", jiuDir);
await browser.close();
server.close();
