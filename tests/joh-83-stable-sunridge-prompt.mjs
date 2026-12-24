import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const sunridgeCode = fs.readFileSync(path.resolve(repoRoot, "sunridge.js"), "utf8");

function makeClassList() {
  const set = new Set();
  return {
    add(...names) { names.forEach((n) => set.add(n)); },
    remove(...names) { names.forEach((n) => set.delete(n)); },
    contains(n) { return set.has(n); },
    toggle(n, force) {
      if (force === undefined) {
        if (set.has(n)) { set.delete(n); return false; }
        set.add(n); return true;
      }
      if (force) set.add(n); else set.delete(n);
      return !!force;
    },
    _set: set
  };
}

function makeEl(tag, id = "") {
  const listeners = new Map();
  return {
    tagName: tag.toUpperCase(),
    id,
    innerHTML: "",
    textContent: "",
    style: { display: "", cssText: "", setProperty() {}, removeProperty() {} },
    classList: makeClassList(),
    dataset: {},
    children: [],
    parentNode: null,
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) this.children.splice(i, 1);
      child.parentNode = null;
      return child;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener(type, fn, opts) {
      const key = `${type}:${opts === true ? "cap" : "bub"}`;
      if (!listeners.has(key)) listeners.set(key, []);
      listeners.get(key).push(fn);
    },
    _emit(type, ev) {
      for (const fn of (listeners.get(`${type}:cap`) || [])) fn(ev);
      if (!ev.propagationStopped) {
        for (const fn of (listeners.get(`${type}:bub`) || [])) fn(ev);
      }
    }
  };
}

