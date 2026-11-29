/**
 * Coral Cove speed and walk. Fails under the fps floor, over a draw budget,
 * or when a station frame is blank or only sky.
 * Run: node tests/cove-perf.mjs
 */
import { createRequire } from "module";
import http from "http";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const puppeteer = require("/tmp/pe-tools/node_modules/puppeteer-core");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const budgets = JSON.parse(fs.readFileSync(new URL("./budgets.json", import.meta.url), "utf8")).cove;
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
await new Promise((r) => server.listen(8846, "127.0.0.1", r));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
page.on("response", (r) => {
  const url = r.url();
  if (r.status() >= 400 && /\/assets\//.test(url)) errors.push(r.status() + " " + url);
});
page.on("console", (m) => {
  const text = m.text();
  if (m.type() === "error" && !/favicon|404|Failed to load resource/i.test(text)) errors.push(text);
  const gl = /WebGL/i.test(text) && !/PCFSoftShadowMap|swiftshader|apple-mobile/i.test(text);
  if ((m.type() === "warning" || m.type() === "error") && gl) errors.push(m.type() + ": " + text);
});
await page.setViewport(budgets.viewport);
await page.goto("http://127.0.0.1:8846/index.html?quiet=1", { waitUntil: "networkidle0", timeout: 90000 });
await page.waitForFunction(() => window.PrincessExplorer && window.PrincessExplorer.v56);
await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  document.getElementById("intro")?.classList.add("hidden");
  document.getElementById("start")?.click();
  PE.state().score = 80;
  const g = PE.v56.gate();
  PE.princess.position.set(g.x, 0, g.z);
  PE.v56.sail();
});
await new Promise((r) => setTimeout(r, 1400));

const props = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const names = ["v56-palms", "v56-coral", "v56-shells", "v56-rocks", "v56-posts"];
  const found = {};
  PE.scene.traverse((o) => {
    if (names.indexOf(o.name) >= 0 && o.isInstancedMesh) found[o.name] = (found[o.name] || 0) + 1;
  });
  return { found, cull: PE.v56.cull() };
});
check("each repeated prop is one instanced mesh", ["v56-palms", "v56-coral", "v56-shells", "v56-rocks", "v56-posts"].every((n) => props.found[n] === 1), JSON.stringify(props.found));
check("the cull distance matches the budget", props.cull === budgets.cull, String(props.cull));

async function sample(name, phone) {
  if (phone) await page.setViewport(budgets.phone);
  else await page.setViewport(budgets.viewport);
  await new Promise((r) => setTimeout(r, 150));
  return page.evaluate((which) => {
    const PE = window.PrincessExplorer;
    if (which === "follow") {
      PE.v56.release();
      const g = PE.v56.spots().find((s) => s.id === "harbor");
      PE.princess.position.set(g.x, 0, g.z);
    } else PE.v56.look(which);
    PE.renderer.render(PE.scene, PE.camera);
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) PE.renderer.render(PE.scene, PE.camera);
    const ms = (performance.now() - t0) / 30;
    return { calls: PE.renderer.info.render.calls, fps: Math.round(1000 / ms), ms: +ms.toFixed(2) };
  }, name);
}

const pace = {};
for (const name of Object.keys(budgets.cameras)) {
  pace[name] = await sample(name, name === "phone");
  const cap = budgets.cameras[name].maxDraws;
  check(name + " stays within " + cap + " draws", pace[name].calls <= cap, String(pace[name].calls));
  check(name + " stays at or above " + budgets.fpsMin + " fps", pace[name].fps >= budgets.fpsMin, String(pace[name].fps));
}
console.log("PACE", JSON.stringify(pace));
const whole = await page.evaluate(() => new Promise((resolve) => {
  const PE = window.PrincessExplorer;
  PE.v56.look("arrival");
  let last = performance.now();
  const samples = [];
  let n = 0;
  function frame(t) {
    samples.push(t - last);
    last = t;
    PE.renderer.render(PE.scene, PE.camera);
    n += 1;
    if (n < 24) requestAnimationFrame(frame);
    else {
      const dts = samples.slice(3);
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      resolve(Math.round(1000 / avg));
    }
  }
  requestAnimationFrame(frame);
}));
console.log("whole-frame fps (info only, not a gate)", whole);

