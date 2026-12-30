#!/usr/bin/env node
/**
 * Clean-tip check for rounds on Princess Explorer (mirrors Captain Adventure's).
 *
 *   node tests/clean-tip-check.mjs [options]        (npm run check -- [options])
 *
 * Copies or clones a CLEAN tree, then runs:
 *   - static: index.html <script> tags balanced, every <script src> file exists, node --check on every .js,
 *     version metadata agrees (meta game-version, __GAME_VERSION__, package.json, PrincessExplorer.version);
 *   - shared-asset inventory (an asset or vendor file used by another module must not change; baseline in
 *     tests/baselines/shared-assets.json);
 *   - the repo suite (SUITE below: existing tests/*.mjs, run on a private port with artifacts in the work folder);
 *   - live checks: zero HTTP 404, page errors or console errors at boot and in a castle room; the STAGING badge
 *     shows on a /princess-explorer-staging/ path and nowhere else; whole-scene renderer.info draws/tris at
 *     1194x834 pr 0.75 and one 2732x2048 frame at pr 1.5 (budget 400 draws / 300k tris, reported OK or OVER);
 *   - golden screenshots (perceptual diff; pinned seed and clock);
 *   - specs/*.json acceptance tests (open specs are expected-fail and never block).
 *
 * Options
 *   --here              test this checkout's working tree (default when no --repo/--ref)
 *   --repo URL --ref B  clone URL at branch B instead (e.g. staging main)
 *   --out DIR           work/output folder (default: OS temp)
 *   --skip-suite        skip the repo suite (live checks only)
 *   --suite-only        static + assets + suite only, no browser live checks
 *   --only a,b          run only these suite tests
 *   --write-golden      (re)write tests/golden/*.png in THIS checkout from the run
 *   --write-asset-baseline  rewrite tests/baselines/shared-assets.json in THIS checkout
 * Env: GOLDEN_STRICT=1 makes golden drift blocking (reference box only; CI renders a little differently,
 *      so there drift is reported as DRIFT and the reviewer checks it by eye).
 * Env: PUPPETEER_CORE (path to puppeteer-core), CHROME_PATH (default /usr/bin/google-chrome)
 * Exit 0 = PASS, 1 = FAIL. A round must paste the SUMMARY block verbatim.
 */
