/**
 * Blossomvale: gate, reading, proofs, butterfly gate, bloom, draws, and a station walk.
 * Run: node tests/blossomvale.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";
import { allocateTempDir, cleanupTempDir, installProcessErrorHandlers } from "./lib/ci-runner.mjs";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PAGE_TIMEOUT_MS = 90000;
const ARRIVAL_TIMEOUT_MS = 10000;
const ARRIVAL_POLL_MS = 100;
const failures = [];
function check(name, ok, detail = "") {
  failures.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}
const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  const ext = path.extname(full);
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
const userDataDir = process.env.PE_CHROME_USER_DATA_DIR || allocateTempDir("pe-blossomvale-");
let browser = null;
let cleaned = false;
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  if (browser) { try { await browser.close(); } catch (err) { console.error("browser close error:", err?.message || err); } }
  if (server.listening) { try { await new Promise((r) => server.close(r)); } catch (err) { console.error("server close error:", err?.message || err); } }
  if (!process.env.PE_CHROME_USER_DATA_DIR) cleanupTempDir(userDataDir);
}
installProcessErrorHandlers("blossomvale", cleanup);

try {
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  userDataDir,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto(`http://127.0.0.1:${port}/index.html?quiet=1`, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MS });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v57 && window.PrincessExplorer.princess, { timeout: PAGE_TIMEOUT_MS });
await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  const PE = window.PrincessExplorer;
  PE.state().score = 20;
  PE.state().howPlayed = 1;
  PE.princess.position.set(PE.v57.gate().x, 0, PE.v57.gate().z);
});
const poor = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const opened = PE.v57.use();
  return { before, opened, score: PE.state().score, world: PE.v57.world(), note: document.getElementById("v57-note")?.textContent || "" };
});
check("a short purse does not open the gate or spend coins", poor.opened === false && poor.score === 20 && poor.world === "home" && /Not enough coins/.test(poor.note), JSON.stringify(poor));

await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.princess.position.set(PE.v57.gate().x, 0, PE.v57.gate().z);
  PE.v57.use();
});
const arrivalStart = Date.now();
let arrived = null;
let arrivalTimedOut = true;
while (Date.now() - arrivalStart < ARRIVAL_TIMEOUT_MS) {
  arrived = await page.evaluate(() => {
    const PE = window.PrincessExplorer;
    return { world: PE.v57.world(), score: PE.state().score, home: !PE.scene.getObjectByName("v54-world"), vale: !!PE.scene.getObjectByName("v57-world"), bloom: PE.v57.bloom() };
  });
  if (arrived.world === "blossomvale" && arrived.home && arrived.vale) {
    arrivalTimedOut = false;
    break;
  }
  await new Promise((r) => setTimeout(r, ARRIVAL_POLL_MS));
}
const arrivalElapsedMs = Date.now() - arrivalStart;
const arrivalDetail = JSON.stringify(arrivalTimedOut ? { ...arrived, timedOut: true, elapsedMs: arrivalElapsedMs } : { ...arrived, elapsedMs: arrivalElapsedMs });
check("the 40-coin gate opens Blossomvale and parks home", arrived.world === "blossomvale" && arrived.score === 40 && arrived.home && arrived.vale && arrived.bloom === 1, arrivalDetail);
const skin = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const rosa = PE.scene.getObjectByName("v57-rosalind");
  let found = null;
  if (rosa) rosa.traverse((o) => {
    if (found || !o.isMesh || !o.material || !o.material.color) return;
    const c = o.material.color;
    if (c.r > 0.85 && c.g > 0.65 && c.g < c.r && c.b > 0.5 && c.b < c.g + 0.08) found = { r: +c.r.toFixed(3), g: +c.g.toFixed(3), b: +c.b.toFixed(3), hex: c.getHexString() };
  });
  return found;
});
check("Rosalind's skin is a warm natural tone", !!skin && skin.r > skin.g && skin.g >= skin.b && skin.hex !== "6aaa62", JSON.stringify(skin));

const reading = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v57.cabin(true);
  const opened = PE.v57.openLesson();
  const lesson = PE.v57.lesson();
  const text = document.getElementById("v57-lesson").innerText;
  const silly = lesson.bank.concat([lesson.practiceBank]).some((q) => q.choices.some((c) => /gold|castle|swan|crown|biscuit/i.test(c)));
  return { ok: opened.ok, total: opened.total, due: opened.due, n: lesson.bank.length, passage: text.indexOf("pollen") >= 0 && text.indexOf("habitat") >= 0, silly };
});
const covered = await page.evaluate(() => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const act = document.getElementById("act");
    const lesson = document.getElementById("v57-lesson");
    resolve({ show: !!(lesson && lesson.classList.contains("show")), paused: !!(act && act.classList.contains("covered")) && window.PEWorldCovered() });
  }));
}));
check("the meadow reading is 3 questions and pauses the world", reading.ok && reading.total === 3 && reading.due === "full" && reading.n === 3 && reading.passage && reading.silly === false && covered.paused, JSON.stringify({ reading, covered }));

const paid = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const miss = PE.v57.answer((PE.v57.key() + 1) % 4);
  const teachText = document.getElementById("v57-lesson").innerText;
  document.getElementById("v57-next").click();
  const practiceText = teachText + " " + document.getElementById("v57-lesson").innerText;
  const practiceKey = PE.v57.key();
  document.querySelector(`#v57-lesson button[data-p='${practiceKey}']`).click();
  const afterPractice = PE.state().score;
  const pays = [];
  while (PE.v57.lesson()) pays.push(PE.v57.answer(PE.v57.key()).pay);
  return { miss: miss.tutorial === true && miss.score === before, practiceText: /0 coins/.test(practiceText), afterPractice, pays, after: PE.state().score, before, stamp: PE.v57.bag().passport.vale };
});
check("a miss teaches, practice pays 0, and the first clear is 0 then 7 then 7", paid.miss && paid.practiceText && paid.afterPractice === paid.before && paid.pays.join(",") === "0,7,7" && paid.after === paid.before + 14 && paid.stamp === 1, JSON.stringify(paid));

const repeat = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v57.cabin(true);
  const before = PE.state().score;
  const opened = PE.v57.openLesson();
  const pays = [];
  while (PE.v57.lesson()) pays.push(PE.v57.answer(PE.v57.key()).pay);
  return { due: opened.due, pays, same: PE.state().score === before };
});
check("a second reading the same day pays 0", repeat.due === "none" && repeat.pays.every((n) => n === 0) && repeat.same, JSON.stringify(repeat));

const proofs = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v57.cabin(false);
  const before = PE.state().score;
  const rows = [];
  PE.v57.proofs().forEach((spot, index) => {
    const opened = PE.v57.openProof(spot.id);
    const lesson = PE.v57.lesson();
    let taught = false;
    if (index === 0) {
      PE.v57.answer((PE.v57.key() + 1) % 4);
      taught = /Let's learn it/.test(document.getElementById("v57-lesson").innerText);
      document.getElementById("v57-next").click();
      const key = PE.v57.key();
      document.querySelector(`#v57-lesson button[data-p='${key}']`).click();
    }
    const pays = [];
    while (PE.v57.lesson()) pays.push(PE.v57.answer(PE.v57.key()).pay);
    const silly = lesson.bank.concat([lesson.practiceBank]).some((q) => q.choices.some((c) => /gold|castle|swan|crown|biscuit/i.test(c)));
    rows.push({ id: spot.id, n: lesson.bank.length, opened: opened.ok, taught, pays, silly });
  });
  const bag = PE.v57.bag();
  return { before, after: PE.state().score, rows, gardener: bag.passport.gardener, souvenir: PE.v57.souvenir(), medal: !!(PE.scene.getObjectByName("v57-medal") && PE.scene.getObjectByName("v57-medal").visible) };
});
const proofOk = proofs.rows.length === 5 && proofs.rows.every((row) => row.n === 3 && row.opened && row.pays.every((n) => n === 0) && row.silly === false) && proofs.rows[0].taught && proofs.after === proofs.before && proofs.gardener === 1 && proofs.souvenir && proofs.medal;
check("five proofs pay 0 and the souvenir is Master Gardener", proofOk, JSON.stringify(proofs));

const wing = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const opened = PE.v57.openWing();
  const pays = [];
  while (PE.v57.lesson()) pays.push(PE.v57.answer(PE.v57.key()).pay);
  const playing = PE.v57.play();
  const caught = PE.v57.catch(0, 0);
  PE.v57.closePlay();
  return { due: opened.due, pays, sum: pays.reduce((a, b) => a + b, 0), playing, caughtPay: caught.pay, after: PE.state().score, before, parts: PE.v57.wingPay() };
});
check("the butterfly gate pays 20 once and the game pays 0", wing.due === "wing" && wing.pays.join(",") === "6,7,7" && wing.sum === 20 && wing.playing && wing.caughtPay === 0 && wing.after === wing.before + 20, JSON.stringify(wing));

const wingAgain = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const opened = PE.v57.openWing();
  const pays = [];
  while (PE.v57.lesson()) pays.push(PE.v57.answer(PE.v57.key()).pay);
  PE.v57.closePlay();
  return { due: opened.due, pays, same: PE.state().score === before };
});
check("a second butterfly gate the same day pays 0", wingAgain.due === "none" && wingAgain.pays.every((n) => n === 0) && wingAgain.same, JSON.stringify(wingAgain));

const bloom = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const v = PE.v57.bag();
  v.bloomDay = Math.floor(Date.now() / 86400000) - 1;
  const before = PE.v57.bloom();
  const after = PE.v57.grow();
  return { before, after };
});
check("the flower bed grows on a new visit day", bloom.after === bloom.before + 1, JSON.stringify(bloom));

const pace = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("v57-lesson")?.classList.remove("show");
  document.getElementById("v57-play")?.classList.remove("show");
  PE.v57.cabin(false);
  PE.v57.release();
  PE.princess.position.set(2, 0, 4);
  PE.princess.rotation.y = 0;
  PE.renderer.render(PE.scene, PE.camera);
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) PE.renderer.render(PE.scene, PE.camera);
  const ms = (performance.now() - t0) / 20;
  PE.v57.look("aerial");
  PE.renderer.render(PE.scene, PE.camera);
  const aerial = PE.renderer.info.render.calls;
  PE.v57.look("class");
  PE.renderer.render(PE.scene, PE.camera);
  const room = PE.renderer.info.render.calls;
  PE.v57.look("ground");
  return { fps: Math.round(1000 / ms), calls: PE.renderer.info.render.calls, aerial, room, ms: +ms.toFixed(2) };
});
console.log("PACE", JSON.stringify(pace));
check("Blossomvale stays at or above 50 fps and inside the draw budgets", pace.fps >= 50 && pace.calls <= 400 && pace.aerial <= 280 && pace.room <= 310, JSON.stringify(pace));

const cover = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  PE.v57.release();
  const mesh = PE.scene.getObjectByName("v57-blossoms");
  if (!mesh || !mesh.instanceColor) return { frame: 1, worst: 1, missing: true };
  const trees = PE.scene.getObjectByName("v57-world").userData.trees;
  const spot = trees[0];
  PE.princess.position.set(spot[0], 0, spot[1] + 7);
  PE.princess.rotation.y = Math.PI;
  PE.renderer.render(PE.scene, PE.camera);
  const saved = mesh.instanceColor.array.slice();
  const white = new THREE.Color("#ffffff");
  const black = new THREE.Color("#000000");
  const w = 160, h = 90;
  const rt = new THREE.WebGLRenderTarget(w, h);
  const pix = new Uint8Array(w * h * 4);
  const oldMat = mesh.material;
  mesh.material = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const old = PE.scene.background;
  PE.scene.background = black;
  const hidden = [];
  const ancestors = new Set();
  let up = mesh;
  while (up) { ancestors.add(up); up = up.parent; }
  PE.scene.traverse((o) => {
    if (ancestors.has(o) || !o.visible || o.isLight) return;
    hidden.push(o);
    o.visible = false;
  });
  mesh.visible = true;
  function fill(only) {
    for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, only === i || only == null ? white : black);
    mesh.instanceColor.needsUpdate = true;
  }
  function count() {
    PE.renderer.setRenderTarget(rt);
    PE.renderer.setClearColor("#000000");
    PE.renderer.render(PE.scene, PE.camera);
    PE.renderer.readRenderTargetPixels(rt, 0, 0, w, h, pix);
    let n = 0;
    let max = 0;
    for (let p = 0; p < pix.length; p += 4) {
      const sum = pix[p] + pix[p + 1] + pix[p + 2];
      if (sum > 48) n += 1;
      if (sum > max) max = sum;
    }
    count.max = max;
    return n / (w * h);
  }
  fill(null);
  const frame = count();
  let worst = 0;
  for (let i = 0; i < mesh.count; i++) { fill(i); worst = Math.max(worst, count()); }
  mesh.instanceColor.array.set(saved);
  mesh.instanceColor.needsUpdate = true;
  hidden.forEach((o) => { o.visible = true; });
  PE.scene.background = old;
  PE.renderer.setRenderTarget(null);
  PE.renderer.setClearColor("#8fd4f8");
  rt.dispose();
  mesh.material = oldMat;
  return { frame: +frame.toFixed(3), worst: +worst.toFixed(3) };
});
check("blossom crowns cover at most 10% of the frame", cover.frame <= 0.1, JSON.stringify(cover));
check("no single blossom covers more than 3%", cover.worst <= 0.03, JSON.stringify(cover));

const walk = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  PE.v57.release();
  PE.v57.cabin(false);
  const rt = new THREE.WebGLRenderTarget(160, 90);
  const pix = new Uint8Array(160 * 90 * 4);
  const rows = [];
  PE.v57.spots().forEach((s) => {
    PE.princess.position.set(s.x, 0, s.z);
    PE.princess.rotation.y = 0;
    PE.renderer.render(PE.scene, PE.camera);
    PE.renderer.setRenderTarget(rt);
    PE.renderer.render(PE.scene, PE.camera);
    PE.renderer.readRenderTargetPixels(rt, 0, 0, 160, 90, pix);
    let min = 255, max = 0;
    for (let i = 0; i < pix.length; i += 16) {
      const y = pix[i] * 0.3 + pix[i + 1] * 0.59 + pix[i + 2] * 0.11;
      if (y < min) min = y;
      if (y > max) max = y;
    }
    rows.push({ id: s.id, spread: +(max - min).toFixed(1) });
  });
  PE.renderer.setRenderTarget(null);
  rt.dispose();
  return rows;
});
check("every Blossomvale station shows a real view", walk.every((row) => row.spread >= 12), JSON.stringify(walk));

const kept = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const s = PE.state();
  const score = s.score;
  const hat = s.hat;
  const watcher = s.v55 && s.v55.passport && s.v55.passport.watcher;
  delete s.v57;
  return { bag: PE.v57.bag(), score: PE.state().score === score, hat, watcher };
});
check("a save with no Blossomvale field still runs", kept.bag == null && kept.score, JSON.stringify(kept));

check("no page error", errors.length === 0, errors.join(" | "));
const failed = failures.filter((f) => !f.ok).length;
console.log(failures.length - failed + " passed, " + failed + " failed");
process.exitCode = failed ? 1 : 0;
} finally {
  await cleanup();
}
