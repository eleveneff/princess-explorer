/**
 * Frostmere round 1: gate, world swap, maps, weather lesson, passport.
 * Run: node tests/v55.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shot = "/opt/cursor/artifacts";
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
  res.writeHead(200, { "content-type": ext === ".js" ? "text/javascript" : "text/html" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8833, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"],
});

async function boot(save) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|404|Failed to load resource/i.test(m.text())) errors.push(m.text()); });
  page._errors = errors;
  if (save) await page.evaluateOnNewDocument((payload) => localStorage.setItem("princess-explorer-save-v1", JSON.stringify(payload)), save);
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto("http://127.0.0.1:8833/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v55, { timeout: 30000 });
  await page.evaluate(() => {
    document.getElementById("intro")?.classList.add("hidden");
    document.getElementById("start")?.click();
  });
  return page;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const fresh = await boot(null);
check("v55 is present and a missing save stays home", await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  return PE.v55.world() === "home" && PE.v55.bag() == null && !PE.v55.parked();
}));
check("prices and the frost lock stay put", await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const byId = Object.fromEntries(PE.care.DEFS.map((d) => [d.id, d.price]));
  return byId.terrace === 40 && byId.swans === 30 && byId.studio === 45 && PE.v54.bridgeUnder() >= 2.8;
}), await fresh.evaluate(() => window.PrincessExplorer.v54.bridgeUnder()));
check("the green hedge blocks are gone", await fresh.evaluate(() => !window.PrincessExplorer.scene.getObjectByName("v54-hedges")));
check("a short purse cannot unlock the gate and coins stay put", await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 10;
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  const used = PE.v55.use();
  const note = document.getElementById("v55-note");
  const text = note ? note.textContent : "";
  PE.state().score = -4;
  const still = PE.v55.use();
  return used === false && still === false && PE.state().score === 0 && PE.v55.world() === "home" && PE.v55.unlocked() === false && text === "Unlock Frostmere: 40 coins. Not enough coins." && PE.v55.price() === 40;
}));
await fresh.evaluate(() => window.PrincessExplorer.v54.look("landscape"));
const opened = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  const prompt = PE.v55.prompt();
  const used = PE.v55.use();
  return { prompt, used, score: PE.state().score };
});
check("the gate shows Unlock Frostmere: 40 coins before it charges", opened.prompt === "Unlock Frostmere: 40 coins" && opened.score === 40, JSON.stringify(opened));
check("E on the gate circle starts the crossing", opened.used === true, JSON.stringify(opened));
const fade = await fresh.evaluate(() => {
  const el = document.getElementById("v55-fade");
  return el ? +getComputedStyle(el).opacity : -1;
});
await fresh.screenshot({ path: path.join(shot, "0-frost-transition.png") });
await wait(1200);
const arrived = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  return { world: PE.v55.world(), parked: PE.v55.parked(), frost: PE.v55.frostLoaded(), home: PE.v55.homeLoaded(), score: PE.state().score, gate: PE.v55.bag() && PE.v55.bag().gate };
});
check("walking the gate unloads home and loads Frostmere", arrived.world === "frostmere" && arrived.parked && arrived.frost && !arrived.home && arrived.score === 40 && arrived.gate === 1, JSON.stringify(arrived));

const calls = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.release();
  PE.princess.position.set(0, 0, -20);
  PE.camera.position.set(-6, 2.4, -12);
  PE.camera.lookAt(4, 1.2, -28);
  PE.renderer.render(PE.scene, PE.camera);
  const ground = PE.renderer.info.render.calls;
  PE.camera.position.set(0, 46, 28);
  PE.camera.lookAt(0, 0, 0);
  PE.renderer.render(PE.scene, PE.camera);
  const aerial = PE.renderer.info.render.calls;
  PE.v55.cabin(true);
  PE.renderer.render(PE.scene, PE.camera);
  const cabin = PE.renderer.info.render.calls;
  return { ground, aerial, cabin };
});
console.log("DRAW_CALLS", JSON.stringify(calls));
check("Frostmere stays inside the draw budgets", calls.ground <= 380 && calls.aerial <= 280 && calls.cabin <= 310, JSON.stringify(calls));
await fresh.evaluate(() => window.PrincessExplorer.v55.look("gate"));
await wait(300);
await fresh.screenshot({ path: path.join(shot, "0-frost-gate.png") });
await fresh.evaluate(() => window.PrincessExplorer.v55.look("ground"));
await wait(200);
await fresh.screenshot({ path: path.join(shot, "0-frost-ground.png") });
await fresh.evaluate(() => window.PrincessExplorer.v55.look("aerial"));
await wait(250);
await fresh.screenshot({ path: path.join(shot, "0-frost-aerial.png") });
await fresh.evaluate(() => window.PrincessExplorer.v55.map("frost"));
await fresh.screenshot({ path: path.join(shot, "0-frost-map.png") });
await fresh.evaluate(() => {
  document.getElementById("v55-map").classList.remove("show");
  window.PrincessExplorer.v55.look("cabin");
});
await wait(250);
await fresh.screenshot({ path: path.join(shot, "0-frost-cabin.png") });
await fresh.evaluate(() => window.PrincessExplorer.v55.look("pair"));
await wait(300);
await fresh.screenshot({ path: path.join(shot, "0-aurora-compare.png") });
const lesson = await fresh.evaluate(() => window.PrincessExplorer.v55.openLesson());
check("the weather lesson asks 3 questions", lesson.ok && lesson.total === 3, JSON.stringify(lesson));
await fresh.screenshot({ path: path.join(shot, "0-frost-lesson.png") });
const miss = await fresh.evaluate(() => window.PrincessExplorer.v55.answer(1));
check("a miss opens teach-it and does not pay", miss.right === false && miss.tutorial && miss.score === 40, JSON.stringify(miss));
const practice = await fresh.evaluate(() => {
  const next = document.getElementById("v55-next");
  if (next) next.click();
  const btn = document.querySelector("#v55-lesson button[data-p='0']");
  if (btn) btn.click();
  return window.PrincessExplorer.state().score;
});
check("practice pays 0", practice === 40, String(practice));
const done = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const log = [];
  log.push(PE.v55.answer(0));
  log.push(PE.v55.answer(0));
  log.push(PE.v55.answer(0));
  return { log, score: PE.state().score, stamp: PE.v55.bag().passport.frostmere, fact: PE.v55.fact() };
});
check("the stamp is free and a weather fact is exposed", done.stamp === 1 && done.score === 60 && /snow|wind/i.test(done.fact), JSON.stringify(done));

await fresh.evaluate(() => window.PrincessExplorer.v55.leave());
await wait(1200);
const back = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const home = PE.scene.getObjectByName("v54-world");
  return { world: PE.v55.world(), frost: PE.v55.frostLoaded(), home: !!home, parked: PE.v55.parked() };
});
check("return disposes Frostmere and restores home", back.world === "home" && !back.frost && back.home && !back.parked, JSON.stringify(back));
const again = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  const used = PE.v55.use();
  return { used, before, after: PE.state().score, open: PE.v55.unlocked() };
});
check("a later trip through the gate is free", again.used === true && again.open === true && again.after === again.before && again.after >= 0, JSON.stringify(again));
await wait(1200);
await fresh.evaluate(() => window.PrincessExplorer.v55.leave());
await wait(1200);

await fresh.evaluate(() => window.PrincessExplorer.v55.map("home"));
await fresh.screenshot({ path: path.join(shot, "0-home-map.png") });
await fresh.evaluate(() => {
  document.getElementById("v55-map").classList.remove("show");
  const PE = window.PrincessExplorer;
  PE.state().v45 = PE.state().v45 || { care: { owned: {} } };
  PE.state().v45.care.owned.swans = 1;
  if (PE.care.boat && PE.care.boat.setAngle) PE.care.boat.setAngle(0);
  PE.v54.look("bridge");
});
await wait(200);
await fresh.screenshot({ path: path.join(shot, "0-home-swan.png") });
await fresh.evaluate(() => window.PrincessExplorer.v54.look("landscape"));
await wait(200);
await fresh.screenshot({ path: path.join(shot, "0-home-ground.png") });
await fresh.evaluate(() => window.PrincessExplorer.v54.look("span"));
await wait(200);
await fresh.screenshot({ path: path.join(shot, "0-home-bridge.png") });
await fresh.evaluate(() => window.PrincessExplorer.v54.release());

const old = await boot({ score: 77, hat: "hat-sun", v53: { upper: 1, secret: 1 }, v45: { care: { owned: { terrace: 1 }, spent: 40 } } });
const kept = await old.evaluate(() => {
  const s = window.PrincessExplorer.state();
  return { score: s.score, hat: s.hat, upper: s.v53.upper, world: window.PrincessExplorer.v55.world(), v55: s.v55 || null };
});
check("an old save keeps coins and stays home without v55", kept.score === 77 && kept.hat === "hat-sun" && kept.world === "home" && kept.v55 == null, JSON.stringify(kept));
check("no page errors", fresh._errors.length === 0 && old._errors.length === 0, fresh._errors.slice(0, 3).join(" | "));

await browser.close();
await new Promise((r) => server.close(r));
const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) process.exit(1);
