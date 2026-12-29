/**
 * Zero-browser camera framing math for Princess Explorer (and reusable in
 * Captain Adventure / American Beginnings). Uses the real three.js r186
 * classes already inlined in index.html: Vector3, Box3, PerspectiveCamera,
 * Frustum. No renderer, no Chrome, no extra packages.
 *
 *   import { loadThreeFromIndex, makeCamera, checkFraming } from "./frame-check.mjs";
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..", "..");

export const VIEWPORTS = Object.freeze({
  ipad: Object.freeze({ name: "1194x834", width: 1194, height: 834 }),
  desktop: Object.freeze({ name: "1440x900", width: 1440, height: 900 })
});

let cachedThree = null;

function makeCanvas() {
  const canvas = {
    width: 300,
    height: 150,
    style: {},
    getContext() {
      return {
        canvas,
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        fillRect() {},
        strokeRect() {},
        clearRect() {},
        fillText() {},
        strokeText() {},
        measureText(text) { return { width: String(text || "").length * 8 }; },
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        fill() {},
        stroke() {},
        save() {},
        restore() {},
        translate() {},
        scale() {},
        rotate() {},
        setTransform() {},
        drawImage() {},
        createLinearGradient() { return { addColorStop() {} }; },
        getImageData() { return { data: new Uint8ClampedArray(4) }; },
        putImageData() {},
        createImageData() { return { data: new Uint8ClampedArray(4) }; }
      };
    },
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {}
  };
  return canvas;
}

function makeDom() {
  const canvas = makeCanvas();
  const document = {
    createElement(tag) {
      if (String(tag).toLowerCase() === "canvas") return makeCanvas();
      return { tagName: String(tag).toUpperCase(), style: {}, children: [], appendChild() {}, setAttribute() {}, addEventListener() {} };
    },
    createElementNS(_ns, tag) { return this.createElement(tag); },
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    head: { appendChild() {} },
    body: { appendChild() {} },
    documentElement: { style: {} }
  };
  return { document, canvas };
}

/**
 * Load the real three.js r186 math/scene graph from the inlined bundle in
 * index.html. The game ships three as a lazy IIFE (`Tm`); this calls that
 * initializer and returns the `Yn` namespace. Cached after the first call.
 */
export function loadThreeFromIndex(root = REPO_ROOT) {
  if (cachedThree) return cachedThree;
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const scriptStart = html.indexOf("<script>\n(()=>{var J2=Object.defineProperty");
  if (scriptStart < 0) throw new Error("inlined three.js r186 bundle not found in index.html");
  const bodyStart = html.indexOf("(()=>{", scriptStart);
  const marker = "warnOnce:()=>Ms});";
  const ynEnd = html.indexOf(marker, bodyStart);
  if (bodyStart < 0 || ynEnd < 0) throw new Error("could not bound the three.js Yn export in index.html");
  const threeSrc = html.slice(bodyStart, ynEnd + marker.length) + "; Tm(); this.__THREE_R186 = Yn; })();";

  const { document } = makeDom();
  const sandbox = {
    console,
    Math, Number, Object, Array, String, Boolean, Date, JSON, Map, Set, WeakMap, WeakSet,
    Promise, Error, TypeError, RangeError, URIError, SyntaxError,
    Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array,
    Float32Array, Float64Array, ArrayBuffer, DataView, Uint8ClampedArray,
    setTimeout, clearTimeout, setInterval, clearInterval,
    performance: { now: () => Date.now() },
    navigator: { userAgent: "node-framing-test" },
    document,
    innerWidth: 1194,
    innerHeight: 834,
    devicePixelRatio: 1,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    CustomEvent: class CustomEvent {
      constructor(type, init) { this.type = type; this.detail = init && init.detail; }
    }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(threeSrc, sandbox, { filename: "three-r186-inline.js", timeout: 5000 });
  const THREE = sandbox.__THREE_R186;
  if (!THREE || THREE.REVISION !== "186") {
    throw new Error("failed to load three.js r186 from index.html (got REVISION " + (THREE && THREE.REVISION) + ")");
  }
  for (const name of ["Vector3", "Box3", "PerspectiveCamera", "Frustum", "Matrix4"]) {
    if (typeof THREE[name] !== "function") throw new Error("three.js missing " + name);
  }
  cachedThree = THREE;
  return THREE;
}

export function makeDomStubs() {
  return makeDom();
}

/**
 * Build a PerspectiveCamera from a world position, look-at target, FOV and
 * pixel size. Matches the game camera: near 0.1, far 400, FOV default 55.
 */
export function makeCamera(THREE, opts) {
  const width = opts.width;
  const height = opts.height;
  const fov = opts.fov == null ? 55 : opts.fov;
  const near = opts.near == null ? 0.1 : opts.near;
  const far = opts.far == null ? 400 : opts.far;
  const cam = new THREE.PerspectiveCamera(fov, width / height, near, far);
  const pos = opts.position;
  const target = opts.target;
  cam.position.set(pos.x, pos.y, pos.z);
  cam.up.set(0, 1, 0);
  cam.lookAt(target.x, target.y, target.z);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  return cam;
}

export function boxFromObject(THREE, object) {
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object);
}

export function boxFromCenterSize(THREE, cx, cy, cz, sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  return new THREE.Box3(
    new THREE.Vector3(cx - hx, cy - hy, cz - hz),
    new THREE.Vector3(cx + hx, cy + hy, cz + hz)
  );
}

function ndcToScreen(ndcX, ndcY, width, height) {
  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (1 - (ndcY * 0.5 + 0.5)) * height
  };
}

