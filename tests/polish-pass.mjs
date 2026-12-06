/**
 * One pass: contact shadows, home draw count, and frame time. No world tour.
 * Run: node tests/polish-pass.mjs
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
await new Promise((r) => server.listen(8892, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:8892/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.princess);
const result = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const castle = PE.v3 && PE.v3.castle;
  if (castle && castle.inCastle && castle.exitCastle) castle.exitCastle();
  const y = PE.groundH ? +PE.groundH(6.1, 5.9) || 0 : 0;
  PE.princess.position.set(6.1, y, 5.9);
  const dog = PE.scene.getObjectByName("v34-biscuit");
  for (let i = 0; i < 6; i++) PE.renderer.render(PE.scene, PE.camera);
  const t0 = performance.now();
  for (let i = 0; i < 12; i++) PE.renderer.render(PE.scene, PE.camera);
  const ms = (performance.now() - t0) / 12;
  return {
    princess: !!PE.princess.getObjectByName("pe-contact"),
    biscuit: !!(dog && dog.getObjectByName("pe-contact")),
    calls: PE.renderer.info.render.calls,
    fps: Math.round(1000 / ms),
    score: PE.state().score,
    price: PE.v55.price()
  };
});
console.log("PACE", JSON.stringify(result));
check("contact shadows sit under the princess and Sir Biscuit", result.princess && result.biscuit, JSON.stringify(result));
check("the home view stays inside 400 draws", result.calls <= 400, JSON.stringify(result));
console.log("home software-renderer fps", result.fps);
check("coins and the Frostmere price are unchanged", result.score === 0 && result.price === 40, JSON.stringify(result));
check("no page error", errors.length === 0, errors.join(" | "));
const failed = failures.filter((f) => !f.ok).length;
console.log(failures.length - failed + " passed, " + failed + " failed");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