async function coralCover(name, phone) {
  if (phone) await page.setViewport(budgets.phone);
  else await page.setViewport(budgets.viewport);
  await new Promise((r) => setTimeout(r, 80));
  return page.evaluate((which) => {
    const PE = window.PrincessExplorer;
    const THREE = PE.gfx43.THREE;
    if (which === "follow") {
      PE.v56.release();
      const g = PE.v56.spots().find((s) => s.id === "harbor");
      PE.princess.position.set(g.x, 0, g.z);
      PE.princess.rotation.y = 0;
    } else PE.v56.look(which);
    const size = new THREE.Vector2();
    PE.renderer.getSize(size);
    const aspect = PE.camera.aspect;
    PE.camera.aspect = size.x / Math.max(1, size.y);
    PE.camera.updateProjectionMatrix();
    const names = ["v56-coral", "v56-brain", "v56-fan"];
    const meshes = [];
    const hidden = [];
    PE.scene.traverse((o) => {
      if (!o.isMesh && !o.isInstancedMesh) return;
      if (names.indexOf(o.name) >= 0) meshes.push(o);
      else {
        hidden.push([o, o.visible]);
        o.visible = false;
      }
    });
    const oldBg = PE.scene.background;
    PE.scene.background = new THREE.Color("#000000");
    const w = 160;
    const h = 90;
    const rt = new THREE.WebGLRenderTarget(w, h);
    const pix = new Uint8Array(w * h * 4);
    const saved = meshes.map((mesh) => (mesh.instanceColor ? mesh.instanceColor.array.slice() : null));
    const white = new THREE.Color("#ffffff");
    const black = new THREE.Color("#000000");
    function fill(mesh, only) {
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, only === i || only == null ? white : black);
      mesh.instanceColor.needsUpdate = true;
    }
    function count() {
      PE.renderer.setRenderTarget(rt);
      PE.renderer.setClearColor("#000000");
      PE.renderer.render(PE.scene, PE.camera);
      PE.renderer.readRenderTargetPixels(rt, 0, 0, w, h, pix);
      let n = 0;
      for (let p = 0; p < pix.length; p += 4) if (pix[p] > 200 && pix[p + 1] > 200 && pix[p + 2] > 200) n += 1;
      return n / (w * h);
    }
    meshes.forEach((mesh) => { mesh.visible = true; fill(mesh, null); });
    const frame = count();
    let worst = 0;
    meshes.forEach((mesh) => {
      meshes.forEach((other) => { other.visible = other === mesh; });
      for (let i = 0; i < mesh.count; i++) {
        fill(mesh, i);
        worst = Math.max(worst, count());
      }
    });
    meshes.forEach((mesh, i) => {
      mesh.instanceColor.array.set(saved[i]);
      mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
    });
    hidden.forEach(([o, vis]) => { o.visible = vis; });
    PE.scene.background = oldBg;
    PE.renderer.setRenderTarget(null);
    PE.renderer.setClearColor("#8fd4f6");
    PE.camera.aspect = aspect;
    PE.camera.updateProjectionMatrix();
    rt.dispose();
    return { frame: +frame.toFixed(3), worst: +worst.toFixed(3) };
  }, name);
}
const coverNames = ["follow", "arrival", "phone", "exterior"];
for (const name of coverNames) {
  const cover = await coralCover(name, name === "phone");
  check(name + " coral covers at most 10% of the frame", cover.frame <= 0.1, String(cover.frame));
  check(name + " no coral piece covers more than 3%", cover.worst <= 0.03, String(cover.worst));
}
const heights = await page.evaluate(() => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  const box = new THREE.Box3().setFromObject(PE.princess);
  const knee = box.min.y + (box.max.y - box.min.y) * 0.34;
  let maxTop = 0;
  ["v56-coral", "v56-brain", "v56-fan"].forEach((name) => {
    const mesh = PE.scene.getObjectByName(name);
    if (!mesh) return;
    mesh.geometry.computeBoundingBox();
    const top = mesh.geometry.boundingBox.max.y;
    (mesh.userData.v56places || []).forEach((p) => {
      maxTop = Math.max(maxTop, p[1] + top * (p[7] == null ? 1 : p[7]));
    });
  });
  return { knee: +knee.toFixed(2), maxTop: +maxTop.toFixed(2) };
});
check("coral stays at or under the princess's knee", heights.maxTop <= heights.knee + 0.05, JSON.stringify(heights));

await page.setViewport(budgets.viewport);
const walk = await page.evaluate((minVar) => {
  const PE = window.PrincessExplorer;
  const THREE = PE.gfx43.THREE;
  PE.v56.release();
  const spots = PE.v56.spots();
  const rt = new THREE.WebGLRenderTarget(160, 90);
  const pix = new Uint8Array(160 * 90 * 4);
  const rows = [];
  spots.forEach((s) => {
    PE.princess.position.set(s.x, 0, s.z);
    PE.princess.rotation.y = 0;
    PE.renderer.render(PE.scene, PE.camera);
    PE.renderer.setRenderTarget(rt);
    PE.renderer.render(PE.scene, PE.camera);
    PE.renderer.readRenderTargetPixels(rt, 0, 0, 160, 90, pix);
    PE.renderer.setRenderTarget(null);
    let n = 0;
    let sum = 0;
    let sum2 = 0;
    for (let i = 0; i < pix.length; i += 16) {
      const y = pix[i] * 0.3 + pix[i + 1] * 0.59 + pix[i + 2] * 0.11;
      sum += y;
      sum2 += y * y;
      n += 1;
    }
    const mean = sum / n;
    const variance = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    rows.push({ id: s.id, variance: +variance.toFixed(1), mean: +mean.toFixed(1), ok: variance >= minVar });
  });
  rt.dispose();
  return rows;
}, budgets.varianceMin);
walk.forEach((row) => check(row.id + " is not a blank or sky-only frame", row.ok, "variance " + row.variance + " mean " + row.mean));
check("the walk has no asset 404, WebGL warning, or console error", errors.length === 0, errors.slice(0, 4).join(" | "));

const failed = failures.filter((f) => !f.ok);
console.log(`${failures.length - failed.length} passed, ${failed.length} failed`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
