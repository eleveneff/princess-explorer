/**
 * Frostmere quest chain: reading, proofs, coins, passport, card fit, fps.
 * Run: node tests/frost-quests.mjs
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
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8877, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 }));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8877/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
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
let arrived = "home";
const deadline = Date.now() + 8000;
while (Date.now() < deadline) {
  arrived = await page.evaluate(() => window.PrincessExplorer.v55.world());
  if (arrived === "frostmere") break;
  await new Promise((r) => setTimeout(r, 100));
}
check("the gate still opens Frostmere", arrived === "frostmere", arrived);

const reading = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.cabin(true);
  const opened = PE.v55.openLesson();
  const lesson = PE.v55.lesson();
  const text = document.getElementById("v55-lesson").innerText;
  return {
    ok: opened.ok,
    total: opened.total,
    due: opened.due,
    n: lesson.bank.length,
    passage: text.indexOf("thermometer") >= 0 && text.indexOf("melts") >= 0,
    silly: lesson.bank.concat([lesson.practiceBank]).some((q) => q.choices.some((c) => /gold|castle|swan|crown|biscuit/i.test(c)))
  };
});
const covered = await page.evaluate(() => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const act = document.getElementById("act");
    const lesson = document.getElementById("v55-lesson");
    resolve({
      show: !!(lesson && lesson.classList.contains("show")),
      paused: !!(act && act.classList.contains("covered"))
    });
  }));
}));
reading.covered = covered.paused && covered.show;
check("Weather Watch shows a 3-question reading and pauses the world", reading.ok && reading.total === 3 && reading.due === "full" && reading.n === 3 && reading.passage && reading.covered && reading.silly === false, JSON.stringify(reading));

const paid = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const miss = PE.v55.answer((PE.v55.key() + 1) % 4);
  const teachText = document.getElementById("v55-lesson").innerText;
  document.getElementById("v55-next").click();
  const practiceText = teachText + " " + document.getElementById("v55-lesson").innerText;
  const practiceKey = PE.v55.key();
  document.querySelector(`#v55-lesson button[data-p='${practiceKey}']`).click();
  const afterPractice = PE.state().score;
  const pays = [];
  while (PE.v55.lesson()) pays.push(PE.v55.answer(PE.v55.key()).pay);
  return { before, miss: miss.tutorial === true && miss.score === before, practiceText: /0 coins/.test(practiceText), afterPractice, pays, after: PE.state().score, stamp: PE.v55.bag().passport.frostmere };
});
check("a miss teaches, practice pays 0, and the first clear is 0 then 7 then 7", paid.miss && paid.practiceText && paid.afterPractice === paid.before && paid.pays.join(",") === "0,7,7" && paid.after === paid.before + 14 && paid.stamp === 1, JSON.stringify(paid));

const repeat = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.cabin(true);
  const before = PE.state().score;
  const opened = PE.v55.openLesson();
  const pays = [];
  while (PE.v55.lesson()) pays.push(PE.v55.answer(PE.v55.key()).pay);
  return { due: opened.due, pays, same: PE.state().score === before };
});
check("a second reading the same day pays 0", repeat.due === "none" && repeat.pays.every((n) => n === 0) && repeat.same, JSON.stringify(repeat));

const proofs = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const rows = [];
  PE.v55.proofs().forEach((spot, index) => {
    const opened = PE.v55.openProof(spot.id);
    const lesson = PE.v55.lesson();
    let taught = false;
    if (index === 0) {
      PE.v55.answer((PE.v55.key() + 1) % 4);
      taught = /Let's learn it/.test(document.getElementById("v55-lesson").innerText);
      document.getElementById("v55-next").click();
      const key = PE.v55.key();
      document.querySelector(`#v55-lesson button[data-p='${key}']`).click();
    }
    const pays = [];
    while (PE.v55.lesson()) pays.push(PE.v55.answer(PE.v55.key()).pay);
    const silly = lesson.bank.concat([lesson.practiceBank]).some((q) => q.choices.some((c) => /gold|castle|swan|crown|biscuit/i.test(c)));
    rows.push({ id: spot.id, n: lesson.bank.length, opened: opened.ok, taught, pays, silly });
  });
  const bag = PE.v55.bag();
  return {
    before,
    after: PE.state().score,
    rows,
    watcher: bag.passport.watcher,
    souvenir: PE.v55.souvenir(),
    medal: !!(PE.scene.getObjectByName("v55-medal") && PE.scene.getObjectByName("v55-medal").visible),
    price: PE.v55.price()
  };
});
const proofOk = proofs.rows.length === 5 && proofs.rows.every((row) => row.n === 3 && row.opened && row.pays.every((n) => n === 0) && row.silly === false) && proofs.rows[0].taught && proofs.after === proofs.before && proofs.watcher === 1 && proofs.souvenir && proofs.medal && proofs.price === 40;
check("five proofs pay 0 and the passport souvenir is Master Weather Watcher", proofOk, JSON.stringify(proofs));

const fit = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().bigText = true;
  document.body.classList.add("pe-big-text");
  PE.v55.cabin(true);
  PE.state().v55.lessonDay = 0;
  PE.v55.openLesson();
  const card = document.getElementById("v55-lesson");
  const box = card.getBoundingClientRect();
  const zoom = parseFloat(getComputedStyle(card).zoom) || 1;
  const buttons = [...card.querySelectorAll("button")];
  const last = buttons[buttons.length - 1].getBoundingClientRect();
  return {
    zoom,
    top: Math.round(box.top),
    bottom: Math.round(box.bottom),
    right: Math.round(box.right),
    choice: Math.round(last.bottom),
    h: window.innerHeight,
    w: window.innerWidth
  };
});
check("bigger text keeps the Weather Watch card on the iPad", fit.zoom >= 1.2 && fit.top >= -1 && fit.bottom <= fit.h + 1 && fit.right <= fit.w + 1 && fit.choice <= fit.h + 1, JSON.stringify(fit));

const pace = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("v55-lesson").classList.remove("show");
  PE.v55.cabin(false);
  PE.v55.release();
  const spot = PE.v55.proofs().find((s) => s.id === "thermo");
  PE.princess.position.set(spot.x, 0.4, spot.z + 1.2);
  PE.renderer.render(PE.scene, PE.camera);
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) PE.renderer.render(PE.scene, PE.camera);
  const ms = (performance.now() - t0) / 20;
  return { fps: Math.round(1000 / ms), calls: PE.renderer.info.render.calls, ms: +ms.toFixed(2) };
});
console.log("PACE", JSON.stringify(pace));
check("Frostmere stays at or above 50 fps on the iPad view", pace.fps >= 50 && pace.calls <= 400, JSON.stringify(pace));
check("no page error", errors.length === 0, errors.join(" | "));

const failed = failures.filter((f) => !f.ok).length;
console.log(failures.length - failed + " passed, " + failed + " failed");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