function makeHarness({ stableOwned = true, stableSpot = { x: 36.2, z: 20.4 }, coins = 100 } = {}) {
  const elements = new Map();
  const styles = [];
  const head = {
    appendChild(el) {
      if (el.id) elements.set(el.id, el);
      styles.push(el);
      return el;
    }
  };
  const body = makeEl("body");
  const origAppend = body.appendChild.bind(body);
  body.appendChild = (el) => {
    if (el.id) elements.set(el.id, el);
    return origAppend(el);
  };

  const exitBtn = makeEl("button", "castle-exit-btn");
  elements.set("castle-exit-btn", exitBtn);
  const introEl = makeEl("div", "intro");
  elements.set("intro", introEl);

  const document = {
    readyState: "complete",
    head,
    body,
    getElementById(id) { return elements.get(id) || null; },
    createElement(tag) { return makeEl(tag); },
    createElementNS(_ns, tag) { return makeEl(tag); }
  };

  const windowListeners = { cap: [], bub: [] };
  const rafQueue = [];

  const saveState = { score: coins, sunridge: { world: "home", gate: 0, reads: {}, proofs: {} } };
  const princess = { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 }, visible: true };
  const camera = {
    position: { x: 0, y: 8, z: 12, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, lerp() {} },
    userData: {},
    lookAt() {}
  };
  const scene = {
    children: [],
    add(o) { this.children.push(o); o.parent = this; },
    remove(o) { this.children = this.children.filter((c) => c !== o); },
    getObjectByName() { return null; }
  };
  const renderer = {
    render() {},
    info: { render: { calls: 0, triangles: 0 } }
  };

  function Vec3(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  Vec3.prototype.set = function (x, y, z) { this.x = x; this.y = y; this.z = z; return this; };
  Vec3.prototype.copy = function (v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; };
  Vec3.prototype.lerp = function () { return this; };
  Obj.prototype.updateMatrix = function () {};

  function Obj() { this.position = new Vec3(); this.rotation = new Vec3(); this.scale = new Vec3(1, 1, 1); this.children = []; this.visible = true; }
  Obj.prototype.add = function (c) { this.children.push(c); c.parent = this; };
  Obj.prototype.traverse = function (fn) { fn(this); for (const c of this.children) if (c && c.traverse) c.traverse(fn); };

  const THREE = {
    Vector3: Vec3,
    Group: Obj,
    Mesh: Obj,
    Sprite: Obj,
    Color: function () { this.setHex = () => this; this.set = () => this; this.copy = () => this; },
    Fog: function () {},
    SphereGeometry: function () {},
    RingGeometry: function () { this.rotateX = () => this; },
    MeshBasicMaterial: function () {},
    InstancedMesh: function () { const o = new Obj(); o.setMatrixAt = () => {}; o.setColorAt = () => {}; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.matrix = {}; return o; },
    Object3D: Obj,
    ShaderMaterial: function () {},
    BackSide: 1,
    DoubleSide: 2,
    Matrix4: function () { this.makeRotationX = () => this; this.setPosition = () => this; }
  };

  const PE = {
    gfx43: { THREE },
    scene,
    camera,
    renderer,
    princess,
    groundH: () => 0,
    state: () => saveState,
    save: () => {},
    renderHUD: () => {},
    toast: () => {},
    care: {
      own: (id) => id === "stable" && stableOwned,
      spot: (id) => (id === "stable" ? { x: stableSpot.x, z: stableSpot.z } : null)
    },
    wallet: {
      getCoins: () => saveState.score,
      canSpend: (n) => saveState.score >= n,
      spend: (n) => {
        if (saveState.score < n) return { ok: false };
        saveState.score -= n;
        return { ok: true, coins: saveState.score };
      },
      persist: () => {}
    },
    zoneKit: {
      createController: () => ({
        otherKingdomActive: () => false,
        ensureGate: () => {},
        removeGate: () => {},
        enter: () => {},
        leave: () => {},
        resetCourtyardCamera: () => {}
      }),
      fade: (_on, _ms, cb) => { if (typeof cb === 'function') cb(); }
    },
    colonialProps: {
      buildTown: () => ({ group: new Obj(), obstacles: [], spots: [] }),
      buildEastGate: () => new Obj()
    },
    lessonEngine: {
      create: () => ({
        isOpen: () => false,
        recentlyClosed: () => false,
        openReading: () => true,
        openProof: () => true,
        openTalk: () => true
      })
    },
    monumentVideo: { isOpen: () => false }
  };

  const windowObj = {
    PrincessExplorer: PE,
    PEWallet: PE.wallet,
    PEZoneKit: {
      create: PE.zoneKit.createController,
      fade: PE.zoneKit.fade
    },
    PELessonEngine: PE.lessonEngine,
    PEColonialChars: {
      buildColonialWoman: () => new Obj(),
      buildColonialMan: () => new Obj(),
      buildTownCrowd: () => new Obj()
    },
    PEColonialProps: {
      buildColonialTown: () => new Obj(),
      buildTrees: () => new Obj(),
      buildEastGate: PE.colonialProps.buildEastGate
    },
    PEMonumentVideo: PE.monumentVideo,
    __videoPause: false,
    addEventListener(type, fn, capture) {
      if (type !== "keydown") return;
      (capture === true ? windowListeners.cap : windowListeners.bub).push(fn);
    },
    removeEventListener() {},
    requestAnimationFrame(fn) {
      rafQueue.push(fn);
      return rafQueue.length;
    }
  };

  const context = {
    window: windowObj,
    document,
    console,
    Math,
    isFinite,
    Number,
    Object,
    Array,
    String,
    Boolean,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    requestAnimationFrame: windowObj.requestAnimationFrame,
    performance: { now: () => 1000 }
  };

  vm.runInNewContext(sunridgeCode, context, { filename: "sunridge.js" });

  function tickPoll() {
    const batch = rafQueue.splice(0, rafQueue.length);
    for (const fn of batch) fn(1016);
  }

  function pressE() {
    const ev = {
      key: "e",
      code: "KeyE",
      defaultPrevented: false,
      propagationStopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; }
    };
    for (const fn of windowListeners.cap) fn(ev);
    return ev;
  }

  return { PE, document, saveState, princess, styles, tickPoll, pressE };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("PASS:", name);
}

test("1. Standing at Pony Stable (36.2, 20.4) suppresses Sunridge prompt and does NOT spend 40 coins", () => {
  const h = makeHarness({ stableOwned: true, stableSpot: { x: 36.2, z: 20.4 }, coins: 100 });
  h.princess.position.x = 36.2;
  h.princess.position.z = 20.4;
  h.tickPoll();
  const promptEl = h.document.getElementById("sunridge-prompt");
  assert.ok(!promptEl || promptEl.style.display === "none", "Sunridge prompt must stay hidden at Pony Stable");
  assert.equal(h.document.body.classList.contains("sunridge-gate-near"), false, "sunridge-gate-near must be false at Pony Stable");

  const ev = h.pressE();
  assert.equal(ev.defaultPrevented, false, "E keydown must pass through to Pony Stable care handler");
  assert.equal(ev.propagationStopped, false, "E keydown must not stop propagation at Pony Stable");
  assert.equal(h.PE.sunridge.use(), false, "PE.sunridge.use() must return false at Pony Stable");
  assert.equal(h.PE.sunridge.world(), "home", "Player must stay in home world");
  assert.equal(h.saveState.score, 100, "Coins must remain 100 (no 40-coin deduction)");
});