import { createRequire } from "module";
import { spawn, spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import http from "http";
import crypto from "crypto";
import { fileURLToPath } from "url";
import {
  allocateTempDir,
  cleanupTempDir,
  formatSuiteDetail,
  getFreePort,
  installProcessErrorHandlers,
  runNodeWithTimeout,
  runWithRetry,
} from "./lib/ci-runner.mjs";

const SELF = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const opt = { here: false, repo: null, ref: null, out: null, skipSuite: false, suiteOnly: false, only: null, writeGolden: false, writeAssets: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--here") opt.here = true;
  else if (a === "--repo") opt.repo = argv[++i];
  else if (a === "--ref") opt.ref = argv[++i];
  else if (a === "--out") opt.out = argv[++i];
  else if (a === "--skip-suite") opt.skipSuite = true;
  else if (a === "--suite-only") opt.suiteOnly = true;
  else if (a === "--only") opt.only = argv[++i].split(",");
  else if (a === "--write-golden") opt.writeGolden = true;
  else if (a === "--write-asset-baseline") opt.writeAssets = true;
}
if (!opt.repo && !opt.ref) opt.here = true;

// Existing tests that must stay green on a clean tip (each is tests/<name>.mjs). Others are screenshot or one-off scripts.
// KNOWN RED on live v6.2 (Dec 15, 2026), so not in SUITE until a stream fixes them: fixes.mjs (swan ride 429 draws, limit 400),
// castle-polish.mjs (expects version marker v5.3), cove-perf.mjs (50 fps at Cove cameras is not reachable on software GL; also v5.3 marker),
// garden-e.mjs (stale garden-circle walk/E-key expectations). garden.mjs and v45.mjs pass but take 3+ minutes each, so they are left out for CI time.
const SUITE = ["chars", "frost-quests", "hud-fit", "match", "quick-wins", "ride-clearance", "saves-ipad", "tennis", "blossomvale", "input-reset", "polish-pass"];
const FLAKY = [];
const BUDGET = { draws: 400, tris: 300000 };
const VIEW = { w: 1194, h: 834, pr: 0.75 };
const BIG = { w: 2732, h: 2048, pr: 1.5 };
const PIN_TIME = Date.UTC(2026, 11, 15, 17, 0, 0);
const STAGING_PATH = "princess-explorer-staging";

const results = [];
function rec(group, name, status, detail = "") {
  results.push({ group, name, status, detail });
  console.log(status.padEnd(6) + " [" + group + "] " + name + (detail ? " — " + detail : ""));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 16);

// ---------- puppeteer
function findPuppeteer() {
  const cands = [process.env.PUPPETEER_CORE, "/tmp/pe-tools/node_modules/puppeteer-core", path.join(SELF, "node_modules/puppeteer-core")].filter(Boolean);
  for (const c of cands) if (fs.existsSync(path.join(c, "package.json"))) return c;
  try { return path.dirname(createRequire(path.join(SELF, "package.json")).resolve("puppeteer-core/package.json")); } catch (e) { return null; }
}
const PPT = findPuppeteer();
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
if (!PPT) { console.error("puppeteer-core not found (set PUPPETEER_CORE)"); process.exit(2); }
const puppeteer = createRequire(import.meta.url)(PPT);

// ---------- tree
const work = opt.out ? path.resolve(opt.out) : fs.mkdtempSync(path.join(os.tmpdir(), "pe-clean-tip-"));
fs.mkdirSync(work, { recursive: true });
const tree = path.join(work, "tree");
fs.rmSync(tree, { recursive: true, force: true });
if (opt.here) {
  fs.cpSync(SELF, tree, { recursive: true, filter: (s) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(s.slice(SELF.length)) });
  console.log("TREE   working tree of " + SELF + " (" + (spawnSync("git", ["-C", SELF, "rev-parse", "--short", "HEAD"]).stdout + "").trim() + ")");
} else {
  const r = spawnSync("git", ["clone", "-q", "--depth", "1", "--branch", opt.ref || "main", opt.repo || "https://github.com/eleveneff/princess-explorer-staging", tree], { stdio: "inherit" });
  if (r.status) { console.error("clone failed"); process.exit(2); }
  console.log("TREE   " + (opt.repo || "staging") + " @ " + (opt.ref || "main") + " " + (spawnSync("git", ["-C", tree, "rev-parse", "--short", "HEAD"]).stdout + "").trim());
}

// ---------- helpers: shared-asset inventory
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function sourceFiles(root) {
  return walk(root).filter((f) => /\.(m?js|html)$/.test(f) && !/[\\/](tests|vendor|node_modules|docs|specs|assets|screenshots)[\\/]/.test(f.slice(root.length)));
}
function inventory(root) {
  const assets = [...walk(path.join(root, "assets")), ...walk(path.join(root, "vendor")), ...["saveport.js", "inputreset.js", "sfx.js"].map((f) => path.join(root, f))].filter((f) => fs.existsSync(f) && !/\.md$/.test(f));
  const srcs = sourceFiles(root).map((f) => [path.relative(root, f), fs.readFileSync(f, "utf8")]);
  const inv = {};
  for (const a of assets) {
    const rel = path.relative(root, a).split(path.sep).join("/");
    const base = path.basename(a);
    const users = srcs.filter(([n, t]) => n !== rel && t.includes(base)).map(([n]) => n.split(path.sep).join("/"));
    inv[rel] = { sha: sha(a), users };
  }
  return inv;
}

// ---------- static checks
{
  const html = fs.readFileSync(path.join(tree, "index.html"), "utf8");
  const tags = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]).filter((s) => !/^(https?:)?\/\//.test(s));
  const missing = tags.filter((s) => !fs.existsSync(path.join(tree, s.split("?")[0])));
  const scan = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script\s+type="application\/json"[^>]*>[\s\S]*?<\/script>/gi, ""); // comments and JSON data blocks (their text mentions <script>) are not tags
  const opens = (scan.match(/<script\b/gi) || []).length, closes = (scan.match(/<\/script>/gi) || []).length;
  rec("static", "index.html <script> tags are balanced and the page closes", opens === closes && /<\/html>\s*$/i.test(html) && !/<\\\/script>\s*<\/body>/i.test(html) ? "PASS" : "FAIL", opens + " open / " + closes + " close");
  rec("static", "every <script src> file exists", missing.length ? "FAIL" : "PASS", missing.length ? missing.join(", ") : tags.length + " tags");
  const bad = [];
  for (const f of walk(tree)) {
    const rel = path.relative(tree, f);
    if (!/\.js$/.test(f) || /^(vendor|assets|node_modules)[\\/]/.test(rel)) continue;
    const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
    if (r.status) bad.push(rel);
  }
  rec("static", "node --check on every game .js file", bad.length ? "FAIL" : "PASS", bad.join(", "));
  // version metadata must agree
  const meta = (html.match(/<meta\s+name="game-version"\s+content="([^"]+)"/i) || [])[1];
  const inline = (html.match(/window\.__GAME_VERSION__\s*=\s*["']([^"']+)["']/) || [])[1];
  const pkgPath = path.join(tree, "package.json");
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, "utf8")).version : null;
  const norm = (v) => String(v || "").replace(/^v/i, "").replace(/(\.0)+$/, "");
  const vs = { "meta game-version": meta, "__GAME_VERSION__": inline, "package.json": pkg };
  const uniq = new Set(Object.values(vs).map(norm));
  rec("static", "version metadata agrees (meta, __GAME_VERSION__, package.json)", uniq.size === 1 && meta && inline && pkg ? "PASS" : "FAIL", JSON.stringify(vs));
  const title = (html.match(/<title>([^<]+)<\/title>/i) || [])[1] || "";
  const tv = (title.match(/(\d+(?:\.\d+)*)/) || [])[1];
  const h1 = ((html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || [])[1] || "").trim();
  const hv = (h1.match(/(\d+(?:\.\d+)*)/) || [])[1];
  globalThis.__titleH1 = { title: tv || "none", h1: hv || "none", game: inline, ok: !!tv && !!hv && norm(tv) === norm(inline) && norm(hv) === norm(inline) };
  if (tv && norm(tv) !== norm(inline)) rec("static", "page title version matches (stale title is a note, not a block)", "NOTE", "title says " + tv + ", game is " + inline);
}

