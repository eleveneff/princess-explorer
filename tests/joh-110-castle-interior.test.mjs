import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buf) {
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "castle-throne golden must be a PNG");
  let off = 8, w = 0, h = 0, depth = 0, color = 0;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString("ascii");
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      color = data[9];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    off += 12 + len;
  }
  assert.equal(depth, 8, "golden PNG must be 8-bit");
  assert.ok(color === 2 || color === 6, "golden PNG must be RGB or RGBA");
  const bpp = color === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const pixels = Buffer.alloc(h * stride);
  let src = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[src++];
    for (let x = 0; x < stride; x++) {
      const left = x >= bpp ? pixels[y * stride + x - bpp] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const ul = y > 0 && x >= bpp ? pixels[(y - 1) * stride + x - bpp] : 0;
      let v = raw[src++];
      if (filter === 1) v = (v + left) & 255;
      else if (filter === 2) v = (v + up) & 255;
      else if (filter === 3) v = (v + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) v = (v + paeth(left, up, ul)) & 255;
      else assert.equal(filter, 0, "unsupported PNG filter " + filter);
      pixels[y * stride + x] = v;
    }
  }
  return { w, h, bpp, pixels };
}

function frameStats(png) {
  const { w, h, bpp, pixels } = png;
  let n = 0, sum = 0, sum2 = 0;
  const buckets = new Set();
  const y0 = Math.floor(h * 0.18);
  for (let y = y0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      const i = (y * w + x) * bpp;
      const v = pixels[i] + pixels[i + 1] + pixels[i + 2];
      sum += v;
      sum2 += v * v;
      n++;
      buckets.add(((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3));
    }
  }
  const mean = n ? sum / n : 0;
  return { variance: n ? sum2 / n - mean * mean : 0, unique: buckets.size, n, w, h };
}

const v54Sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "v54.js"))).digest("hex");
assert.equal(v54Sha, "9ccede571349cdb3ab48e4332ef848741e11e285b3d0f9d4302775d28a185ed1");

const v53 = read("v53.js");
assert.match(v53, /function showInterior\(on\)/);
assert.match(v53, /pocket\.visible = !!on/);
assert.match(v53, /c\.teleportRoom = function \(id\)/);
assert.match(v53, /throne: \{ x: 1\.55, z: 1\.65, yaw: Math\.PI \}/);
assert.match(v53, /showInterior\(true\)/);

const upgrade = read("pe-castle-upgrade.js");
assert.match(upgrade, /pocket\.visible = isPlayerInCastle\(\)/);
assert.match(upgrade, /placeInteriorCamera\(PE\.camera\)/);
assert.match(upgrade, /wrapped\._joh110 = 1/);
assert.match(upgrade, /keepInteriorFade/);

const html = read("index.html");
assert.match(html, /PE\.v53\.here\(room\)/);
assert.match(html, /Math\.hypot\(r,h\+1\)>7\.4&&Math\.hypot\(r,h\+1\)<12\.4&&Math\.abs\(r\)>2\.2/);
assert.match(html, /t=\[\[-5\.9,8\.1\],\[-4\.9,8\.1\],\[-6\.9,8\.1\],\[-5\.9,7\.5\],\[-5\.9,8\.7\]\]/);
assert.match(html, /Math\.abs\(r\)<3&&h>11\.55&&h<13\.2/);
assert.doesNotMatch(html, /score\s*=\s*[0-9].*JOH-110/);

const goldenPath = path.join(root, "tests/golden/castle-throne.png");
assert.ok(fs.existsSync(goldenPath), "tests/golden/castle-throne.png must exist");
const stats = frameStats(decodePng(fs.readFileSync(goldenPath)));
assert.ok(stats.unique >= 800, `castle-throne golden is too uniform (unique ${stats.unique})`);
assert.ok(stats.variance >= 12000, `castle-throne golden has blank-room variance ${stats.variance.toFixed(1)}`);

const tip = read("tests/clean-tip-check.mjs");
assert.match(tip, /blank\/low-variance throne frame/);
assert.match(tip, /stats\.unique < 800/);
assert.match(tip, /stats\.variance < 12000/);
assert.match(tip, /golden castle-throne\.png is a blank\/low-variance frame/);

console.log(
  `PASS joh-110 castle interior: v54 locked, pocket restore wired, throne teleport remapped, dry exit guard, golden unique=${stats.unique} variance=${stats.variance.toFixed(1)}`
);
