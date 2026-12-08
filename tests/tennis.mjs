/**
 * Tennis match scoring on the existing rally.
 * Run: node tests/tennis.mjs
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
await new Promise((r) => server.listen(8920, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.goto("http://127.0.0.1:8920/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
const result = await page.evaluate(() => {
  const R = window.PETennisRules;
  const game = window.PETennis;
  if (!R || !game) return { missing: true };
  const lines = [];
  function play(m, who) { R.scorePoint(m, who); lines.push(R.statusLine(m)); }
  const m = R.freshMatch("Pip");
  const love = R.pointText(m);
  play(m, "you");
  const fifteen = R.pointText(m);
  play(m, "you");
  const thirty = R.pointText(m);
  play(m, "opp");
  play(m, "you");
  const forty = R.pointText(m);
  play(m, "opp");
  play(m, "opp");
  const deuce = R.pointText(m);
  play(m, "you");
  const ad = R.pointText(m);
  play(m, "opp");
  const back = R.pointText(m);
  play(m, "you");
  play(m, "you");
  const afterGame = { youG: m.youG, oppG: m.oppG, text: R.pointText(m) };
  const m2 = R.freshMatch("Fern");
  for (let i = 0; i < 4; i++) R.scorePoint(m2, "you");
  for (let i = 0; i < 4; i++) R.scorePoint(m2, "you");
  const real = Math.random;
  Math.random = () => 0;
  const bot = R.freshMatch("Lila");
  bot.careless = true;
  const firstMiss = R.opponentReturns(bot, true, 0);
  const second = R.opponentReturns(bot, true, 1);
  Math.random = real;
  const long = R.statusLine(R.freshMatch("A very long opponent name"));
  return {
    id: game.id,
    upgraded: !!game._vMatch,
    love, fifteen, thirty, forty, deuce, ad, back, afterGame,
    matchOver: m2.over && m2.winner === "you" && m2.youG === 2,
    firstMiss, second, lock: bot.missLock,
    lines, long: long.length,
    opponents: R.OPPONENTS.map((o) => o.name)
  };
});
check("the existing tennis game is still the one upgraded", result && result.id === "tennis" && result.upgraded, JSON.stringify(result && { id: result.id, upgraded: result.upgraded }));
check("scoring walks love, 15, 30, 40, deuce, and advantage", result && result.love === "Love-Love" && result.fifteen === "15-Love" && result.thirty === "30-Love" && result.forty === "40-15" && result.deuce === "Deuce" && result.ad === "Advantage you" && result.back === "Deuce", JSON.stringify(result));
check("a game win resets the points", result && result.afterGame.youG === 1 && result.afterGame.text === "Love-Love", JSON.stringify(result && result.afterGame));
check("first to 2 games ends the match", result && result.matchOver, JSON.stringify(result && result.matchOver));
check("a careless opponent misses, then the rate limit holds", result && result.firstMiss === false && result.second === true && result.lock > 1, JSON.stringify(result && { firstMiss: result.firstMiss, second: result.second, lock: result.lock }));
check("status lines stay within 30 characters", result && result.lines.every((s) => s.length <= 30) && result.long <= 30, JSON.stringify(result && { long: result.long, lines: result.lines }));
check("the roster is Lila, Pip, and Fern", result && result.opponents.join(",") === "Lila,Pip,Fern", JSON.stringify(result && result.opponents));
const failed = failures.filter((f) => !f.ok).length;
console.log(`${failures.length - failed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
