/* Princess Explorer 6.3 — Standalone Swan Boat ride scene.
   Drops home GPU memory on enter, runs in its own v63-swan-world Group,
   and restores the home kingdom on exit. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;

  const HALF = 3.4;
  const CORRIDOR_HALF = 40;
  const MOAT = { x: 0, z: -1, mid: 9.94 };
  const BASIN = { x: 2, z: 56, r: 7.4 };
  const CRUISE = 11.25;
  const FROST_GATE = { x: -46, z: -52 };
  const COVE_DOCK = { x: BASIN.x + 11.4, z: BASIN.z };

  let isActive = false;
  let rideWorld = null;
  let parked = null;
  let homeParkedForKingdom = false;
  let kingdomHandoff = null;
  let camColliders = [];
  const camRay = new THREE.Raycaster();
  const _rayHits = [];
  const _vAim = new THREE.Vector3();
  const _vCand = new THREE.Vector3();
  const _vDir = new THREE.Vector3();
  const _vNegDir = new THREE.Vector3();
  const _vDownStart = new THREE.Vector3();
  const _vDownDir = new THREE.Vector3(0, -1, 0);
  const _vDownFwd = new THREE.Vector3();
  const _vClearDirs = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3()
  ];
  const _vProjCrown = new THREE.Vector3();
  const _vProjFeet = new THREE.Vector3();
  const _vProjHull = new THREE.Vector3();
  const _savedCamPos = new THREE.Vector3();
  const _savedCamQuat = new THREE.Quaternion();
  let prevShadow = null;
  let prevFog = null;
  let prevBg = null;
  let prevClearColor = null;
  let prevClearAlpha = 1;
  let savedRideMeshState = [];
  let savedPrincessScale = null;
  let river = null;
  let rideSwan = null;
  let goods = [];
  let hazards = [];
  let popPool = [];
  let popTex = null;
  let trailPts = [];
  const trailN = 14;
  let lastSteer = 0;
  let audioCtx = null;
  const edges = { bump: false };
  const pending = [];
  const keys = {};

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if ((e.key === "e" || e.key === "E") && !isActive) {
      const btn = document.getElementById("care-prompt");
      if (btn && btn.style.display !== "none" && PE.care && PE.care.own && PE.care.own("swans") && !(PE.care.boat && PE.care.boat.on && PE.care.boat.on())) {
        const d = dock();
        if (PE.princess && Math.hypot(PE.princess.position.x - d.x, PE.princess.position.z - d.z) < 4.2) {
          if (enter()) {
            e.stopImmediatePropagation();
            e.preventDefault();
            return;
          }
        }
      }
    }
    if ((e.key === "e" || e.key === "E") && isActive) {
      if (river) {
        const pose = boatPose();
        ["frost", "cove"].forEach((id) => {
          const idx = lockIndex(id);
          if (idx < 0 || saveBag()[id]) return;
          const s = samples[idx];
          if (Math.hypot(pose.x - s.x, pose.z - s.z) < 4.5 && PE.learn && PE.learn.lock) {
            if (coins() < 20) note(id === "frost" ? "Frost Lock is 20 coins (60 coins total by boat: 20 lock + 40 gate; 40 coins on foot at Aurora Gate)." : "The lock is 20 coins.");
            else { note(""); PE.learn.lock.open(id); }
          }
        });
      }
    }
  }, true);
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  function saveBag() {
    if (PE.v54 && PE.v54.bag) return PE.v54.bag();
    const s = PE.state();
    if (!s.v54 || typeof s.v54 !== "object") s.v54 = { plan: 1, frost: 0, cove: 0, found: 0 };
    return s.v54;
  }

  function coins() {
    return Math.max(0, Math.floor(+PE.state().score || 0));
  }

  function note(text) {
    let el = document.getElementById("v54-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v54-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:30;background:#fffaf2;border:4px solid #e7b15a;border-radius:16px;padding:8px 14px;font:700 18px Trebuchet MS,sans-serif;color:#5a3a16;display:none";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }

  function fadeFlash() {
    let el = document.getElementById("v63-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v63-fade";
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .28s ease;background:#7ec8ea";
      document.body.appendChild(el);
    }
    el.style.transition = "none";
    el.style.opacity = "0.85";
    void el.offsetWidth;
    el.style.transition = "opacity .28s ease";
    el.style.opacity = "0";
  }

  function buildSamples() {
    const raw = PE.v54 && PE.v54.samples ? PE.v54.samples() : [];
    if (!raw.length) return [];
    let walked = 0;
    const list = raw.map((p, i) => {
      const prev = raw[Math.max(0, i - 1)];
      const next = raw[Math.min(raw.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      if (i) walked += Math.hypot(p.x - raw[i - 1].x, p.z - raw[i - 1].z);
      return {
        x: p.x,
        z: p.z,
        tx,
        tz,
        nx: -tz,
        nz: tx,
        dist: walked,
        u: p.u != null ? p.u : 0,
        lock: p.lock || ""
      };
    });
    const total = list[list.length - 1].dist || 1;
    list.forEach((s, i) => {
      if (raw[i].u == null) s.u = s.dist / total;
    });
    return list;
  }

  const samples = buildSamples();
  const totalDist = samples.length ? (samples[samples.length - 1].dist || 1) : 1;

  function nearest(x, z) {
    let best = samples[0] || { x: 0, z: 0, tx: 0, tz: 1, nx: -1, nz: 0, dist: 0, u: 0 };
    let d = 1e9;
    let iBest = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const dd = Math.hypot(s.x - x, s.z - z);
      if (dd < d) { d = dd; best = s; iBest = i; }
    }
    return { s: best, d, i: iBest };
  }

  function sampleAt(u) {
    if (!samples.length) return { x: 0, z: 0, tx: 0, tz: 1, nx: -1, nz: 0, i: 0 };
    const dist = Math.max(0, Math.min(1, u)) * totalDist;
    let i = 0;
    while (i < samples.length - 2 && samples[i + 1].dist < dist) i++;
    const a = samples[i];
    const b = samples[i + 1] || a;
    const span = (b.dist - a.dist) || 1;
    const t = Math.max(0, Math.min(1, (dist - a.dist) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      tx: a.tx + (b.tx - a.tx) * t,
      tz: a.tz + (b.tz - a.tz) * t,
      nx: a.nx + (b.nx - a.nx) * t,
      nz: a.nz + (b.nz - a.nz) * t,
      i
    };
  }

  function lockIndex(id) {
    return samples.findIndex((s) => s.lock === id);
  }

  function dock() {
    if (PE.care && PE.care.spot) {
      const s = PE.care.spot("swans");
      if (s && typeof s.x === "number" && typeof s.z === "number") return { x: s.x, z: s.z };
    }
    const rad = 11.05;
    const ang = 68 * Math.PI / 180;
    return { x: Math.cos(ang) * rad, z: Math.sin(ang) * rad };
  }

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o.isLight) return true;
    if (o.name === "v63-swan-world") return true;
    return false;
  }

  const WAKE_FX_NAMES = ["v63-bow-wake", "v63-foam-trail", "v63-wake-ring-0", "v63-wake-ring-1", "v63-wake-ring-2", "v63-water-sparkles"];
  const CAM_MIN_FLOOR = 1.15;
  const CAM_LIFT_LAMBDA = 5.0;
  let lastVisualMs = 0;

  /* Deduplicated explicit disposal for Swan Boat wake/ripple/sparkle particles so shared
   * foamTex and wakeRingGeo are each disposed exactly once and detached before group teardown.
   */
  function disposeWakeParticles(root) {
    if (!root || !root.getObjectByName) return { geos: 0, mats: 0, texs: 0 };
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    const texKeys = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap", "bumpMap", "specularMap", "envMap"];
    for (let i = 0; i < WAKE_FX_NAMES.length; i++) {
      const fx = root.getObjectByName(WAKE_FX_NAMES[i]);
      if (!fx) continue;
      fx.visible = false;
      if (fx.geometry && fx.geometry.dispose) geos.add(fx.geometry);
      const list = fx.material ? (Array.isArray(fx.material) ? fx.material : [fx.material]) : [];
      for (let j = 0; j < list.length; j++) {
        const m = list[j];
        if (!m) continue;
        mats.add(m);
        for (let k = 0; k < texKeys.length; k++) {
          const t = m[texKeys[k]];
          if (t && t.dispose) texs.add(t);
        }
      }
      if (fx.parent) fx.parent.remove(fx);
    }
    if (root.userData && root.userData.foamTex && root.userData.foamTex.dispose) {
      texs.add(root.userData.foamTex);
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
    if (root.userData) {
      root.userData.wakeRings = null;
      root.userData.foamTex = null;
    }
    return { geos: geos.size, mats: mats.size, texs: texs.size };
  }

  function disposeObjectGpu(root) {
    if (!root || !root.traverse) return;
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    const texSlots = ["map", "alphaMap", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap", "bumpMap", "aoMap", "lightMap", "specularMap", "envMap"];
    root.traverse((o) => {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && !seenGeo.has(o.geometry) && o.geometry.dispose) {
        seenGeo.add(o.geometry);
        o.geometry.dispose();
      }
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (!m || seenMat.has(m)) return;
        seenMat.add(m);
        for (let k = 0; k < texSlots.length; k++) {
          const t = m[texSlots[k]];
          if (t && !(t.userData && t.userData.shared) && !seenTex.has(t) && t.dispose) {
            seenTex.add(t);
            t.dispose();
          }
        }
        if (!(m.userData && m.userData.shared) && m.dispose) m.dispose();
      });
    });
  }

  function parkAndFreeHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o)) return;
      PE.scene.remove(o);
      parked.push(o);
    });
    parked.forEach(disposeObjectGpu);
  }

  function disposeRemovedGate(obj, survivor) {
    if (!obj) return;
    const keepGeos = new Set();
    const keepMats = new Set();
    const keepTexs = new Set();
    if (survivor) {
      survivor.traverse((o) => {
        if (o.geometry) keepGeos.add(o.geometry);
        const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (let i = 0; i < ms.length; i++) {
          const m = ms[i];
          if (!m) continue;
          keepMats.add(m);
          for (const k in m) {
            if (m[k] && m[k].isTexture) keepTexs.add(m[k]);
          }
        }
      });
    }
    obj.traverse((o) => {
      if (o.geometry && !keepGeos.has(o.geometry)) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        if (!m || keepMats.has(m)) continue;
        for (const k in m) {
          if (m[k] && m[k].isTexture && !keepTexs.has(m[k])) m[k].dispose();
        }
        m.dispose();
      }
    });
  }

  function restoreAtmosphere() {
    if (PE.renderer && PE.renderer.shadowMap && prevShadow != null) {
      PE.renderer.shadowMap.enabled = prevShadow;
      prevShadow = null;
    }
    if (prevFog !== undefined && prevFog !== null && PE.scene) {
      PE.scene.fog = prevFog;
      prevFog = null;
    }
    if (prevBg != null && PE.scene) {
      PE.scene.background = prevBg;
      prevBg = null;
    }
    if (PE.renderer && PE.renderer.setClearColor && prevClearColor) {
      PE.renderer.setClearColor(prevClearColor, prevClearAlpha);
      prevClearColor = null;
    }
  }

  function syncHomeAfterReturn() {
    if (PE.fixes && PE.fixes.prepHome) PE.fixes.prepHome();
    if (typeof window !== "undefined" && window.PECastleUpgrade && typeof window.PECastleUpgrade.syncHomeBatch === "function") {
      window.PECastleUpgrade.syncHomeBatch(PE.scene, (PE.gfx43 && PE.gfx43.THREE) || THREE);
    }
  }

  function restoreHome() {
    if (!parked) return;
    const gateNames = new Set(["v34-gatehouse", "v55-home-gate", "v55-gate-ring", "v57-home-gate"]);
    const seen = new Map();
    const dupes = [];
    PE.scene.traverse((c) => {
      if (c && gateNames.has(c.name)) {
        if (seen.has(c.name)) dupes.push(c);
        else seen.set(c.name, c);
      }
    });
    for (let i = 0; i < dupes.length; i++) {
      const d = dupes[i];
      if (d.parent) d.parent.remove(d);
      disposeRemovedGate(d, seen.get(d.name));
    }
    parked.forEach((o) => {
      if (!o) return;
      if (gateNames.has(o.name) && seen.has(o.name)) {
        if (seen.get(o.name) !== o) disposeRemovedGate(o, seen.get(o.name));
        return;
      }
      if (o.parent !== PE.scene) PE.scene.add(o);
      if (gateNames.has(o.name)) seen.set(o.name, o);
    });
    parked = null;
    homeParkedForKingdom = false;
    kingdomHandoff = null;
  }

  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
    if (PE.v54 && PE.v54.release) PE.v54.release();
    ["care-prompt", "swan-exit", "v54-note"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
  }

  function releaseCastle() {
    const c = PE.v3 && PE.v3.castle;
    if (c) c.inCastle = false;
  }

  function ribbonGeo(list, half, y, uvScaleV) {
    const n = list.length;
    const pos = new Float32Array(n * 6);
    const uv = new Float32Array(n * 4);
    const idx = [];
    for (let i = 0; i < n; i++) {
      const s = list[i];
      const a = i * 2;
      const v = i / Math.max(1, n - 1);
      pos[a * 3] = s.x + s.nx * half;
      pos[a * 3 + 1] = y;
      pos[a * 3 + 2] = s.z + s.nz * half;
      pos[a * 3 + 3] = s.x - s.nx * half;
      pos[a * 3 + 4] = y;
      pos[a * 3 + 5] = s.z - s.nz * half;
      uv[a * 2] = 0;
      uv[a * 2 + 1] = v * (uvScaleV || 5);
      uv[a * 2 + 2] = 1;
      uv[a * 2 + 3] = v * (uvScaleV || 5);
      if (i < n - 1) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function makeWaterTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#199ec0";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = i % 2 ? "rgba(180,236,248,0.35)" : "rgba(10,64,88,0.28)";
      g.lineWidth = 2;
      g.beginPath();
      for (let x = 0; x <= 128; x += 8) {
        const y = 6 + i * 10 + Math.sin(x * 0.08 + i) * 2.5;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(2, 10);
    return t;
  }

  function makeBankTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, "#76cf58");
    grad.addColorStop(0.5, "#6ac44f");
    grad.addColorStop(1, "#5fb948");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = (i * 53) % 256;
      const y = (i * 71) % 256;
      const r = 18 + (i % 4) * 10;
      g.fillStyle = i % 2 ? "rgba(154,226,104,0.22)" : "rgba(68,148,54,0.18)";
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 120; i++) {
      const x = (i * 37) % 256;
      const y = (i * 97) % 256;
      g.strokeStyle = i % 3 ? "rgba(92,172,62,0.42)" : "rgba(176,232,126,0.38)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + ((i % 5) - 2) * 1.4, y - 5 - (i % 4));
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeSignBoard(text) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#fff8ea";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#6a4a22";
    g.lineWidth = 8;
    g.strokeRect(5, 5, 246, 118);
    g.fillStyle = "#3a2a16";
    g.font = "bold 32px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    text.split("\n").forEach((line, i) => g.fillText(line, 128, 50 + i * 36));
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (!signGeo) signGeo = new THREE.PlaneGeometry(2.2, 1.1);
    const board = new THREE.Mesh(
      signGeo,
      new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })
    );
    board.position.y = 1.4;
    return board;
  }

  function makeBrickTex() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#c9899c";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#f3c5d2";
    [[2, 2], [34, 2], [18, 18], [2, 34], [34, 34], [18, 50]].forEach(([x, y]) => g.fillRect(x, y, 28, 12));
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function paintBridgeUv(geo) {
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getZ(i)) * 0.42;
      uv[i * 2 + 1] = pos.getY(i) * 0.55;
    }
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  }

  function buildBridges(root) {
    const woodPos = [];
    const woodIdx = [];
    const stonePos = [];
    const stoneIdx = [];
    const pushInto = (buf) => (x, y, z) => { buf.push(x, y, z); return buf.length / 3 - 1; };
    const quadInto = (idx) => (a, b, c, d) => idx.push(a, c, b, b, c, d);
    const woodPush = pushInto(woodPos);
    const stonePush = pushInto(stonePos);
    const woodQuad = quadInto(woodIdx);
    const stoneQuad = quadInto(stoneIdx);

    [0.18, 0.5, 0.76].forEach((u) => {
      const s = sampleAt(u);
      const span = 7.4;
      const across = span / 2;
      const rise = span / 6;
      const thick = 0.3;
      const under = 2.86;
      const centerTop = under + thick;
      const half = 1.28;
      const steps = 12;
      let prev = null;
      let railL = null;
      let railR = null;
      const at = (lx, along, y) => woodPush(s.x + s.nx * lx + s.tx * along, y, s.z + s.nz * lx + s.tz * along);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const lx = -across + t * span;
        const top = centerTop;
        const soffit = (under - rise) + Math.sin(t * Math.PI) * rise;
        const ring = [at(lx, -half, top), at(lx, half, top), at(lx, half, soffit), at(lx, -half, soffit)];
        if (prev) {
          woodQuad(prev[0], prev[1], ring[0], ring[1]);
          woodQuad(prev[1], prev[2], ring[1], ring[2]);
          woodQuad(prev[2], prev[3], ring[2], ring[3]);
          woodQuad(prev[3], prev[0], ring[3], ring[0]);
        }
        prev = ring;
        const rail = 0.4;
        const lip = 0.07;
        const nextL = [at(lx, -half, top + rail), at(lx, -half - lip, top + rail), at(lx, -half - lip, top + 0.08), at(lx, -half, top + 0.08)];
        const nextR = [at(lx, half, top + rail), at(lx, half + lip, top + rail), at(lx, half + lip, top + 0.08), at(lx, half, top + 0.08)];
        if (railL) {
          woodQuad(railL[0], railL[1], nextL[0], nextL[1]);
          woodQuad(railL[1], railL[2], nextL[1], nextL[2]);
          woodQuad(railR[0], railR[1], nextR[0], nextR[1]);
          woodQuad(railR[1], railR[2], nextR[1], nextR[2]);
        }
        railL = nextL;
        railR = nextR;
        if (i === 0 || i === steps) {
          const sign = i === 0 ? -1 : 1;
          const foot = lx + sign * 0.05;
          const outer = lx + sign * 2.6;
          const y0 = 0.02;
          const y1 = top + 0.02;
          const box = [
            stonePush(s.x + s.nx * foot + s.tx * -(half + 0.35), y0, s.z + s.nz * foot + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * (half + 0.35), y0, s.z + s.nz * foot + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * (half + 0.35), y0, s.z + s.nz * outer + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * -(half + 0.35), y0, s.z + s.nz * outer + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * -(half + 0.35), y1, s.z + s.nz * foot + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * (half + 0.35), y1, s.z + s.nz * foot + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * (half + 0.35), y1, s.z + s.nz * outer + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * -(half + 0.35), y1, s.z + s.nz * outer + s.tz * -(half + 0.35))
          ];
          stoneQuad(box[4], box[5], box[7], box[6]);
          stoneQuad(box[0], box[3], box[1], box[2]);
          stoneQuad(box[0], box[1], box[4], box[5]);
          stoneQuad(box[1], box[2], box[5], box[6]);
          stoneQuad(box[2], box[3], box[6], box[7]);
          stoneQuad(box[3], box[0], box[7], box[4]);
        }
      }
    });

    const archGeo = new THREE.BufferGeometry();
    archGeo.setAttribute("position", new THREE.Float32BufferAttribute(woodPos, 3));
    archGeo.setIndex(woodIdx);
    archGeo.computeVertexNormals();
    paintBridgeUv(archGeo);
    const deck = new THREE.Mesh(archGeo, new THREE.MeshLambertMaterial({ color: "#b68352", side: THREE.DoubleSide }));
    deck.name = "v63-bridge-garden";
    root.add(deck);

    const stoneGeo = new THREE.BufferGeometry();
    stoneGeo.setAttribute("position", new THREE.Float32BufferAttribute(stonePos, 3));
    stoneGeo.setIndex(stoneIdx);
    stoneGeo.computeVertexNormals();
    paintBridgeUv(stoneGeo);
    const abut = new THREE.Mesh(stoneGeo, new THREE.MeshLambertMaterial({ color: "#ffffff", map: makeBrickTex(), side: THREE.DoubleSide }));
    abut.name = "v63-bridge-abut";
    root.add(abut);
  }

  function buildCastleSkyline(root) {
    // Cheap merged castle skyline backdrop around (0, 0, -1), <= 3k tris in a single mesh
    const parts = [];
    const cColor = new THREE.Color();
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const posV = new THREE.Vector3();
    const sclV = new THREE.Vector3();

    function pushPart(geo, hex, x, y, z, ry) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      geo.dispose();
      eul.set(0, ry || 0, 0);
      q.setFromEuler(eul);
      posV.set(x, y, z);
      sclV.set(1, 1, 1);
      m4.compose(posV, q, sclV);
      g.applyMatrix4(m4);
      cColor.set(hex);
      const count = g.attributes.position.count;
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        col[i * 3] = cColor.r;
        col[i * 3 + 1] = cColor.g;
        col[i * 3 + 2] = cColor.b;
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      parts.push(g);
    }

    // Central keep + curtain walls
    pushPart(new THREE.BoxGeometry(9.2, 7.6, 7.2), "#f2e6ee", 0, 3.8, -1, 0);
    pushPart(new THREE.BoxGeometry(6.4, 9.8, 5.4), "#f6edf3", 0, 4.9, -1.6, 0);
    pushPart(new THREE.ConeGeometry(4.4, 4.2, 6), "#ff6fae", 0, 11.9, -1.6, Math.PI / 6);
    pushPart(new THREE.CylinderGeometry(5.8, 6.2, 3.2, 12), "#e7d8e4", 0, 1.6, -1, 0);

    // 4 corner towers + conical roofs
    const towers = [[-5.4, -5.2, 8.2, 1.4], [5.4, -5.2, 8.2, 1.4], [-5.4, 3.2, 7.4, 1.3], [5.4, 3.2, 7.4, 1.3]];
    towers.forEach(([tx, tz, h, r]) => {
      pushPart(new THREE.CylinderGeometry(r * 0.92, r, h, 8), "#f5ebf2", tx, h * 0.5, tz, 0);
      pushPart(new THREE.ConeGeometry(r * 1.25, 3.1, 8), "#ff7ec2", tx, h + 1.55, tz, 0);
    });

    // Gatehouse arch silhouette on the south side
    pushPart(new THREE.BoxGeometry(3.4, 4.6, 2.2), "#ecdce8", 0, 2.3, 4.6, 0);
    pushPart(new THREE.ConeGeometry(1.4, 2.2, 6), "#8f6bff", -1.6, 5.7, 4.6, 0);
    pushPart(new THREE.ConeGeometry(1.4, 2.2, 6), "#8f6bff", 1.6, 5.7, 4.6, 0);

    // Merge into single BufferGeometry
    let totalVerts = 0;
    parts.forEach((g) => { totalVerts += g.attributes.position.count; });
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const col = new Float32Array(totalVerts * 3);
    let offset = 0;
    parts.forEach((g) => {
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      const c = g.attributes.color.array;
      pos.set(p, offset * 3);
      norm.set(n, offset * 3);
      col.set(c, offset * 3);
      offset += g.attributes.position.count;
      g.dispose();
    });

    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.name = "v63-castle-skyline";
    root.add(mesh);
  }

  function minRiverDist(x, z) {
    let best = 1e9;
    for (let i = 0; i < samples.length; i += 2) {
      const d = Math.hypot(x - samples[i].x, z - samples[i].z);
      if (d < best) best = d;
    }
    return best;
  }

  function buildBanksDressing(root) {
    // Low-draw instanced trees and rocks along the river corridor
    const treeSpots = [];
    const rockSpots = [];
    for (let i = 1; i < samples.length - 1; i += 2) {
      const s = samples[i];
      const sideSign = i % 4 === 0 ? 1 : -1;
      const distOut = 9.2 + ((i * 7) % 14);
      const tx = s.x + s.nx * sideSign * distOut;
      const tz = s.z + s.nz * sideSign * distOut;
      if (
        Math.hypot(tx, tz + 1) > 13 &&
        Math.hypot(tx - BASIN.x, tz - BASIN.z) > 12 &&
        minRiverDist(tx, tz) > HALF + 5.2
      ) {
        treeSpots.push({ x: tx, z: tz, sc: 0.85 + ((i * 3) % 5) * 0.12 });
      }
      // Second outer tree row for lush valley framing
      const distOut2 = 16.5 + ((i * 11) % 16);
      const tx2 = s.x - s.nx * sideSign * distOut2;
      const tz2 = s.z - s.nz * sideSign * distOut2;
      if (
        i % 4 === 1 &&
        Math.hypot(tx2, tz2 + 1) > 15 &&
        Math.hypot(tx2 - BASIN.x, tz2 - BASIN.z) > 14 &&
        minRiverDist(tx2, tz2) > HALF + 6.5
      ) {
        treeSpots.push({ x: tx2, z: tz2, sc: 1.05 + ((i * 5) % 4) * 0.14 });
      }
      if (i % 3 === 0) {
        const rSide = -sideSign;
        const rx = s.x + s.nx * rSide * (HALF + 1.8 + (i % 3) * 0.6);
        const rz = s.z + s.nz * rSide * (HALF + 1.8 + (i % 3) * 0.6);
        if (Math.hypot(rx, rz + 1) > 12) {
          rockSpots.push({ x: rx, z: rz, sc: 0.55 + (i % 4) * 0.14 });
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (treeSpots.length) {
      const trunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6),
        new THREE.MeshLambertMaterial({ color: "#8a5a32" }),
        treeSpots.length
      );
      const crowns = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.35, 3.0, 7),
        new THREE.MeshLambertMaterial({ color: "#44a852" }),
        treeSpots.length
      );
      const treeColors = [
        new THREE.Color("#3f9a4b"),
        new THREE.Color("#52b257"),
        new THREE.Color("#69c25b"),
        new THREE.Color("#48a860")
      ];
      treeSpots.forEach((t, i) => {
        dummy.position.set(t.x, 1.1 * t.sc, t.z);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(t.sc, t.sc, t.sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, 2.9 * t.sc, t.z);
        dummy.scale.set(t.sc, t.sc, t.sc);
        dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix);
      });
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      trunks.name = "v63-bank-trunks";
      crowns.name = "v63-bank-crowns";
      root.add(trunks, crowns);
    }

    if (rockSpots.length) {
      const rocksMesh = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        new THREE.MeshLambertMaterial({ color: "#9da6b0" }),
        rockSpots.length
      );
      rockSpots.forEach((r, i) => {
        dummy.position.set(r.x, 0.25 * r.sc, r.z);
        dummy.rotation.set(i * 0.3, i * 1.1, 0);
        dummy.scale.set(r.sc * 1.3, r.sc * 0.7, r.sc);
        dummy.updateMatrix();
        rocksMesh.setMatrixAt(i, dummy.matrix);
      });
      rocksMesh.instanceMatrix.needsUpdate = true;
      rocksMesh.name = "v63-bank-rocks";
      root.add(rocksMesh);
    }

    // Riverbank cattails / reeds (2 instanced draws)
    const reedSpots = [];
    for (let i = 2; i < samples.length - 2; i++) {
      const s = samples[i];
      for (let side = -1; side <= 1; side += 2) {
        if ((i + (side > 0 ? 1 : 0)) % 2 !== 0) continue;
        const rOff = HALF + 0.55 + ((i * 13 + side * 3) % 7) * 0.14;
        const rx = s.x + s.nx * side * rOff;
        const rz = s.z + s.nz * side * rOff;
        if (Math.hypot(rx - BASIN.x, rz - BASIN.z) < BASIN.r + 1.2) continue;
        if (Math.hypot(rx - FROST_GATE.x, rz - FROST_GATE.z) < 5.5) continue;
        const h = 0.95 + ((i * 7 + side) % 5) * 0.16;
        reedSpots.push({ x: rx, z: rz, h, tilt: ((i * 3) % 5 - 2) * 0.08, yaw: i * 1.3 });
      }
    }
    if (reedSpots.length) {
      const stalks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.035, 0.055, 1.0, 5),
        new THREE.MeshLambertMaterial({ color: "#5f8f43" }),
        reedSpots.length
      );
      const tips = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.075, 0.07, 0.34, 6),
        new THREE.MeshLambertMaterial({ color: "#7a4b2a" }),
        reedSpots.length
      );
      reedSpots.forEach((r, i) => {
        dummy.position.set(r.x, 0.5 * r.h, r.z);
        dummy.rotation.set(r.tilt, r.yaw, -r.tilt * 0.6);
        dummy.scale.set(1, r.h, 1);
        dummy.updateMatrix();
        stalks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(r.x, r.h * 0.96, r.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tips.setMatrixAt(i, dummy.matrix);
      });
      stalks.instanceMatrix.needsUpdate = true;
      tips.instanceMatrix.needsUpdate = true;
      stalks.name = "v63-bank-reeds";
      tips.name = "v63-bank-reed-tips";
      root.add(stalks, tips);
    }

    // Pastel wildflower meadow clusters (1 instanced draw with instanceColor)
    const flowerSpots = [];
    for (let i = 1; i < samples.length - 1; i++) {
      const s = samples[i];
      for (let k = 0; k < 2; k++) {
        const side = (i + k) % 2 === 0 ? 1 : -1;
        const fOff = HALF + 1.4 + ((i * 5 + k * 9) % 10) * 0.65;
        const fx = s.x + s.nx * side * fOff;
        const fz = s.z + s.nz * side * fOff;
        if (Math.hypot(fx - BASIN.x, fz - BASIN.z) < BASIN.r + 1.5 || minRiverDist(fx, fz) < HALF + 1.1) continue;
        flowerSpots.push({ x: fx, z: fz, sc: 0.7 + ((i * 3 + k) % 4) * 0.22, ci: (i + k * 2) % 5 });
      }
    }
    if (flowerSpots.length) {
      const flowers = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: "#ff90c2" }),
        flowerSpots.length
      );
      const pal = [
        new THREE.Color("#ff9ec7"),
        new THREE.Color("#ffe066"),
        new THREE.Color("#c4a7ff"),
        new THREE.Color("#9ad7ff"),
        new THREE.Color("#fff9f0")
      ];
      flowerSpots.forEach((f, i) => {
        dummy.position.set(f.x, 0.22 * f.sc, f.z);
        dummy.rotation.set(0, i * 0.9, 0);
        dummy.scale.set(f.sc * 1.15, f.sc * 0.7, f.sc * 1.15);
        dummy.updateMatrix();
        flowers.setMatrixAt(i, dummy.matrix);
        flowers.setColorAt(i, pal[f.ci]);
      });
      flowers.instanceMatrix.needsUpdate = true;
      if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
      flowers.name = "v63-bank-flowers";
      root.add(flowers);
    }

    // Shoreline lily-pad clusters tucked along painted meadow banks (1 instanced draw)
    const padSpots = [];
    for (let i = 2; i < samples.length - 2; i += 3) {
      const s = samples[i];
      const side = (i % 2 === 0) ? 1 : -1;
      const off = HALF - (0.75 + (i % 3) * 0.25);
      const px = s.x + s.nx * side * off;
      const pz = s.z + s.nz * side * off;
      if (Math.hypot(px - BASIN.x, pz - BASIN.z) < BASIN.r + 0.8) continue;
      if (Math.hypot(px - FROST_GATE.x, pz - FROST_GATE.z) < 5.0) continue;
      padSpots.push({ x: px, z: pz, r: 0.42 + (i % 4) * 0.1, rot: i * 1.1 });
    }
    if (padSpots.length) {
      const padGeo = new THREE.CircleGeometry(1, 10, 0.22, Math.PI * 2 - 0.44);
      padGeo.rotateX(-Math.PI / 2);
      const shorePads = new THREE.InstancedMesh(
        padGeo,
        new THREE.MeshLambertMaterial({ color: "#6ec45e", side: THREE.FrontSide }),
        padSpots.length
      );
      padSpots.forEach((p, i) => {
        dummy.position.set(p.x, 0.255, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.r, 1, p.r);
        dummy.updateMatrix();
        shorePads.setMatrixAt(i, dummy.matrix);
      });
      shorePads.instanceMatrix.needsUpdate = true;
      shorePads.name = "v63-shore-pads";
      root.add(shorePads);
    }

    // Warm cozy riverbank lanterns (2 instanced draws)
    const lanternSpots = [];
    for (let i = 4; i < samples.length - 3; i += 7) {
      const s = samples[i];
      const side = (i % 2 === 0) ? 1 : -1;
      const lx = s.x + s.nx * side * (HALF + 1.65);
      const lz = s.z + s.nz * side * (HALF + 1.65);
      if (Math.hypot(lx - BASIN.x, lz - BASIN.z) < BASIN.r + 1.5) continue;
      lanternSpots.push({ x: lx, z: lz });
    }
    if (lanternSpots.length) {
      const posts = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.06, 0.085, 2.0, 6),
        new THREE.MeshLambertMaterial({ color: "#6e4c30" }),
        lanternSpots.length
      );
      const glows = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: "#ffe28a" }),
        lanternSpots.length
      );
      lanternSpots.forEach((l, i) => {
        dummy.position.set(l.x, 1.0, l.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        posts.setMatrixAt(i, dummy.matrix);

        dummy.position.set(l.x, 2.18, l.z);
        dummy.rotation.set(0, Math.PI * 0.25, 0);
        dummy.scale.set(1, 1.15, 1);
        dummy.updateMatrix();
        glows.setMatrixAt(i, dummy.matrix);
      });
      posts.instanceMatrix.needsUpdate = true;
      glows.instanceMatrix.needsUpdate = true;
      posts.name = "v63-lantern-posts";
      glows.name = "v63-lantern-glow";
      root.add(posts, glows);
    }

    // Gentle distant rolling hill ring (1 instanced draw)
    const hillCount = 26;
    const hills = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshLambertMaterial({ color: "#6ec06b" }),
      hillCount
    );
    const hillPalette = [
      new THREE.Color("#7bc46b"),
      new THREE.Color("#6bb36f"),
      new THREE.Color("#88cc7a"),
      new THREE.Color("#7ebfb3")
    ];
    for (let i = 0; i < hillCount; i++) {
      const a = (i / hillCount) * Math.PI * 2;
      const dist = 108 + (i % 3) * 18;
      const sx = 18 + (i % 4) * 5;
      const sy = 9 + ((i * 7) % 5) * 2.8;
      dummy.position.set(Math.cos(a) * dist, -0.5, Math.sin(a) * dist);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(sx, sy, sx * 0.8);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
    }
    hills.instanceMatrix.needsUpdate = true;
    hills.name = "v63-hills";
    root.add(hills);
    // Distant atmospheric silhouette hill band (1 instanced draw, FrontSide)
    const farCount = 12;
    const farHills = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 7),
      new THREE.MeshBasicMaterial({ color: "#9ec4d8", transparent: true, opacity: 0.42, depthWrite: false, side: THREE.FrontSide }),
      farCount
    );
    for (let i = 0; i < farCount; i++) {
      const a = (i / farCount) * Math.PI * 2 + 0.2;
      const r = 112 + (i % 2) * 18;
      dummy.position.set(Math.cos(a) * r, -2, Math.sin(a) * r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(28 + (i % 3) * 8, 12 + (i % 4) * 3.2, 22);
      dummy.updateMatrix();
      farHills.setMatrixAt(i, dummy.matrix);
    }
    farHills.instanceMatrix.needsUpdate = true;
    farHills.name = "v63-far-hills";
    root.add(farHills);
    // Warm-cool daylight contrast + subtle rim pop (0 draw calls / 0 extra shader programs)
    const rimLight = new THREE.DirectionalLight("#bfd9ff", 0.48);
    rimLight.position.set(-24, 18, -28);
    rimLight.name = "v63-rim-light";
    const keyWarm = new THREE.DirectionalLight("#ffe2b5", 0.78);
    keyWarm.position.set(22, 26, 18);
    keyWarm.name = "v63-warm-key";
    root.add(rimLight, keyWarm);

    // Soft drifting multi-puff clouds (3 puffs per cluster, 1 instanced draw)
    const cloudClusters = 14;
    const puffPer = 3;
    const cloudCount = cloudClusters * puffPer;
    const clouds = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92, depthWrite: false, side: THREE.FrontSide }),
      cloudCount
    );
    const cloudMeta = [];
    const puffTop = new THREE.Color("#fffcf6");
    const puffSide = new THREE.Color("#e8f2fc");
    for (let c = 0; c < cloudClusters; c++) {
      const a = (c / cloudClusters) * Math.PI * 2;
      const r = 56 + (c % 3) * 26;
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;
      const by = 22 + (c % 4) * 3.4;
      const baseSx = 5.4 + (c % 3) * 2.0;
      const baseSy = 1.8 + (c % 2) * 0.55;
      const baseSz = 3.6 + (c % 3) * 1.2;
      const speed = 0.32 + (c % 3) * 0.14;
      const puffs = [
        [0, 0.35, 0, 1.0, 1.12, 1.0, puffTop],
        [-baseSx * 0.62, -0.18, 0.35, 0.72, 0.82, 0.84, puffSide],
        [baseSx * 0.58, -0.12, -0.25, 0.68, 0.78, 0.82, puffSide]
      ];
      for (let p = 0; p < puffPer; p++) {
        const idx = c * puffPer + p;
        const [ox, oy, oz, kx, ky, kz, col] = puffs[p];
        const cx = bx + ox;
        const cy = by + oy;
        const cz = bz + oz;
        const sx = baseSx * kx;
        const sy = baseSy * ky;
        const sz = baseSz * kz;
        cloudMeta.push({ x: cx, y: cy, z: cz, sx, sy, sz, speed });
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, a * 0.5, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        clouds.setMatrixAt(idx, dummy.matrix);
        clouds.setColorAt(idx, col);
      }
    }
    if (clouds.instanceColor) clouds.instanceColor.needsUpdate = true;
    clouds.instanceMatrix.needsUpdate = true;
    clouds.name = "v63-clouds";
    clouds.userData.cloudMeta = cloudMeta;
    root.add(clouds);

    // Frostmere ice crystal spires framing upstream gate (1 instanced draw)
    const spireOffsets = [
      [-5.5, -1.5, 3.6], [-4.2, -3.2, 2.5], [5.2, -2.0, 3.4], [4.0, -3.6, 2.2],
      [-6.5, 1.5, 2.4], [6.2, 1.0, 2.6]
    ];
    const iceSpires = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.85, 1.0, 5),
      new THREE.MeshLambertMaterial({ color: "#b7ecff" }),
      spireOffsets.length
    );
    spireOffsets.forEach((sp, i) => {
      dummy.position.set(FROST_GATE.x + sp[0], sp[2] * 0.5, FROST_GATE.z + sp[1]);
      dummy.rotation.set(0.06 * (i % 2 ? 1 : -1), i * 1.1, 0.08 * (i % 3 - 1));
      dummy.scale.set(0.9 + (i % 2) * 0.25, sp[2], 0.9 + (i % 2) * 0.25);
      dummy.updateMatrix();
      iceSpires.setMatrixAt(i, dummy.matrix);
    });
    iceSpires.instanceMatrix.needsUpdate = true;
    iceSpires.name = "v63-ice-spires";
    root.add(iceSpires);

    // Coral Cove warm coral pillars framing downstream basin (1 instanced draw)
    const coralOffsets = [];
    for (let i = 0; i < 6; i++) {
      const a = 0.4 + (i / 6) * (Math.PI * 1.35);
      coralOffsets.push({
        x: BASIN.x + Math.cos(a) * (BASIN.r + 3.6),
        z: BASIN.z + Math.sin(a) * (BASIN.r + 3.6),
        h: 1.4 + (i % 3) * 0.55,
        ci: i % 3
      });
    }
    const corals = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.28, 0.52, 1.0, 6),
      new THREE.MeshLambertMaterial({ color: "#ff85a2" }),
      coralOffsets.length
    );
    const coralPal = [new THREE.Color("#ff8fa3"), new THREE.Color("#ffb38a"), new THREE.Color("#ff6f91")];
    coralOffsets.forEach((c, i) => {
      dummy.position.set(c.x, c.h * 0.5, c.z);
      dummy.rotation.set(0.08, i * 0.9, -0.06);
      dummy.scale.set(1, c.h, 1);
      dummy.updateMatrix();
      corals.setMatrixAt(i, dummy.matrix);
    });
    corals.instanceMatrix.needsUpdate = true;
    corals.name = "v63-coral-pillars";
    root.add(corals);
  }

  let lilyCache = null;
  let signGeo = null;
  function getLilyShared() {
    if (lilyCache) return lilyCache;
    lilyCache = {
      padGeo: new THREE.CircleGeometry(2.3, 16),
      pGeo: new THREE.SphereGeometry(0.42, 8, 6),
      cGeo: new THREE.SphereGeometry(0.22, 8, 6),
      padMat: new THREE.MeshBasicMaterial({ color: "#9ef25a", side: THREE.DoubleSide }),
      petalMat: new THREE.MeshBasicMaterial({ color: "#fffdf8" }),
      blushMat: new THREE.MeshBasicMaterial({ color: "#ff8eb8" }),
      goldMat: new THREE.MeshBasicMaterial({ color: "#ffe08a" })
    };
    return lilyCache;
  }

  function lilyFlower() {
    const sh = getLilyShared();
    const g = new THREE.Group();
    const pad = new THREE.Mesh(sh.padGeo, sh.padMat);
    pad.rotation.x = -Math.PI / 2;
    g.add(pad);
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(sh.pGeo, i % 2 ? sh.blushMat : sh.petalMat);
      const a = i / 6 * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.85, 0.16, Math.sin(a) * 0.85);
      p.scale.set(1.05, 0.32, 1.85);
      p.rotation.y = -a;
      g.add(p);
    }
    const center = new THREE.Mesh(sh.cGeo, sh.goldMat);
    center.scale.y = 0.45;
    center.position.y = 0.08;
    g.add(center);
    return g;
  }

  function buildPickups(root) {
    goods = [];
    const list = [
      ["v54-pickup-0", "lily", "#f4b4d0", -16, -16, -1.5],
      ["v54-pickup-1", "ribbon", "#f7b7d8", 15, 20, 1.45],
      ["v54-pickup-2", "letter", "#d7ecff", 10, 44, -1.45],
      ["v54-lily-1", "lily", "#ffe27a", -34, -42, 1.5],
      ["v54-lily-2", "lily", "#f4b4d0", 16, 28, -1.5],
      ["v54-lily-3", "lily", "#fff6c8", BASIN.x + 3.1, BASIN.z + 0.4, 0]
    ];
    const found = saveBag().finds || {};
    const orbGeo = new THREE.SphereGeometry(0.32, 10, 8);
    list.forEach(([name, kind, color, x, z, side]) => {
      const mesh = kind === "lily"
        ? lilyFlower()
        : new THREE.Mesh(orbGeo, new THREE.MeshLambertMaterial({ color }));
      if (kind !== "lily") mesh.scale.set(1.3, 1.3, 1.3);
      let px, pz;
      if (Math.hypot(x - BASIN.x, z - BASIN.z) < BASIN.r) {
        px = x;
        pz = z;
      } else {
        const hit = nearest(x, z);
        px = hit.s.x + hit.s.nx * side;
        pz = hit.s.z + hit.s.nz * side;
      }
      mesh.position.set(px, kind === "lily" ? 0.72 : 0.55, pz);
      mesh.name = name;
      mesh.userData.kind = kind;
      if (found[name]) mesh.visible = false;
      root.add(mesh);
      goods.push(mesh);
    });
  }

  function buildHazards(root) {
    hazards = [];
    const spots = [[-26, -34, -2.6, "rock"], [19, 18, 2.6, "rock"], [13, 34, -1.25, "log"], [6, 52, 1.15, "log"]];
    const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const rockMat = new THREE.MeshLambertMaterial({ color: "#8c96a2" });
    const logGeo = new THREE.CylinderGeometry(0.22, 0.24, 1.6, 8);
    const logMat = new THREE.MeshLambertMaterial({ color: "#875a35" });
    spots.forEach((p, idx) => {
      const hit = nearest(p[0], p[1]);
      hazards.push({ u: hit.s.u, side: p[2], kind: p[3] });
      const hx = hit.s.x + hit.s.nx * p[2];
      const hz = hit.s.z + hit.s.nz * p[2];
      const m = new THREE.Mesh(p[3] === "log" ? logGeo : rockGeo, p[3] === "log" ? logMat : rockMat);
      m.position.set(hx, p[3] === "log" ? 0.25 : 0.3, hz);
      if (p[3] === "log") {
        m.rotation.z = Math.PI / 2;
        m.rotation.y = Math.atan2(hit.s.tx, hit.s.tz);
      }
      m.name = "v63-hazard-" + idx;
      root.add(m);
    });
  }

  function buildPopPool(root) {
    popPool = [];
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d");
    g.font = "800 40px Trebuchet MS, sans-serif";
    g.fillStyle = "#fff6c2";
    g.textAlign = "center";
    g.fillText("+1", 64, 44);
    popTex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) popTex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 4; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: popTex, transparent: true, depthWrite: false }));
      sprite.name = "v63-pop-" + i;
      sprite.scale.set(1.3, 0.65, 1);
      sprite.visible = false;
      sprite.renderOrder = 6;
      sprite.userData.life = 0;
      root.add(sprite);
      popPool.push(sprite);
    }
  }

  function popScore(item) {
    if (!popPool.length) return;
    let sprite = popPool.find((s) => !s.visible);
    if (!sprite) {
      sprite = popPool.reduce((a, b) => (a.userData.life <= b.userData.life ? a : b));
    }
    sprite.visible = true;
    sprite.userData.life = 0.65;
    sprite.material.opacity = 1;
    sprite.position.set(item.position.x, item.position.y + 1.15, item.position.z);
  }

  function buildRideWorld() {
    const root = new THREE.Group();
    root.name = "v63-swan-world";

    // River corridor ground (clean disc, zero inner-bend self-intersection)
    const corridorGeo = new THREE.CircleGeometry(140, 32);
    corridorGeo.rotateX(-Math.PI / 2);
    const corridor = new THREE.Mesh(
      corridorGeo,
      new THREE.MeshLambertMaterial({ color: "#8fce7a" })
    );
    corridor.position.y = 0.01;
    corridor.name = "v63-corridor";
    root.add(corridor);

    // River banks
    const bank = new THREE.Mesh(
      ribbonGeo(samples, HALF + 1.15, 0.05, 5),
      new THREE.MeshLambertMaterial({ color: "#ffffff", map: makeBankTex(), side: THREE.FrontSide })
    );
    bank.name = "v63-bank";
    root.add(bank);

    // River bed
    const bed = new THREE.Mesh(
      ribbonGeo(samples, HALF * 0.72, 0.12, 5),
      new THREE.MeshLambertMaterial({ color: "#1f6f88", side: THREE.FrontSide })
    );
    bed.name = "v63-bed";
    root.add(bed);

    // River water
    const waterTex = makeWaterTex();
    const waterMat = new THREE.MeshLambertMaterial({
      color: "#ffffff",
      map: waterTex,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    const water = new THREE.Mesh(ribbonGeo(samples, HALF, 0.22, 5), waterMat);
    water.name = "v63-water";
    root.userData.waterMat = waterMat;
    root.add(water);

    // Bridges
    buildBridges(root);

    // Locks (frost + cove)
    const lockGeo = new THREE.BoxGeometry(HALF * 2.1, 0.35, 0.28);
    const lockMat = new THREE.MeshLambertMaterial({ color: "#e2b23a" });
    ["frost", "cove"].forEach((id) => {
      const idx = lockIndex(id);
      if (idx < 0) return;
      const s = samples[idx];
      const bar = new THREE.Mesh(lockGeo, lockMat);
      bar.position.set(s.x, 0.7, s.z);
      bar.rotation.y = Math.atan2(s.tx, s.tz);
      bar.name = "v63-lock-" + id;
      bar.visible = !saveBag()[id];
      root.add(bar);
      const sign = makeSignBoard(id === "frost" ? "Frost Lock\n20 coins" : "Cove Lock\n20 coins");
      sign.position.set(s.x + s.nx * (HALF + 1.4), 1.5, s.z + s.nz * (HALF + 1.4));
      sign.name = "v63-lock-sign-" + id;
      root.add(sign);
    });

    // River end destinations (Frostmere ice disc + Coral Cove basin)
    const frostDisc = new THREE.Mesh(new THREE.CircleGeometry(8, 20), new THREE.MeshLambertMaterial({ color: "#d7e7f2" }));
    frostDisc.rotation.x = -Math.PI / 2;
    frostDisc.position.set(FROST_GATE.x, 0.22, FROST_GATE.z);
    frostDisc.name = "v63-frostmere";
    root.add(frostDisc);
    const frostSign = makeSignBoard("Aurora Gate\nFrostmere");
    frostSign.position.set(-32, 1.5, -42);
    frostSign.name = "v63-frost-sign";
    root.add(frostSign);

    {
      const parts = [
        [new THREE.RingGeometry(BASIN.r + 0.35, 12.2, 32), "#e4c07a", 0.16],
        [new THREE.CircleGeometry(9.2, 32), "#8ee0d4", 0.20],
        [new THREE.CircleGeometry(BASIN.r, 32), "#3cb8c8", 0.24]
      ];
      const cCol = new THREE.Color();
      const nonIdx = parts.map(([rawG, hex, py]) => {
        rawG.rotateX(-Math.PI / 2);
        rawG.translate(BASIN.x, py, BASIN.z);
        const g = rawG.index ? rawG.toNonIndexed() : rawG.clone();
        rawG.dispose();
        cCol.set(hex);
        const cnt = g.attributes.position.count;
        const col = new Float32Array(cnt * 3);
        for (let i = 0; i < cnt; i++) { col[i * 3] = cCol.r; col[i * 3 + 1] = cCol.g; col[i * 3 + 2] = cCol.b; }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
        return g;
      });
      let tot = 0; nonIdx.forEach((g) => { tot += g.attributes.position.count; });
      const pos = new Float32Array(tot * 3), col = new Float32Array(tot * 3);
      let off = 0;
      nonIdx.forEach((g) => {
        pos.set(g.attributes.position.array, off * 3);
        col.set(g.attributes.color.array, off * 3);
        off += g.attributes.position.count;
        g.dispose();
      });
      const coveGeo = new THREE.BufferGeometry();
      coveGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      coveGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const coveMesh = new THREE.Mesh(coveGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      coveMesh.name = "v63-basin";
      root.add(coveMesh);
    }

    const palmDummy = new THREE.Object3D();
    const palms = [[BASIN.x + 11, BASIN.z + 1.2], [BASIN.x - 11, BASIN.z + 2.4], [BASIN.x + 8.5, BASIN.z + 7]];
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7), new THREE.MeshLambertMaterial({ color: "#8a5a32" }), palms.length);
    const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshLambertMaterial({ color: "#2f8a45" }), palms.length);
    palms.forEach((p, i) => {
      palmDummy.position.set(p[0], 1.2, p[1]);
      palmDummy.rotation.set(0.1, i, 0);
      palmDummy.scale.set(1, 1, 1);
      palmDummy.updateMatrix();
      trunks.setMatrixAt(i, palmDummy.matrix);
      palmDummy.position.set(p[0], 2.5, p[1]);
      palmDummy.scale.set(1.3, 0.7, 1.3);
      palmDummy.updateMatrix();
      crowns.setMatrixAt(i, palmDummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    trunks.name = "v63-palms";
    crowns.name = "v63-palm-tops";
    root.add(trunks, crowns);

    const coveSign = makeSignBoard("Coral Cove\nCircle the basin");
    coveSign.position.set(BASIN.x + 8.4, 1.6, BASIN.z + 1.2);
    coveSign.name = "v63-cove-sign";
    root.add(coveSign);

    const dockPier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.75), new THREE.MeshLambertMaterial({ color: "#d6b88e" }));
    dockPier.position.set(COVE_DOCK.x, 0.22, COVE_DOCK.z);
    dockPier.name = "v63-cove-dock";
    root.add(dockPier);

    // Castle skyline backdrop (single merged mesh <= 3k tris)
    buildCastleSkyline(root);

    // Instanced bank trees and rocks
    buildBanksDressing(root);

    // Pickups & hazards & pooled sprites
    buildPickups(root);
    buildHazards(root);
    buildPopPool(root);

    // Ride swan boat
    rideSwan = PE.v54 && PE.v54.makeSwan ? PE.v54.makeSwan() : new THREE.Group();
    rideSwan.name = "v63-ride-swan";
    savedRideMeshState = [];
    rideSwan.traverse((o) => {
      if (o.isMesh) {
        savedRideMeshState.push({
          obj: o,
          renderOrder: o.renderOrder,
          frustumCulled: o.frustumCulled,
          visible: o.visible,
          side: o.material ? o.material.side : undefined,
          depthWrite: o.material ? o.material.depthWrite : undefined
        });
        o.renderOrder = 8;
        o.frustumCulled = false;
      }
    });
    root.add(rideSwan);

    // Bow wake
    const pts = [];
    function quad(x0, y0, x1, y1, x2, y2, x3, y3) {
      pts.push(x0, y0, 0, x1, y1, 0, x2, y2, 0, x0, y0, 0, x2, y2, 0, x3, y3, 0);
    }
    quad(0, 0.2, -0.2, -0.15, -0.95, -1.55, -0.52, -1.28);
    quad(0, 0.2, 0.52, -1.28, 0.95, -1.55, 0.2, -0.15);
    const wakeGeo = new THREE.BufferGeometry();
    wakeGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    wakeGeo.computeVertexNormals();
    const bowWake = new THREE.Mesh(
      wakeGeo,
      new THREE.MeshBasicMaterial({ color: "#f7fbff", transparent: true, opacity: 0.78, depthWrite: false, side: THREE.FrontSide })
    );
    bowWake.name = "v63-bow-wake";
    bowWake.rotation.x = -Math.PI / 2;
    bowWake.renderOrder = 4;
    root.add(bowWake);

    // Foam trail
    const foamCanvas = document.createElement("canvas");
    foamCanvas.width = foamCanvas.height = 64;
    const fg = foamCanvas.getContext("2d");
    const grd = fg.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(0.42, "rgba(244,250,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    fg.fillStyle = grd;
    fg.fillRect(0, 0, 64, 64);
    const foamTex = new THREE.CanvasTexture(foamCanvas);
    if (THREE.SRGBColorSpace) foamTex.colorSpace = THREE.SRGBColorSpace;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailN * 3), 3));
    const foamTrail = new THREE.Points(
      trailGeo,
      new THREE.PointsMaterial({ map: foamTex, color: "#ffffff", size: 1.45, transparent: true, depthWrite: false, sizeAttenuation: true, alphaTest: 0.05 })
    );
    foamTrail.name = "v63-foam-trail";
    foamTrail.renderOrder = 12;
    foamTrail.frustumCulled = false;
    root.add(foamTrail);

    // Guide ring for next lily
    const guide = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.07, 6, 16),
      new THREE.MeshBasicMaterial({ color: "#ffe08a", transparent: true, opacity: 0.92, depthWrite: false })
    );
    guide.name = "v63-guide";
    guide.rotation.x = Math.PI / 2;
    guide.renderOrder = 5;
    root.add(guide);

    // Expanding concentric wake ripple rings (1 shared geo/mat -> animated in updateWake)
    const wakeRingGeo = new THREE.RingGeometry(0.85, 1.08, 20);
    wakeRingGeo.rotateX(-Math.PI / 2);
    const wakeRings = [];
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: "#f4fcff",
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.FrontSide
      });
      const rMesh = new THREE.Mesh(wakeRingGeo, rm);
      rMesh.name = "v63-wake-ring-" + i;
      rMesh.renderOrder = 4;
      rMesh.visible = false;
      root.add(rMesh);
      wakeRings.push(rMesh);
    }
    root.userData.wakeRings = wakeRings;
    root.userData.foamTex = foamTex;

    // Gentle sunlight sparkles along the river (reuses foamTex -> 0 new textures)
    const sparkCount = 48;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkBaseY = new Float32Array(sparkCount);
    for (let i = 0; i < sparkCount; i++) {
      const si = Math.min(samples.length - 1, Math.floor((i / sparkCount) * samples.length));
      const s = samples[si];
      const lat = (((i * 37) % 100) / 100 - 0.5) * (HALF * 1.65);
      sparkPos[i * 3] = s.x + s.nx * lat;
      sparkBaseY[i] = 0.28 + (i % 3) * 0.08;
      sparkPos[i * 3 + 1] = sparkBaseY[i];
      sparkPos[i * 3 + 2] = s.z + s.nz * lat;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparkles = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        map: foamTex,
        color: "#fffbe0",
        size: 0.72,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true,
        alphaTest: 0.08
      })
    );
    sparkles.name = "v63-water-sparkles";
    sparkles.renderOrder = 6;
    sparkles.frustumCulled = false;
    sparkles.userData.baseY = sparkBaseY;
    root.add(sparkles);

    // Collect camera clearance colliders and disable pointer raycasting on ride world props
    const colliderNames = new Set([
      "v63-bridge-garden",
      "v63-bridge-abut",
      "v63-castle-skyline",
      "v63-bank-trunks",
      "v63-bank-crowns",
      "v63-bank-rocks",
      "v63-lock-frost",
      "v63-lock-cove",
      "v63-lock-sign-frost",
      "v63-lock-sign-cove",
      "v63-frost-sign",
      "v63-cove-sign"
    ]);
    camColliders = [];
    root.traverse((o) => {
      if ((o.isMesh || o.isInstancedMesh) && colliderNames.has(o.name)) {
        o.userData.v63Ray = o.raycast;
        camColliders.push(o);
      }
      if (o.raycast) o.raycast = function () {};
    });
    return root;
  }

  function swell(x, z, t) {
    return PE.v54 && PE.v54.swell ? PE.v54.swell(x, z, t) : Math.sin(x * 0.23 + t * 1.15) * 0.04;
  }

  function swellLean(x, z, t) {
    return PE.v54 && PE.v54.swellLean ? PE.v54.swellLean(x, z, t) : { roll: 0, pitch: 0 };
  }

  function poseOf(u, side) {
    const s = sampleAt(u);
    const nlen = Math.hypot(s.nx, s.nz) || 1;
    return {
      x: s.x + s.nx / nlen * side,
      z: s.z + s.nz / nlen * side,
      yaw: Math.atan2(s.tx, s.tz),
      i: s.i,
      u
    };
  }

  function boatPose() {
    if (!river) return poseOf(0.1, 0);
    if (river.basin) return { x: river.x, z: river.z, yaw: river.yaw || 0, u: 1 };
    const pose = poseOf(river.u, river.side || 0);
    pose.yaw = river.yaw || pose.yaw;
    return pose;
  }

  function applyPose(pose) {
    if (!PE.princess || !pose) return;
    const t = performance.now() / 1000;
    const h = swell(pose.x, pose.z, t);
    const lean = swellLean(pose.x, pose.z, t);
    PE.princess.position.set(pose.x, 1.02 + h, pose.z);
    PE.princess.rotation.y = pose.yaw;
    if (rideSwan) {
      rideSwan.visible = true;
      const bob = Math.sin(t * 1.7) * 0.04;
      const sway = Math.sin(t * 1.15) * 0.05;
      rideSwan.position.set(pose.x, 0.22 + h + bob, pose.z);
      rideSwan.rotation.set(lean.pitch * 0.65, pose.yaw + sway, -lean.roll * 0.85);
    }
  }

  function axes() {
    if (PE.v54 && PE.v54.axes) {
      const a = PE.v54.axes();
      if (a.fwd || a.side) return a;
    }
    let fwd = 0, side = 0;
    if (keys.KeyW || keys.ArrowUp) fwd += 1;
    if (keys.KeyZ || keys.ArrowDown) fwd -= 1;
    if (keys.KeyA || keys.ArrowLeft) side -= 1;
    if (keys.KeyS || keys.ArrowRight) side += 1;
    return { fwd: Math.max(-1, Math.min(1, fwd)), side: Math.max(-1, Math.min(1, side)) };
  }

  function ease(current, target, dt) {
    const cap = 28 * dt;
    const d = target - current;
    if (Math.abs(d) <= cap) return target;
    return current + Math.sign(d) * cap;
  }

  function soundOff() {
    const state = PE.state && PE.state();
    if (state && state.sound === false) return true;
    const btn = document.getElementById("sound");
    if (btn && /off/i.test(btn.textContent || "")) return true;
    if (PE.learn && PE.learn.quiet && PE.learn.quiet()) return true;
    return false;
  }

  function ping(freq) {
    if (soundOff()) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      const ctx = audioCtx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const now = ctx.currentTime;
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.16);
    } catch (err) { /* no audio */ }
  }

  function windowOpen() {
    if (PE.learn && PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) return false;
    const layer = document.getElementById("learn-layer");
    if (layer && layer.classList.contains("show")) return false;
    return true;
  }

  function holdUntilWindow(fn) {
    if (windowOpen()) fn();
    else pending.push(fn);
  }

  function flushHeld() {
    if (!windowOpen() || !pending.length) return;
    pending.shift()();
  }

  function blockedU(u, dir) {
    const v = saveBag();
    for (const id of ["frost", "cove"]) {
      if (v[id]) continue;
      const idx = lockIndex(id);
      if (idx < 0) continue;
      const lu = samples[idx].u;
      if (dir > 0 && river.u <= lu && u > lu) return lu;
      if (dir < 0 && river.u >= lu && u < lu) return lu;
    }
    return null;
  }

  function holdLock(stop) {
    if (river.held) return;
    river.held = true;
    holdUntilWindow(() => ping(220));
    const frostIdx = lockIndex("frost");
    const coveIdx = lockIndex("cove");
    const frostU = frostIdx >= 0 ? samples[frostIdx].u : 0.25;
    const coveU = coveIdx >= 0 ? samples[coveIdx].u : 0.75;
    const id = Math.abs(frostU - stop) <= Math.abs(coveU - stop) ? "frost" : "cove";
    if (coins() < 20) note(id === "frost" ? "Frost Lock is 20 coins (60 coins total by boat: 20 lock + 40 gate; 40 coins on foot at Aurora Gate)." : "The lock is 20 coins.");
    else if (PE.learn && PE.learn.lock && !(PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open())) PE.learn.lock.open(id);
  }

  function scoop(pose) {
    if (!pose) return;
    goods.forEach((item) => {
      if (item.userData.pop) return;
      const v0 = saveBag();
      if (v0.finds && v0.finds[item.name]) return;
      if (Math.hypot(item.position.x - pose.x, item.position.z - pose.z) < 1.45) {
        item.userData.pop = 0.28;
        popScore(item);
        holdUntilWindow(() => ping(item.userData.kind === "lily" ? 640 : 480));
        const v = saveBag();
        if (!v.finds || typeof v.finds !== "object") v.finds = {};
        if (!v.finds[item.name]) {
          v.finds[item.name] = item.userData.kind || "find";
          v.found = (v.found || 0) + 1;
          const lilies = goods.filter((g) => g.userData.kind === "lily");
          if (lilies.length && lilies.every((g) => v.finds[g.name])) {
            v.finds.line = 1;
            holdUntilWindow(() => note("A lily line in the Kingdom Passport."));
          }
          if (PE.save) PE.save();
        }
      }
    });
  }

  function steerRibbon(a, dt) {
    river.yawOff = Math.max(-1.05, Math.min(1.05, (river.yawOff || 0) + a.side * 1.35 * dt));
    river.cruise = ease(river.cruise || 0, a.fwd * CRUISE, dt);
    const along = sampleAt(river.u);
    let u = river.u + Math.cos(river.yawOff) * (river.cruise * dt) / totalDist;
    const stop = blockedU(u, river.cruise >= 0 ? 1 : -1);
    if (stop != null) {
      u = stop;
      river.cruise = 0;
      holdLock(stop);
    } else {
      river.held = false;
    }
    let side = river.side || 0;
    side += Math.sin(river.yawOff) * river.cruise * dt * 0.55;
    let bumped = false;
    hazards.forEach((h) => {
      if (Math.abs(h.u - u) < 0.012 && Math.abs(h.side - side) < 0.85) {
        side += h.side >= 0 ? -0.5 : 0.5;
        u = river.u - Math.sign(river.cruise || 1) * 0.006;
        river.cruise *= 0.15;
        bumped = true;
      }
    });
    if (bumped && !edges.bump) holdUntilWindow(() => ping(170));
    edges.bump = bumped;
    side = Math.max(-2.1, Math.min(2.1, side));
    if (Math.abs(side) > 2.02) river.yawOff *= 0.4;
    if (u > 0.992 && river.cruise > 0.8 && saveBag().cove) {
      const mouth = samples[samples.length - 1];
      river.basin = true;
      river.x = mouth.x;
      river.z = Math.min(BASIN.z, mouth.z + 1.2);
      river.yaw = Math.atan2(mouth.tx, mouth.tz);
      river.u = 1;
      river.side = 0;
      return;
    }
    river.u = Math.max(0, Math.min(1, u));
    river.side = side;
    river.yaw = Math.atan2(along.tx, along.tz) + river.yawOff;
  }

  function steerBasin(a, dt) {
    river.yaw = (river.yaw || 0) + a.side * 1.55 * dt;
    river.cruise = ease(river.cruise || 0, a.fwd * CRUISE, dt);
    river.x += Math.sin(river.yaw) * river.cruise * dt;
    river.z += Math.cos(river.yaw) * river.cruise * dt;
    const dx = river.x - BASIN.x;
    const dz = river.z - BASIN.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    if (dist > BASIN.r) {
      river.x = BASIN.x + (dx / dist) * BASIN.r;
      river.z = BASIN.z + (dz / dist) * BASIN.r;
      river.cruise *= 0.9;
    }
    const mouth = samples[samples.length - 1];
    if (Math.hypot(river.x - mouth.x, river.z - mouth.z) < 2.5 && river.cruise < -0.7) {
      river.basin = false;
      river.u = mouth.u;
      river.side = 0;
      river.yawOff = 0;
      river.cruise = -2;
    }
  }

  function steer(dt) {
    if (!isActive || !river) return;
    if (PE.learn && PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) return;
    lastSteer = performance.now();
    const a = axes();
    if (river.basin) steerBasin(a, dt);
    else steerRibbon(a, dt);
    const pose = boatPose();
    applyPose(pose);
    scoop(pose);
    checkRiverEnd(pose);
  }

  function canAffordKingdomGate(which) {
    const mod = which === "frostmere" ? PE.v55 : PE.v56;
    const price = mod && mod.price ? mod.price() : 40;
    const unlocked = mod && mod.unlocked ? !!mod.unlocked() : false;
    return unlocked || coins() >= price;
  }

  function clampRiverEndPoor(which) {
    if (!river) return;
    river.cruise = 0;
    if (which === "frostmere") {
      river.u = Math.max(0.03, river.u || 0.03);
      note("Unlock Frostmere: 60 coins total by boat, or 40 on foot (20 lock + 40 gate). Not enough coins.");
    } else {
      if (river.basin) {
        const dx = river.x - COVE_DOCK.x;
        const dz = river.z - COVE_DOCK.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 5.65) {
          river.x = COVE_DOCK.x + (dx / d) * 5.75;
          river.z = COVE_DOCK.z + (dz / d) * 5.75;
          const bdx = river.x - BASIN.x;
          const bdz = river.z - BASIN.z;
          const bd = Math.hypot(bdx, bdz) || 1;
          if (bd > BASIN.r) {
            river.x = BASIN.x + (bdx / bd) * BASIN.r;
            river.z = BASIN.z + (bdz / bd) * BASIN.r;
          }
        }
      }
      note("Unlock Coral Cove: 40 coins. Not enough coins.");
    }
    applyPose(boatPose());
  }

  function leaveToKingdom(which) {
    if (!isActive) return;
    const bag = saveBag();
    if (which === "frostmere" && !bag.frost) return;
    if (which === "cove" && !bag.cove) return;
    if (!canAffordKingdomGate(which)) {
      clampRiverEndPoor(which);
      return;
    }
    // Dispose the ride, keep home freed, and let the kingdom's own leave() restore home
    if (rideWorld) {
      disposeWakeParticles(rideWorld);
      disposeObjectGpu(rideWorld);
      if (rideWorld.parent) rideWorld.parent.remove(rideWorld);
    }
    lastVisualMs = 0;
    if (PE.camera && PE.camera.userData) {
      PE.camera.userData.v63camLift = 0;
      PE.camera.userData.v63lat = null;
      PE.camera.userData.v54lag = null;
      PE.camera.userData.v54yaw = null;
    }
    rideWorld = null;
    rideSwan = null;
    camColliders = [];
    goods = [];
    hazards = [];
    popPool = [];
    if (popTex && popTex.dispose) popTex.dispose();
    popTex = null;
    lilyCache = null;
    signGeo = null;
    trailPts = [];
    river = null;
    isActive = false;
    homeParkedForKingdom = true;
    kingdomHandoff = { target: which === "frostmere" ? "frostmere" : "cove", entered: false, startedAt: performance.now() };
    note("");
    if (savedPrincessScale != null && PE.princess) {
      PE.princess.scale.setScalar(savedPrincessScale);
      savedPrincessScale = null;
    }
    if (PE.renderer && PE.renderer.shadowMap && prevShadow != null) {
      PE.renderer.shadowMap.enabled = prevShadow;
      prevShadow = null;
    }
    if (PE.renderer && PE.camera) {
      const raw = PE.renderer._v54raw || PE.renderer.render.bind(PE.renderer);
      const wide = new THREE.PerspectiveCamera(85, 1.4, 0.5, 450);
      wide.position.set(0, 65, 95);
      wide.lookAt(0, 0, 0);
      raw(PE.scene, wide);
    }
    let ok = false;
    if (which === "frostmere" && PE.v55 && PE.v55.enter) ok = PE.v55.enter(true);
    else if (which === "cove" && PE.v56 && PE.v56.enter) ok = PE.v56.enter(true);
    if (ok === false) {
      kingdomHandoff = null;
      restoreHome();
      const d = dock();
      if (PE.princess) PE.princess.position.set(d.x, 0.1, d.z);
      restoreAtmosphere();
      syncHomeAfterReturn();
    }
  }

  function checkRiverEnd(pose) {
    if (!isActive || !pose) return;
    if (saveBag().frost && Math.hypot(pose.x - FROST_GATE.x, pose.z - FROST_GATE.z) < 5.8) {
      if (!canAffordKingdomGate("frostmere")) clampRiverEndPoor("frostmere");
      else leaveToKingdom("frostmere");
      return;
    }
    if (saveBag().cove && river && river.basin && Math.hypot(pose.x - COVE_DOCK.x, pose.z - COVE_DOCK.z) < 5.5) {
      if (!canAffordKingdomGate("cove")) clampRiverEndPoor("cove");
      else leaveToKingdom("cove");
    }
  }

  function isCamClear(cx, cy, cz, pose, tx, tz, look) {
    if (!camColliders.length) return true;
    _vAim.set(pose.x, 1.25, pose.z);
    _vCand.set(cx, cy, cz);
    _vDir.copy(_vCand).sub(_vAim);
    const dist = _vDir.length();
    if (dist < 0.2) return false;
    _vDir.divideScalar(dist);
    _vNegDir.copy(_vDir).negate();
    const noop = function () {};
    for (let i = 0; i < camColliders.length; i++) {
      const m = camColliders[i];
      if (m.userData.v63Ray) m.raycast = m.userData.v63Ray;
    }
    let blocked = false;
    try {
      camRay.near = 0.05;
      camRay.far = dist + 0.55;
      camRay.set(_vAim, _vDir);
      _rayHits.length = 0;
      if (camRay.intersectObjects(camColliders, false, _rayHits).length) {
        blocked = true;
      } else {
        camRay.set(_vCand, _vNegDir);
        _rayHits.length = 0;
        if (camRay.intersectObjects(camColliders, false, _rayHits).length) {
          blocked = true;
        } else {
          // Never sit under a bridge deck
          camRay.far = 8.3;
          _vDownStart.set(cx, cy + 8, cz);
          camRay.set(_vDownStart, _vDownDir);
          _rayHits.length = 0;
          camRay.intersectObjects(camColliders, false, _rayHits);
          for (let j = 0; j < _rayHits.length; j++) {
            const nm = _rayHits[j].object.name;
            if (nm === "v63-bridge-garden" || nm === "v63-bridge-abut") {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            // Lateral / fore-aft clearance margin
            camRay.far = 0.75;
            _vClearDirs[0].set(tx, 0, tz);
            _vClearDirs[1].set(-tx, 0, -tz);
            _vClearDirs[2].set(-tz, 0, tx);
            _vClearDirs[3].set(tz, 0, -tx);
            for (let j = 0; j < 4; j++) {
              camRay.set(_vCand, _vClearDirs[j]);
              _rayHits.length = 0;
              if (camRay.intersectObjects(camColliders, false, _rayHits).length) {
                blocked = true;
                break;
              }
            }
          }
          if (!blocked && look) {
            // P1: Down-forward near-lens check (~15 deg down, 3 m long)
            camRay.far = 3.0;
            _vDownFwd.set(look.x - cx, look.y - cy, look.z - cz).normalize();
            _vDownFwd.y -= 0.27;
            _vDownFwd.normalize();
            camRay.set(_vCand, _vDownFwd);
            _rayHits.length = 0;
            if (camRay.intersectObjects(camColliders, false, _rayHits).length) {
              blocked = true;
            }
          }
        }
      }
    } finally {
      for (let i = 0; i < camColliders.length; i++) camColliders[i].raycast = noop;
    }
    return !blocked;
  }

  function isCamFramed(cx, cy, cz, look, pose) {
    if (!PE.camera || !pose) return true;
    _savedCamPos.copy(PE.camera.position);
    _savedCamQuat.copy(PE.camera.quaternion);
    PE.camera.position.set(cx, cy, cz);
    THREE.Object3D.prototype.lookAt.call(PE.camera, look.x, look.y, look.z);
    PE.camera.updateMatrixWorld(true);
    PE.camera.matrixWorldInverse.copy(PE.camera.matrixWorld).invert();
    const baseY = PE.princess ? PE.princess.position.y : 0.45;
    _vProjCrown.set(pose.x, baseY + 1.85, pose.z).project(PE.camera);
    _vProjFeet.set(pose.x, baseY + 0.35, pose.z).project(PE.camera);
    _vProjHull.set(pose.x, 0.15, pose.z).project(PE.camera);
    PE.camera.position.copy(_savedCamPos);
    PE.camera.quaternion.copy(_savedCamQuat);
    PE.camera.updateMatrixWorld(true);
    if (_vProjCrown.z < -1 || _vProjCrown.z > 1 || _vProjHull.z < -1 || _vProjHull.z > 1) return false;
    if (_vProjCrown.y > 0.85 || _vProjCrown.y < -0.85) return false;
    if (_vProjHull.y > 0.85 || _vProjHull.y < -0.85) return false;
    const pHeight = Math.abs(_vProjCrown.y - _vProjFeet.y) * 0.5;
    return pHeight <= 0.45;
  }

  function updateChaseCamera(pose, speed, dt) {
    if (!PE.camera || !pose) return;
    const step = dt || 0.016;
    const t = Math.max(0, Math.min(1, Math.abs(speed) / CRUISE));
    const back = 10.2;
    const lift = 2.25;
    const ahead = 6.5;
    const floorY = CAM_MIN_FLOOR;
    const cam = PE.camera.userData;
    if (cam.v54yaw == null) cam.v54yaw = pose.yaw;
    if (!Number.isFinite(cam.v63camLift)) cam.v63camLift = 0;
    let dy = pose.yaw - cam.v54yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    cam.v54yaw += dy * (1 - Math.exp(-2.4 * step));
    const tx = Math.sin(cam.v54yaw);
    const tz = Math.cos(cam.v54yaw);
    const side = 2.0;
    const want = { x: pose.x - tx * back - tz * side, y: lift, z: pose.z - tz * back + tx * side };
    const look = { x: pose.x + tx * ahead, y: 1.45, z: pose.z + tz * ahead };
    if (!cam.v54lag) cam.v54lag = { x: want.x, y: want.y, z: want.z };
    const k = 1 - Math.exp(-4.2 * step);
    cam.v54lag.x += (want.x - cam.v54lag.x) * k;
    cam.v54lag.y += (want.y - cam.v54lag.y) * k;
    cam.v54lag.z += (want.z - cam.v54lag.z) * k;
    const baseX = cam.v54lag.x;
    const baseY = Math.max(floorY, cam.v54lag.y);
    const baseZ = cam.v54lag.z;
    const defaultClear = isCamClear(baseX, baseY, baseZ, pose, tx, tz, look) && isCamFramed(baseX, baseY, baseZ, look, pose);
    let cx = baseX;
    let cy = baseY;
    let cz = baseZ;
    if (defaultClear) {
      // Only decay pinned bridge/archway lift once the un-lifted default view is clear,
      // preventing boundary oscillation (drop on a marginally-clear frame, snap back up next).
      const kl = 1 - Math.exp(-CAM_LIFT_LAMBDA * step);
      const decayedLift = cam.v63camLift * (1 - kl);
      cam.v63camLift = decayedLift < 0.005 ? 0 : decayedLift;
      cy = Math.max(floorY, cam.v54lag.y + cam.v63camLift);
    } else {
      const cands = [
        [10.2, 3.2, 1.0],
        [9.0, 4.0, 0.5],
        [8.0, 4.8, 0],
        [8.0, 3.2, 2.2],
        [8.0, 3.2, -2.2],
        [7.2, 4.2, 1.8],
        [7.2, 4.2, -1.8],
        [8.8, 2.35, 0.5],
        [7.4, 2.4, 0.2],
        [6.2, 2.45, 0],
        [5.0, 2.5, 0],
        [4.0, 2.35, 0],
        [6.0, 3.2, 0],
        [3.2, 2.2, 0]
      ];
      let firstClear = null;
      let picked = null;
      for (let i = 0; i < cands.length; i++) {
        const b = cands[i][0];
        const yOff = cands[i][1];
        const sMul = cands[i][2];
        const nx = pose.x - tx * b - tz * (side * sMul);
        const ny = Math.max(floorY, yOff);
        const nz = pose.z - tz * b + tx * (side * sMul);
        if (isCamClear(nx, ny, nz, pose, tx, tz, look)) {
          if (!firstClear) firstClear = [nx, ny, nz];
          if (isCamFramed(nx, ny, nz, look, pose)) {
            picked = [nx, ny, nz];
            break;
          }
        }
      }
      const chosen = picked || firstClear;
      if (chosen) {
        // Store the lift of the fallback actually rendered this frame (not the peak of earlier
        // frames), so when the default view clears, lag.y + v63camLift resumes from this height.
        const renderedY = Math.max(floorY, chosen[1]);
        cam.v63camLift = Math.max(0, renderedY - cam.v54lag.y);
        cx = chosen[0];
        cy = Math.max(floorY, chosen[1]);
        cz = chosen[2];
      }
    }
    // Smooth lateral camera jumps around bridge piers without altering vertical v63camLift steadiness.
    if (!cam.v63lat) cam.v63lat = { x: cx, z: cz };
    const kLat = 1 - Math.exp(-6.5 * step);
    cam.v63lat.x += (cx - cam.v63lat.x) * kLat;
    cam.v63lat.z += (cz - cam.v63lat.z) * kLat;
    cx = cam.v63lat.x;
    cz = cam.v63lat.z;
    PE.camera.position.set(cx, cy, cz);
    THREE.Object3D.prototype.lookAt.call(PE.camera, look.x, look.y, look.z);
    if (!cam.v54fov) cam.v54fov = PE.camera.fov;
    const fov = cam.v54fov + t * 6;
    if (Math.abs(PE.camera.fov - fov) > 0.25) {
      PE.camera.fov = fov;
      PE.camera.updateProjectionMatrix();
    }
    cam.v54chase = 1;
  }

  function updateWake(pose) {
    if (!rideWorld) return;
    const bow = rideWorld.getObjectByName("v63-bow-wake");
    const trail = rideWorld.getObjectByName("v63-foam-trail");
    if (!bow || !trail) return;
    if (!pose) {
      bow.visible = false;
      trail.visible = false;
      trailPts.length = 0;
      return;
    }
    const tx = Math.sin(pose.yaw);
    const tz = Math.cos(pose.yaw);
    bow.visible = true;
    bow.position.set(pose.x + tx * 1.35, 0.26, pose.z + tz * 1.35);
    bow.rotation.y = pose.yaw;
    const stern = { x: pose.x - tx * 2.35, z: pose.z - tz * 2.35 };
    const last = trailPts[0];
    if (!last || Math.hypot(stern.x - last.x, stern.z - last.z) > 0.28) {
      trailPts.unshift(stern);
      if (trailPts.length > trailN) trailPts.pop();
    }
    while (trailPts.length < trailN) {
      const i = trailPts.length;
      trailPts.push({ x: stern.x - tx * (0.45 + i * 0.42), z: stern.z - tz * (0.45 + i * 0.42) });
    }
    const pos = trail.geometry.attributes.position;
    for (let i = 0; i < trailN; i++) {
      const p = trailPts[i];
      const side = (i % 2 ? 1 : -1) * (0.18 + (i % 3) * 0.08);
      pos.setXYZ(i, p.x - tz * side, 0.38, p.z + tx * side);
    }
    pos.needsUpdate = true;
    trail.geometry.computeBoundingSphere();
    trail.visible = trailPts.length > 1;

    // Animated expanding wake ripple rings behind the swan (speed-scaled shimmer)
    const wakeRings = rideWorld.userData.wakeRings;
    if (wakeRings && wakeRings.length) {
      const now = performance.now() / 1000;
      const spd = Math.min(1, Math.max(0.25, Math.abs(river ? river.cruise || 0 : 0) / CRUISE));
      const rate = 0.35 + spd * 0.35;
      const peakOp = 0.24 + spd * 0.34;
      for (let i = 0; i < wakeRings.length; i++) {
        const ring = wakeRings[i];
        const phase = (now * rate + i / wakeRings.length) % 1;
        ring.visible = true;
        const back = 1.65 + phase * (2.6 + spd * 0.8);
        ring.position.set(pose.x - tx * back, 0.27, pose.z - tz * back);
        const sc = 0.75 + phase * (1.85 + spd * 0.45);
        ring.scale.set(sc, 1, sc);
        ring.material.opacity = (1 - phase) * peakOp;
      }
    }
  }

  function updateActiveVisuals() {
    if (!isActive || !rideWorld) return;
    const t = performance.now() / 1000;
    const mat = rideWorld.userData.waterMat;
    if (mat && mat.map) {
      mat.map.offset.y = (t / 1.6) % 1;
      mat.map.offset.x = Math.sin(t * 0.55) * 0.045;
    }

    const pose = boatPose();
    applyPose(pose);
    const nowMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const rawDt = lastVisualMs > 0 ? (nowMs - lastVisualMs) / 1000 : 0.016;
    lastVisualMs = nowMs;
    const camDt = Math.max(0.001, Math.min(0.1, Number.isFinite(rawDt) ? rawDt : 0.016));
    updateChaseCamera(pose, Math.abs(river ? river.cruise || 0 : 0), camDt);
    updateWake(pose);

    // Update pooled "+1" sprites
    for (let i = 0; i < popPool.length; i++) {
      const sp = popPool[i];
      if (!sp.visible) continue;
      sp.userData.life -= 0.016;
      sp.position.y += 0.02;
      sp.material.opacity = Math.max(0, sp.userData.life / 0.65);
      if (sp.userData.life <= 0) sp.visible = false;
    }

    // Update pickups & guide ring
    const finds = saveBag().finds || {};
    let bestLily = null;
    let bestD = 1e9;
    goods.forEach((item) => {
      if (finds[item.name]) {
        if (item.userData.pop && item.userData.pop > 0) {
          item.userData.pop -= 0.016;
          item.scale.setScalar(1 + Math.max(0, item.userData.pop) * 1.4);
          item.position.y += 0.03;
          item.visible = item.userData.pop > 0;
        } else {
          item.visible = false;
        }
        return;
      }
      item.visible = true;
      item.rotation.y += item.userData.kind === "lily" ? 0.04 : 0.02;
      item.position.y = swell(item.position.x, item.position.z, t) + (item.userData.kind === "lily" ? 0.95 : 0.55);
      if (item.userData.kind === "lily") {
        const d = Math.hypot(item.position.x - pose.x, item.position.z - pose.z);
        if (d < bestD) { bestD = d; bestLily = item; }
      }
    });

    const guide = rideWorld.getObjectByName("v63-guide");
    if (guide) {
      if (bestLily && bestD >= 1.6) {
        guide.visible = true;
        guide.position.set(bestLily.position.x, 1.25 + Math.sin(t * 3) * 0.08, bestLily.position.z);
      } else {
        guide.visible = false;
      }
    }

    ["frost", "cove"].forEach((id) => {
      const bar = rideWorld.getObjectByName("v63-lock-" + id);
      if (bar) bar.visible = !saveBag()[id];
    });

    // Gentle golden sunlit sparkle shimmer (no allocations)
    const sparkles = rideWorld.getObjectByName("v63-water-sparkles");
    if (sparkles && sparkles.material) {
      sparkles.material.color.set("#fff4cc");
      sparkles.material.opacity = 0.62 + Math.sin(t * 2.6) * 0.24;
      sparkles.material.size = 0.72 + Math.sin(t * 3.3) * 0.16;
    }

    if (PE.scene.fog && (!PE.scene.fog.userData || !PE.scene.fog.userData.v63Ride)) {
      const rideFog = THREE.Fog ? new THREE.Fog("#d8ecfa", 65, 170) : PE.scene.fog.clone();
      if (rideFog && rideFog.color && rideFog.color.set) rideFog.color.set("#d8ecfa");
      if (rideFog) {
        rideFog.near = 65;
        rideFog.far = 170;
        rideFog.userData = Object.assign({}, rideFog.userData, { v63Ride: true });
        PE.scene.fog = rideFog;
      }
    }
    if (!PE.scene.background || !PE.scene.background.userData || !PE.scene.background.userData.v63Ride) {
      if (THREE.Color) {
        const rideBg = new THREE.Color("#5aa6ea");
        rideBg.userData = { v63Ride: true };
        PE.scene.background = rideBg;
      }
    }
    if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
    if (PE.renderer && PE.renderer.shadowMap) PE.renderer.shadowMap.enabled = false;
  }

  function enter() {
    if (isActive) return true;
    if (PE.care && PE.care.own && !PE.care.own("swans")) return false;
    if (PE.v55 && PE.v55.world && PE.v55.world() === "frostmere") return false;
    if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return false;
    if (PE.v57 && PE.v57.world && PE.v57.world() === "blossomvale") return false;

    fadeFlash();
    endBoats();
    releaseCastle();

    if (PE.princess) savedPrincessScale = PE.princess.scale.x || 1;
    if (PE.renderer && PE.renderer.shadowMap) {
      prevShadow = PE.renderer.shadowMap.enabled;
      PE.renderer.shadowMap.enabled = false;
    }
    prevBg = PE.scene.background && PE.scene.background.clone ? PE.scene.background.clone() : PE.scene.background;
    if (PE.renderer && PE.renderer.getClearColor) {
      prevClearColor = new THREE.Color();
      PE.renderer.getClearColor(prevClearColor);
      prevClearAlpha = PE.renderer.getClearAlpha ? PE.renderer.getClearAlpha() : 1;
    }
    if (PE.scene.fog) {
      prevFog = PE.scene.fog.clone ? PE.scene.fog.clone() : PE.scene.fog;
    }

    parkAndFreeHome();

    rideWorld = buildRideWorld();
    PE.scene.add(rideWorld);

    const startU = nearest(10, 6).s.u || 0.42;
    const pose = poseOf(startU, 0);
    river = { u: startU, side: 0, yaw: pose.yaw, yawOff: 0, cruise: 0, basin: false, x: pose.x, z: pose.z, held: false };
    trailPts = [];
    lastVisualMs = 0;
    if (PE.camera && PE.camera.userData) {
      PE.camera.userData.v54lag = null;
      PE.camera.userData.v54yaw = null;
      PE.camera.userData.v63camLift = 0;
      PE.camera.userData.v63lat = null;
    }
    isActive = true;
    updateActiveVisuals();

    const exitBtn = document.getElementById("swan-exit");
    if (exitBtn) exitBtn.style.display = "block";
    return true;
  }

  function exit() {
    if (!isActive) return;
    fadeFlash();
    isActive = false;
    river = null;
    note("");

    if (savedRideMeshState.length) {
      for (let i = 0; i < savedRideMeshState.length; i++) {
        const s = savedRideMeshState[i];
        const o = s.obj;
        if (!o) continue;
        o.renderOrder = s.renderOrder;
        o.frustumCulled = s.frustumCulled;
        o.visible = s.visible;
        if (o.material) {
          if (s.side !== undefined) o.material.side = s.side;
          if (s.depthWrite !== undefined) o.material.depthWrite = s.depthWrite;
        }
      }
      savedRideMeshState = [];
    }
    if (rideWorld) {
      disposeWakeParticles(rideWorld);
      const guideFx = rideWorld.getObjectByName("v63-guide");
      if (guideFx) guideFx.visible = false;
      disposeObjectGpu(rideWorld);
      if (rideWorld.parent) rideWorld.parent.remove(rideWorld);
    }
    lastVisualMs = 0;
    rideWorld = null;
    rideSwan = null;
    camColliders = [];
    goods = [];
    hazards = [];
    popPool = [];
    if (popTex && popTex.dispose) popTex.dispose();
    popTex = null;
    lilyCache = null;
    signGeo = null;
    trailPts = [];

    restoreHome();

    if (PE.v54 && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.stop) PE.care.boat.stop();

    if (PE.princess) {
      const s = savedPrincessScale != null ? savedPrincessScale : 1;
      PE.princess.scale.setScalar(s);
      savedPrincessScale = null;
      const d = dock();
      const y = PE.groundH ? (+PE.groundH(d.x, d.z) || 0) : 0;
      PE.princess.position.set(d.x, y, d.z);
      PE.princess.rotation.y = 0;
    }

    const parkedBoat = PE.scene.getObjectByName("care-swan-boat");
    if (parkedBoat) {
      parkedBoat.visible = true;
      if (parkedBoat.userData && parkedBoat.userData.home) {
        const h = parkedBoat.userData.home;
        parkedBoat.position.set(h.x, h.y, h.z);
        parkedBoat.rotation.y = h.ry || 0;
        parkedBoat.rotation.z = 0;
      }
    }

    if (PE.camera) {
      const cam = PE.camera.userData;
      cam.v54chase = 0;
      cam.v54lag = null;
      cam.v54yaw = null;
      cam.v63camLift = 0;
      cam.v63lat = null;
      if (cam.v54fov && PE.camera.fov !== cam.v54fov) {
        PE.camera.fov = cam.v54fov;
        PE.camera.updateProjectionMatrix();
      }
      if (PE.setCam) PE.setCam(0, 8, 11.5);
      if (PE.snapCamera) PE.snapCamera();

    }

    restoreAtmosphere();
    syncHomeAfterReturn();

    if (PE.renderer && PE.camera) {
      const hiddenFlags = [];
      ["v34-moat", "v46-stream", "v47-gfx", "v54-world"].forEach((name) => {
        const grp = PE.scene.getObjectByName(name);
        if (grp && grp.traverse) {
          grp.traverse((o) => {
            if (!o.visible) { hiddenFlags.push(o); o.visible = true; }
          });
        }
      });
      const raw = PE.renderer._v54raw || PE.renderer.render.bind(PE.renderer);
      const wide = new THREE.PerspectiveCamera(115, 1.4, 0.5, 650);
      [[0, 70, 115], [0, 70, -115], [115, 70, 0], [-115, 70, 0]].forEach(([x, y, z]) => {
        wide.position.set(x, y, z);
        wide.lookAt(0, 0, 0);
        raw(PE.scene, wide);
      });
      hiddenFlags.forEach((o) => { o.visible = false; });
    }

    const exitBtn = document.getElementById("swan-exit");
    if (exitBtn) exitBtn.style.display = "none";
  }

  function active() {
    return isActive;
  }

  function setU(u) {
    if (!isActive) return;
    const uu = Math.max(0, Math.min(1, +u || 0));
    const pose = poseOf(uu, 0);
    if (!river) river = { u: uu, side: 0, yaw: pose.yaw, yawOff: 0, cruise: 0, basin: false, x: pose.x, z: pose.z, held: false };
    river.basin = false;
    river.u = uu;
    river.side = 0;
    river.yaw = pose.yaw;
    river.yawOff = 0;
    river.x = pose.x;
    river.z = pose.z;
    if (PE.camera && PE.camera.userData) {
      PE.camera.userData.v54lag = null;
      PE.camera.userData.v54yaw = pose.yaw;
    }
    updateActiveVisuals();
  }

  // Hook renderer so v63.swan skips v54's home-world traversal and rideCull
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v63) return;
    const prevRender = renderer.render.bind(renderer);
    renderer.render = function (scene, camera) {
      if (isActive) {
        updateActiveVisuals();
        const raw = renderer._v54raw || prevRender;
        return raw(scene, camera);
      }
      return prevRender(scene, camera);
    };
    renderer._v63 = 1;
  }

  // Hook dock prompt / exit button so normal play enters and exits v63.swan cleanly
  function hookDockUI() {
    const careBtn = document.getElementById("care-prompt");
    if (careBtn && !careBtn._v63) {
      const origClick = careBtn.onclick;
      careBtn.onclick = function (ev) {
        if (!isActive && PE.care && PE.care.own && PE.care.own("swans") && !(PE.care.boat && PE.care.boat.on && PE.care.boat.on())) {
          const d = dock();
          if (PE.princess && Math.hypot(PE.princess.position.x - d.x, PE.princess.position.z - d.z) < 4.2) {
            if (enter()) return;
          }
        }
        if (origClick) return origClick.call(this, ev);
      };
      careBtn._v63 = 1;
    }
    const exitBtn = document.getElementById("swan-exit");
    if (exitBtn && !exitBtn._v63) {
      const origExit = exitBtn.onclick;
      exitBtn.onclick = function (ev) {
        if (isActive) { exit(); return; }
        if (origExit) return origExit.call(this, ev);
      };
      exitBtn._v63 = 1;
    }
  }

  function loop() {
    flushHeld();
    if (isActive) {
      if (river && performance.now() - lastSteer > 45) steer(0.016);
      const exitBtn = document.getElementById("swan-exit");
      if (exitBtn && exitBtn.style.display !== "block") exitBtn.style.display = "block";
    } else if (homeParkedForKingdom && parked) {
      const w55 = PE.v55 && PE.v55.world ? PE.v55.world() : "home";
      const w56 = PE.v56 && PE.v56.world ? PE.v56.world() : "home";
      const w57 = PE.v57 && PE.v57.world ? PE.v57.world() : "home";
      if (kingdomHandoff && !kingdomHandoff.entered) {
        if ((kingdomHandoff.target === "frostmere" && w55 === "frostmere") || (kingdomHandoff.target === "cove" && w56 === "cove")) {
          kingdomHandoff.entered = true;
        } else if (performance.now() - kingdomHandoff.startedAt > 2000) {
          kingdomHandoff = null;
          restoreHome();
          const d = dock();
          if (PE.princess) PE.princess.position.set(d.x, 0.1, d.z);
          restoreAtmosphere();
          syncHomeAfterReturn();
        }
      } else if (w55 === "home" && w56 === "home" && w57 === "home") {
        restoreHome();
      }
    }
    requestAnimationFrame(loop);
  }

  hookRender();
  hookDockUI();
  requestAnimationFrame(loop);

  PE.v63 = PE.v63 || {};
  PE.v63.swan = {
    enter,
    exit,
    active,
    homeParked: () => !!(isActive || homeParkedForKingdom),
    setU,
    debugSetProgress: setU,
    dock
  };
})();