// ---------- shared-asset inventory
{
  const invAfter = inventory(tree);
  const baseFile = path.join(tree, "tests/baselines/shared-assets.json");
  const base = fs.existsSync(baseFile) ? JSON.parse(fs.readFileSync(baseFile, "utf8")) : null;
  const bad = [];
  if (base) for (const [a, info] of Object.entries(invAfter)) {
    const prev = base[a];
    if (!prev || prev.sha === info.sha) continue;
    const users = [...new Set([...(prev.users || []), ...info.users])];
    if (users.length > 1) bad.push(a + " (also used by " + users.join(", ") + ")");
  }
  rec("assets", "shared assets used by other modules are unchanged", !base ? "SKIP" : bad.length ? "FAIL" : "PASS", !base ? "no baseline yet" : bad.join("; ") || Object.keys(invAfter).length + " assets");
  if (opt.writeAssets) { fs.mkdirSync(path.join(SELF, "tests/baselines"), { recursive: true }); fs.writeFileSync(path.join(SELF, "tests/baselines/shared-assets.json"), JSON.stringify(invAfter, null, 1) + "\n"); console.log("WROTE  tests/baselines/shared-assets.json"); }
}

// ---------- static server
const MIME = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".webp": "image/webp", ".ktx2": "image/ktx2" };
function serve(root, port) {
  const s = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split("?")[0]).replace(new RegExp("^/" + STAGING_PATH + "(?=/)"), "");
    const full = path.join(root, u === "/" ? "/index.html" : u);
    if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(full).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(full).pipe(res);
  });
  return new Promise((r) => s.listen(port, "127.0.0.1", () => r(s)));
}

