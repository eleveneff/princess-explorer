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
const shot = process.env.SHOT_DIR || "/tmp/v55-artifacts";
fs.mkdirSync(shot, { recursive: true });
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
  if (save) await page.evaluateOnNewDocument((payload) => { if (location.protocol === "http:" || location.protocol === "https:") localStorage.setItem("princess-explorer-save-v1", JSON.stringify(payload)); }, save);
  const vpRaw = process.env.VIEWPORT || process.env.VP || "1280x720";
  const vpMatch = vpRaw.match(/^(\d+)x(\d+)$/i);
  const vp = vpMatch ? { width: Number(vpMatch[1]), height: Number(vpMatch[2]) } : { width: 1280, height: 720 };
  await page.setViewport(vp);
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
  return used === false && still === false && PE.state().score === 0 && PE.v55.world() === "home" && PE.v55.unlocked() === false && text === "Unlock Frostmere: 40 coins (you have 10, need 30 more)." && PE.v55.price() === 40;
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
check("the gate shows foot/boat Unlock Frostmere cost before it charges", opened.prompt === "Unlock Frostmere: 40 coins (you have 80)." && opened.score === 40, JSON.stringify(opened));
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
const miss = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const key = PE.v55.key();
  return PE.v55.answer((key + 1) % 4);
});
check("a miss opens teach-it and does not pay", miss.right === false && miss.tutorial && miss.score === 40, JSON.stringify(miss));
const practice = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const next = document.getElementById("v55-next");
  if (next) next.click();
  const key = PE.v55.key();
  const btn = document.querySelector(`#v55-lesson button[data-p='${key}']`);
  if (btn) btn.click();
  return PE.state().score;
});
check("practice pays 0", practice === 40, String(practice));
const done = await fresh.evaluate(() => {
  const PE = window.PrincessExplorer;
  const log = [];
  log.push(PE.v55.answer(PE.v55.key()));
  log.push(PE.v55.answer(PE.v55.key()));
  log.push(PE.v55.answer(PE.v55.key()));
  return { log, score: PE.state().score, stamp: PE.v55.bag().passport.frostmere, fact: PE.v55.fact() };
});
check("the stamp is free and a weather fact is exposed", done.stamp === 1 && done.score === 54 && /snow|wind/i.test(done.fact), JSON.stringify(done));

await fresh.evaluate(() => window.PrincessExplorer.v55.leave());
await fresh.waitForFunction(() => {
  const PE = window.PrincessExplorer;
  const el = document.getElementById("v55-fade");
  return PE.v55.world() === "home" && (!el || +getComputedStyle(el).opacity === 0);
}, { timeout: 10000 });
await wait(450);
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
await fresh.waitForFunction(() => {
  const PE = window.PrincessExplorer;
  const el = document.getElementById("v55-fade");
  return PE.v55.frostLoaded() && (!el || +getComputedStyle(el).opacity === 0);
}, { timeout: 10000 });
await fresh.evaluate(() => window.PrincessExplorer.v55.leave());
await fresh.waitForFunction(() => {
  const PE = window.PrincessExplorer;
  const el = document.getElementById("v55-fade");
  return PE.v55.world() === "home" && (!el || +getComputedStyle(el).opacity === 0);
}, { timeout: 10000 });
await wait(450);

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
const pageErrDetail = (tag, p) => (p && p._errors.length ? `${tag}: ${p._errors.slice(0, 3).join(" | ")}` : "");
check("no page errors (fresh, old)", fresh._errors.length === 0 && old._errors.length === 0, [pageErrDetail("fresh", fresh), pageErrDetail("old", old)].filter(Boolean).join(" ; "));

