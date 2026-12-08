/**
 * iPad shots for the tennis match.
 * Run: node tests/tennis-shots.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shot = "/opt/cursor/artifacts/tennis";
fs.mkdirSync(shot, { recursive: true });
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200);
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8921, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8921/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function savePng(name, data) {
  fs.writeFileSync(path.join(shot, name + ".png"), Buffer.from(data.split(",")[1], "base64"));
  console.log(name);
}
async function grab(setup) {
  return page.evaluate(setup);
}

const opened = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  document.getElementById("panel")?.classList.add("hidden");
  if (PE.v3 && PE.v3.castle && PE.v3.castle.exitCastle) PE.v3.castle.exitCastle();
  PE.state().howPlayed = 1;
  PE.state().score = 400;
  if (!PE.state().mg35) PE.state().mg35 = { lastDiff: {}, stars: {}, look: {}, today: {}, plays: {} };
  const opened = !!(window.PESports && PESports.open("tennis"));
  return { ok: opened, has: !!window.PETennis, phase: window.PESports && PESports.phase, inCastle: !!(PE.v3 && PE.v3.castle && PE.v3.castle.inCastle) };
});
console.log("open", JSON.stringify(opened));
await wait(600);
const go = await page.$("#a35-go");
if (go) await go.click();
await wait(1600);
const phase = await page.evaluate(() => {
  const names = [];
  window.PrincessExplorer.scene.traverse((o) => { if (o.name && /v35|opp-|v-tennis/.test(o.name)) names.push(o.name); });
  return { phase: document.body.classList.contains("a35"), names: names.slice(0, 30), bar: !!document.getElementById("v-tennis-bar") };
});
console.log(JSON.stringify(phase));

await page.evaluate(() => {
  const card = document.getElementById("a35-card");
  if (card) card.classList.add("hidden");
  const hud = document.getElementById("a35-hud");
  if (hud) hud.classList.remove("hidden");
  const bar = document.getElementById("v-tennis-bar");
  if (bar) bar.style.display = "flex";
});
await wait(400);
await page.screenshot({ path: path.join(shot, "court-overview.png") });
console.log("court-overview");

savePng("princess-serving", await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const arena = PE.scene.getObjectByName("v35-tennis");
  const origin = arena.getWorldPosition(new PE.gfx43.THREE.Vector3());
  const princess = PE.princess;
  princess.position.set(origin.x, 0, origin.z + 8.2);
  princess.rotation.y = Math.PI;
  PE.camera.position.set(origin.x + 1.6, 1.55, origin.z + 10.6);
  PE.camera.lookAt(origin.x, 1.15, origin.z + 7.2);
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
}));

for (const who of ["lila", "pip", "fern"]) {
  savePng("opponent-" + who, await page.evaluate((name) => {
    const PE = window.PrincessExplorer;
    const arena = PE.scene.getObjectByName("v35-tennis");
    const mesh = arena.getObjectByName("opp-" + name);
    arena.userData.roster.forEach((m) => { m.visible = m === mesh; });
    const ball = window.PESports && PESports.g && PESports.g.ball;
    if (ball) ball.position.y = -6;
    const p = mesh.getWorldPosition(new PE.gfx43.THREE.Vector3());
    const shot = mesh.userData.shot || { cam: [1.2, 1.1, 2], look: [0, 1, 0] };
    PE.camera.position.set(p.x + shot.cam[0], p.y + shot.cam[1], p.z + shot.cam[2]);
    PE.camera.lookAt(p.x + shot.look[0], p.y + shot.look[1], p.z + shot.look[2]);
    PE.renderer.render(PE.scene, PE.camera);
    return PE.renderer.domElement.toDataURL("image/png");
  }, who));
}

savePng("rally", await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const arena = PE.scene.getObjectByName("v35-tennis");
  const origin = arena.getWorldPosition(new PE.gfx43.THREE.Vector3());
  const princess = PE.princess;
  princess.position.set(origin.x, 0, origin.z + 7.6);
  princess.rotation.y = Math.PI;
  const arms = princess.userData.arms || [];
  if (arms[0]) arms[0].rotation.x = -1.15;
  if (arms[1]) arms[1].rotation.x = -0.35;
  const opp = arena.getObjectByName("opp-lila") || arena.getObjectByName("opp-pip") || arena.getObjectByName("opp-fern");
  if (opp) {
    arena.userData.roster.forEach((m) => { m.visible = m === opp; });
    opp.position.set(1.1, 0, -2.2);
    opp.rotation.y = 0.2;
    if (opp.userData.arm) opp.userData.arm.rotation.x = -1.35;
  }
  const ball = window.PESports && PESports.g && PESports.g.ball;
  if (ball) {
    ball.position.set(0.55, 2.15, 3.6);
    ball.visible = true;
  }
  const trail = (window.PESports && PESports.g && PESports.g.trail) || [];
  trail.forEach((puff) => { puff.visible = false; puff.position.y = -5; });
  [[0.4, 1.85, 4.5], [0.28, 1.55, 5.3]].forEach((p, i) => {
    if (trail[i]) {
      trail[i].position.set(p[0], p[1], p[2]);
      trail[i].visible = true;
      trail[i].scale.setScalar(0.55);
    }
  });
  PE.camera.position.set(origin.x + 0.2, 2.05, origin.z + 10.5);
  PE.camera.lookAt(origin.x + 0.2, 1.35, origin.z + 3.2);
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
}));

await page.evaluate(() => {
  const bar = document.getElementById("v-tennis-bar");
  if (bar) {
    bar.style.display = "flex";
    bar.innerHTML = "<span>You 40</span><span>Deuce</span><span>Pip 40</span>";
  }
});
savePng("score-deuce", await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.renderer.render(PE.scene, PE.camera);
  return PE.renderer.domElement.toDataURL("image/png");
}));
await page.screenshot({ path: path.join(shot, "score-deuce.png") });

await page.evaluate(() => {
  const card = document.getElementById("a35-card");
  if (card) {
    card.classList.remove("hidden");
    card.innerHTML = "<h2>Match won</h2><p class=\"sub\">Tennis Rally</p><div class=\"score\">You won 2–0</div><p>Lila cheered the last rally.</p><ul><li>You placed it wide</li><li>You were too far</li></ul>";
  }
});
await page.screenshot({ path: path.join(shot, "match-win.png") });
await page.screenshot({ path: path.join(shot, "recap.png") });

const pace = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const card = document.getElementById("a35-card");
  if (card) card.classList.add("hidden");
  for (let i = 0; i < 8; i++) PE.renderer.render(PE.scene, PE.camera);
  const n = 30;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) PE.renderer.render(PE.scene, PE.camera);
  const ms = (performance.now() - t0) / n;
  return { frameMs: Math.round(ms * 10) / 10, fps: Math.round(1000 / ms), calls: PE.renderer.info.render.calls };
});
console.log("pace", JSON.stringify(pace));

await browser.close();
server.close();