function boxCorners(THREE, box) {
  const { min, max } = box;
  const pts = [];
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) pts.push(new THREE.Vector3(x, y, z));
    }
  }
  return pts;
}

function cameraSpaceZ(camera, point) {
  const v = point.clone().applyMatrix4(camera.matrixWorldInverse);
  return v.z;
}

/**
 * Project a world-space Box3 to a screen-space rectangle in pixels.
 * `behind` is true when every corner is behind the near plane.
 */
export function projectBox(THREE, box, camera, viewport) {
  const width = viewport.width;
  const height = viewport.height;
  const corners = boxCorners(THREE, box);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let anyInFront = false;
  let minCamZ = Infinity, maxCamZ = -Infinity;
  const projected = [];
  for (const corner of corners) {
    const camZ = cameraSpaceZ(camera, corner);
    minCamZ = Math.min(minCamZ, camZ);
    maxCamZ = Math.max(maxCamZ, camZ);
    const ndc = corner.clone().project(camera);
    const scr = ndcToScreen(ndc.x, ndc.y, width, height);
    projected.push({ ndc, screen: scr, camZ });
    if (camZ < -camera.near) {
      anyInFront = true;
      minX = Math.min(minX, scr.x);
      minY = Math.min(minY, scr.y);
      maxX = Math.max(maxX, scr.x);
      maxY = Math.max(maxY, scr.y);
    }
  }
  const rect = anyInFront
    ? { x: minX, y: minY, w: Math.max(0, maxX - minX), h: Math.max(0, maxY - minY), maxX, maxY }
    : { x: 0, y: 0, w: 0, h: 0, maxX: 0, maxY: 0 };
  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projScreen);
  return {
    rect,
    projected,
    behind: !anyInFront,
    inFrustum: frustum.intersectsBox(box),
    minCamZ,
    maxCamZ,
    centerCamZ: cameraSpaceZ(camera, box.getCenter(new THREE.Vector3()))
  };
}

export function rectArea(rect) {
  return Math.max(0, rect.w) * Math.max(0, rect.h);
}

export function intersectRects(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const w = Math.max(0, x2 - x1);
  const h = Math.max(0, y2 - y1);
  return { x: x1, y: y1, w, h, area: w * h };
}

/** Intersection area divided by the target rectangle area (0 if the target has no area). */
export function overlapRatio(targetRect, occluderRect) {
  const area = rectArea(targetRect);
  if (area <= 1e-6) return 0;
  return intersectRects(targetRect, occluderRect).area / area;
}

/**
 * Fully on screen with a pixel margin. All eight Box3 corners must sit in
 * front of the near plane and inside the inset viewport.
 */
export function fullyOnScreen(projection, viewport, marginPx = 8) {
  if (!projection || projection.behind) return false;
  const { width, height } = viewport;
  for (const p of projection.projected) {
    if (p.camZ >= -0.1) return false;
    if (p.screen.x < marginPx || p.screen.x > width - marginPx) return false;
    if (p.screen.y < marginPx || p.screen.y > height - marginPx) return false;
  }
  return true;
}

/** Target on-screen size as a fraction of the viewport area (clipped to the viewport). */
export function viewportFraction(rect, viewport) {
  const clipped = intersectRects(rect, { x: 0, y: 0, w: viewport.width, h: viewport.height });
  return clipped.area / (viewport.width * viewport.height);
}

/**
 * Occluder sits in front of the target along the view ray when the
 * occluder's nearest camera-space point is closer to the camera than the
 * target's nearest point (camera looks down -Z, so larger camZ is closer).
 */
export function occluderInFront(targetProj, occluderProj) {
  if (!targetProj || !occluderProj || targetProj.behind || occluderProj.behind) return false;
  return occluderProj.maxCamZ > targetProj.maxCamZ + 1e-4;
}

/**
 * One-shot framing report used by care/landmark tests.
 * `marginPx` defaults to 1.5% of the shorter viewport side.
 */
export function checkFraming(THREE, camera, viewport, targetBox, occluderBox = null, opts = {}) {
  const marginPx = opts.marginPx == null ? Math.round(Math.min(viewport.width, viewport.height) * 0.015) : opts.marginPx;
  const target = projectBox(THREE, targetBox, camera, viewport);
  const report = {
    viewport: viewport.name || (viewport.width + "x" + viewport.height),
    marginPx,
    targetRect: target.rect,
    fullyOnScreen: fullyOnScreen(target, viewport, marginPx),
    viewportFraction: viewportFraction(target.rect, viewport),
    inFrustum: target.inFrustum,
    behind: target.behind
  };
  if (occluderBox) {
    const occluder = projectBox(THREE, occluderBox, camera, viewport);
    report.occluderRect = occluder.rect;
    report.overlapRatio = overlapRatio(target.rect, occluder.rect);
    report.occluderInFront = occluderInFront(target, occluder);
    report.occluder = occluder;
  }
  report.target = target;
  return report;
}

export function fmtRect(rect) {
  return "[" + rect.x.toFixed(1) + "," + rect.y.toFixed(1) + " " + rect.w.toFixed(1) + "x" + rect.h.toFixed(1) + "]";
}

export function fmtReport(label, report) {
  const bits = [
    label,
    report.viewport,
    "onScreen=" + report.fullyOnScreen,
    "frac=" + (report.viewportFraction * 100).toFixed(2) + "%",
    "rect=" + fmtRect(report.targetRect)
  ];
  if (report.overlapRatio != null) {
    bits.push("overlap=" + (report.overlapRatio * 100).toFixed(2) + "%");
    bits.push("inFront=" + report.occluderInFront);
  }
  return bits.join(" ");
}