const audit = await boot({ score: 80, v45: { care: { owned: { swans: 1 }, spent: 0 } } });
const gateH = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  const g = PE.v55.gate();
  const mesh = PE.scene.getObjectByName("v55-home-gate");
  const ring = mesh && mesh.getObjectByName("v55-gate-ring");
  const ground = PE.groundH ? PE.groundH(g.x, g.z) : 0;
  return { y: mesh ? +mesh.position.y.toFixed(2) : null, ground: +ground.toFixed(2), ring: !!ring };
});
check("the home gate sits on the terrain with a glowing ring", gateH.y != null && gateH.ring && Math.abs(gateH.y - gateH.ground) < 0.75, JSON.stringify(gateH));
const keys = await audit.evaluate(() => window.PrincessExplorer.v55.sampleKeys(16));
check("lesson answers are not stuck on the first choice", keys.some((n) => n !== 0) && keys.every((n) => n >= 0 && n <= 3), JSON.stringify(keys));
await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  if (PE.care.act) PE.care.act("swans");
  PE.v55.sail();
});
await audit.waitForFunction(() => window.PrincessExplorer.v55.world() === "frostmere", { timeout: 8000 });
const sailed = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  const p = PE.princess.position;
  const cols = PE.v55.colliders();
  const kinds = {};
  cols.forEach((c) => { kinds[c.kind] = (kinds[c.kind] || 0) + 1; });
  const homeLeft = (PE.obstacles || []).some((o) => !o.kind);
  return {
    world: PE.v55.world(),
    x: +p.x.toFixed(2),
    z: +p.z.toFixed(2),
    boat: !!(PE.care.boat && PE.care.boat.on()),
    riding: !!(PE.v54.riding && PE.v54.riding()),
    kinds,
    homeLeft,
    score: PE.state().score
  };
});
check("a boat arrival stops on the White Channel with the boat put away", sailed.world === "frostmere" && Math.hypot(sailed.x, sailed.z + 38) < 3 && sailed.boat === false && sailed.riding === false, JSON.stringify(sailed));
check("Frostmere colliders replace the home obstacles", sailed.kinds.pine > 10 && sailed.kinds.rock > 0 && sailed.kinds.pond > 0 && sailed.kinds.wall > 0 && sailed.homeLeft === false, JSON.stringify(sailed));
const hud = await audit.evaluate(() => document.getElementById("score").textContent.replace(/\s/g, ""));
check("the coin HUD matches the score after the gate", hud === String(sailed.score), hud + " vs " + sailed.score);
const leaks = await audit.evaluate(async () => {
  const PE = window.PrincessExplorer;
  const spots = PE.v55.spots();
  const bad = [];
  for (const s of spots) {
    PE.princess.position.set(s.x, 0.45, s.z);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const bar = document.getElementById("prompt");
    const text = ((document.getElementById("prompt-text") || {}).textContent || "").replace(/\s+/g, " ");
    const shown = !!(bar && !bar.classList.contains("hidden"));
    if (shown && /practice|Tennis|mini-game|Garden|Wardrobe|Gate is open|Completed/i.test(text)) bad.push(s.name + ": " + text.slice(0, 90));
  }
  PE.princess.position.set(0, 0.45, -38);
  return { n: spots.length, bad };
});
check("no home prompt appears at any Frostmere spot", leaks.n >= 7 && leaks.bad.length === 0, JSON.stringify(leaks));
const faces = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  return ["cabin-s", "cabin-n", "cabin-e", "cabin-w"].map((name) => {
    PE.v55.look(name);
    const c = PE.camera.position;
    return { name, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2) };
  });
});
check("each cabin facing keeps the camera inside the room", faces.every((f) => f.x > 16.2 && f.x < 19.8 && f.z < -6.2 && f.z > -9.5 && f.y > 1), JSON.stringify(faces));
const talk = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.cabin(true);
  const a = PE.scene.getObjectByName("v55-aurora");
  const v = new PE.gfx43.THREE.Vector3();
  a.getWorldPosition(v);
  PE.princess.position.set(v.x + 0.8, v.y, v.z);
  const first = PE.v55.use();
  const greet = (document.getElementById("v55-talk") || {}).textContent || "";
  const second = PE.v55.use();
  return { first, greet, second, open: !!(PE.v55.lesson() && PE.v55.lesson().phase) };
});
check("Press E to talk greets Aurora and then opens the lesson", talk.first === true && /Hello, Amara/.test(talk.greet) && talk.open === true, JSON.stringify(talk));
const capped = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  const step = () => {
    const cur = PE.v55.lesson();
    if (cur && cur.phase === "teach") {
      const next = document.getElementById("v55-next");
      if (next) next.click();
    }
    if (PE.v55.lesson() && PE.v55.lesson().phase === "practice") {
      const btn = document.querySelector(`#v55-lesson button[data-p='${PE.v55.key()}']`);
      if (btn) btn.click();
      return { practice: true };
    }
    return PE.v55.answer(PE.v55.key());
  };
  const finish = () => {
    const log = [];
    for (let i = 0; i < 10 && PE.v55.lesson(); i++) log.push(step());
    return log;
  };
  const run = () => {
    PE.v55.cabin(true);
    if (!PE.v55.lesson()) PE.v55.openLesson();
    return finish();
  };
  run();
  const before = PE.state().score;
  const again = PE.v55.openLesson();
  run();
  return { again: !!again, before, after: PE.state().score };
});
check("a same-day lesson replay does not pay again", capped.again === true && capped.after === capped.before, JSON.stringify(capped));
const mapped = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.v55.map();
  const on = document.querySelector("#v55-map nav button.on");
  const pin = document.querySelector("#v55-map canvas");
  PE.v55.map("home");
  const homePin = document.querySelector("#v55-map canvas");
  return { tab: on && on.dataset.tab, pin: pin && pin.dataset.pin, homePin: homePin && homePin.dataset.pin };
});
check("the map opens the current kingdom and pins You only there", mapped.tab === "frost" && mapped.pin === "1" && mapped.homePin === "0", JSON.stringify(mapped));
await audit.evaluate(() => document.getElementById("castle-exit-btn").click());
await audit.waitForFunction(() => window.PrincessExplorer.v55.world() === "home", { timeout: 10000 });
await wait(450);
const left = await audit.evaluate(() => {
  const PE = window.PrincessExplorer;
  const p = PE.princess.position;
  const ret = (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.RETURN_SPAWN) || { x: 8.08, z: 8.14 };
  return { world: PE.v55.world(), x: +p.x.toFixed(2), z: +p.z.toFixed(2), rx: ret.x, rz: ret.z };
});
// Real-input home gate test: real E key and real #act tap with quiz open, closed, and from Coral Cove
const realInput = await boot({ score: 80 });
// iPad layout shows the "How to play" card for 10 s after a fresh start, and it blocks input while open.
await realInput.evaluate(() => document.getElementById("howto-x")?.click());
await realInput.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.princess.position.set(PE.v55.gate().x + 1.2, 0, PE.v55.gate().z + 1.2);
  document.body.classList.add("touch");
});
// Open a quiz overlay -> real E and #act tap must be blocked
await realInput.evaluate(() => {
  const el = document.getElementById("panel");
  if (el) { el.classList.remove("hidden"); el.hidden = false; el.style.display = "block"; }
});
await realInput.keyboard.press("e");
await realInput.evaluate(() => {
  // While a quiz covers the world, touch mode hides #act, so dispatch the same pointerdown + click a tap would send.
  const act = document.getElementById("act");
  act.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch" }));
  act.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
});
await wait(120);
const blockedQuiz = await realInput.evaluate(() => window.PrincessExplorer.v55.world());
// Close quiz overlay -> real E enters Frostmere
await realInput.evaluate(() => {
  const el = document.getElementById("panel");
  if (el) { el.classList.add("hidden"); el.style.display = "none"; }
});
await realInput.keyboard.press("e");
await realInput.waitForFunction(() => window.PrincessExplorer.v55.world() === "frostmere", { timeout: 10000 });
const openedByRealE = await realInput.evaluate(() => window.PrincessExplorer.v55.world());
await realInput.evaluate(() => window.PrincessExplorer.v55.leave());
await realInput.waitForFunction(() => window.PrincessExplorer.v55.world() === "home", { timeout: 10000 });
// From Coral Cove -> real E must NOT pull player into Frostmere
await realInput.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.princess.position.set(PE.v56.gate().x, 0, PE.v56.gate().z);
  PE.v56.enter();
});
await realInput.waitForFunction(() => window.PrincessExplorer.v56.world() === "cove", { timeout: 10000 });
await realInput.keyboard.press("e");
await wait(120);
const coveGuard = await realInput.evaluate(() => ({ frost: window.PrincessExplorer.v55.world(), cove: window.PrincessExplorer.v56.world() }));
check("real E and #act tap respect quiz overlay and Coral Cove lock", blockedQuiz === "home" && openedByRealE === "frostmere" && coveGuard.frost === "home" && coveGuard.cove === "cove", JSON.stringify({ blockedQuiz, openedByRealE, coveGuard }));
check("no page errors (audit, realInput)", audit._errors.length === 0 && realInput._errors.length === 0, [pageErrDetail("audit", audit), pageErrDetail("realInput", realInput)].filter(Boolean).join(" ; "));
await realInput.close();

check("Exit to Fountain leaves Frostmere for the fountain bank", left.world === "home" && Math.hypot(left.x - left.rx, left.z - left.rz) < 2, JSON.stringify(left));

await browser.close();
await new Promise((r) => server.close(r));
const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) process.exit(1);