test("2. Walking from Sunridge East Gate (34, 18) to Pony Stable (36.2, 20.4) clears Sunridge prompt", () => {
  const h = makeHarness({ stableOwned: true, stableSpot: { x: 36.2, z: 20.4 }, coins: 100 });
  h.princess.position.x = 34;
  h.princess.position.z = 18;
  h.tickPoll();
  const promptEl = h.document.getElementById("sunridge-prompt");
  assert.ok(promptEl && promptEl.style.display === "block", "Sunridge prompt must show at (34, 18)");
  assert.match(promptEl.innerHTML, /Sunridge East Gate/);
  assert.equal(h.document.body.classList.contains("sunridge-gate-near"), true, "sunridge-gate-near must be set at (34, 18)");

  const css = h.styles.map((s) => s.textContent || "").join("\n");
  assert.match(css, /body\.sunridge-gate-near #care-prompt\{display:none !important/, "CSS must hide #care-prompt when Sunridge gate owns prompt slot");

  h.princess.position.x = 36.2;
  h.princess.position.z = 20.4;
  h.tickPoll();
  assert.equal(promptEl.style.display, "none", "Sunridge prompt must clear after walking to Pony Stable");
  assert.equal(h.document.body.classList.contains("sunridge-gate-near"), false, "sunridge-gate-near must clear after walking to Pony Stable");
});

test("3. Standing at Sunridge East Gate (34, 18) with stable owned still unlocks and enters Sunridge for 40 coins", () => {
  const h = makeHarness({ stableOwned: true, stableSpot: { x: 36.2, z: 20.4 }, coins: 100 });
  h.princess.position.x = 34;
  h.princess.position.z = 18;
  h.tickPoll();
  const ev = h.pressE();
  assert.equal(ev.defaultPrevented, true, "E keydown must be handled by Sunridge at (34, 18)");
  assert.equal(ev.propagationStopped, true, "E keydown must stop propagation at (34, 18)");
  assert.equal(h.saveState.score, 60, "Sunridge gate must charge 40 coins (100 -> 60)");
  assert.equal(h.PE.sunridge.world(), "sunridge", "Player must enter Sunridge");
  assert.equal(h.document.body.classList.contains("sunridge-gate-near"), false, "sunridge-gate-near must clear after entering Sunridge");
});

test("4. Unowned Pony Stable does not suppress Sunridge East Gate at (36.2, 20.4)", () => {
  const h = makeHarness({ stableOwned: false, stableSpot: { x: 36.2, z: 20.4 }, coins: 100 });
  h.princess.position.x = 36.2;
  h.princess.position.z = 20.4;
  h.tickPoll();
  const promptEl = h.document.getElementById("sunridge-prompt");
  assert.ok(promptEl && promptEl.style.display === "block", "Sunridge prompt should still work when stable is not owned");
  assert.equal(h.document.body.classList.contains("sunridge-gate-near"), true);
});

test("5. Midpoint tie (35.1, 19.2) breaks safely in favor of Pony Stable (no accidental 40-coin spend)", () => {
  const h = makeHarness({ stableOwned: true, stableSpot: { x: 36.2, z: 20.4 }, coins: 100 });
  h.princess.position.x = 35.1;
  h.princess.position.z = 19.2;
  h.tickPoll();
  const promptEl = h.document.getElementById("sunridge-prompt");
  assert.ok(!promptEl || promptEl.style.display === "none", "Midpoint tie must yield to Pony Stable");
  assert.equal(h.PE.sunridge.use(), false, "Midpoint tie must not enter Sunridge");
  assert.equal(h.saveState.score, 100, "Midpoint tie must not deduct coins");
});

console.log(`joh-83-stable-sunridge-prompt: ${passed}/${passed} passed`);
