/**
 * Shared match kit for tennis, fencing, and jiu jitsu.
 * Run: node tests/match.mjs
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
await new Promise((r) => server.listen(8928, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message));
await page.goto("http://127.0.0.1:8928/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
const result = await page.evaluate(() => {
  const M = window.PEMatch;
  const T = window.PETennisRules;
  const F = window.PEFenceRules;
  const J = window.PEJiuRules;
  const coins = window.PrincessExplorer.state().score;
  if (!M || !T || !F || !J) return { missing: true, has: { M: !!M, T: !!T, F: !!F, J: !!J } };
  const bag = {};
  const a = M.rotate(bag, "fenceOpp");
  const b = M.rotate(bag, "fenceOpp");
  const bout = F.freshBout("Pip");
  for (let i = 0; i < 5; i++) F.touch(bout, "you", "Lunge");
  const extra = bout.you;
  F.touch(bout, "you", "Lunge");
  const session = J.freshSession("Fern");
  const chars = window.PrincessExplorer.chars;
  const fox = chars.character(Object.assign({}, M.looks[2], { sport: "fencing" }));
  const bunny = chars.character(Object.assign({}, M.looks[1], { sport: "gi" }));
  let foxDraws = 0;
  let bunnyDraws = 0;
  let foxKit = 0;
  fox.traverse((o) => { if (o.isMesh) { foxDraws += 1; if (o.userData.kit !== "chars") foxKit += 1; } });
  bunny.traverse((o) => { if (o.isMesh) bunnyDraws += 1; });
  const cam = M.tennisCam({ ball: { position: { x: 2, z: -4 } } }, { P: { x: 1, z: 8 } });
  return {
    coins: window.PrincessExplorer.state().score === coins,
    names: M.looks.map((o) => o.name).join(","),
    turn: [a, b, bag.fenceOpp],
    bout: { over: bout.over, you: extra, after: bout.you, winner: bout.winner },
    window: [J.inWindow(0.5), J.inWindow(0.1), J.inWindow(0.7)],
    moves: J.moves.join(","),
    scored: session.you,
    foxDraws, bunnyDraws, foxKit,
    mask: !!fox.getObjectByName("chars-mask"),
    belt: chars.parts(bunny).includes("belt"),
    cam,
    tennis: !!window.PETennis._vMatch,
    fence: !!window.PEFencing._vMatch,
    jiu: !!window.PEJiu._vMatch,
    love: T.pointText(T.freshMatch("Lila"))
  };
});
check("the shared match module is loaded", result && !result.missing, JSON.stringify(result && result.has));
check("the roster is still Lila, Pip, and Fern", result && result.names === "Lila,Pip,Fern", result && result.names);
check("opponent rotation advances one friend at a time", result && result.turn[0] === 0 && result.turn[1] === 1 && result.turn[2] === 1, JSON.stringify(result && result.turn));
check("fencing is first to 5 and then stops", result && result.bout.over && result.bout.you === 5 && result.bout.after === 5 && result.bout.winner === "you", JSON.stringify(result && result.bout));
check("jiu jitsu timing has a window and no point score", result && result.window[0] === true && result.window[1] === false && result.window[2] === false && result.moves === "Grip,Sweep,Pin" && result.scored == null, JSON.stringify(result && { window: result.window, moves: result.moves, scored: result.scored }));
check("sport outfits stay in the kit and under the draw budget", result && result.foxDraws > 0 && result.foxDraws <= 90 && result.bunnyDraws <= 90 && result.foxKit === 0 && result.mask && result.belt, JSON.stringify(result && { foxDraws: result.foxDraws, bunnyDraws: result.bunnyDraws, foxKit: result.foxKit, mask: result.mask, belt: result.belt }));
check("tennis still starts at love and uses the shared camera", result && result.love === "Love-Love" && Math.abs(result.cam[0] - 2.1) < 1e-6 && Math.abs(result.cam[2] - 13.25) < 1e-6 && Math.abs(result.cam[3] - 1.06) < 1e-6 && result.tennis && result.fence && result.jiu, JSON.stringify(result && { love: result.love, cam: result.cam, tennis: result.tennis, fence: result.fence, jiu: result.jiu }));
check("building a sport outfit leaves the coin purse alone", result && result.coins);
const failed = failures.filter((f) => !f.ok).length;
console.log(`${failures.length - failed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