// ---------- suite
const art = path.join(work, "artifacts");
fs.mkdirSync(art, { recursive: true });
const SUITE_TIMEOUT_MS = 300000;
const suiteCache = {};
// Runs tests/<t>.mjs with an isolated temp dir/profile and OS-assigned port per attempt.
// Retries once ONLY on timeout / transient early-exit (never on real assertion failures).
async function runOne(t) {
  if (suiteCache[t]) return suiteCache[t];
  const srcFile = path.join(tree, "tests", t + ".mjs");
  if (!fs.existsSync(srcFile)) return (suiteCache[t] = { status: "FAIL", detail: "test file missing", ok: false });
  const baseCode = fs.readFileSync(srcFile, "utf8")
    .replace(/\/tmp\/pe-tools\/node_modules\/puppeteer-core/g, PPT)
    .replace(/\/opt\/cursor\/artifacts|\/cursor\/stores\/self\/artifacts/g, art);
  const portMatch = baseCode.match(/127\.0\.0\.1:(\d{4,5})|listen\((\d{4,5})/);
  const legacyPort = portMatch ? Number(portMatch[1] || portMatch[2]) : null;

  const outcome = await runWithRetry(async (attempt) => {
    let code = baseCode;
    if (legacyPort && legacyPort > 0) {
      const freePort = await getFreePort();
      code = code.replace(new RegExp("\\b" + legacyPort + "\\b", "g"), String(freePort));
    }
    const tmp = path.join(tree, "tests", "_ct_" + t + "_a" + attempt + ".mjs");
    const attemptTmp = allocateTempDir("pe-suite-" + t + "-a" + attempt + "-");
    const profileDir = path.join(attemptTmp, "chrome-profile");
    fs.mkdirSync(profileDir, { recursive: true });
    fs.writeFileSync(tmp, code);
    try {
      const env = {
        ...process.env,
        TMPDIR: attemptTmp,
        TEMP: attemptTmp,
        TMP: attemptTmp,
        PE_CHROME_USER_DATA_DIR: profileDir,
      };
      return await runNodeWithTimeout(tmp, { cwd: tree, env, timeoutMs: SUITE_TIMEOUT_MS });
    } finally {
      fs.rmSync(tmp, { force: true });
      cleanupTempDir(attemptTmp);
    }
  }, { maxRetries: 1, flakyPatterns: FLAKY });

  const status = outcome.status;
  const detail = formatSuiteDetail(outcome);
  if (status === "FAIL" || status === "FLAKY") {
    console.log("DETAIL [" + t + "] attempts=" + outcome.attempts.length + " " + detail);
  }
  return (suiteCache[t] = { status, detail, ok: status !== "FAIL" });
}
if (!opt.skipSuite) {
  for (const t of SUITE) {
    if (opt.only && !opt.only.includes(t)) continue;
    const r = await runOne(t);
    rec("suite", t, r.status, r.detail);
  }
}

// ---------- live checks
if (opt.suiteOnly) { const bad = results.filter((r) => r.status === "FAIL"); console.log("RESULT: " + (bad.length ? "FAIL" : "PASS") + " (suite only)"); process.exit(bad.length ? 1 : 0); }
const server = await serve(tree, 0);
const PORT = server.address().port;
const URL0 = "http://127.0.0.1:" + PORT + "/index.html?quiet=1";
const liveUserDataDir = allocateTempDir("pe-clean-tip-chrome-");
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", userDataDir: liveUserDataDir, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--enable-precise-memory-info", "--js-flags=--expose-gc"] });
let liveCleaned = false;
async function cleanupLive() {
  if (liveCleaned) return;
  liveCleaned = true;
  try { await browser.close(); } catch (e) { /* best-effort shutdown */ }
  try { await new Promise((r) => server.close(() => r())); } catch (e) { /* best-effort shutdown */ }
  cleanupTempDir(liveUserDataDir);
}
installProcessErrorHandlers("clean-tip-check", cleanupLive);
const allErrors = [];
async function openPage(w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument((t) => {
    // pinned seed + clock so goldens are deterministic
    let s = 1234567; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    const RD = Date; const start = RD.now();
    class PD extends RD { constructor(...a) { super(...(a.length ? a : [t + (RD.now() - start)])); } static now() { return t + (RD.now() - start); } }
    window.Date = PD;
  }, PIN_TIME);
  const errs = [];
  page.on("pageerror", (e) => errs.push("pageerror: " + String(e.message || e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errs.push("console: " + m.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push("HTTP " + r.status() + " " + r.url().replace(/^https?:\/\/[^/]+\//, "")); });
  page.__errs = errs;
  return page;
}
async function boot(page, pr) {
  await page.goto(URL0, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.renderer && window.PrincessExplorer.scene && window.PrincessExplorer.v3, { timeout: 90000 });
  await page.evaluate((pr) => {
    document.getElementById("intro")?.classList.add("hidden");
    const r = window.PrincessExplorer.renderer; r.setPixelRatio(pr);
    const sp = r.setPixelRatio.bind(r); r.setPixelRatio = () => sp(pr); // pin pr for measurement (adaptive tiers off)
    window.dispatchEvent(new Event("resize"));
    const orig = r.render.bind(r); window.__rl = [];
    r.render = function (s, c) { orig(s, c); window.__rl.push([r.info.render.calls, r.info.render.triangles]); if (window.__rl.length > 8) window.__rl.shift(); };
  }, pr);
}
const liveInfo = (page) => page.evaluate(() => { const l = window.__rl.slice(-4); return { draws: l.length ? l[l.length - 1][0] : 0, tris: l.length ? l[l.length - 1][1] : 0, peakDraws: Math.max(0, ...l.map((x) => x[0])), peakTris: Math.max(0, ...l.map((x) => x[1])), pr: window.PrincessExplorer.renderer.getPixelRatio() }; });
function budget(name, i) {
  const over = i.peakDraws > BUDGET.draws || i.peakTris > BUDGET.tris;
  rec("budget", name, over ? "OVER" : "OK", i.draws + " draws / " + i.tris + " tris (peak " + i.peakDraws + " / " + i.peakTris + ", pr " + i.pr + ")");
}

// golden compare in-browser (no deps): fraction of pixels whose RGB delta > 48
const goldenDir = path.join(tree, "tests/golden");
const goldenOut = path.join(work, "golden");
fs.mkdirSync(goldenOut, { recursive: true });
const GOLDEN_STRICT = process.env.GOLDEN_STRICT === "1";
const GOLDEN_TOL = 0.06; // starting tolerance; recalibrate over several same-tree runs on the reference box
async function frameStats(page, pngBuf) {
  return page.evaluate(async (src) => {
    const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = src; });
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, sum = 0, sum2 = 0;
    const buckets = new Set();
    // Sample the 3D view, skipping the HUD band at the top.
    const y0 = Math.floor(c.height * 0.18);
    for (let y = y0; y < c.height; y += 3) {
      for (let x = 0; x < c.width; x += 3) {
        const i = (y * c.width + x) * 4;
        const v = d[i] + d[i + 1] + d[i + 2];
        sum += v; sum2 += v * v; n++;
        buckets.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
      }
    }
    const mean = n ? sum / n : 0;
    const variance = n ? sum2 / n - mean * mean : 0;
    return { variance, unique: buckets.size, n };
  }, "data:image/png;base64," + Buffer.from(pngBuf).toString("base64"));
}
function frameIsBlank(stats) {
  // Old blank throne golden measured unique=538, variance=5844. A real interior is far richer
  // (reframed throne golden unique=915, variance=27977). Reject anything at or below the blank frame.
  return !stats || stats.unique < 800 || stats.variance < 12000;
}
async function golden(page, name) {
  const shot = await page.screenshot({ type: "png" });
  fs.writeFileSync(path.join(goldenOut, name + ".png"), shot);
  const live = await frameStats(page, shot);
  if (name === "castle-throne" && frameIsBlank(live)) {
    rec("golden", name, "FAIL", "blank/low-variance throne frame (unique " + live.unique + ", variance " + live.variance.toFixed(1) + ")");
    return;
  }
  if (opt.writeGolden) { fs.mkdirSync(path.join(SELF, "tests/golden"), { recursive: true }); fs.writeFileSync(path.join(SELF, "tests/golden", name + ".png"), shot); rec("golden", name, "WROTE"); return; }
  const ref = path.join(goldenDir, name + ".png");
  if (!fs.existsSync(ref)) { rec("golden", name, "SKIP", "no golden yet"); return; }
  if (name === "castle-throne") {
    const refStats = await frameStats(page, fs.readFileSync(ref));
    if (frameIsBlank(refStats)) {
      rec("golden", name, "FAIL", "golden castle-throne.png is a blank/low-variance frame (unique " + refStats.unique + ", variance " + refStats.variance.toFixed(1) + ")");
      return;
    }
  }
  const frac = await page.evaluate(async (a, b) => {
    const load = (d) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = d; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (Math.abs(ia.width / ia.height - ib.width / ib.height) > 0.02) return 1;
    const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height; const g = c.getContext("2d");
    g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
    g.clearRect(0, 0, c.width, c.height); g.drawImage(ib, 0, 0, c.width, c.height); const db = g.getImageData(0, 0, c.width, c.height).data;
    let bad = 0; for (let i = 0; i < da.length; i += 4) { const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); if (d > 48) bad++; }
    return bad / (da.length / 4);
  }, "data:image/png;base64," + Buffer.from(shot).toString("base64"), "data:image/png;base64," + fs.readFileSync(ref).toString("base64"));
  rec("golden", name, frac <= GOLDEN_TOL ? "PASS" : (GOLDEN_STRICT ? "FAIL" : "DRIFT"), (frac * 100).toFixed(2) + "% pixels drifted (tolerance " + GOLDEN_TOL * 100 + "%)");
}

const specData = {};
// 1) outdoor start: errors, budget, golden
{
  const page = await openPage(VIEW.w, VIEW.h);
  await boot(page, VIEW.pr); await sleep(6000);
  const info = await liveInfo(page);
  budget("outdoor start (live loop, 1194x834 @0.75)", info); specData.outLow = info.peakDraws; specData.outTris = info.peakTris;
  await golden(page, "outdoor-start");
  specData.version = await page.evaluate(() => ({ pe: window.PrincessExplorer.version, gv: window.__GAME_VERSION__ }));
  allErrors.push(...page.__errs.map((e) => "start: " + e));
  specData.bootErrors = page.__errs.length;
  // 2) castle throne room: errors, budget, golden
  const room = await page.evaluate(async () => {
    const PE = window.PrincessExplorer; const c = PE.v3.castle;
    try { c.enterCastle(); c.teleportRoom("throne"); PE.snapCamera(); } catch (e) { return "error: " + e.message; }
    return c.inCastle ? "ok" : "not in castle";
  });
  await sleep(2500);
  // Drop leftover outdoor frames so throne peak draws are not the home scene.
  await page.evaluate(() => { window.__rl = []; });
  await sleep(800);
  if (room !== "ok") rec("live", "castle throne room opens", "FAIL", room);
  else {
    rec("live", "castle throne room opens", "PASS");
    const ri = await liveInfo(page); budget("castle throne room", ri); specData.throneDraws = ri.peakDraws;
    await golden(page, "castle-throne");
  }
  allErrors.push(...page.__errs.slice(specData.bootErrors).map((e) => "castle: " + e));
  await page.close();
}
// 1b) staging path shows the badge, the live path does not
{
  const page = await openPage(VIEW.w, VIEW.h);
  await page.goto("http://127.0.0.1:" + PORT + "/" + STAGING_PATH + "/index.html?quiet=1", { waitUntil: "domcontentloaded", timeout: 90000 });
  await sleep(1500);
  const has = await page.evaluate(() => !!document.getElementById("staging-badge"));
  rec("live", "STAGING badge shows on a /" + STAGING_PATH + "/ path", has ? "PASS" : "FAIL");
  await page.close();
  const p2 = await openPage(VIEW.w, VIEW.h);
  await p2.goto(URL0, { waitUntil: "domcontentloaded", timeout: 90000 });
  await sleep(1500);
  const has2 = await p2.evaluate(() => !!document.getElementById("staging-badge"));
  rec("live", "STAGING badge is absent on a non-staging path", has2 ? "FAIL" : "PASS");
  await p2.close();
}
// 2) big frame
{
  const page = await openPage(BIG.w, BIG.h);
  await boot(page, BIG.pr); await sleep(7000);
  const bi = await liveInfo(page);
  budget("outdoor start (live loop, 2732x2048 @1.5)", bi); specData.outBig = bi.peakDraws;
  allErrors.push(...page.__errs.map((e) => "big: " + e));
  await page.close();
}
// 3) swan ride: new standalone scene (PE.v63.swan, spec swan-standalone-v63) or, until it exists, the legacy in-kingdom ride for before-numbers
{
  const page = await openPage(VIEW.w, VIEW.h);
  await boot(page, VIEW.pr); await sleep(5000);
  const gcHeap = () => page.evaluate(() => { if (window.gc) { window.gc(); window.gc(); } const m = window.PrincessExplorer.renderer.info.memory; return { heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geoms: m.geometries, texs: m.textures }; });
  const sceneMeshes = () => page.evaluate(() => { let n = 0; window.PrincessExplorer.scene.traverse((o) => { if (o.isMesh) n++; }); return n; });
  const sampleRide = async (label) => { await sleep(700); const i = await liveInfo(page); return i; };
  await page.evaluate(() => {
    const PE = window.PrincessExplorer; document.getElementById("intro")?.classList.add("hidden");
    const c = PE.v3 && PE.v3.castle; if (c && c.exitCastle) c.exitCastle(); if (c) c.inCastle = false;
    PE.state().score = Math.max(PE.state().score || 0, 2000);
    if (PE.care && PE.care.own && !PE.care.own("swans") && PE.care.commit) PE.care.commit("swans");
  });
  const has = await page.evaluate(() => !!(window.PrincessExplorer.v63 && window.PrincessExplorer.v63.swan));
  const before = await gcHeap(); before.meshes = await sceneMeshes();
  before.score = await page.evaluate(() => window.PrincessExplorer.state().score);
  if (!has) {
    // legacy ride: numbers the round must beat
    await page.evaluate(() => { const PE = window.PrincessExplorer; PE.care.act("swans"); if (PE.v54.release) PE.v54.release(); });
    let peak = { draws: 0, tris: 0 };
    for (const u of [0.1, 0.42, 0.8]) { await page.evaluate((u) => window.PrincessExplorer.v54.start(u), u); const i = await sampleRide(); peak = { draws: Math.max(peak.draws, i.peakDraws), tris: Math.max(peak.tris, i.peakTris) }; }
    const ride = await gcHeap();
    await page.evaluate(() => { const PE = window.PrincessExplorer; PE.v54.stop(); if (PE.care.boat.stop) PE.care.boat.stop(); });
    specData.swanLegacy = { peak, ride, before };
    rec("budget", "swan ride today (legacy, inside the kingdom)", peak.draws > BUDGET.draws ? "OVER" : "OK", "peak " + peak.draws + " draws / " + peak.tris + " tris; GPU geometries " + ride.geoms + " (home alone " + before.geoms + "), textures " + ride.texs + ", JS heap " + ride.heapMB + " MB (home alone " + before.heapMB + " MB)");
    specData.swan = null;
  } else {
    const S = {}; const errsBefore = page.__errs.length;
    const call = (fn, ...a) => page.evaluate((fn, a) => { const s = window.PrincessExplorer.v63.swan; return s[fn] ? s[fn](...a) : null; }, fn, a);
    const dock = await call("dock");
    const ok1 = await call("enter"); await sleep(1800);
    S.entered = !!ok1 && !!(await call("active"));
    S.peakDraws = 0; S.peakTris = 0;
    for (const u of [0.1, 0.42, 0.8]) { await call("setU", u); const i = await sampleRide(); S.peakDraws = Math.max(S.peakDraws, i.peakDraws); S.peakTris = Math.max(S.peakTris, i.peakTris); }
    S.ride = await gcHeap(); S.ride.meshes = await sceneMeshes();
    rec("budget", "swan ride (standalone scene)", S.peakDraws > BUDGET.draws ? "OVER" : "OK", "peak " + S.peakDraws + " draws / " + S.peakTris + " tris; GPU geometries " + S.ride.geoms + ", textures " + S.ride.texs + ", scene meshes " + S.ride.meshes + ", JS heap " + S.ride.heapMB + " MB");
    await call("exit"); await sleep(1800);
    S.after = await page.evaluate((dock) => { const PE = window.PrincessExplorer; const p = PE.princess.position; const w = PE.v56 && PE.v56.world ? PE.v56.world() : "home"; return { world: w, riding: !!(PE.v54 && PE.v54.riding && PE.v54.riding()), active: !!PE.v63.swan.active(), distDock: dock ? Math.hypot(p.x - dock.x, p.z - dock.z) : 999, score: PE.state().score, swans: !!(PE.care.own && PE.care.own("swans")) }; }, dock);
    Object.assign(S.after, await gcHeap()); S.after.meshes = await sceneMeshes();
    S.after.draws = (await sampleRide()).peakDraws;
    S.before = before; S.dock = dock;
    S.loops = [];
    for (let i = 0; i < 5; i++) { await call("enter"); await sleep(1500); await call("exit"); await sleep(1500); S.loops.push(await gcHeap()); }
    // swan.river_end_poor: drive to Frostmere & Cove river ends with 20 coins and unpaid gates
    const poor = { frost: null, cove: null };
    const origScore = await page.evaluate(() => window.PrincessExplorer.state().score);
    for (const which of ["frost", "cove"]) {
      await page.evaluate((w) => {
        const PE = window.PrincessExplorer;
        PE.state().score = 20;
        const bag = PE.v54 && PE.v54.bag ? PE.v54.bag() : (PE.state().v54 = PE.state().v54 || {});
        bag.frost = 1; bag.cove = 1;
        if (PE.v55 && PE.v55.unlocked && PE.v55.unlocked()) { const s = PE.state(); if (s.v55) s.v55.gate = 0; }
        if (PE.v56 && PE.v56.unlocked && PE.v56.unlocked()) { const s = PE.state(); if (s.v56) s.v56.gate = 0; }
        PE.v63.swan.enter();
        PE.v63.swan.setU(w === "frost" ? 0.02 : 0.99);
      }, which);
      await page.keyboard.down(which === "frost" ? "ArrowDown" : "ArrowUp");
      let minRoots = 999, lowStreak = 0, maxLowStreak = 0;
      for (let t = 0; t < 24; t++) {
        await sleep(250);
        if (which === "cove" && t >= 4) await page.keyboard.down("ArrowRight");
        const st = await page.evaluate(() => ({ active: !!window.PrincessExplorer.v63.swan.active(), roots: window.PrincessExplorer.scene.children.length }));
        if (st.roots < minRoots) minRoots = st.roots;
        if (!st.active && st.roots < 10) { lowStreak++; maxLowStreak = Math.max(maxLowStreak, lowStreak); } else { lowStreak = 0; }
      }
      if (which === "cove") await page.keyboard.up("ArrowRight");
      await page.keyboard.up(which === "frost" ? "ArrowDown" : "ArrowUp");
      const endSt = await page.evaluate(() => {
        const PE = window.PrincessExplorer;
        const names = ["v34-gatehouse", "v55-home-gate", "v55-gate-ring", "v57-home-gate"];
        const gates = {};
        for (const n of names) gates[n] = 0;
        PE.scene.traverse((c) => { if (c && names.includes(c.name)) gates[c.name]++; });
        return { active: !!PE.v63.swan.active(), roots: PE.scene.children.length, score: PE.state().score, gates };
      });
      poor[which] = { ...endSt, minRoots, maxLowStreak };
      if (endSt.active) { await call("exit"); await sleep(800); }
    }
    await page.evaluate((sc) => { window.PrincessExplorer.state().score = sc; }, origScore);
    S.poor = poor;
    S.errors = page.__errs.slice(errsBefore);
    specData.swan = S;
  }
  allErrors.push(...page.__errs.map((e) => "swan: " + e));
  await page.close();
}
rec("live", "zero HTTP 404s, page errors or console errors (boot, castle, big frame)", allErrors.length ? "FAIL" : "PASS", allErrors.slice(0, 5).join(" | "));

// ---------- specs (test-first acceptance; open specs are expected-fail and never block)
// Add each check id here in the same commit as the spec file that uses it.
const CHECKS = {
  "swan.draws_400": () => { const s = specData.swan; return s ? [s.peakDraws <= 400, "ride peak " + s.peakDraws + " draws / " + s.peakTris + " tris (3 river positions), limit 400 draws"] : [false, "PE.v63.swan missing (round not built); today's ride: " + JSON.stringify(specData.swanLegacy && specData.swanLegacy.peak)]; },
  "swan.home_freed": () => { const s = specData.swan; if (!s) return [false, "PE.v63.swan missing (round not built)"]; const g = s.ride.geoms <= 0.5 * s.before.geoms, x = s.ride.texs <= 0.75 * s.before.texs, m = s.ride.meshes <= 0.35 * s.before.meshes; return [s.entered && g && x && m, "in ride: GPU geometries " + s.ride.geoms + " vs " + s.before.geoms + " at home (<= 50%), textures " + s.ride.texs + " vs " + s.before.texs + " (<= 75%), scene meshes " + s.ride.meshes + " vs " + s.before.meshes + " (<= 35%)"]; },
  "swan.heap_no_growth": () => { const s = specData.swan; if (!s) return [false, "PE.v63.swan missing (round not built)"]; const h = s.loops.map((l) => l.heapMB), g = s.loops.map((l) => l.geoms); return [h[4] <= h[0] * 1.05 && g[4] <= g[0] + 20, "after 5 enter/exit loops heap MB " + h.join(", ") + " (loop 5 <= 105% of loop 1), GPU geometries " + g.join(", ") + " (loop 5 <= loop 1 + 20)"]; },
  "swan.clean_return": () => { const s = specData.swan; if (!s) return [false, "PE.v63.swan missing (round not built)"]; const a = s.after; const ok = a.world === "home" && !a.riding && !a.active && a.distDock <= 6 && a.score === s.before.score && a.swans && a.draws <= 400 && a.geoms >= 0.9 * s.before.geoms && (!s.errors || s.errors.length === 0); return [ok, "world " + a.world + ", riding " + a.riding + ", " + a.distDock.toFixed(1) + " m from dock (<= 6), coins " + a.score + " vs " + s.before.score + ", swan boat still owned " + a.swans + ", home draws " + a.draws + ", GPU geometries " + a.geoms + " vs " + s.before.geoms + " (>= 90%), errors " + (s.errors ? s.errors.length : "?")]; },
  "swan.river_end_poor": () => { const s = specData.swan; if (!s || !s.poor) return [false, "poor river-end not measured"]; const okOne = (p) => p && p.score === 20 && p.maxLowStreak <= 8 && (p.active || (p.roots >= 170 && Object.values(p.gates || {}).every((v) => v === 1))); const ok = okOne(s.poor.frost) && okOne(s.poor.cove); return [ok, "frost=" + JSON.stringify(s.poor.frost) + ", cove=" + JSON.stringify(s.poor.cove)]; },
  "budget.outdoor_tris_450k": () => specData.outTris == null ? [false, "tris not measured"] : [specData.outTris <= 450000, "outdoor peak tris " + specData.outTris + " at 1194x834 pr 0.75, limit 450,000"],
  "budget.outdoor_tris_300k": () => specData.outTris == null ? [false, "tris not measured"] : [specData.outTris <= 300000, "outdoor peak tris " + specData.outTris + " at 1194x834 pr 0.75, stretch target 300,000 (Captain's budget)"],
  "version.title_h1_match": () => { const v = globalThis.__titleH1; return v ? [v.ok, "title " + v.title + ", h1 " + v.h1 + ", game " + v.game] : [false, "not read"]; },
  "version.is_63": () => { const v = specData.version; return v ? [v.gv === "v6.3" && v.pe === "v6.3", "__GAME_VERSION__ " + v.gv + ", PrincessExplorer.version " + v.pe] : [false, "no version read"]; },
  "errors.boot_zero": () => [specData.bootErrors === 0, specData.bootErrors + " boot errors"],
  "version.in_game_matches_meta": () => { const v = specData.version; return v ? [v.pe === v.gv, "PrincessExplorer.version " + v.pe + ", __GAME_VERSION__ " + v.gv] : [false, "no version read"]; },
  "budget.outdoor_draws_400": () => { const v = [specData.outLow, specData.outBig].filter((x) => x != null); return v.length < 2 ? [false, "outdoor draws not measured"] : [v.every((x) => x <= 400), "outdoor peak draws " + v.join(" / ") + " (1194x834 pr 0.75 / 2732x2048 pr 1.5), limit 400"]; },
  "budget.throne_draws_400": () => specData.throneDraws == null ? [false, "throne room not measured"] : [specData.throneDraws <= 400, "throne room peak draws " + specData.throneDraws + ", limit 400"],
  "budget.outdoor_tris_1000k": () => specData.outTris == null ? [false, "tris not measured"] : [specData.outTris <= 1000000, "outdoor peak tris " + specData.outTris + " at 1194x834 pr 0.75, regression ceiling 1,000,000 (measured 898k on Dec 15, 2026; the 300k target is shown as OVER and is for a later stream)"],
};
const specDir = path.join(tree, "specs");
if (fs.existsSync(specDir)) for (const f of fs.readdirSync(specDir).filter((x) => x.endsWith(".json") && x !== "TEMPLATE.json").sort()) {
  const spec = JSON.parse(fs.readFileSync(path.join(specDir, f), "utf8"));
  for (const t of spec.tests || []) {
    let fn = CHECKS[t.check]; let ok = null, detail = "unknown check id";
    const sm = /^suite\.(.+)$/.exec(t.check); if (!fn && sm) fn = async () => { const r = await runOne(sm[1]); return [r.ok, r.detail]; };
    if (fn) [ok, detail] = await fn();
    const xfail = spec.status !== "accepted";
    let st;
    if (!fn) st = "FAIL"; else if (ok === null) st = "SKIP"; else if (ok) st = xfail ? "XPASS" : "PASS"; else st = xfail ? "XFAIL" : "FAIL";
    rec("spec:" + spec.id, t.check, st, detail);
  }
}

await cleanupLive();
// ---------- summary
const blocking = results.filter((r) => r.status === "FAIL");
const count = (s) => results.filter((r) => r.status === s).length;
console.log("\n===== SUMMARY (paste verbatim) =====");
console.log("tree: " + (opt.here ? "working tree" : (opt.repo || "staging") + "@" + (opt.ref || "main")));
console.log("PASS " + count("PASS") + " | FAIL " + count("FAIL") + " | FLAKY " + count("FLAKY") + " | XFAIL " + count("XFAIL") + " | XPASS " + count("XPASS") + " | DRIFT " + count("DRIFT") + " | SKIP " + count("SKIP") + " | NOTE " + count("NOTE") + " | OVER-BUDGET " + count("OVER"));
for (const r of results.filter((r) => ["FAIL", "FLAKY", "OVER", "XPASS", "DRIFT", "NOTE"].includes(r.status) || r.group === "budget")) console.log("  " + r.status.padEnd(6) + " [" + r.group + "] " + r.name + (r.detail ? " — " + r.detail : ""));
console.log("RESULT: " + (blocking.length ? "FAIL (" + blocking.length + " blocking)" : "PASS"));
fs.writeFileSync(path.join(work, "clean-tip-report.json"), JSON.stringify({ results, specData }, null, 1));
console.log("report: " + path.join(work, "clean-tip-report.json") + " | screenshots: " + goldenOut);
process.exit(blocking.length ? 1 : 0);
