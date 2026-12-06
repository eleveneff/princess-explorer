/**
 * Stuck keys and invisible overlays.
 * Run: node tests/input-reset.mjs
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
await new Promise((r) => server.listen(8893, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
await page.setViewport({ width: 1180, height: 820 });
await page.goto("http://127.0.0.1:8893/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PEInput && window.PrincessExplorer.keys);
await page.evaluate(() => {
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
});

const stuck = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const knob = document.getElementById("joy-knob");
  function hold() {
    PE.keys.KeyW = true;
    PE.v54.press("KeyW", true);
    knob.style.transform = "translate(24px, -30px)";
  }
  function moving() {
    return !!(PE.keys.KeyW || PE.v54.axes().fwd > 0 || (knob.style.transform && knob.style.transform !== ""));
  }
  const out = {};
  ["blur", "pagehide", "contextmenu"].forEach((name) => {
    hold();
    window.dispatchEvent(new Event(name));
    out[name] = moving();
  });
  hold();
  Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
  document.dispatchEvent(new Event("visibilitychange"));
  out.visibility = moving();
  delete document.hidden;
  hold();
  window.dispatchEvent(new Event("pointercancel"));
  out.pointercancel = moving();
  hold();
  window.dispatchEvent(new Event("touchcancel"));
  out.touchcancel = moving();
  return out;
});
check("blur, hide, menu, and cancel clear a held walk key and the stick", Object.values(stuck).every((v) => v === false), JSON.stringify(stuck));

const screens = await page.evaluate(async () => {
  const PE = window.PrincessExplorer;
  const log = [];
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  function hold() { PE.keys.KeyW = true; PE.v54.press("KeyW", true); }
  const id = Object.keys(PE.LOCS || {})[0];
  hold();
  if (id && PE.openPanel) PE.openPanel(id);
  log.push({ screen: "quiz", stuck: !!PE.keys.KeyW, open: !document.getElementById("panel").classList.contains("hidden") });
  document.getElementById("close")?.click();
  hold();
  const mg = PE.v35;
  let opened = false;
  if (mg && typeof mg.open === "function") {
    try { opened = mg.open("fencing") !== false; } catch (err) { opened = false; }
  }
  if (!opened && PE.openMG) {
    try { PE.openMG("fencing"); opened = !!(mg && mg.isOpen && mg.isOpen()); } catch (err) { opened = false; }
  }
  log.push({ screen: "sport", opened, stuck: !!PE.keys.KeyW });
  if (mg && typeof mg.close === "function") mg.close();
  else if (document.getElementById("a35")) document.getElementById("a35").classList.add("hidden");
  const door = document.getElementById("door41");
  hold();
  if (door) {
    door.classList.remove("hidden");
    door.classList.add("hidden");
  }
  const learn = document.getElementById("learn-layer");
  if (learn) {
    learn.classList.add("show");
    learn.classList.remove("show");
  }
  await frame();
  log.push({ screen: "door-and-learn", stuck: !!PE.keys.KeyW });
  return log;
});
check("opening and closing a quiz, sport, door, and lesson clears the held key", screens.every((row) => row.stuck === false), JSON.stringify(screens));

const cover = await page.evaluate(() => {
  document.getElementById("panel")?.classList.add("hidden");
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("howto")?.classList.remove("show");
  document.getElementById("settings")?.classList.add("hidden");
  const canvas = document.getElementById("scene");
  const w = window.innerWidth, h = window.innerHeight;
  const blocked = [];
  let taps = 0;
  canvas.addEventListener("pointerdown", () => { taps += 1; }, { once: true });
  const mid = document.elementFromPoint(w / 2, h / 2);
  mid && mid.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: w / 2, clientY: h / 2 }));
  for (let x = 90; x < w - 40; x += 140) {
    for (let y = 150; y < h - 40; y += 120) {
      let el = document.elementFromPoint(x, y);
      if (!el || el === canvas || canvas.contains(el)) continue;
      const style = getComputedStyle(el);
      const invisible = parseFloat(style.opacity) < 0.05 || style.visibility === "hidden" || el.classList.contains("hidden");
      if (style.pointerEvents === "none") continue;
      if (invisible) blocked.push({ x, y, id: el.id || el.className, opacity: style.opacity });
    }
  }
  return { mid: mid && (mid.id || mid.tagName), taps, blocked };
});
check("a tap hits the canvas and no invisible layer covers it", cover.taps === 1 && cover.blocked.length === 0 && /canvas|scene/i.test(cover.mid || ""), JSON.stringify(cover));
check("no page error", errors.length === 0, errors.join(" | "));

const failed = failures.filter((f) => !f.ok).length;
console.log(failures.length - failed + " passed, " + failed + " failed");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
