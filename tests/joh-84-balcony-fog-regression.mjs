// Browser regression test (JOH-88 R1 follow-up folded into JOH-84; last-mile fix Dec 24):
// Seeds the real save key (princess-explorer-save-v1) with the Upper Floor owned,
// enters the castle, teleports to the balcony, asserts the balcony was really
// reached and the balcony FogExp2 ("v53fog") is active there, exits via a real
// click on #castle-exit-btn, waits 3 rendered frames, and asserts the player is
// back outside with home fog restored (no FogExp2 / v53fog) and 0 page errors.
//
// Run on host (WebGL2 Chromium + Playwright required):
//   node tests/joh-84-balcony-fog-regression.mjs
// Exit codes: 0 = pass, 1 = fail, 2 = SKIP (Playwright not installed).
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav"
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const filePath = path.join(repoRoot, urlPath === "/" ? "index.html" : urlPath);
      if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

const state = () => {
  const PE = window.PrincessExplorer;
  const fog = PE.scene && PE.scene.fog;
  return {
    inCastle: Boolean(PE.v3 && PE.v3.castle && PE.v3.castle.inCastle),
    room: PE.v53 && typeof PE.v53.room === "function" ? PE.v53.room() : null,
    upperOwned: Boolean(PE.v53 && typeof PE.v53.owned === "function" && PE.v53.owned()),
    fogType: fog ? (fog.isFogExp2 ? "FogExp2" : (fog.isFog ? "Fog" : fog.constructor && fog.constructor.name)) : null,
    fogName: fog ? fog.name || "" : null,
    fogColor: fog && fog.color ? "#" + fog.color.getHexString() : null
  };
};

async function run() {
  let playwright = null;
  try {
    playwright = await import("playwright");
  } catch {
    playwright = null;
  }
  if (!playwright || !playwright.chromium) {
    console.log("SKIP: playwright package not installed in this environment. Run `node tests/joh-84-balcony-fog-regression.mjs` on a host with Playwright WebGL2 Chromium.");
    process.exit(2);
  }

  const server = await startServer();
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/index.html?quiet=1`;
  const viewport = { width: 1194, height: 834 };
  const deviceScaleFactor = 0.75;

  const browser = await playwright.chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage"]
  });

  const errors = [];
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: true });
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.addInitScript(() => {
      try {
        localStorage.setItem("princess-explorer-save-v1", JSON.stringify({
          score: 500,
          v45: { layout: 1, care: { owned: { upper: 1, stable: 1 } } },
          v53: { plan: 1, upper: 1, secret: 0 }
        }));
      } catch (_) {}
    });

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.PrincessExplorer && window.PrincessExplorer.scene && window.PrincessExplorer.v53), { timeout: 30000 });
    const start = page.locator("#start");
    if (await start.isVisible().catch(() => false)) await start.click();
    await page.waitForTimeout(500);

    const home = await page.evaluate(state);
    console.log("HOME:", JSON.stringify(home));

    // Real route: enter the castle, then go to the balcony on the upper floor.
    await page.evaluate(() => {
      const PE = window.PrincessExplorer;
      PE.enterCastle();
      PE.teleportRoom("balcony");
    });
    await page.waitForTimeout(800);
    const onBalcony = await page.evaluate(state);
    console.log("BALCONY:", JSON.stringify(onBalcony));
    assert.equal(onBalcony.upperOwned, true, "Upper Floor must be owned so the balcony is reachable");
    assert.equal(onBalcony.inCastle, true, "Player must be inside the castle before the balcony check");
    assert.equal(onBalcony.room, "balcony", "Player must actually be on the balcony");
    assert.equal(onBalcony.fogType, "FogExp2", "Balcony must apply its FogExp2 (v53fog) so the exit check is meaningful");

    // Exit via a real click on #castle-exit-btn (must be shown).
    const exitBtn = page.locator("#castle-exit-btn");
    await exitBtn.waitFor({ state: "visible", timeout: 10000 });
    await exitBtn.click();

    // Wait 3 rendered frames after exit
    const probe = await page.evaluate(async (stateSrc) => {
      for (let i = 0; i < 3; i++) {
        await new Promise((r) => requestAnimationFrame(r));
      }
      const PE = window.PrincessExplorer;
      const fog = PE.scene && PE.scene.fog;
      const bg = PE.scene && PE.scene.background;
      return {
        inCastle: Boolean(PE.v3 && PE.v3.castle && PE.v3.castle.inCastle),
        fogType: fog ? (fog.isFogExp2 ? "FogExp2" : (fog.isFog ? "Fog" : fog.constructor && fog.constructor.name)) : null,
        fogName: fog ? fog.name || "" : null,
        fogColor: fog && fog.color ? "#" + fog.color.getHexString() : null,
        fogNear: fog && fog.near,
        fogFar: fog && fog.far,
        bgHex: bg && bg.getHexString ? "#" + bg.getHexString() : null,
        calls: PE.renderer && PE.renderer.info && PE.renderer.info.render ? PE.renderer.info.render.calls : null,
        triangles: PE.renderer && PE.renderer.info && PE.renderer.info.render ? PE.renderer.info.render.triangles : null
      };
    }, null);
    await page.waitForTimeout(1500);
    const settled = await page.evaluate(state);

    console.log("PROBE:", JSON.stringify({ viewport, deviceScaleFactor, ...probe }));
    console.log("SETTLED:", JSON.stringify(settled));
    assert.equal(probe.inCastle, false, "Exit via #castle-exit-btn must leave the castle");
    assert.notEqual(probe.fogType, "FogExp2", "No FogExp2 may remain after exiting balcony via #castle-exit-btn");
    assert.notEqual(probe.fogName, "v53fog", "No v53fog may remain after exiting balcony");
    assert.notEqual(settled.fogType, "FogExp2", "No FogExp2 may remain after the exit settles");
    assert.equal(errors.length, 0, `Expected 0 console/page errors, got: ${errors.join("; ")}`);
    console.log("PASS: joh-84-balcony-fog-regression");
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
