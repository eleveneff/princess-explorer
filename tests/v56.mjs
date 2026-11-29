/**
 * Coral Cove: 40-coin gate, lagoon, lessons, quests, no new coins.
 * Run: node tests/v56.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const budgets = JSON.parse(fs.readFileSync(new URL("./budgets.json", import.meta.url), "utf8")).cove;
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
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8842, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"]
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(save) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("response", (r) => {
    const url = r.url();
    if (r.status() >= 400 && /\/assets\//.test(url)) errors.push(r.status() + " " + url);
  });
  page.on("console", (m) => {
    const text = m.text();
    if (m.type() === "error" && !/favicon|404|Failed to load resource/i.test(text)) errors.push(text);
    const gl = /WebGL/i.test(text) && !/PCFSoftShadowMap|swiftshader|apple-mobile/i.test(text);
    if ((m.type() === "warning" || m.type() === "error") && gl) errors.push(m.type() + ": " + text);
  });
  page._errors = errors;
  if (save) await page.evaluateOnNewDocument((payload) => localStorage.setItem("princess-explorer-save-v1", JSON.stringify(payload)), save);
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto("http://127.0.0.1:8842/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v56, { timeout: 30000 });
  await page.evaluate(() => {
    document.getElementById("intro")?.classList.add("hidden");
    document.getElementById("start")?.click();
  });
  return page;
}

const fresh = await boot(null);
check("v56 stays home until the gate", await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  return PE.v56.world() === "home" && PE.v56.bag() == null && PE.v56.price() === 40;
}));
check("a short purse cannot open the cove and coins stay put", await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 10;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  const used = PE.v56.use();
  PE.state().score = -3;
  PE.v56.use();
  return used === false && PE.state().score === 0 && PE.v56.world() === "home" && PE.v56.prompt() === "Unlock Coral Cove: 40 coins. Not enough coins.";
}));

const opened = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  return { used: PE.v56.use(), before: 80 };
});
await wait(1100);
const inside = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.renderer.render(PE.scene, PE.camera);
  return { world: PE.v56.world(), score: PE.state().score, calls: PE.renderer.info.render.calls };
});
check("the gate spends 40 once and loads the lagoon", opened.used === true && inside.world === "cove" && inside.score === 40, JSON.stringify(inside));
check("the lagoon frame stays within its draw budget", inside.calls <= budgets.cameras.follow.maxDraws, String(inside.calls));

await fresh.evaluate(() => window.PrincessExplorer.v56.leave(false));
await wait(1000);
const again = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  PE.v56.use();
  return before;
});
await wait(1100);
check("a later trip is free", await fresh.evaluate((before) => window.PrincessExplorer.v56.world() === "cove" && window.PrincessExplorer.state().score === before, again));

const proofs = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  PE.v56.measure();
  for (let n = 0; n < 3; n++) {
    const card = PE.v56.card();
    document.querySelector(`#v56-card button[data-measure="${card.q.answer}"]`).click();
  }
  PE.v56.tide();
  for (let n = 0; n < 3; n++) {
    const card = PE.v56.card();
    document.querySelector(`#v56-card button[data-tide="${card.q.answer}"]`).click();
  }
  PE.v56.chart();
  document.querySelector("#v56-card button[data-chart=\"0\"]").click();
  PE.princess.position.set(12, 0, 10);
  PE.v56.use();
  return { score: PE.state().score, before, quest: PE.v56.quest() };
});
check("quest proofs pay 0", proofs.score === proofs.before && proofs.quest.measure && proofs.quest.tide && proofs.quest.chart && proofs.quest.compass, JSON.stringify(proofs));

const taught = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const log = [];
  PE.v56.openLesson("reading");
  const wrong = PE.v56.lesson().shown.choices.findIndex((_, i) => i !== PE.v56.lesson().shown.answer);
  log.push(PE.v56.answer(wrong < 0 ? 1 : wrong));
  document.getElementById("v56-next").click();
  const practice = PE.v56.answer(PE.v56.lesson().practice.answer);
  log.push(practice);
  while (PE.v56.lesson()) log.push(PE.v56.answer(PE.v56.lesson().shown.answer));
  return { before, score: PE.state().score, log, stamp: PE.v56.quest().stamp };
});
check("a miss teaches and the practice pays 0", taught.log[0].tutorial === true && taught.log[1].pay === 0, JSON.stringify(taught.log[0]) + " " + JSON.stringify(taught.log[1]));
check("a missed question pays 0 and the other two pay 4, and the stamp is free", taught.score === taught.before + 8 && taught.stamp === 1, JSON.stringify({ before: taught.before, score: taught.score }));

const math = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  PE.v56.openLesson("math");
  const log = [];
  while (PE.v56.lesson()) log.push(PE.v56.answer(PE.v56.lesson().shown.answer));
  const shrineBefore = PE.state().score;
  PE.v56.quest();
  return { before, score: PE.state().score, pays: log.map((row) => row.pay), shrine: PE.v56.shrine(), shrineScore: shrineBefore };
});
check("a second set the same day pays 0", math.pays.every((n) => n === 0) && math.score === math.before, JSON.stringify(math.pays));
check("the shell shrine adds 0 coins", math.shrine === true && math.score === math.shrineScore, JSON.stringify(math));

const sets = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  function run(which) {
    const before = PE.state().score;
    PE.v56.openLesson(which);
    const asked = [PE.v56.lesson().shown.prompt];
    const wrong = PE.v56.lesson().shown.choices.findIndex((_, i) => i !== PE.v56.lesson().shown.answer);
    const miss = PE.v56.answer(wrong < 0 ? 1 : wrong);
    document.getElementById("v56-next").click();
    const practice = PE.v56.answer(PE.v56.lesson().practice.answer);
    const pays = [];
    while (PE.v56.lesson()) {
      asked.push(PE.v56.lesson().shown.prompt);
      const row = PE.v56.answer(PE.v56.lesson().shown.answer);
      if (row.pay != null) pays.push(row.pay);
    }
    return { before, score: PE.state().score, pays, tutorial: miss.tutorial === true, practice: practice.pay, asked };
  }
  return { shells: run("shells"), depths: run("depths") };
});
check("shell skip-counting teaches and the practice pays 0", sets.shells.tutorial && sets.shells.practice === 0 && sets.shells.score === sets.shells.before && sets.shells.asked.some((t) => /5, 10, 15/.test(t)) && sets.shells.asked.some((t) => /Half of 8/.test(t)), JSON.stringify(sets.shells.asked));
check("place-value depths teach 26 and pay 0 on a later set", sets.depths.tutorial && sets.depths.practice === 0 && sets.depths.pays.every((n) => n === 0) && sets.depths.score === sets.depths.before && sets.depths.asked.some((t) => /2 tens and 6 ones/.test(t)), JSON.stringify(sets.depths.asked));

const room = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  PE.v56.look("lesson");
  PE.renderer.render(PE.scene, PE.camera);
  const calls = PE.renderer.info.render.calls;
  const cam = PE.camera.position;
  let best = 1e9;
  const box = new THREE.Box3();
  PE.scene.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry) return;
    box.setFromObject(o);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    if (Math.max(size.x, size.y, size.z) > 40) return;
    best = Math.min(best, box.distanceToPoint(cam));
  });
  PE.v56.look("aerial");
  PE.renderer.render(PE.scene, PE.camera);
  return { room: calls, gap: +best.toFixed(2), aerial: PE.renderer.info.render.calls };
});
check("the map house stays within its draw budget", room.room <= budgets.cameras.lesson.maxDraws, String(room.room));
check("the aerial map stays within its draw budget", room.aerial <= budgets.cameras.aerial.maxDraws, String(room.aerial));
check("the lesson camera stays 0.6 m off the nearest mesh", room.gap >= 0.6, String(room.gap));

const old = await boot({ score: 90, hat: "hat-sun", v45: { care: { owned: { terrace: 1, swans: 1 } } }, v54: { frost: 1, cove: 1 } });
check("an old save keeps its coins and does not start in the cove", await old.evaluate(() => {
  const PE = window.PrincessExplorer;
  return PE.state().score === 90 && PE.state().hat === "hat-sun" && PE.v56.world() === "home" && PE.v56.bag() == null;
}));
await old.evaluate(() => {
  const PE = window.PrincessExplorer;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  PE.v56.use();
});
await wait(1100);
const perfect = await old.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  PE.v56.openLesson("math");
  const pays = [];
  while (PE.v56.lesson()) pays.push(PE.v56.answer(PE.v56.lesson().shown.answer).pay);
  return { before, score: PE.state().score, pays };
});
check("a perfect first clear pays 8, 4, and 4", perfect.pays.join(",") === "8,4,4" && perfect.score === perfect.before + 16, JSON.stringify(perfect));
check("no asset 404 or WebGL warning", fresh._errors.length === 0 && old._errors.length === 0, fresh._errors.concat(old._errors).slice(0, 4).join(" | "));

const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
