/**
 * Targeted checks for the quick-wins round: question sets, the mute switch,
 * the world pause, and a saved purse. Not a world walkthrough.
 * Run: node tests/quick-wins.mjs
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

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const bankRaw = html.match(/<script type="application\/json" id="question-bank">([\s\S]*?)<\/script>/);
const bank = JSON.parse(bankRaw[1]);
bank.locations.forEach((loc) => {
  const math = loc.math || [];
  check(loc.id + " math has at least 3 questions", math.length >= 3, String(math.length));
  (loc.readings || []).forEach((reading) => {
    const n = (reading.questions || []).length;
    check(loc.id + " reading " + reading.id + " has at least 3 questions", n >= 3, String(n));
  });
});
const pay = html.match(/PAY:\[(\d+),(\d+),(\d+)\],TOTAL:(\d+)/);
const parts = pay ? pay.slice(1, 4).map(Number) : [];
const total = pay ? Number(pay[4]) : 0;
check("the 3-in-a-row gate pays 20 total", parts.reduce((a, b) => a + b, 0) === 20 && total === 20, JSON.stringify({ parts, total }));

["right", "wrong", "coin", "hit", "door"].forEach((name) => {
  const file = path.join(root, "assets/sfx", name + ".ogg");
  const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
  check(name + " cue is a small ogg", size > 500 && size < 30 * 1024, String(size));
});
const credits = fs.readFileSync(path.join(root, "CREDITS.md"), "utf8");
check("Kenney is credited", /Kenney/.test(credits) && /CC0/.test(credits));

const server = http.createServer((req, res) => {
  const file = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(root, decodeURIComponent(file));
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  const ext = path.extname(full);
  const types = { ".js": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".ogg": "audio/ogg" };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8862, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8862/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.renderer && window.PESfx && window.PEWorldCovered);

const sound = await page.evaluate(async () => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  let plays = 0;
  const orig = HTMLAudioElement.prototype.play;
  HTMLAudioElement.prototype.play = function () { plays += 1; return Promise.resolve(); };
  document.getElementById("sound").click();
  const muted = PESfx.muted();
  PESfx.play("right");
  PESfx.play("hit");
  const whileMuted = plays;
  document.getElementById("sound").click();
  const open = !PESfx.muted();
  PESfx.play("coin");
  HTMLAudioElement.prototype.play = orig;
  PE.state().score = 80;
  PE.state().sound = PE.state().sound;
  PE.save();
  return { muted, whileMuted, open, after: plays, score: PE.state().score, sound: PE.state().sound };
});
check("mute blocks every cue", sound.muted === true && sound.whileMuted === 0, JSON.stringify(sound));
check("sound on plays a cue", sound.open === true && sound.after === 1, JSON.stringify(sound));

const saved = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().score = 80;
  PE.state().sound = false;
  PE.save();
  return PE.state().score;
});
await page.reload({ waitUntil: "networkidle0" });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.state);
const loaded = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  return { score: PE.state().score, sound: PE.state().sound, label: document.getElementById("sound").textContent };
});
check("a reload keeps the coins and the mute", loaded.score === 80 && loaded.sound === false && /off/i.test(loaded.label), JSON.stringify(loaded));
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  PE.state().sound = true;
  PE.save();
  document.getElementById("sound").textContent = "🔊 Sound: On";
});

const lesson = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const before = PE.state().score;
  const opened = PE.learn.onWrong({
    skill: "reading",
    prompt: "What is the main idea?",
    explain: "The main idea is what the whole bit is about.",
    choices: ["The seeds grew.", "A boat.", "A mountain.", "A coin."],
    answer: 0
  });
  const card = document.getElementById("learn-card");
  const text = card ? card.textContent : "";
  return { opened: opened.ok, score: PE.state().score, before, text: text.slice(0, 240), covered: PEWorldCovered() };
});
check("a miss opens a teach-it card and does not change coins", lesson.opened === true && lesson.score === lesson.before && /learn it/i.test(lesson.text), JSON.stringify(lesson));
check("the teach-it card covers the world", lesson.covered === true);

const pace = await page.evaluate(() => new Promise((resolve) => {
  const PE = window.PrincessExplorer;
  const card = document.getElementById("learn-layer");
  const orig = PE.renderer.render.bind(PE.renderer);
  let paints = 0;
  PE.renderer.render = function () { paints += 1; return orig.apply(PE.renderer, arguments); };
  card.classList.remove("show");
  paints = 0;
  let n = 0;
  const liveStart = performance.now();
  function live() {
    n += 1;
    if (n < 24) requestAnimationFrame(live);
    else {
      const liveMs = (performance.now() - liveStart) / 24;
      const livePaints = paints;
      paints = 0;
      card.classList.add("show");
      const pauseStart = performance.now();
      let m = 0;
      function held() {
        m += 1;
        if (m < 24) requestAnimationFrame(held);
        else {
          const pauseMs = (performance.now() - pauseStart) / 24;
          const pausedPaints = paints;
          PE.renderer.render = orig;
          card.classList.remove("show");
          resolve({
            livePaints,
            pausedPaints,
            liveFps: Math.round(1000 / liveMs),
            pausedFps: Math.round(1000 / pauseMs),
            covered: window.PEWorldCovered()
          });
        }
      }
      requestAnimationFrame(held);
    }
  }
  requestAnimationFrame(live);
}));
check("the world render stops while a lesson covers the screen", pace.livePaints > 10 && pace.pausedPaints === 0, JSON.stringify(pace));
console.log("IPAD_FPS", JSON.stringify(pace));

check("no page error", errors.length === 0, errors.join(" | "));
const failed = failures.filter((f) => !f.ok).length;
console.log(failures.length - failed + " passed, " + failed + " failed");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
