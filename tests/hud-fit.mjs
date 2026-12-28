/**
 * HUD controls must not overlap on the four play sizes.
 * Run: node tests/hud-fit.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const sizes = [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop", width: 1280, height: 720 },
  { name: "ipad-landscape", width: 1194, height: 834 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "landscape", width: 844, height: 390 },
  { name: "portrait", width: 390, height: 844 }
];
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
await new Promise((r) => server.listen(8847, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--no-sandbox", "--disable-dev-shm-usage"]
});
const page = await browser.newPage();
await page.setViewport(sizes[0]);
await page.goto("http://127.0.0.1:8847/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v56);
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("start")?.click();
  PE.state().score = 80;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  PE.v56.use();
});
await new Promise((r) => setTimeout(r, 1300));
for (const size of sizes) {
  await page.setViewport(size);
  await new Promise((r) => setTimeout(r, 200));
  const hit = await page.evaluate(() => {
    const sel = "#hud .chip, #badges .badge, #gear, #zoom, #touch-toggle, #shop-btn, #castle-exit-btn";
    const boxes = [];
    document.querySelectorAll(sel).forEach((el) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      boxes.push({ id: el.id || el.className, x: r.left, y: r.top, r: r.right, b: r.bottom });
    });
    const hits = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j];
        const w = Math.min(a.r, c.r) - Math.max(a.x, c.x);
        const h = Math.min(a.b, c.b) - Math.max(a.y, c.y);
        if (w > 2 && h > 2) hits.push(a.id + " x " + c.id);
      }
    }
    return hits;
  });
  check(size.name + " HUD does not overlap", hit.length === 0, hit.join(", "));
}
const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
