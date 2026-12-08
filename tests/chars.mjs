/**
 * Shared character kit.
 * Run: node tests/chars.mjs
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
  res.writeHead(200);
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(8926, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.goto("http://127.0.0.1:8926/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
const result = await page.evaluate(() => {
  const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
  if (!chars) return { missing: true };
  const coins = window.PrincessExplorer.state().score;
  const looks = [
    { id: "lila", kind: "friend", fur: "#fff", dress: "#5ec8ff", band: "#ff5fa2", hair: "#8a4b2a" },
    { id: "pip", kind: "bunny", fur: "#f7f4ef", inner: "#f3a0b8", dress: "#ff8eb4", band: "#7ec8ff" },
    { id: "fern", kind: "fox", fur: "#e07a32", inner: "#fff6ea", dress: "#7dce6a", band: "#ff8a3d", trim: "#ffe08a" }
  ];
  const built = looks.map((look) => {
    const group = chars.character(look);
    const face = chars.parts(group);
    let bare = 0;
    group.traverse((o) => { if (o.isMesh && o.userData.kit !== "chars") bare += 1; });
    return { id: look.id, name: group && group.name, draws: chars.meshCount(group), face: face, bare: bare };
  });
  return { coinsBefore: coins, coinsAfter: window.PrincessExplorer.state().score, built };
});
const handPat = /function\s+(makeBunny|makeFox|makeFriend|cuteEyes|legsOf|armsOf|wearPrincess)\b/;
["tennis.js", "fencing.js", "jiujitsu.js"].forEach((file) => {
  const src = fs.readFileSync(path.join(root, file), "utf8");
  check(file + " does not build a character mesh by hand", !handPat.test(src) && !/\b(tennisBit|_tennisOn)\b/.test(src));
});
const budget = 90;
check("the kit is on the explorer", result && !result.missing);
(result.built || []).forEach((row) => {
  check(row.id + " is a group inside the draw budget", row.draws > 0 && row.draws <= budget, String(row.draws));
  check(row.id + " has eyes, a smile, and blush", row.face.includes("eye") && row.face.includes("smile") && row.face.includes("blush"), row.face.join(","));
  check(row.id + " meshes come from the kit", row.bare === 0, String(row.bare));
});
check("Pip has a muzzle", result.built && result.built[1].face.includes("muzzle"));
check("Fern has a muzzle", result.built && result.built[2].face.includes("muzzle"));
check("building characters leaves the coin purse alone", result.coinsBefore === result.coinsAfter, String(result.coinsBefore));
const failed = failures.filter((f) => !f.ok).length;
console.log(`${failures.length - failed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
