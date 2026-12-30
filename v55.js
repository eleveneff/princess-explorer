/* Princess Explorer 5.5 — Frostmere, round 1.
   The frozen kingdom is its own scene. Home is detached while it is up. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;
  if (!PE.frostmereData || typeof PE.frostmereData !== "object") {
    console.error("[v55] Missing PE.frostmereData (frostmere-data.js) — Frostmere aborted.");
    return;
  }
  if (Object.keys(PE.frostmereData).length !== 21) {
    console.error("[v55] PE.frostmereData expected 21 keys, got " + Object.keys(PE.frostmereData).length + ".");
  }
  const {
    GATE, AREAS, NEIGHBORS, PASSAGE, READING, READING_PRACTICE,
    THERMO, THERMO_PRACTICE, CLOUDS, CLOUDS_PRACTICE, CYCLE, CYCLE_PRACTICE,
    CHART, CHART_PRACTICE, DEPTH, DEPTH_PRACTICE, PROOF_PACKS, PROOF_SPOTS,
    CHAIN, QUEST, GATE_PRICE
  } = PE.frostmereData;
  function coins() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function gateOpen() {
    const v = bag();
    return !!(v && v.gate);
  }
  function bag() {
    const s = PE.state();
    if (!s.v55 || typeof s.v55 !== "object") return null;
    if (!s.v55.passport) s.v55.passport = { frostmere: 0 };
    if (s.v55.passport.watcher == null) s.v55.passport.watcher = 0;
    if (!s.v55.quest) s.v55.quest = {};
    if (!s.v55.world) s.v55.world = "home";
    return s.v55;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v55 || typeof s.v55 !== "object") s.v55 = { world: "home", pos: null, boat: 0, passport: { frostmere: 0, watcher: 0 }, quest: {} };
    if (!s.v55.passport) s.v55.passport = { frostmere: 0, watcher: 0 };
    if (s.v55.passport.watcher == null) s.v55.passport.watcher = 0;
    if (!s.v55.quest) s.v55.quest = {};
    return s.v55;
  }
  function persist() { if (PE.save) PE.save(); }
  function hud() { if (PE.renderHUD) PE.renderHUD(); }
  function today() { return Math.floor(Date.now() / 86400000); }
  function mix(q) {
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    return { prompt: q.prompt, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer), teach: q.teach };
  }
  function groundAt(x, z) { return PE.groundH ? +PE.groundH(x, z) || 0 : 0; }

  let world = null;
  let parked = null;
  let savedFog = undefined;
  let savedBg = undefined;
  let frostBg = null;
  let frostFog = null;
  let frostShotFog = null;
  let mode = "home";
  let interior = false;
  let lesson = null;
  let talk = 0;
  let busy = false;
  let camLock = null;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit()) return true;
    if (o.isLight) return true;
    if (o.name === "v35-arenas") return true;
    return false;
  }
  function blockCastle() {
    const c = PE.v3 && PE.v3.castle;
    if (!c || c._v55block || !c.enterCastle) return;
    const orig = c.enterCastle.bind(c);
    c.enterCastle = function () {
      if (mode === "frostmere") return;
      if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return;
      return orig();
    };
    c._v55block = 1;
  }
  function releaseCastle() {
    blockCastle();
    const c = PE.v3 && PE.v3.castle;
    if (c) c.inCastle = false;
    if (world) world.visible = true;
    const sky = world && world.userData.sky;
    if (sky) sky.visible = true;
  }
  function parkHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o) || o.name === "v55-world" || o.name === "v55-sky") return;
      PE.scene.remove(o);
      parked.push(o);
    });
  }
  function restoreHome() {
    if (!parked) return;
    parked.forEach((o) => { if (o && o.parent !== PE.scene) PE.scene.add(o); });
    parked = null;
    if (PE.scene) {
      if (savedFog !== undefined) {
        PE.scene.fog = savedFog;
        savedFog = undefined;
      } else {
        PE.scene.fog = new THREE.Fog("#eef7ff", 78, 225);
      }
      if (savedBg !== undefined) {
        PE.scene.background = savedBg;
        savedBg = undefined;
      } else {
        PE.scene.background = new THREE.Color("#5eb2f2");
      }
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5eb2f2");
    }
  }
  function motionPaused() {
    if (typeof window !== "undefined" && window.__videoPause) return true;
    if (PE && PE.reduceMotion) return true;
    try {
      if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (_e) {}
    return false;
  }
  function disposeTree(root) {
    if (!root) return;
    const TEX_SLOTS = ["map", "alphaMap", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "lightMap"];
    root.traverse((o) => {
      if (o.userData && o.userData.shared) return;
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && o.geometry.dispose) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (!m || (m.userData && m.userData.shared) || !m.dispose) return;
        TEX_SLOTS.forEach((k) => {
          const t = m[k];
          if (t && !(t.userData && t.userData.shared) && t.dispose) t.dispose();
        });
        m.dispose();
      });
      if (o.isInstancedMesh && typeof o.dispose === "function") o.dispose();
    });
    if (root.parent) root.parent.remove(root);
  }

  function mat(color) { return new THREE.MeshLambertMaterial({ color }); }
  function add(parent, geo, color, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geo, mat(color));
    mesh.position.set(x, y, z);
    if (sx) mesh.scale.set(sx, sy || sx, sz || sx);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  function loadTex(file, rx, ry) {
    const loader = new THREE.TextureLoader();
    const t = loader.load("assets/frost/" + file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rx || 1, ry || 1);
    return t;
  }
  function snowMat() {
    return new THREE.MeshLambertMaterial({ color: "#d5e6f4", map: loadTex("snow.jpg", 6, 6) });
  }
  function iceMat() {
    return new THREE.MeshLambertMaterial({ color: "#eef6fb", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  function woodMat() {
    return new THREE.MeshLambertMaterial({ color: "#ffffff", map: loadTex("wood.jpg", 2, 1) });
  }
  function rockMat() {
    return new THREE.MeshLambertMaterial({ color: "#d5d0c8", map: loadTex("rock.jpg", 1, 1) });
  }

  function snowH(x, z) {
    const r = Math.hypot(x, z);
    let h = Math.max(0, Math.sin(x * 0.031) * Math.cos(z * 0.027) * 2.1 + Math.sin((x * 0.7 + z) * 0.018) * 1.35);
    const cabinD = Math.hypot(x - 18, z + 8);
    const gateD = Math.hypot(x, z + 46);
    if (Math.abs(x - 18) < 3.4 && Math.abs(z + 8) < 2.8) h = 0;
    else if (cabinD < 9) h *= Math.max(0, (cabinD - 3.2) / 5.8);
    if (gateD < 10) h *= gateD / 10;
    const valley = Math.min(Math.hypot(x, z + 20), Math.hypot(x - 4, z - 8));
    if (valley < 4.2) h *= valley / 4.2;
    const shore = Math.hypot(x + 8, z + 28);
    if (shore < 9) h *= Math.min(1, Math.max(0, shore - 2.5) / 6.5);
    if (r > 46) h *= Math.max(0, 1 - (r - 46) / 36);
    [[-6, -18, 7.5], [14, 6, 6.2], [-22, 10, 5.4]].forEach(([px, pz, pr]) => {
      const d = Math.hypot(x - px, z - pz);
      if (d < pr + 0.8) h *= Math.min(1, Math.max(0, (d - (pr - 1.6)) / 2.2));
    });
    return h;
  }
  function canvasTex(draw, w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function face(tex, w, h, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.userData.tex = tex;
    return mesh;
  }
  function buildThermo() {
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const tb = PE.propKit.createBatch();
      PE.propKit.addCBox(tb, 1.12, 0.24, 0.56, 0.06, 0, 0.12, 0, "#6b4632", 0, 0, 0);
      PE.propKit.addCBox(tb, 0.96, 2.24, 0.34, 0.08, 0, 1.48, 0, "#f4fbff", 0, 0, 0);
      PE.propKit.addCBox(tb, 1.06, 0.18, 0.42, 0.05, 0, 2.62, 0, "#d9ecfa", 0, 0, 0);
      PE.propKit.addLiner(tb, 0.84, 2.02, 0.14, 0, 1.5, 0.13, "+z", 0.03, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(tb, PE.propKit.lambertMaterial(), "v55-thermo-frame"));
    } else {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.85, 14), mat("#f4fbff"));
      shell.position.y = 1.55;
      shell.scale.z = 0.42;
      const capT = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), mat("#f4fbff"));
      capT.position.y = 2.47;
      capT.scale.z = 0.42;
      const capB = capT.clone();
      capB.position.y = 0.63;
      g.add(shell, capT, capB);
    }
    const glass = add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.85, 10), "#d7e7f2", -0.08, 1.55, 0.18);
    glass.scale.z = 1;
    const bulb = add(g, new THREE.SphereGeometry(0.16, 10, 8), "#e23b3b", -0.08, 0.52, 0.18);
    bulb.name = "v55-thermo-bulb";
    const red = add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.08, 8), "#e23b3b", -0.08, 0.62, 0.21);
    red.name = "v55-thermo-column";
    const scale = canvasTex((ctx, w, h) => {
      ctx.fillStyle = "#f7fbff";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#16324f";
      ctx.fillStyle = "#16324f";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "800 72px Trebuchet MS, sans-serif";
      const y32 = h - 70 - ((32 - 20) / 20) * (h - 140);
      ctx.fillStyle = "#e23b3b";
      ctx.fillRect(78, y32, 48, (h - 88) - y32);
      ctx.fillStyle = "#16324f";
      ctx.strokeStyle = "#16324f";
      for (let deg = 20; deg <= 40; deg += 2) {
        const t = (deg - 20) / 20;
        const y = h - 70 - t * (h - 140);
        ctx.lineWidth = deg % 10 === 0 ? 10 : 6;
        ctx.beginPath();
        ctx.moveTo(36, y);
        ctx.lineTo(deg % 2 === 0 ? 160 : 120, y);
        ctx.stroke();
        ctx.fillText(String(deg), 185, y);
      }
      ctx.font = "700 64px Trebuchet MS, sans-serif";
      ctx.fillText("°F", 300, 78);
    }, 512, 1280);
    g.add(face(scale, 0.72, 1.9, 0.28, 1.55, 0.22));
    return g;
  }
  function buildDepthPole() {
    const g = new THREE.Group();
    const drift = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), snowMat());
    drift.scale.set(1.45, 0.55, 1.15);
    drift.position.set(0.05, 0.32, 0.1);
    g.add(drift);
    if (PE.propKit && PE.propKit.createBatch) {
      const dpb = PE.propKit.createBatch();
      PE.propKit.addCBox(dpb, 0.32, 0.16, 0.32, 0.04, 0, 0.08, 0, "#6b4632", 0, 0, 0);
      PE.propKit.addCBox(dpb, 0.88, 1.98, 0.12, 0.04, 0.46, 1.05, -0.02, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(dpb, 0.96, 0.12, 0.2, 0.03, 0.46, 2.06, -0.02, "#f2f8ff", 0, 0, 0);
      PE.propKit.addLiner(dpb, 0.8, 1.88, 0.08, 0.46, 1.05, 0.02, "+z", 0.025, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(dpb, PE.propKit.lambertMaterial(), "v55-depth-frame"));
    }
    const pole = add(g, new THREE.CylinderGeometry(0.045, 0.05, 1.7, 8), "#f7fbff", 0, 0.85, 0);
    pole.name = "v55-depth-pole";
    for (let i = 0; i < 8; i++) {
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), i % 2 ? "#e23b3b" : "#16324f", 0, 0.22 + i * 0.16, 0);
    }
    const marks = canvasTex((ctx, w, h) => {
      ctx.fillStyle = "rgba(247,251,255,0.92)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#16324f";
      ctx.fillStyle = "#16324f";
      ctx.font = "800 78px Trebuchet MS, sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      for (let inch = 0; inch <= 12; inch++) {
        const y = h - 40 - (inch / 12) * (h - 80);
        ctx.lineWidth = inch % 2 === 0 ? 10 : 5;
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(inch % 2 === 0 ? 120 : 80, y);
        ctx.stroke();
        if (inch % 2 === 0) ctx.fillText(String(inch), 140, y);
      }
      ctx.font = "700 54px Trebuchet MS, sans-serif";
      ctx.fillText("in", 250, 70);
    }, 420, 1100);
    const board = face(marks, 0.78, 1.85, 0.46, 1.05, 0.07);
    g.add(board);
    return g;
  }
  function cloudPuff(color, x, y, z, s) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(color));
    puff.position.set(x, y, z);
    puff.scale.set(s, s * 0.72, s * 0.8);
    return puff;
  }
  function buildClouds() {
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const clb = PE.propKit.createBatch();
      PE.propKit.addCBox(clb, 0.52, 0.2, 0.52, 0.05, 0, 0.1, 0, "#d5e2ee", 0, 0, 0);
      PE.propKit.addCBox(clb, 0.2, 1.12, 0.2, 0.04, 0, 0.62, 0, "#5c3a24", 0, 0, 0);
      PE.propKit.addCBox(clb, 2.38, 0.14, 0.34, 0.04, 0, 1.16, -0.05, "#c49a6a", 0, 0, 0);
      PE.propKit.addCBox(clb, 2.32, 0.46, 0.1, 0.03, 0, 1.22, 0.13, "#6b4632", 0, 0, 0);
      PE.propKit.addLiner(clb, 2.2, 0.4, 0.08, 0, 1.22, 0.16, "+z", 0.025, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(clb, PE.propKit.lambertMaterial(), "v55-clouds-stand"));
    } else {
      add(g, new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8), "#5c3a24", 0, 0.55, 0);
      add(g, new THREE.BoxGeometry(2.3, 0.08, 0.36), "#c49a6a", 0, 1.15, 0);
    }
    [[-0.78, "#f7fbff", 0.7], [0, "#f7fbff", 1], [0.78, "#9aa7b5", 1.15]].forEach(([x, color, s]) => {
      g.add(cloudPuff(color, x, 1.55, 0.12, s));
      g.add(cloudPuff(color, x + 0.18 * s, 1.72, 0.05, s * 0.75));
      g.add(cloudPuff(color, x - 0.16 * s, 1.68, 0.16, s * 0.62));
    });
    const labels = canvasTex((ctx, w, h) => {
      ctx.fillStyle = "#f7fbff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#16324f";
      ctx.font = "800 64px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Wispy", w * 0.2, h * 0.5);
      ctx.fillText("Fluffy", w * 0.5, h * 0.5);
      ctx.fillText("Thick gray", w * 0.82, h * 0.5);
    }, 1024, 180);
    g.add(face(labels, 2.15, 0.38, 0, 1.22, 0.2));
    return g;
  }
  function buildCycle() {
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const cyb = PE.propKit.createBatch();
      PE.propKit.addCBox(cyb, 1.6, 0.16, 0.78, 0.04, 0, 0.2, 0, "#c49a6a", 0, 0, 0);
      [[-0.68, -0.28], [0.68, -0.28], [-0.68, 0.28], [0.68, 0.28]].forEach(([fx, fz]) => {
        PE.propKit.addCBox(cyb, 0.14, 0.2, 0.14, 0.025, fx, 0.1, fz, "#6b4632", 0, 0, 0);
      });
      PE.propKit.addCBox(cyb, 1.44, 0.32, 0.08, 0.025, 0, 0.72, 0.22, "#6b4632", 0, 0, 0);
      PE.propKit.addLiner(cyb, 1.38, 0.26, 0.06, 0, 0.72, 0.25, "+z", 0.02, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(cyb, PE.propKit.lambertMaterial(), "v55-cycle-table"));
    } else {
      add(g, new THREE.BoxGeometry(1.5, 0.1, 0.7), "#c49a6a", 0, 0.2, 0);
    }
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 7), snowMat());
    mound.scale.set(1.1, 0.7, 0.9);
    mound.position.set(-0.35, 0.48, 0);
    g.add(mound);
    const icicle = add(g, new THREE.ConeGeometry(0.12, 0.58, 8), "#d7f4ff", 0.18, 0.55, 0.36);
    icicle.rotation.x = Math.PI;
    const drop = add(g, new THREE.SphereGeometry(0.075, 8, 6), "#2f9fd4", 0.18, 0.16, 0.4);
    drop.name = "v55-drip";
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.42, 22), new THREE.MeshBasicMaterial({ color: "#7ec8ea", side: THREE.DoubleSide }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(0.28, 0.27, 0.12);
    g.add(puddle);
    const words = canvasTex((ctx, w, h) => {
      ctx.fillStyle = "#f7fbff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#16324f";
      ctx.font = "800 58px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Snow", w * 0.22, h * 0.5);
      ctx.fillText("Drip", w * 0.5, h * 0.5);
      ctx.fillText("Puddle", w * 0.78, h * 0.5);
    }, 900, 160);
    g.add(face(words, 1.35, 0.24, 0, 0.72, 0.29));
    return g;
  }
  function buildChart() {
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const chb = PE.propKit.createBatch();
      PE.propKit.addCBox(chb, 1.84, 1.48, 0.12, 0.04, 0, 1.15, -0.02, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(chb, 1.94, 0.12, 0.2, 0.03, 0, 1.92, -0.02, "#f2f8ff", 0, 0, 0);
      [-0.78, 0.78].forEach((lx) => {
        PE.propKit.addCBox(chb, 0.16, 0.54, 0.16, 0.03, lx, 0.27, -0.02, "#6b4632", 0, 0, 0);
      });
      PE.propKit.addCBox(chb, 1.66, 1.3, 0.08, 0.02, 0, 1.15, 0.02, "#f7fbff", 0, 0, 0);
      PE.propKit.addLiner(chb, 1.72, 1.36, 0.1, 0, 1.15, 0.02, "+z", 0.025, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(chb, PE.propKit.lambertMaterial(), "v55-chart-easel"));
    } else {
      add(g, new THREE.BoxGeometry(1.7, 1.35, 0.08), "#f7fbff", 0, 1.15, 0);
    }
    const bars = [["Mon", 2, -0.5, 0.46, "#7eb6f2"], ["Tue", 5, 0, 1.05, "#1d6ea8"], ["Wed", 3, 0.5, 0.66, "#9fd4f2"]];
    bars.forEach(([, , x, h, color]) => {
      const bar = add(g, new THREE.CylinderGeometry(0.12, 0.12, h, 8), color, x, 0.55 + h / 2, 0.12);
      bar.scale.z = 0.75;
    });
    const labels = canvasTex((ctx, w, h) => {
      ctx.fillStyle = "#f7fbff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#16324f";
      ctx.font = "800 72px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Mon  2", w * 0.2, h * 0.35);
      ctx.fillText("Tue  5", w * 0.5, h * 0.35);
      ctx.fillText("Wed  3", w * 0.8, h * 0.35);
      ctx.font = "700 48px Trebuchet MS, sans-serif";
      ctx.fillText("snowflakes", w * 0.5, h * 0.78);
    }, 1024, 280);
    g.add(face(labels, 1.55, 0.42, 0, 0.32, 0.16));
    return g;
  }
  function proofStation(spot) {
    const g = new THREE.Group();
    g.name = "v55-proof-" + spot.id;
    const prop = spot.id === "thermo" ? buildThermo() : spot.id === "depth" ? buildDepthPole() : spot.id === "clouds" ? buildClouds() : spot.id === "cycle" ? buildCycle() : buildChart();
    const scale = { thermo: 1.2, depth: 1.45, clouds: 1.55, cycle: 1.7, chart: 1.35 }[spot.id] || 1;
    prop.scale.setScalar(scale);
    g.add(prop);
    return g;
  }
  function snowDisc(rings, segments) {
    const positions = [];
    const colors = [];
    const indices = [];
    function push(x, z) {
      const h = snowH(x, z);
      const r = Math.hypot(x, z);
      const hill = 0.9 + Math.min(0.1, h / 8);
      const edge = Math.min(1, Math.max(0, (r - 48) / 34));
      const snow = 0.97 * hill;
      positions.push(x, h, z);
      colors.push(snow * (1 - edge) + 0.84 * edge, snow * (1 - edge) + 0.9 * edge, snow * (1 - edge) + 0.96 * edge);
    }
    push(0, 0);
    for (let i = 1; i <= rings; i++) {
      const rad = (i / rings) * 86;
      for (let j = 0; j < segments; j++) {
        const a = (j / segments) * Math.PI * 2;
        push(Math.cos(a) * rad, Math.sin(a) * rad);
      }
    }
    for (let j = 0; j < segments; j++) {
      indices.push(0, 1 + ((j + 1) % segments), 1 + j);
    }
    for (let i = 1; i < rings; i++) {
      const row = 1 + (i - 1) * segments;
      const next = 1 + i * segments;
      for (let j = 0; j < segments; j++) {
        const j2 = (j + 1) % segments;
        indices.push(row + j, next + j2, next + j);
        indices.push(row + j, row + j2, next + j2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }
  function buildFrost() {
    const root = new THREE.Group();
    root.name = "v55-world";
    const cols = [];
    function col(x, z, r, kind) { cols.push({ x: x, z: z, r: r, kind: kind }); }
    const ground = new THREE.Mesh(snowDisc(26, 40), snowMat());
    ground.material.vertexColors = true;
    ground.material.side = THREE.DoubleSide;
    ground.geometry.computeVertexNormals();
    ground.name = "v55-ground";
    ground.receiveShadow = true;
    root.add(ground);

    [[-6, -18, 7.5], [14, 6, 6.2], [-22, 10, 5.4]].forEach(([x, z, r], i) => {
      const pond = new THREE.Mesh(new THREE.CircleGeometry(r, 28), iceMat());
      pond.rotation.x = -Math.PI / 2;
      pond.position.set(x, snowH(x, z) + 0.06 + i * 0.01, z);
      pond.name = "v55-pond";
      root.add(pond);
      col(x, z, r * 0.72, "pond");
    });

    const pines = [];
    const groves = [[-22, -4], [16, -22], [26, 12], [-32, 14], [10, 26], [-12, 20], [30, -6], [-18, -28], [4, 6], [-26, -14], [18, 24], [-6, -16], [8, -8], [-14, 6], [22, -18]];
    groves.forEach((center, gi) => {
      const count = 18 + (gi % 4) * 3;
      for (let k = 0; k < count; k++) {
        const a = k * 1.7 + gi * 0.4;
        const rad = 1.1 + (k % 6) * 0.85;
        const x = center[0] + Math.cos(a) * rad;
        const z = center[1] + Math.sin(a) * rad;
        if (Math.hypot(x, z) > 46) continue;
        if (Math.hypot(x - 18, z + 8) < 6.5) continue;
        if (Math.hypot(x, z + 44) < 7) continue;
        if (Math.abs(x) < 1.6 && z < 10 && z > -40) continue;
        if (Math.hypot(x - 8, z - 22) < 7.5) continue;
        if (x < 2 && z > 10 && z < 30) continue;
        if (Math.hypot(x, z) < 8.5) continue;
        if (Math.hypot(x + 8, z + 28) < 8) continue;
        if (Math.hypot(x + 16, z - 8) < 6) continue;
        if (Math.hypot(x + 24, z - 16) < 6) continue;
        if (Math.hypot(x, z - 40) < 6) continue;
        if (PROOF_SPOTS.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 4.4)) continue;
        pines.push([x, z, 1.15 + (k % 5) * 0.28]);
      }
    });
    [[14, -36, 1.35], [-15, -33, 1.2], [17, -42, 1.45], [-13, -40, 1.15], [11, -28, 1.25]].forEach((p) => {
      pines.push(p);
    });
    const dummy = new THREE.Object3D();
    const n = Math.max(1, pines.length);
    const pineGeo = mergeTree();
    const pineMesh = new THREE.InstancedMesh(pineGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
    pineMesh.name = "v55-pines";
    pines.forEach((p, i) => {
      const s = p[2];
      dummy.position.set(p[0], 0, p[1]);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pineMesh.setMatrixAt(i, dummy.matrix);
      col(p[0], p[1], 0.75, "pine");
    });
    pineMesh.userData.base = pines.map((p) => p.slice());
    root.add(pineMesh);
    root.userData.pineMesh = pineMesh;
    root.userData.pines = pines;

    const rocks = [];
    const drifts = [];
    groves.forEach((center, gi) => {
      rocks.push([center[0] + 3.2, center[1] - 1.6, 0.9 + (gi % 3) * 0.2]);
      rocks.push([center[0] - 2.4, center[1] + 2.4, 0.65]);
      drifts.push([center[0] + 1.2, center[1] + 0.4, 1.4 + (gi % 3) * 0.35]);
      drifts.push([center[0] - 0.6, center[1] - 2.2, 1.1]);
    });
    [[20, -22, 4.4], [-20, -6, 5.2], [24, 10, 3.8], [-6, 30, 4.8], [16, 20, 3.6], [-28, 22, 4.2]].forEach((d) => drifts.push(d));
    const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.72, 0), mat("#d5e2ee"), rocks.length + 5);
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.72, 8, 6), snowMat(), rocks.length + drifts.length + 10);
    rocks.forEach((r, i) => {
      dummy.position.set(r[0], r[2] * 0.45, r[1]);
      dummy.scale.set(1, 0.7, 1.1);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      col(r[0], r[1], 0.85, "rock");
      dummy.position.y = r[2] * 0.85;
      dummy.scale.set(0.85, 0.35, 0.85);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    });
    [[-1.4, 0.12, -0.2], [0.2, 0.1, 0.8], [1.1, 0.14, -0.6], [-0.3, 0.1, -1.3], [0.8, 0.12, 1.2]].forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.set(0.85, 0.18, 0.7);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(rocks.length + i, dummy.matrix);
    });
    let capI = rocks.length;
    drifts.forEach((d) => {
      const big = d[2] > 2.2;
      dummy.position.set(d[0], big ? snowH(d[0], d[1]) + 0.12 : 0.22, d[1]);
      dummy.scale.set(d[2], big ? d[2] * 0.26 : 0.35, d[2] * (big ? 0.7 : 0.8));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      caps.setMatrixAt(capI++, dummy.matrix);
    });
    [[6.4, 0.42, 5.6, 0.7], [6.4, 1.15, 5.6, 0.42]].forEach((p) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.set(p[3], p[3], p[3]);
      dummy.updateMatrix();
      caps.setMatrixAt(capI++, dummy.matrix);
    });
    while (capI < caps.count) {
      dummy.position.set(0, -20, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      caps.setMatrixAt(capI++, dummy.matrix);
    }
    root.add(rockMesh, caps);
    const streamBank = frozenPath([[0, -44], [1, -30], [-2, -16], [0, -4], [3, 12], [6, 24]], 3.55, "#c5d7e4");
    streamBank.name = "v55-stream-bank";
    streamBank.position.y = -0.06;
    const stream = frozenPath([[0, -44], [1, -30], [-2, -16], [0, -4], [3, 12], [6, 24]], 2.15, "#2f9fd4");
    stream.name = "v55-stream";
    root.add(streamBank, stream);
    const prints = [];
    for (let i = 0; i < 16; i++) {
      const z = -42 + i * 2.05;
      const x = Math.sin(i * 0.65) * 0.28 + (i % 2 ? 0.16 : -0.16);
      prints.push([x, z]);
    }
    const printMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: "#d5e6f2" }), prints.length);
    prints.forEach(([x, z], i) => {
      dummy.position.set(x, snowH(x, z) + 0.02, z);
      dummy.scale.set(1.05, 0.16, 0.55);
      dummy.rotation.set(0, i * 0.15, 0);
      dummy.updateMatrix();
      printMesh.setMatrixAt(i, dummy.matrix);
    });
    printMesh.name = "v55-prints";
    root.add(printMesh);
    if (PE.propKit && PE.propKit.createBatch) {
      const tpb = PE.propKit.createBatch();
      [-2.15, 2.15].forEach((x) => {
        PE.propKit.addCBox(tpb, 0.34, 0.24, 0.34, 0.05, x, 0.12, -44.2, "#d5e2ee", 0, 0, 0);
        PE.propKit.addCBox(tpb, 0.22, 1.32, 0.22, 0.04, x, 0.84, -44.2, "#3d4e5c", 0, 0, 0);
        PE.propKit.addCBox(tpb, 0.28, 0.12, 0.28, 0.03, x, 1.54, -44.2, "#f2f8ff", 0, 0, 0);
        PE.propKit.addLiner(tpb, 0.24, 0.12, 0.24, x, 1.44, -44.2, "+y", 0.03, "#2c2219", 0.01);
      });
      root.add(PE.propKit.batchToMesh(tpb, PE.propKit.lambertMaterial(), "v55-turn-posts"));
    } else {
      [-2.15, 2.15].forEach((x) => {
        const post = add(root, new THREE.CylinderGeometry(0.1, 0.12, 1.5, 8), "#3d4e5c", x, 0.75, -44.2);
        post.name = "v55-turn-post";
      });
    }
    addHerds(root, dummy);
    const iceEdge = new THREE.Mesh(new THREE.CircleGeometry(6.4, 28), new THREE.MeshBasicMaterial({ color: "#8ea4b6" }));
    iceEdge.rotation.x = -Math.PI / 2;
    iceEdge.position.set(-8.2, 0.07, -28.2);
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.6, 22), new THREE.MeshBasicMaterial({ color: "#2f9fd4" }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-11.2, 0.09, -31.4);
    root.add(iceEdge, water);

    const peaks = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      peaks.push([Math.cos(a) * 62, Math.sin(a) * 62, 7 + (i % 4) * 2.2]);
    }
    const mtn = new THREE.InstancedMesh(new THREE.ConeGeometry(8, 1, 6), mat("#d5dde8"), peaks.length);
    const snowCap = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 0.45, 6), snowMat(), peaks.length);
    peaks.forEach((p, i) => {
      dummy.position.set(p[0], p[2] * 0.45, p[1]);
      dummy.scale.set(1, p[2], 1);
      dummy.rotation.set(0, i * 0.4, 0);
      dummy.updateMatrix();
      mtn.setMatrixAt(i, dummy.matrix);
      dummy.position.y = p[2] * 0.82;
      dummy.scale.set(1, p[2] * 0.45, 1);
      dummy.updateMatrix();
      snowCap.setMatrixAt(i, dummy.matrix);
    });
    root.add(mtn, snowCap);

    const flakeGeo = new THREE.BufferGeometry();
    const flakePos = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) {
      flakePos[i * 3] = (Math.random() - 0.5) * 90;
      flakePos[i * 3 + 1] = Math.random() * 18 + 1;
      flakePos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    flakeGeo.setAttribute("position", new THREE.BufferAttribute(flakePos, 3));
    const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: "#ffffff", size: 0.12, transparent: true, opacity: 0.4, depthWrite: false }));
    flakes.name = "v55-snow";
    flakes.frustumCulled = false;
    root.add(flakes);
    root.userData.flakes = flakes;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 64;
      sparkPos[i * 3 + 1] = 0.35 + Math.random() * 1.4;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const spark = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: "#fffef6", size: 0.065, transparent: true, opacity: 0.85, depthWrite: false }));
    spark.name = "v55-sparkle";
    spark.frustumCulled = false;
    root.add(spark);

    AREAS.forEach(([name, x, z]) => {
      if (name === "Weather Watch") return;
      const sign = plaque(name);
      sign.position.set(x + 1.6, 0.85, z + 2.4);
      root.add(sign);
    });

    const gate = crystalArch();
    gate.position.set(0, 0, -46);
    gate.name = "v55-return-gate";
    root.add(gate);
    let dock;
    if (PE.propKit && PE.propKit.createBatch) {
      const db = PE.propKit.createBatch();
      PE.propKit.addCBox(db, 1.65, 0.24, 3.7, 0.05, 0, 0, 0, "#d9c4a4", 0, 0, 0);
      PE.propKit.addCBox(db, 1.72, 0.1, 0.28, 0.03, 0, 0.08, -1.65, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(db, 1.72, 0.1, 0.28, 0.03, 0, 0.08, 1.65, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(db, 0.2, 0.78, 0.2, 0.04, -0.68, 0.28, -1.55, "#6b4632", 0, 0, 0);
      PE.propKit.addCBox(db, 0.2, 0.78, 0.2, 0.04, 0.68, 0.28, -1.55, "#6b4632", 0, 0, 0);
      PE.propKit.addLiner(db, 0.32, 0.14, 0.32, -0.68, 0.66, -1.55, "+y", 0.04, "#2c2219", 0.01);
      PE.propKit.addLiner(db, 0.32, 0.14, 0.32, 0.68, 0.66, -1.55, "+y", 0.04, "#2c2219", 0.01);
      dock = PE.propKit.batchToMesh(db, PE.propKit.lambertMaterial(), "v55-dock");
      dock.position.set(2.4, 0.24, -38);
      root.add(dock);
    } else {
      dock = add(root, new THREE.CylinderGeometry(1.1, 1.1, 3.6, 10), "#d9c4a4", 2.4, 0.3, -38, 0.7, 0.12, 1);
      dock.name = "v55-dock";
    }
    const parkedBoat = dockSwan();
    parkedBoat.position.set(0, 0.15, -38);
    parkedBoat.name = "v55-dock-swan";
    parkedBoat.visible = false;
    root.add(parkedBoat);
    channelSwan = channelBoat();
    channelSwan.name = "v55-channel-swan";
    channelSwan.visible = false;
    root.add(channelSwan);

    const cabin = buildCabin();
    cabin.position.set(18, 0.7, -8);
    root.add(cabin);
    PROOF_SPOTS.forEach((spot) => {
      const station = proofStation(spot);
      const y = snowH(spot.x, spot.z);
      station.position.set(spot.x, y, spot.z);
      root.add(station);
    });

    const sky = skyDome("#1a6fd4", "#c5e4fb");
    sky.name = "v55-sky";
    PE.scene.add(sky);
    const next = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 18), new THREE.MeshBasicMaterial({ color: "#ffe08a" }));
    next.rotation.x = Math.PI / 2;
    next.position.y = 0.2;
    next.name = "v55-next";
    root.add(next);
    const FROST_PC_SPOTS = [
      { id: "fm_snowflake", x: 0, z: -45.5 },
      { id: "fm_penguin", x: -8, z: -28 },
      { id: "fm_aurora", x: 18, z: -8 }
    ];
    if (THREE.InstancedMesh && THREE.OctahedronGeometry) {
      const pcGeo = new THREE.OctahedronGeometry(0.58, 0);
      const pcMat = new THREE.MeshBasicMaterial({ color: "#ffc928" });
      const pcMarks = new THREE.InstancedMesh(pcGeo, pcMat, FROST_PC_SPOTS.length);
      pcMarks.name = "v55-postcard-markers";
      pcMarks.userData.spots = FROST_PC_SPOTS;
      const outMat = new THREE.MeshBasicMaterial({ color: "#1b2430", side: THREE.BackSide !== undefined ? THREE.BackSide : 1 });
      const pcOut = new THREE.InstancedMesh(pcGeo, outMat, FROST_PC_SPOTS.length);
      pcOut.name = "v55-postcard-markers-outline";
      const pmDummy = new THREE.Object3D();
      pcMarks.userData.dummy = pmDummy;
      pcMarks.userData.outline = pcOut;
      const pcApiInit = window.PrincessExplorer && window.PrincessExplorer.postcards;
      let initMask = 0;
      FROST_PC_SPOTS.forEach((sp, i) => {
        const got = !!(pcApiInit && typeof pcApiInit.has === "function" && pcApiInit.has(sp.id));
        if (got) {
          initMask |= (1 << i);
          pmDummy.position.set(sp.x, -40, sp.z);
          pmDummy.scale.set(0.001, 0.001, 0.001);
          pmDummy.rotation.set(0, 0, 0);
          pmDummy.updateMatrix();
          pcMarks.setMatrixAt(i, pmDummy.matrix);
          pcOut.setMatrixAt(i, pmDummy.matrix);
        } else {
          pmDummy.position.set(sp.x, snowH(sp.x, sp.z) + 2.25, sp.z);
          pmDummy.scale.set(1, 1, 1);
          pmDummy.rotation.set(0, i, 0);
          pmDummy.updateMatrix();
          pcMarks.setMatrixAt(i, pmDummy.matrix);
          pmDummy.scale.set(1.18, 1.18, 1.18);
          pmDummy.updateMatrix();
          pcOut.setMatrixAt(i, pmDummy.matrix);
        }
      });
      pcMarks.userData.lastCollectedMask = initMask;
      pcMarks.userData.initialized = true;
      pcMarks.instanceMatrix.needsUpdate = true;
      pcOut.instanceMatrix.needsUpdate = true;
      pcMarks.frustumCulled = false;
      pcOut.frustumCulled = false;
      root.add(pcMarks);
      root.add(pcOut);
    }
    root.userData.sky = sky;
    for (let i = 0; i < 4; i++) {
      col(15.8, -9.3 + i * 0.75, 0.48, "wall");
      col(20.2, -9.3 + i * 0.75, 0.48, "wall");
    }
    for (let i = -2; i <= 2; i++) col(18 + i * 0.55, -9.7, 0.48, "wall");
    root.userData.cols = cols;
    root.traverse((o) => { if (o.raycast) o.raycast = function () {}; });
    return root;
  }

  function frozenPath(pts, half, color) {
    const pos = [];
    const idx = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      pos.push(pts[i][0] - dz * half, 0.18, pts[i][1] + dx * half);
      pos.push(pts[i][0] + dz * half, 0.18, pts[i][1] - dx * half);
      if (i) {
        const n = i * 2;
        idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: color || "#d5eef8" }));
  }
  function mergeTree() {
    const parts = [
      { geo: new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6), color: "#6b4632", y: 0.65, s: 1 },
      { geo: new THREE.ConeGeometry(1.15, 1.5, 7), color: "#1f6b45", y: 1.45, s: 1 },
      { geo: new THREE.ConeGeometry(0.85, 1.25, 7), color: "#2f8a52", y: 2.15, s: 0.9 },
      { geo: new THREE.ConeGeometry(0.5, 0.9, 6), color: "#f4fbff", y: 2.7, s: 0.7 }
    ];
    let count = 0;
    parts.forEach((p) => { count += p.geo.attributes.position.count; });
    const pos = new Float32Array(count * 3);
    const colr = new Float32Array(count * 3);
    const tint = new THREE.Color();
    const v = new THREE.Vector3();
    let o = 0;
    parts.forEach((p) => {
      const height = (p.geo.parameters && p.geo.parameters.height) || 1;
      const arr = p.geo.attributes.position;
      for (let i = 0; i < arr.count; i++) {
        v.fromBufferAttribute(arr, i);
        const snowy = p.color !== "#6b4632" && v.y > height * 0.2;
        tint.set(snowy ? "#f4fbff" : p.color);
        pos[o] = v.x * p.s;
        pos[o + 1] = v.y * p.s + p.y;
        pos[o + 2] = v.z * p.s;
        colr[o] = tint.r;
        colr[o + 1] = tint.g;
        colr[o + 2] = tint.b;
        o += 3;
      }
      p.geo.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colr, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function sculpt(parts) {
    const sources = parts.map((p) => ({ p, src: p.geo.index ? p.geo.toNonIndexed() : p.geo }));
    let count = 0;
    sources.forEach((s) => { count += s.src.attributes.position.count; });
    const pos = new Float32Array(count * 3);
    const colr = new Float32Array(count * 3);
    const tint = new THREE.Color();
    const v = new THREE.Vector3();
    let o = 0;
    sources.forEach(({ p, src }) => {
      tint.set(p.color);
      const arr = src.attributes.position;
      const sx = p.sx || 1, sy = p.sy || 1, sz = p.sz || 1;
      for (let i = 0; i < arr.count; i++) {
        v.fromBufferAttribute(arr, i);
        pos[o] = v.x * sx + (p.x || 0);
        pos[o + 1] = v.y * sy + (p.y || 0);
        pos[o + 2] = v.z * sz + (p.z || 0);
        colr[o] = tint.r;
        colr[o + 1] = tint.g;
        colr[o + 2] = tint.b;
        o += 3;
      }
      if (src !== p.geo) src.dispose();
      p.geo.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colr, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function foxGeo() {
    const ear = () => new THREE.ConeGeometry(0.07, 0.22, 12);
    return sculpt([
      { geo: new THREE.SphereGeometry(0.36, 32, 24), color: "#e07a32", y: 0.46, sx: 0.95, sy: 0.7, sz: 1.25 },
      { geo: new THREE.SphereGeometry(0.22, 20, 14), color: "#fff4e4", y: 0.38, z: 0.12, sx: 0.72, sy: 0.45, sz: 0.9 },
      { geo: new THREE.SphereGeometry(0.22, 28, 20), color: "#e07a32", y: 0.74, z: 0.46 },
      { geo: new THREE.SphereGeometry(0.11, 16, 12), color: "#f6d2a8", y: 0.66, z: 0.64, sx: 0.8, sy: 0.62, sz: 1.25 },
      { geo: new THREE.SphereGeometry(0.04, 12, 10), color: "#241c18", y: 0.68, z: 0.76 },
      { geo: ear(), color: "#e07a32", x: -0.1, y: 0.98, z: 0.4 },
      { geo: ear(), color: "#e07a32", x: 0.1, y: 0.98, z: 0.4 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: -0.08, y: 0.8, z: 0.62 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: 0.08, y: 0.8, z: 0.62 },
      { geo: new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), color: "#4a2e1e", x: -0.16, y: 0.16, z: 0.28 },
      { geo: new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), color: "#4a2e1e", x: 0.16, y: 0.16, z: 0.28 },
      { geo: new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), color: "#4a2e1e", x: -0.16, y: 0.16, z: -0.22 },
      { geo: new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), color: "#4a2e1e", x: 0.16, y: 0.16, z: -0.22 },
      { geo: new THREE.SphereGeometry(0.14, 18, 14), color: "#e07a32", y: 0.52, z: -0.62, sx: 0.55, sy: 0.55, sz: 1.35 },
      { geo: new THREE.SphereGeometry(0.09, 14, 12), color: "#fff4e4", y: 0.58, z: -0.95 }
    ]);
  }
  function penguinGeo() {
    return sculpt([
      { geo: new THREE.SphereGeometry(0.34, 32, 24), color: "#f7fbff", y: 0.52, z: 0.04, sx: 0.82, sy: 1.2, sz: 0.72 },
      { geo: new THREE.SphereGeometry(0.33, 28, 20), color: "#1c242c", y: 0.54, z: -0.1, sx: 0.92, sy: 1.18, sz: 0.58 },
      { geo: new THREE.SphereGeometry(0.2, 20, 16), color: "#f7fbff", y: 0.96, z: 0.06 },
      { geo: new THREE.SphereGeometry(0.18, 18, 14), color: "#1c242c", y: 0.98, z: -0.06, sx: 0.95, sy: 0.9, sz: 0.55 },
      { geo: new THREE.SphereGeometry(0.08, 14, 12), color: "#f08a2a", y: 0.9, z: 0.22, sx: 0.7, sy: 0.5, sz: 1.35 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: -0.07, y: 1.04, z: 0.18 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: 0.07, y: 1.04, z: 0.18 },
      { geo: new THREE.SphereGeometry(0.11, 14, 12), color: "#24303a", x: -0.3, y: 0.58, sx: 0.32, sy: 0.75, sz: 0.9 },
      { geo: new THREE.SphereGeometry(0.11, 14, 12), color: "#24303a", x: 0.3, y: 0.58, sx: 0.32, sy: 0.75, sz: 0.9 },
      { geo: new THREE.SphereGeometry(0.09, 14, 10), color: "#f08a2a", x: -0.1, y: 0.06, z: 0.1, sx: 1.15, sy: 0.38, sz: 1.45 },
      { geo: new THREE.SphereGeometry(0.09, 14, 10), color: "#f08a2a", x: 0.1, y: 0.06, z: 0.1, sx: 1.15, sy: 0.38, sz: 1.45 }
    ]);
  }
  function bearGeo() {
    return sculpt([
      { geo: new THREE.SphereGeometry(0.5, 32, 24), color: "#f7fafc", y: 0.6, sx: 1.05, sy: 0.82, sz: 1.28 },
      { geo: new THREE.SphereGeometry(0.32, 20, 14), color: "#ffffff", y: 0.44, z: 0.08, sx: 0.75, sy: 0.5, sz: 0.95 },
      { geo: new THREE.SphereGeometry(0.3, 28, 20), color: "#f7fafc", y: 1.0, z: 0.52 },
      { geo: new THREE.SphereGeometry(0.1, 14, 12), color: "#ffffff", x: -0.14, y: 1.24, z: 0.46 },
      { geo: new THREE.SphereGeometry(0.1, 14, 12), color: "#ffffff", x: 0.14, y: 1.24, z: 0.46 },
      { geo: new THREE.SphereGeometry(0.09, 14, 12), color: "#f4f7fb", y: 0.92, z: 0.74, sx: 0.85, sy: 0.6, sz: 1.15 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", y: 0.94, z: 0.84 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: -0.09, y: 1.08, z: 0.74 },
      { geo: new THREE.SphereGeometry(0.045, 12, 10), color: "#241c18", x: 0.09, y: 1.08, z: 0.74 },
      { geo: new THREE.CylinderGeometry(0.09, 0.1, 0.36, 12), color: "#e7eef5", x: -0.22, y: 0.2, z: 0.32 },
      { geo: new THREE.CylinderGeometry(0.09, 0.1, 0.36, 12), color: "#e7eef5", x: 0.22, y: 0.2, z: 0.32 },
      { geo: new THREE.CylinderGeometry(0.09, 0.1, 0.36, 12), color: "#e7eef5", x: -0.22, y: 0.2, z: -0.28 },
      { geo: new THREE.CylinderGeometry(0.09, 0.1, 0.36, 12), color: "#e7eef5", x: 0.22, y: 0.2, z: -0.28 }
    ]);
  }
  function addHerds(root, dummy) {
    const herds = [
      { name: "v55-fox", geo: foxGeo(), items: [{ x: 7.3, z: 21.5, yaw: 3.14, s: 1.45 }, { x: 8.9, z: 22.4, yaw: 2.95, s: 1.3 }] },
      { name: "v55-penguin", geo: penguinGeo(), items: [{ x: -7.6, z: -27.4, yaw: -0.7, s: 1.35 }, { x: -8.8, z: -28.2, yaw: -0.95, s: 1.22 }, { x: -9.6, z: -26.8, yaw: -0.55, s: 1.28 }] },
      { name: "v55-bear", geo: bearGeo(), items: [{ x: -24.4, z: 16.2, yaw: 1.83, s: 1.45 }, { x: -22.8, z: 17.2, yaw: 2.16, s: 1.25 }] }
    ];
    const built = herds.map((h) => {
      const mesh = new THREE.InstancedMesh(h.geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false }), h.items.length);
      mesh.name = h.name;
      h.items.forEach((a, i) => {
        dummy.position.set(a.x, 0, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(a.s, a.s, a.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      root.add(mesh);
      return { mesh, items: h.items, kind: h.name };
    });
    root.userData.herds = built;
  }
  function bobHerds(root) {
    if (motionPaused()) return;
    const herds = root && root.userData.herds;
    if (!herds) return;
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.001;
    const dummy = new THREE.Object3D();
    herds.forEach((h) => {
      h.items.forEach((a, i) => {
        const bob = Math.sin(t * 2.4 + i * 1.3) * 0.045;
        const wag = Math.sin(t * 3.2 + i) * 0.18;
        const waddle = h.kind === "v55-penguin" ? Math.sin(t * 4 + i) * 0.14 : 0;
        dummy.position.set(a.x, bob, a.z);
        dummy.rotation.set(waddle * 0.4, a.yaw + wag, waddle);
        dummy.scale.set(a.s, a.s, a.s);
        dummy.updateMatrix();
        h.mesh.setMatrixAt(i, dummy.matrix);
      });
      h.mesh.instanceMatrix.needsUpdate = true;
    });
  }
  function plaque(text) {
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const pb = PE.propKit.createBatch();
      [-0.78, 0.78].forEach((px) => {
        PE.propKit.addCBox(pb, 0.28, 0.2, 0.28, 0.05, px, 0.1, 0.11, "#d5e2ee", 0, 0, 0);
        PE.propKit.addCBox(pb, 0.18, 1.66, 0.18, 0.04, px, 0.93, 0.11, "#6b4632", 0, 0, 0);
      });
      PE.propKit.addCBox(pb, 2.34, 1.18, 0.12, 0.03, 0, 1.55, 0.08, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(pb, 2.42, 0.12, 0.22, 0.03, 0, 2.18, 0.08, "#f2f8ff", 0, 0, 0);
      PE.propKit.addLiner(pb, 2.26, 1.1, 0.08, 0, 1.55, 0.04, "-z", 0.025, "#2c2219", 0.01);
      g.add(PE.propKit.batchToMesh(pb, PE.propKit.lambertMaterial(), "v55-plaque-frame"));
    } else {
      add(g, new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), "#6b4632", -0.7, 0.75, 0);
      add(g, new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), "#6b4632", 0.7, 0.75, 0);
    }
    const board = signBoard(text);
    board.position.set(0, 1.55, 0);
    g.add(board);
    return g;
  }
  function signBoard(text) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c49a62";
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "#f8fafc";
    g.fillRect(18, 18, 476, 220);
    g.strokeStyle = "#6b4632";
    g.lineWidth = 10;
    g.strokeRect(18, 18, 476, 220);
    g.fillStyle = "#1e293b";
    g.font = "700 54px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = "";
    words.forEach((w) => {
      const next = line ? line + " " + w : w;
      if (g.measureText(next).width > 420 && line) { lines.push(line); line = w; }
      else line = next;
    });
    if (line) lines.push(line);
    const top = 128 - (lines.length - 1) * 32;
    lines.forEach((ln, i) => g.fillText(ln, 256, top + i * 64));
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.05), new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }));
    mesh.rotation.y = Math.PI;
    mesh.userData.tex = tex;
    return mesh;
  }
  function crystalArch() {
    const g = new THREE.Group();
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.2, 28), snowMat());
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.05;
    g.add(plaza);
    const glow = new THREE.MeshLambertMaterial({ color: "#b7f6ff", emissive: "#7ee7ff", emissiveIntensity: 0.55, transparent: true, opacity: 0.72 });
    const left = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 4.4, 6), glow);
    left.position.set(-2.3, 2.2, 0);
    const right = left.clone();
    right.position.x = 2.3;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.28, 6, 18, Math.PI), glow);
    crown.position.y = 4.15;
    crown.rotation.z = Math.PI;
    g.add(left, right, crown);
    {
      const spireGeo = new THREE.ConeGeometry(0.18, 1.0, 5);
      const spires = new THREE.InstancedMesh(spireGeo, glow, 4);
      const d = new THREE.Object3D();
      [-1.15, -0.85, 0.85, 1.15].forEach((a, i) => {
        const scR = (0.16 + (i % 2) * 0.05) / 0.18;
        const scH = (0.9 + (i % 2) * 0.25) / 1.0;
        d.position.set(Math.sin(a) * 2.15, 4.35, 0);
        d.rotation.set(0, 0, 0);
        d.scale.set(scR, scH, scR);
        d.updateMatrix();
        spires.setMatrixAt(i, d.matrix);
      });
      spires.instanceMatrix.needsUpdate = true;
      g.add(spires);
    }
    const portal = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshBasicMaterial({ color: "#d7fff2", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    portal.position.y = 2.3;
    portal.name = "v55-swirl";
    g.add(portal);
    const bits = new Float32Array(80 * 3);
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.3;
      bits[i * 3] = Math.cos(a) * r;
      bits[i * 3 + 1] = 1.2 + Math.random() * 2.4;
      bits[i * 3 + 2] = Math.sin(a) * 0.25;
    }
    const spark = new THREE.BufferGeometry();
    spark.setAttribute("position", new THREE.BufferAttribute(bits, 3));
    g.add(new THREE.Points(spark, new THREE.PointsMaterial({ color: "#ffffff", size: 0.08, transparent: true, opacity: 0.9, depthWrite: false })));
    {
      const d = new THREE.Object3D();
      const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), new THREE.MeshLambertMaterial({ color: "#6b4632" }), 2);
      const lampInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff1b0" }), 2);
      [-3.6, 3.6].forEach((x, i) => {
        d.position.set(x, 0.9, 0.15);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        postInst.setMatrixAt(i, d.matrix);
        d.position.set(x, 1.9, 0.15);
        d.updateMatrix();
        lampInst.setMatrixAt(i, d.matrix);
      });
      postInst.instanceMatrix.needsUpdate = true;
      lampInst.instanceMatrix.needsUpdate = true;
      g.add(postInst, lampInst);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.18, 8, 28),
      new THREE.MeshBasicMaterial({ color: "#9cf9e8", transparent: true, opacity: 0.92 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    ring.name = "v55-gate-ring";
    g.add(ring);
    if (PE.propKit && PE.propKit.createBatch) {
      const ab = PE.propKit.createBatch();
      [-2.3, 2.3].forEach((px) => {
        PE.propKit.addCBox(ab, 1.56, 0.42, 1.56, 0.1, px, 0.21, 0, "#d5e2ee", 0, 0, 0);
        PE.propKit.addCBox(ab, 1.32, 0.14, 1.32, 0.05, px, 0.46, 0, "#c89b6e", 0, 0, 0);
        PE.propKit.addCBox(ab, 1.18, 0.24, 1.18, 0.07, px, 0.61, 0, "#f2f8ff", 0, 0, 0);
        PE.propKit.addLiner(ab, 1.24, 0.14, 1.24, px, 0.4, 0, "+y", 0.05, "#2c2219", 0.01);
      });
      // Snow drifts and ice crystals are baked into the plinth batch (no extra draw calls).
      [[-3.05, 0.18, 0.65, 1.25, 0.42, 0.9], [3.05, 0.18, 0.65, 1.2, 0.4, 0.85], [-2.55, 0.16, -0.85, 0.95, 0.35, 0.8], [2.55, 0.16, -0.85, 0.95, 0.35, 0.8]].forEach(([dx, dy, dz, sx, sy, sz], i) => {
        PE.propKit.addCBox(ab, 1.1 * sx, 0.9 * sy, 1.1 * sz, 0.3, dx, dy, dz, "#f2f8ff", 0, i * 0.7, 0);
      });
      [[-2.95, 0.62, 0.35, -0.18, 0.2, 0.9], [2.95, 0.62, 0.35, 0.18, -0.2, 0.9], [-2.7, 0.48, -0.55, -0.28, 0.3, 0.7], [2.7, 0.48, -0.55, 0.28, -0.3, 0.7]].forEach(([cx, cy, cz, rz, rx, sc], i) => {
        PE.propKit.addCBox(ab, 0.42 * sc, 1.35 * sc * 1.15, 0.42 * sc, 0.12, cx, cy, cz, "#9ceeff", rx, i * 0.9, rz);
      });
      const plinths = PE.propKit.batchToMesh(ab, PE.propKit.lambertMaterial(), "v55-arch-plinths");
      g.add(plinths);
    }
    const board = gateSign("Aurora Gate", "Frostmere");
    board.position.set(9.2, 0, 3.6);
    board.rotation.y = -0.7;
    g.add(board);
    return g;
  }
  function skyDome(top, bot) {
    const c = document.createElement("canvas");
    c.width = 32; c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bot);
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 64);
    g.globalAlpha = 0.45;
    const band = g.createLinearGradient(0, 8, 32, 28);
    band.addColorStop(0, "rgba(120,255,190,0)");
    band.addColorStop(0.4, "rgba(150,255,200,0.9)");
    band.addColorStop(0.7, "rgba(255,170,210,0.75)");
    band.addColorStop(1, "rgba(120,255,190,0)");
    g.fillStyle = band;
    g.beginPath();
    g.ellipse(16, 18, 14, 5, -0.4, 0, 7);
    g.fill();
    g.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 64, 48), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    mesh.frustumCulled = false;
    mesh.userData.tex = tex;
    return mesh;
  }
  function buildCabin() {
    const g = new THREE.Group();
    g.name = "v55-cabin";
    const shell = new THREE.Group();
    shell.name = "v55-cabin-out";
    if (PE.propKit && PE.propKit.createBatch) {
      const cb = PE.propKit.createBatch();
      const logColors = ["#8f5e3e", "#9e6b48", "#8f5e3e", "#a8734d", "#946240"];
      for (let i = 0; i < 5; i++) {
        const y = 0.35 + i * 0.42;
        const cHex = logColors[i];
        PE.propKit.addCBox(cb, 0.38, 0.38, 3.65, 0.07, -2.3, y, 0, cHex, 0, 0, 0);
        PE.propKit.addCBox(cb, 0.38, 0.38, 3.65, 0.07, 2.3, y, 0, cHex, 0, 0, 0);
        PE.propKit.addCBox(cb, 4.5, 0.38, 0.38, 0.07, 0, y, -1.7, cHex, 0, 0, 0);
      }
      // Corner timber caps + chamfered gable roof eaves + snow caps
      [[-2.3, -1.7], [2.3, -1.7], [-2.3, 1.7], [2.3, 1.7]].forEach(([cx, cz]) => {
        PE.propKit.addCBox(cb, 0.48, 2.35, 0.48, 0.06, cx, 1.18, cz, "#6b4632", 0, 0, 0);
      });
      PE.propKit.addCBox(cb, 5.25, 0.22, 2.65, 0.05, 0, 2.7, -0.7, "#8d5a3a", 0.45, 0, 0);
      PE.propKit.addCBox(cb, 5.25, 0.22, 2.65, 0.05, 0, 2.7, 0.7, "#7d4f32", -0.45, 0, 0);
      PE.propKit.addCBox(cb, 4.7, 0.16, 2.25, 0.05, 0, 2.88, -0.85, "#f0f7fc", 0.45, 0, 0);
      PE.propKit.addCBox(cb, 4.7, 0.16, 2.25, 0.05, 0, 2.88, 0.85, "#e6f2fa", -0.45, 0, 0);
      // Stone chimney + chamfered cap + recessed flue liner
      PE.propKit.addCBox(cb, 0.74, 0.96, 0.74, 0.06, 1.4, 3.16, -0.2, "#8a94a0", 0, 0, 0);
      PE.propKit.addCBox(cb, 0.88, 0.18, 0.88, 0.04, 1.4, 3.68, -0.2, "#dce8f2", 0, 0, 0);
      PE.propKit.addLiner(cb, 0.46, 0.22, 0.46, 1.4, 3.62, -0.2, "+y", 0.05, "#2c2219", 0.01);
      // Recessed front window frame backing
      PE.propKit.addLiner(cb, 0.98, 0.86, 0.16, 0, 1.3, 1.66, "+z", 0.06, "#2c2219", 0.01);
      shell.add(PE.propKit.batchToMesh(cb, PE.propKit.lambertMaterial(), "v55-cabin-shell"));
    } else {
      const logs = woodMat();
      for (let i = 0; i < 5; i++) {
        const y = 0.35 + i * 0.42;
        [[-2.3, 0, 1], [2.3, 0, 1], [0, -1.7, 0]].forEach(([x, z, along]) => {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, along ? 3.6 : 4.4, 8), logs);
          log.rotation.z = along ? Math.PI / 2 : 0;
          log.rotation.x = along ? 0 : Math.PI / 2;
          log.position.set(x, y, z);
          shell.add(log);
        });
      }
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 2.6), mat("#8d5a3a"));
      roofL.position.set(0, 2.7, -0.7);
      roofL.rotation.x = 0.45;
      const roofR = roofL.clone();
      roofR.position.z = 0.7;
      roofR.rotation.x = -0.45;
      shell.add(roofL, roofR);
      const capMat = snowMat();
      const capL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 2.2), capMat);
      capL.position.set(0, 2.86, -0.85);
      capL.rotation.x = 0.45;
      const capR = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 2.2), capMat);
      capR.position.set(0, 2.86, 0.85);
      capR.rotation.x = -0.45;
      shell.add(capL, capR);
      add(shell, new THREE.BoxGeometry(0.7, 0.9, 0.7), "#6b4632", 1.4, 3.15, -0.2);
    }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), new THREE.MeshBasicMaterial({ color: "#d7f4ff", transparent: true, opacity: 0.8 }));
    win.position.set(0, 1.3, 1.72);
    shell.add(win);
    const sock = add(shell, new THREE.ConeGeometry(0.16, 0.7, 6), "#ff8fb8", 2.4, 2.5, 0.4);
    sock.rotation.z = -1.15;
    sock.name = "v55-windsock";
    g.add(shell);
    const inside = new THREE.Group();
    inside.name = "v55-cabin-in";
    inside.visible = false;
    const planks = new THREE.MeshBasicMaterial({ color: "#b86a32", map: loadTex("wood.jpg", 3, 2) });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 4), planks);
    floor.position.y = -0.02;
    floor.name = "v55-floor";
    inside.add(floor);
    const rugC = document.createElement("canvas");
    rugC.width = 256; rugC.height = 256;
    const rg = rugC.getContext("2d");
    rg.fillStyle = "#8d3b3b";
    rg.fillRect(0, 0, 256, 256);
    rg.strokeStyle = "#f2d3a2";
    rg.lineWidth = 14;
    rg.strokeRect(18, 18, 220, 220);
    rg.strokeRect(40, 40, 176, 176);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rugC) }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.06;
    rug.name = "v55-rug";
    inside.add(rug);
    const boards = new THREE.MeshLambertMaterial({ color: "#c49a6a", map: loadTex("wood.jpg", 2, 2) });
    [[new THREE.BoxGeometry(4.6, 2.4, 0.12), 0, 1.3, -1.75], [new THREE.BoxGeometry(0.12, 2.4, 3.6), -2.25, 1.3, 0], [new THREE.BoxGeometry(0.12, 2.4, 3.6), 2.25, 1.3, 0]].forEach(([geo, x, y, z]) => {
      const wall = new THREE.Mesh(geo, boards);
      wall.position.set(x, y, z);
      inside.add(wall);
    });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 3.6), mat("#e7d3b0"));
    ceil.position.y = 2.45;
    inside.add(ceil);
    if (PE.propKit && PE.propKit.createBatch) {
      const fb = PE.propKit.createBatch();
      PE.propKit.addCBox(fb, 1.18, 0.1, 0.3, 0.02, 1.45, 1.72, -1.55, "#b9895a", 0, 0, 0);
      PE.propKit.addCBox(fb, 0.18, 0.24, 0.16, 0.02, 1.15, 1.88, -1.52, "#2a4a6a", 0, 0, 0);
      PE.propKit.addCBox(fb, 1.38, 1.18, 0.44, 0.05, -1.4, 0.62, -1.5, "#6b5446", 0, 0, 0);
      PE.propKit.addCBox(fb, 1.5, 0.12, 0.54, 0.03, -1.4, 1.24, -1.48, "#8c7566", 0, 0, 0);
      PE.propKit.addLiner(fb, 0.86, 0.68, 0.24, -1.4, 0.84, -1.36, "+z", 0.05, "#2c2219", 0.01);
      PE.propKit.addCBox(fb, 1.64, 0.14, 0.72, 0.03, 1.15, 0.85, -1.35, "#a67c52", 0, 0, 0);
      PE.propKit.addCBox(fb, 0.14, 0.72, 0.14, 0.02, 0.55, 0.4, -1.35, "#8a603a", 0, 0, 0);
      PE.propKit.addCBox(fb, 0.14, 0.72, 0.14, 0.02, 1.75, 0.4, -1.35, "#8a603a", 0, 0, 0);
      inside.add(PE.propKit.batchToMesh(fb, PE.propKit.lambertMaterial(), "v55-cabin-furn"));
    } else {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.28), boards);
      shelf.position.set(1.45, 1.72, -1.55);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.14), mat("#2a4a6a"));
      book.position.set(1.15, 1.88, -1.52);
      inside.add(shelf, book);
      add(inside, new THREE.BoxGeometry(1.3, 1.15, 0.4), "#5c4638", -1.4, 0.62, -1.5);
      add(inside, new THREE.BoxGeometry(1.6, 0.12, 0.7), "#a67c52", 1.15, 0.85, -1.35);
      add(inside, new THREE.BoxGeometry(0.12, 0.7, 0.12), "#a67c52", 0.55, 0.4, -1.35);
      add(inside, new THREE.BoxGeometry(0.12, 0.7, 0.12), "#a67c52", 1.75, 0.4, -1.35);
    }
    const fireMat = new THREE.MeshLambertMaterial({ color: "#ffd27a", emissive: "#ff6a1a", emissiveIntensity: 1.4 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 8), fireMat);
    flame.position.set(-1.4, 1.15, -1.28);
    const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 6), new THREE.MeshBasicMaterial({ color: "#fff1c2" }));
    flame2.position.set(-1.28, 1.22, -1.22);
    inside.add(flame, flame2);
    const fireLight = new THREE.PointLight("#ffb060", 2.4, 7, 2);
    fireLight.position.set(-1.4, 1.45, -1.05);
    inside.add(fireLight);

    const thermo = add(inside, new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), "#e23b3b", 0.7, 1.25, -1.45);
    thermo.name = "v55-thermometer";
    const baro = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), mat("#f7f1e4"));
    baro.rotation.x = Math.PI / 2;
    baro.position.set(1.15, 1.35, -1.48);
    inside.add(baro);
    add(inside, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), "#9fd4f2", 1.55, 1.15, -1.4);
    const vane = add(inside, new THREE.BoxGeometry(0.45, 0.05, 0.08), "#e7e2d4", 1.7, 1.7, -1.4);
    vane.name = "v55-vane";
    const medal = new THREE.Group();
    medal.name = "v55-medal";
    medal.visible = false;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), mat("#f2c14e"));
    disc.rotation.x = Math.PI / 2;
    const flake = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat("#f7fbff"));
    flake.position.z = 0.04;
    medal.add(disc, flake);
    medal.position.set(1.15, 1.02, -1.15);
    inside.add(medal);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.55), new THREE.MeshBasicMaterial({ color: "#fff4c8", transparent: true, opacity: 0.85 }));
    glass.position.set(-0.2, 1.55, -1.68);
    inside.add(glass);
    const label = signBoard("Weather Watch");
    label.position.set(-1.15, 2.05, -1.66);
    label.scale.set(0.55, 0.38, 0.55);
    inside.add(label);
    const aurora = buildAurora();
    aurora.position.set(-1.25, 0, -0.55);
    aurora.rotation.y = 0.4;
    inside.add(aurora);
    g.add(inside);
    return g;
  }
  function channelBoat() {
    const g = PE.v54 && PE.v54.makeSwan ? PE.v54.makeSwan() : new THREE.Group();
    g.name = "v55-channel-swan";
    g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return g;
  }
  function dockSwan() {
    const g = new THREE.Group();
    const white = new THREE.MeshLambertMaterial({ color: "#f7fbff" });
    const hull = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.05, 0), new THREE.Vector2(0.5, 0.15), new THREE.Vector2(0.7, 0.4)
    ], 12), white);
    hull.scale.set(1.2, 0.7, 1.6);
    hull.position.y = 0.2;
    g.add(hull);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), white);
    head.position.set(0, 1.3, 0.9);
    g.add(head);
    return g;
  }
  function gateSign(title, sub) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1d4e89";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#e7f6ff";
    ctx.fillRect(28, 28, 968, 456);
    ctx.strokeStyle = "#1d4e89";
    ctx.lineWidth = 18;
    ctx.strokeRect(48, 48, 928, 416);
    ctx.fillStyle = "#16324f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 132px Trebuchet MS, sans-serif";
    ctx.fillText(title, 512, 210);
    ctx.font = "700 84px Trebuchet MS, sans-serif";
    ctx.fillText(sub, 512, 340);
    const tex = new THREE.CanvasTexture(c);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    board.position.y = 2.85;
    board.userData.tex = tex;
    const g = new THREE.Group();
    if (PE.propKit && PE.propKit.createBatch) {
      const gb = PE.propKit.createBatch();
      [-1.76, 1.76].forEach((px) => {
        PE.propKit.addCBox(gb, 0.44, 0.28, 0.44, 0.06, px, 0.14, 0, "#d5e2ee", 0, 0, 0);
        PE.propKit.addCBox(gb, 0.22, 3.68, 0.22, 0.04, px, 1.96, 0, "#5c3a24", 0, 0, 0);
        PE.propKit.addLiner(gb, 0.34, 0.12, 0.34, px, 0.28, 0, "+y", 0.03, "#2c2219", 0.01);
      });
      PE.propKit.addCBox(gb, 3.74, 0.16, 0.26, 0.03, 0, 1.96, 0, "#8d5a34", 0, 0, 0);
      PE.propKit.addCBox(gb, 3.86, 0.22, 0.32, 0.04, 0, 3.78, 0, "#6b4632", 0, 0, 0);
      PE.propKit.addCBox(gb, 3.96, 0.14, 0.38, 0.04, 0, 3.94, 0, "#f2f8ff", 0, 0, 0);
      g.add(PE.propKit.batchToMesh(gb, PE.propKit.lambertMaterial(), "v55-gate-sign-frame"));
    } else {
      add(g, new THREE.CylinderGeometry(0.1, 0.12, 2.8, 8), "#5c3a24", -1.5, 1.4, 0);
      add(g, new THREE.CylinderGeometry(0.1, 0.12, 2.8, 8), "#5c3a24", 1.5, 1.4, 0);
    }
    g.add(board);
    return g;
  }
  function recolorAurora(mesh) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const onlyInk = mats.length > 0 && mats.every((m) => m && m.color && m.color.getHexString() === "4a2a3c");
    if (onlyInk) { mesh.visible = false; return; }
    const next = mats.map((m) => {
      if (!m) return m;
      const c = m.clone();
      if (!c.color) return c;
      const hex = c.color.getHexString();
      const r = c.color.r, g = c.color.g, b = c.color.b;
      const blonde = r > 0.72 && g > 0.45 && g < 0.92 && b < 0.55 && r > b + 0.2;
      if (hex === "4a2a3c" || hex === "ffdcc6" || (r > 0.9 && g > 0.75 && b > 0.65)) return c;
      const pink = r > 0.8 && b > 0.45 && r - g > 0.18;
      if (pink || hex === "ff5fa2" || hex === "ff3f8e") c.color.set("#7ec4ee");
      else if (hex === "fff5f8" || hex === "fffafc" || hex === "ffffff") c.color.set("#f3fbff");
      else if (blonde) c.color.set("#f4f1e4");
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  }
  function buildAurora() {
    const src = PE.princess;
    const g = new THREE.Group();
    g.name = "v55-aurora";
    if (src) {
      const body = src.clone(true);
      body.traverse((o) => { if (o.isMesh) recolorAurora(o); });
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      body.scale.copy(src.scale);
      const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 14), new THREE.MeshLambertMaterial({ color: "#e7f6ff", emissive: "#9fd4f2", emissiveIntensity: 0.45 }));
      tiara.position.set(0, 1.58, 0.02);
      tiara.rotation.x = Math.PI / 2;
      body.add(tiara);
      const flake = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      flake.position.set(0, 1.72, 0.03);
      body.add(flake);
      g.add(body);
    }
    return g;
  }


  function gateNote(text) {
    let el = document.getElementById("v55-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v55-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:30;background:#fffaf2;border:4px solid #7eb6f2;border-radius:16px;padding:10px 16px;font:700 18px Trebuchet MS,sans-serif;color:#1d3a5c;display:none;text-align:center;max-width:92vw";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }
  let arrivalUntil = 0;
  function gateUnlockText(have) {
    if (have < GATE_PRICE) {
      return "Unlock Frostmere: 40 coins (you have " + have + ", need " + (GATE_PRICE - have) + " more).";
    }
    return "Unlock Frostmere: 40 coins (you have " + have + ").";
  }
  function playUnlockChime() {
    try {
      if (typeof window === "undefined") return;
      if (/quiet=1/.test(window.location && window.location.search || "")) return;
      if (PE.sfx && (PE.sfx.muted || (typeof PE.sfx.isMuted === "function" && PE.sfx.isMuted()))) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const now = ctx.currentTime || 0;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.0001, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.36);
      });
      setTimeout(() => { if (ctx.close) ctx.close(); }, 900);
    } catch (_) { /* optional audio chime */ }
  }
  function spawnUnlockBurst() {
    if (motionPaused() || typeof document === "undefined") return;
    const layer = document.createElement("div");
    layer.id = "v55-unlock-burst";
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:fixed;left:50%;top:46%;width:0;height:0;z-index:30;pointer-events:none";
    const bits = [];
    for (let i = 0; i < 18; i++) {
      const bit = document.createElement("span");
      const size = 8 + Math.random() * 8;
      bit.textContent = "\u2744";
      bit.style.cssText = "position:absolute;left:0;top:0;color:#e8fbff;text-shadow:0 0 6px #9ceeff;font-size:" + size.toFixed(1) + "px;opacity:0.95";
      layer.appendChild(bit);
      const a = Math.random() * Math.PI * 2;
      bits.push({ el: bit, vx: Math.cos(a) * (1.6 + Math.random() * 2.2), vy: -1.2 - Math.random() * 2.2 });
    }
    document.body.appendChild(layer);
    let step = 0;
    const maxSteps = 28;
    function tick() {
      step += 1;
      bits.forEach((b) => {
        b.vy += 0.12;
        const x = b.vx * step * 2.2;
        const y = b.vy * step * 2.2;
        b.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (step * 9) + "deg)";
        b.el.style.opacity = String(Math.max(0, 1 - step / maxSteps));
      });
      if (step < maxSteps) requestAnimationFrame(tick);
      else if (layer.parentNode) layer.parentNode.removeChild(layer);
    }
    requestAnimationFrame(tick);
  }
  function refreshGateNote() {
    if (mode !== "home" || !nearHomeGate()) {
      const el = document.getElementById("v55-note");
      if (el && /Unlock Frostmere|enter Frostmere|Look for Aurora/.test(el.textContent || "")) gateNote("");
      return;
    }
    if (gateOpen()) {
      gateNote(isTouch() ? "Tap to enter Frostmere" : "Press E to enter Frostmere");
      return;
    }
    gateNote(gateUnlockText(coins()));
  }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      gateNote(gateUnlockText(have));
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    const v = ensure();
    v.gate = 1;
    persist();
    hud();
    playUnlockChime();
    spawnUnlockBurst();
    gateNote("Frostmere unlocked! Follow the path to Aurora at Weather Watch.");
    return true;
  }
  let holdSpawn = 0;
  window.addEventListener("keydown", (e) => {
    if (homeHold && /^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.code || "")) {
      homeHold = null;
    }
  }, true);
  window.addEventListener("pointerdown", (e) => {
    if (homeHold && e.target && e.target.closest && e.target.closest("#joy")) {
      homeHold = null;
    }
  }, true);
  let homeHold = null;
  function clearHold() {
    homeHold = null;
    holdSpawn = 0;
    returnBlock = 0;
    camLock = null;
  }
  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
    ["care-prompt", "swan-exit", "v54-note"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
  }
  function adoptObstacles() {
    const list = PE.obstacles;
    const cols = world && world.userData.cols;
    if (!list || !cols) return;
    if (!list._v55home) list._v55home = list.slice();
    list.length = 0;
    cols.forEach((c) => list.push(c));
  }
  function releaseObstacles() {
    const list = PE.obstacles;
    if (!list || !list._v55home) return;
    list.length = 0;
    list._v55home.forEach((c) => list.push(c));
    delete list._v55home;
  }
  let channel = null;
  let channelSwan = null;
  let returnBlock = 0;
  function placeChannel() {
    if (!channel || !PE.princess) return;
    const t = performance.now() / 1000;
    const bob = PE.v54 && PE.v54.swell ? PE.v54.swell(channel.x, channel.z, t) : Math.sin(t * 2) * 0.03;
    const lean = PE.v54 && PE.v54.swellLean ? PE.v54.swellLean(channel.x, channel.z, t) : { roll: 0, pitch: 0 };
    PE.princess.position.set(channel.x, 0.78 + bob, channel.z);
    PE.princess.rotation.y = channel.yaw;
    if (channelSwan) {
      channelSwan.visible = true;
      channelSwan.position.set(channel.x, 0.1 + bob + Math.sin(t * 1.7) * 0.035, channel.z);
      channelSwan.rotation.set(lean.pitch * 0.65, channel.yaw + Math.sin(t * 1.15) * 0.05, -lean.roll * 0.85);
    }
    const parked = world && world.getObjectByName("v55-dock-swan");
    if (parked) parked.visible = false;
  }
  function beginChannel() {
    holdSpawn = 0;
    endBoats();
    channel = { x: 0, z: -38, yaw: 0, cruise: 0 };
    placeChannel();
  }
  function endChannel(stepOff) {
    channel = null;
    if (channelSwan) channelSwan.visible = false;
    const parked = world && world.getObjectByName("v55-dock-swan");
    if (parked) parked.visible = !!stepOff;
    if (stepOff && PE.princess) {
      PE.princess.position.set(2.3, 0.62, -37.2);
      if (PE.camera && PE.camera.userData.v54fov && PE.camera.fov !== PE.camera.userData.v54fov) {
        PE.camera.fov = PE.camera.userData.v54fov;
        PE.camera.updateProjectionMatrix();
      }
      if (PE.camera) PE.camera.userData.v54chase = 0;
    }
  }
  function steerChannel(dt) {
    if (!channel || interior || busy) return;
    if (PE.learn && PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) return;
    const a = PE.v54 && PE.v54.axes ? PE.v54.axes() : { fwd: 0, side: 0 };
    channel.yaw += a.side * 1.8 * dt;
    const target = a.fwd * 11.25;
    const cap = 28 * dt;
    const d = target - channel.cruise;
    channel.cruise += Math.abs(d) <= cap ? d : Math.sign(d) * cap;
    channel.x += Math.sin(channel.yaw) * channel.cruise * dt;
    channel.z += Math.cos(channel.yaw) * channel.cruise * dt;
    channel.x = Math.max(-2.3, Math.min(2.3, channel.x));
    if (channel.z > -33.2) {
      channel.z = -33.2;
      if (channel.cruise > 0 && Math.cos(channel.yaw) > 0) channel.cruise = 0;
    }
    const vz = Math.cos(channel.yaw) * channel.cruise;
    if (channel.z < -46.15 && vz < -0.8) {
      endChannel(false);
      leave(true);
      return;
    }
    if (channel.z < -46.15) channel.z = -46.15;
    placeChannel();
  }
  function enter(byBoat, restore) {
    if (mode === "frostmere" || busy) return false;
    if (!restore && !payGate()) return false;
    homeHold = null;
    if (PE.v56 && typeof PE.v56.clearHold === "function") PE.v56.clearHold();
    if (PE.v57 && typeof PE.v57.clearHold === "function") PE.v57.clearHold();
    hud();
    busy = true;
    endBoats();
    fade(true, () => {
      homeHold = null;
      endBoats();
      releaseCastle();
      parkHome();
      world = buildFrost();
      PE.scene.add(world);
      if (PE.fixes && PE.fixes.softenParticles) PE.fixes.softenParticles(world);
      adoptObstacles();
      if (savedFog === undefined && PE.scene) {
        savedFog = PE.scene.fog && PE.scene.fog.clone ? PE.scene.fog.clone() : (PE.scene.fog || null);
      }
      if (savedBg === undefined && PE.scene) {
        savedBg = PE.scene.background && PE.scene.background.clone ? PE.scene.background.clone() : (PE.scene.background || null);
      }
      PE.scene.fog = new THREE.Fog("#c5e4fb", 36, 110);
      PE.scene.background = new THREE.Color("#6f97b8");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
      mode = "frostmere";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("frostmere", true);
      interior = false;
      talk = 0;
      const v = ensure();
      v.world = "frostmere";
      v.boat = byBoat ? 1 : 0;
      v.pos = byBoat ? { x: 0, y: 0.62, z: -38 } : { x: 0, y: 0, z: -40 };
      const p = PE.princess;
      if (p) {
        p.position.set(v.pos.x, v.pos.y, v.pos.z);
        p.rotation.y = byBoat ? Math.PI : 0;
      }
      const dog = biscuit();
      if (dog) {
        dog.position.set(v.pos.x + 0.8, 0, v.pos.z + 0.4);
        dog.rotation.set(0, 0, 0);
      }
      if (byBoat) beginChannel();
      persist();
      refreshMedal();
      camLock = null;
      arrivalUntil = (!restore && !byBoat && !motionPaused()) ? ((typeof performance !== "undefined" ? performance.now() : Date.now()) + 2200) : 0;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(byBoat, fountain) {
    if (mode !== "frostmere" || busy) return;
    busy = true;
    endBoats();
    fade(true, () => {
      endBoats();
      interior = false;
      talk = 0;
      releaseObstacles();
      if (world) {
        const sky = world.userData.sky;
        disposeTree(world);
        disposeTree(sky);
        world = null;
      }
      restoreHome();
      mode = "home";
      if (PE.v54 && PE.v54.restoreShellHidden) PE.v54.restoreShellHidden();
      if (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.cleanupReturnState) window.PEZoneKit.guards.cleanupReturnState("frostmere");
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("frostmere", false);
      const v = ensure();
      v.world = "home";
      v.boat = 0;
      const retSpawn = (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.RETURN_SPAWN) || { x: 8.08, z: 8.14 };
      const spot = fountain ? { x: retSpawn.x, z: retSpawn.z } : { x: GATE.x + 4, z: GATE.z + 3 };
    if (fountain && PE.v54 && PE.v54.triggerReturnRipple) PE.v54.triggerReturnRipple(spot.x, spot.z);
      const y = groundAt(spot.x, spot.z);
      v.pos = { x: spot.x, y: y, z: spot.z };
      if (!byBoat) {
        if (PE.princess) PE.princess.position.set(spot.x, y, spot.z);
        homeHold = { x: spot.x, y: y, z: spot.z, n: 20 };
      }
      const dog = biscuit();
      if (dog && !byBoat) {
        dog.position.set(spot.x + 0.8, y, spot.z + 0.6);
        const yaw = dog.rotation.y;
        dog.rotation.set(0, yaw, 0);
      }
      if (byBoat) {
        returnBlock = 90;
        if (PE.care && PE.care.own && PE.care.own("swans") && PE.care.act && !(PE.care.boat.on && PE.care.boat.on())) PE.care.act("swans");
        if (PE.v54 && PE.v54.start) PE.v54.start(0.12);
      }
      const exit = document.getElementById("castle-exit-btn");
      if (exit) exit.classList.remove("show");
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
  }
  function fade(on, done) {
    let el = document.getElementById("v55-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v55-fade";
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .32s ease;background:radial-gradient(circle at 50% 40%, rgba(180,255,220,.2), rgba(40,80,160,.82) 55%, #071428 100%)";
      document.body.appendChild(el);
    }
    el.style.opacity = on ? "1" : "0";
    if (!on) {
      setTimeout(done, 340);
      return;
    }
    // Commit style and wait for an opaque frame to paint before running
    // the synchronous kingdom swap (prevents repeat entries from skipping #v55-fade).
    void el.offsetWidth;
    let fired = false;
    let waitTimer = 0;
    let capTimer = 0;
    let rafId = 0;
    const finish = () => {
      if (fired) return;
      fired = true;
      clearTimeout(waitTimer);
      clearTimeout(capTimer);
      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId);
      done();
    };
    const afterPaint = () => {
      if (fired) return;
      if (typeof requestAnimationFrame === "function") {
        rafId = requestAnimationFrame(() => {
          rafId = requestAnimationFrame(finish);
        });
      } else {
        finish();
      }
    };
    const waitOpaque = () => {
      if (fired) return;
      const op = typeof getComputedStyle === "function" ? parseFloat(getComputedStyle(el).opacity) : 1;
      if (!Number.isFinite(op) || op >= 0.98) afterPaint();
      else if (typeof requestAnimationFrame === "function") rafId = requestAnimationFrame(waitOpaque);
      else finish();
    };
    waitTimer = setTimeout(waitOpaque, 380);
    capTimer = setTimeout(finish, 1800);
  }

  function nearHomeGate() {
    if (!PE.princess || mode !== "home") return false;
    return Math.hypot(PE.princess.position.x - GATE.x, PE.princess.position.z - GATE.z) < 5.2;
  }
  function nearReturn() {
    if (!PE.princess || mode !== "frostmere" || interior) return false;
    return Math.hypot(PE.princess.position.x, PE.princess.position.z + 46) < 4.2;
  }
  function auroraAt() {
    const a = world && world.getObjectByName("v55-aurora");
    if (!a) return null;
    const v = new THREE.Vector3();
    a.getWorldPosition(v);
    return v;
  }
  function nearAurora() {
    if (!interior || !PE.princess) return false;
    const a = auroraAt();
    if (!a) return false;
    return Math.hypot(PE.princess.position.x - a.x, PE.princess.position.z - a.z) < 2.1;
  }
  function nearDoor() {
    if (!interior || !PE.princess) return false;
    return Math.hypot(PE.princess.position.x - 18, PE.princess.position.z + 6.35) < 1.55;
  }
  function nextSpot() {
    const v = bag();
    const found = (v && v.found) || {};
    return QUEST.find((s) => !found[s.id]) || null;
  }
  function nearSpot() {
    if (mode !== "frostmere" || interior || !PE.princess) return null;
    const p = PE.princess.position;
    let best = null;
    let bestD = 6.5;
    QUEST.forEach((s) => {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < bestD) { bestD = d; best = s; }
    });
    return best;
  }
  function claimSpot(spot) {
    const v = ensure();
    if (!v.found) v.found = {};
    const fresh = !v.found[spot.id];
    v.found[spot.id] = 1;
    let pay = 0;
    const earned = Object.keys(v.found).length;
    if (fresh && earned <= QUEST.length) {
      pay = 1;
      PE.state().score = coins() + pay;
      hud();
    }
    persist();
    gateNote(spot.line + (pay ? " +1 coin" : ""));
    return { ok: true, spot: spot.id, pay, score: coins() };
  }
  function tryUse() {
    if (busy || lesson) return false;
    if (mode === "home" && nearHomeGate()) {
      const riding = PE.v54.riding && PE.v54.riding();
      if (riding && !(PE.v54.bag && PE.v54.bag().frost)) return false;
      return enter(!!riding);
    }
    if (mode === "frostmere" && channel && PE.princess) {
      const away = Math.hypot(PE.princess.position.x - channel.x, PE.princess.position.z - channel.z);
      if (away > 3.2) endChannel(false);
      else if (Math.hypot(channel.x, channel.z + 38) < 2.8) {
        endChannel(true);
        return true;
      } else return false;
    }
    if (mode === "frostmere" && nearReturn() && !interior) {
      leave(false);
      return true;
    }
    if (mode === "frostmere" && interior && nearAurora()) {
      if (!talk) {
        talk = 1;
        showTalk("Hello, Amara. The sky is thick with snow today. Want to read it with me?");
        return true;
      }
      hideTalk();
      openLesson();
      return true;
    }
    if (mode === "frostmere" && interior && nearDoor()) {
      setInterior(false);
      return true;
    }
    if (mode === "frostmere" && !interior && PE.princess) {
      const d = Math.hypot(PE.princess.position.x - 18, PE.princess.position.z + 8);
      if (d < 3.2) { setInterior(true); return true; }
      const proof = nearProof();
      if (proof) {
        const done = bag() && bag().quest && bag().quest[proof.id];
        if (done) gateNote(proof.name + " is already proved. 0 coins.");
        else openProof(proof.id);
        return true;
      }
      const spot = nearSpot();
      if (spot) { claimSpot(spot); return true; }
    }
    return false;
  }
  function showTalk(text) {
    let el = document.getElementById("v55-talk");
    if (!el) {
      el = document.createElement("div");
      el.id = "v55-talk";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
  }
  function hideTalk() {
    const el = document.getElementById("v55-talk");
    if (el) el.classList.remove("show");
  }
  function setInterior(on) {
    if (on && channel) endChannel(false);
    interior = on;
    talk = 0;
    hideTalk();
    if (!world) return;
    const cabin = world.getObjectByName("v55-cabin");
    if (!cabin) return;
    const out = cabin.getObjectByName("v55-cabin-out");
    const inn = cabin.getObjectByName("v55-cabin-in");
    if (out) out.visible = !on;
    if (inn) inn.visible = on;
    if (PE.princess) {
      if (on) {
        PE.princess.position.set(18.8, 0.7, -7.5);
        collectPostcard("fm_aurora");
      } else {
        PE.princess.position.set(18, 0.7, -5.6);
      }
    }
  }

  function poll() {
    if (PE.camera) PE.camera.userData.v51hold = mode === "frostmere";
    if (mode === "frostmere") {
      releaseCastle();
      tintFrost(true);
      const flakes = world && world.userData.flakes;
      if (flakes && !motionPaused()) {
        const arr = flakes.geometry.attributes.position;
        for (let i = 0; i < arr.count; i++) {
          let y = arr.getY(i) - 0.045;
          if (y < 0.3) y = 16;
          arr.setY(i, y);
        }
        arr.needsUpdate = true;
      }
    } else tintFrost(false);
    if (homeHold && PE.princess) {
      const otherZone = (PE.v56 && PE.v56.world && PE.v56.world() !== "home")
        || (PE.v57 && PE.v57.world && PE.v57.world() !== "home")
        || (PE.sunridge && PE.sunridge.world && PE.sunridge.world() !== "home")
        || (window.PEZoneKit && window.PEZoneKit.isAnyZoneActive && window.PEZoneKit.isAnyZoneActive());
      if (otherZone || mode !== "home") {
        homeHold = null;
      } else {
        PE.princess.position.set(homeHold.x, homeHold.y, homeHold.z);
        homeHold.n -= 1;
        if (homeHold.n <= 0) homeHold = null;
      }
    }
    if (returnBlock > 0) returnBlock -= 1;
    const exitEarly = document.getElementById("castle-exit-btn");
    if (exitEarly) {
      if (mode === "frostmere") {
        exitEarly.classList.remove("show");
        exitEarly.dataset.v55on = "";
      } else if (exitEarly.dataset.v55on === "1") {
        exitEarly.classList.remove("show");
        exitEarly.dataset.v55on = "";
      }
    }
    if (busy) return;
    if (mode === "home" && returnBlock <= 0 && PE.v54.riding && PE.v54.riding()) {
      const pose = PE.v54.pose();
      const open = PE.v54.bag && PE.v54.bag().frost;
      if (pose && open && Math.hypot(pose.x - GATE.x, pose.z - GATE.z) < 6) enter(true);
    }
    if (mode === "frostmere" && PE.princess) {
      const dogUp = biscuit();
      if (dogUp) {
        const yaw = dogUp.rotation.y;
        dogUp.rotation.set(0, yaw, 0);
      }
      if (channel) steerChannel(0.016);
      else endBoats();
      if (holdSpawn > 0 && !channel) {
        holdSpawn -= 1;
        PE.princess.position.set(0, 0.62, -38);
      }
      const p = PE.princess.position;
      const r = Math.hypot(p.x, p.z);
      if (!interior && r > 50) {
        p.x *= 50 / r;
        p.z *= 50 / r;
      }
      if (!channel) pushFrost(p);
      const v = bag();
      if (v && v.world === "frostmere") v.pos = { x: p.x, y: p.y, z: p.z };
      if (!interior) {
        if (Math.hypot(p.x, p.z + 45.5) < 4.5) collectPostcard("fm_snowflake");
        if (Math.hypot(p.x + 8, p.z + 28) < 6.5) collectPostcard("fm_penguin");
        if (Math.hypot(p.x - 18, p.z + 8) < 6.5) collectPostcard("fm_aurora");
        const pcMarks = world && world.getObjectByName("v55-postcard-markers");
        if (pcMarks && pcMarks.userData && pcMarks.userData.spots) {
          const pcApi = window.PrincessExplorer && window.PrincessExplorer.postcards;
          const spots = pcMarks.userData.spots;
          let mask = 0;
          for (let i = 0; i < spots.length; i++) {
            if (pcApi && typeof pcApi.has === "function" && pcApi.has(spots[i].id)) mask |= (1 << i);
          }
          const allDone = mask === (1 << spots.length) - 1;
          const paused = motionPaused();
          const changed = !pcMarks.userData.initialized || mask !== pcMarks.userData.lastCollectedMask;
          if (changed || (!allDone && !paused)) {
            const t = paused ? 0 : (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.003;
            const pmDummy = pcMarks.userData.dummy || (pcMarks.userData.dummy = new THREE.Object3D());
            const pcOut = pcMarks.userData.outline || (world && world.getObjectByName("v55-postcard-markers-outline"));
            for (let i = 0; i < spots.length; i++) {
              const sp = spots[i];
              if (mask & (1 << i)) {
                pmDummy.position.set(sp.x, -40, sp.z);
                pmDummy.scale.set(0.001, 0.001, 0.001);
                pmDummy.rotation.set(0, 0, 0);
                pmDummy.updateMatrix();
                pcMarks.setMatrixAt(i, pmDummy.matrix);
                if (pcOut) pcOut.setMatrixAt(i, pmDummy.matrix);
              } else {
                const dist = Math.hypot(p.x - sp.x, p.z - sp.z);
                const pulse = !paused && dist < 10.0 ? 1 + Math.sin(t * 2.4 + i) * 0.14 : 1;
                pmDummy.position.set(sp.x, snowH(sp.x, sp.z) + 2.25 + (paused ? 0 : Math.sin(t + i * 1.7) * 0.16), sp.z);
                pmDummy.scale.set(pulse, pulse, pulse);
                pmDummy.rotation.set(0, t * 0.8 + i, 0);
                pmDummy.updateMatrix();
                pcMarks.setMatrixAt(i, pmDummy.matrix);
                if (pcOut) {
                  pmDummy.scale.set(pulse * 1.18, pulse * 1.18, pulse * 1.18);
                  pmDummy.updateMatrix();
                  pcOut.setMatrixAt(i, pmDummy.matrix);
                }
              }
            }
            pcMarks.userData.lastCollectedMask = mask;
            pcMarks.userData.initialized = true;
            pcMarks.instanceMatrix.needsUpdate = true;
            if (pcOut) pcOut.instanceMatrix.needsUpdate = true;
          }
        }
      }
      fadePines();
      bobHerds(world);
      const mark = world && world.getObjectByName("v55-next");
      const nxt = nextSpot();
      if (mark && nxt) {
        if (!motionPaused()) {
          const mt = (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.0022;
          const s = 1 + Math.sin(mt * 2.2) * 0.1;
          mark.position.set(nxt.x, 0.25 + Math.sin(mt * 1.8) * 0.05, nxt.z);
          mark.scale.set(s, s, 1);
          mark.rotation.z = mt * 0.5;
        } else {
          mark.position.set(nxt.x, 0.25, nxt.z);
          mark.scale.set(1, 1, 1);
        }
      }
      const quest = document.getElementById("v55-quest");
      if (quest) {
        quest.style.display = "block";
        const proof = nextProof();
        const proofLine = proof ? "Proof: " + proof.name : "Master Weather Watcher";
        const visitLine = nxt ? "Next: " + nxt.name : "You visited every spot.";
        const qPcMarks = world && world.getObjectByName("v55-postcard-markers");
        const qPcApi = window.PrincessExplorer && window.PrincessExplorer.postcards;
        const nearPc = !!(qPcMarks && qPcMarks.userData && qPcMarks.userData.spots && qPcApi && typeof qPcApi.has === "function" && qPcMarks.userData.spots.some((sp) => !qPcApi.has(sp.id) && Math.hypot(p.x - sp.x, p.z - sp.z) < 11.0));
        quest.textContent = proofLine + "\n" + visitLine + (nearPc ? " · postcard nearby" : "");
      }
    } else {
      const quest = document.getElementById("v55-quest");
      if (quest) quest.style.display = "none";
    }
    refreshGateNote();
    hushWorlds();
    const extra = document.getElementById("v55-e");
    if (extra) extra.style.display = "none";
    const act = document.getElementById("act");
    const hint = document.getElementById("act-hint");
    const label = actionLabel();
    if (act && hint) {
      if (label) {
        act.classList.add("ready");
        act.classList.remove("idle");
        hint.textContent = label;
      }
    }
    const exit = document.getElementById("castle-exit-btn");
    if (exit) {
      if (mode === "frostmere") {
        exit.classList.remove("show");
        exit.dataset.v55on = "";
      } else if (exit.dataset.v55on === "1") {
        exit.classList.remove("show");
        exit.dataset.v55on = "";
      }
    }
  }
  function hushWorlds() {
    const bar = document.getElementById("prompt");
    const care = document.getElementById("care-prompt");
    if (mode === "frostmere") {
      if (bar && !bar.classList.contains("hidden")) bar.classList.add("hidden");
      if (bar) bar.style.pointerEvents = "none";
      if (care) care.style.display = "none";
    } else if (bar) bar.style.pointerEvents = "";
  }
  function isTouch() {
    if (typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("touch")) return true;
    if (typeof window === "undefined") return false;
    return "ontouchstart" in window
      || !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
      || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
  }
  function actionVerb() {
    return isTouch() ? "Tap" : "Press E";
  }
  function actionLabel() {
    if (lesson) return "";
    const act = actionVerb();
    if (channel) return Math.hypot(channel.x, channel.z + 38) < 2.8 ? act + " to step onto the dock" : "";
    if (mode === "home" && nearHomeGate()) return gateOpen() ? act + " to enter" : act + " to unlock";
    if (mode === "frostmere" && interior && nearAurora()) return talk ? "Start lesson" : "Talk to Aurora";
    if (mode === "frostmere" && interior && nearDoor()) return "Go outside";
    if (mode === "frostmere" && !interior && PE.princess && Math.hypot(PE.princess.position.x - 18, PE.princess.position.z + 8) < 3.2) return "Go inside";
    if (mode === "frostmere" && nearReturn()) return "Go home";
    const proof = nearProof();
    if (proof) return "Prove it";
    const spot = nearSpot();
    const shortHints = {
      channel: "Touch ice",
      penguins: "Spot penguin",
      tracks: "Follow tracks",
      stones: "Cross stones",
      rink: "Glide",
      hollow: "Find star",
      ridge: "Look out"
    };
    if (spot && shortHints[spot.id]) return shortHints[spot.id];
    if (spot) return String(spot.prompt || "").replace(/^Press E\b/i, act);
    return "";
  }
  function pushFrost(p) {
    const cols = world && world.userData.cols;
    if (!cols || interior) return;
    for (let n = 0; n < 3; n++) {
      cols.forEach((c) => {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const d = Math.hypot(dx, dz);
        const need = c.r + 0.45;
        if (d < need) {
          const k = d > 0.001 ? d : 1;
          p.x = c.x + (dx / k) * need;
          p.z = c.z + (dz / k) * need;
        }
      });
    }
  }
  function fadePines() {
    const mesh = world && world.userData.pineMesh;
    const pines = world && world.userData.pines;
    if (!mesh || !pines || !PE.camera || !PE.princess) return;
    const cam = PE.camera.position;
    const p = PE.princess.position;
    const high = cam.y > 16;
    const dummy = new THREE.Object3D();
    pines.forEach((tree, i) => {
      let s = tree[2];
      let hide = false;
      if (!high && !interior) {
        const ax = cam.x, az = cam.z, bx = p.x, bz = p.z;
        const abx = bx - ax, abz = bz - az;
        const ab2 = abx * abx + abz * abz || 1;
        let t = ((tree[0] - ax) * abx + (tree[1] - az) * abz) / ab2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t, cz = az + abz * t;
        const along = Math.hypot(tree[0] - cx, tree[1] - cz);
        const nearCam = Math.hypot(tree[0] - ax, tree[1] - az);
        const reach = 1.6 + tree[2] * 1.4;
        if ((along < reach && t < 0.97) || nearCam < 14) hide = true;
      }
      dummy.position.set(tree[0], hide ? -40 : 0, tree[1]);
      dummy.scale.set(hide ? 1 : s, hide ? 1 : s, hide ? 1 : s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    fadeClose(PE.princess, cam);
    fadeClose(world && world.getObjectByName("v55-aurora"), cam);
    PROOF_SPOTS.forEach((spot) => fadeClose(world.getObjectByName("v55-proof-" + spot.id), cam));
  }
  function fadeClose(root, cam) {
    if (!root || !cam || cam.y > 12) {
      if (root) root.visible = true;
      return;
    }
    const w = new THREE.Vector3();
    root.getWorldPosition(w);
    root.visible = cam.distanceTo(w) > 0.6;
  }

  function frameCam() {
    if (mode !== "frostmere" || !PE.camera) return;
    if (PE.camera.userData.v55fov && camLock !== "talk" && String(camLock || "").indexOf("cabin") !== 0) {
      if (PE.camera.fov !== PE.camera.userData.v55fov) {
        PE.camera.fov = PE.camera.userData.v55fov;
        PE.camera.updateProjectionMatrix();
      }
    }
    releaseCastle();
    if (!frostBg) frostBg = new THREE.Color("#5aa6ea");
    if (PE.scene.background !== frostBg) PE.scene.background = frostBg;
    if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
    if (camLock === "hold") {
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "ground") {
      PE.camera.position.set(-2, 2.8, 4);
      PE.camera.lookAt(-8, 1.3, -20);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "aerial" || camLock === "map") {
      PE.camera.position.set(0, 48, 30);
      PE.camera.lookAt(0, 0, 0);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "gate") {
      PE.camera.position.set(0.8, 3.0, -25.0);
      PE.camera.lookAt(1.5, 2.25, -46);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "pair") {
      const aurora = world && world.getObjectByName("v55-aurora");
      if (aurora) {
        aurora.position.set(-16.6, -0.7, -1.6);
        aurora.rotation.y = 0;
      }
      if (PE.princess) {
        PE.princess.position.set(-0.9, 0, -9.6);
        PE.princess.rotation.y = 0;
      }
      PE.camera.position.set(-0.2, 1.55, -6.2);
      PE.camera.lookAt(-0.3, 1.2, -9.6);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "cabin" || camLock === "cabin-s" || camLock === "cabin-n" || camLock === "cabin-e" || camLock === "cabin-w") {
      const face = {
        cabin: [18.0, 2.55, -6.28, 17.9, 1.85, -8.85],
        "cabin-s": [18.0, 2.55, -6.28, 17.9, 1.85, -8.85],
        "cabin-n": [16.42, 2.02, -6.72, 18.45, 1.22, -8.45],
        "cabin-e": [19.65, 2.5, -7.2, 17.3, 1.6, -8.5],
        "cabin-w": [16.4, 2.5, -7.15, 18.5, 1.6, -8.55]
      }[camLock];
      if (!PE.camera.userData.v55fov) PE.camera.userData.v55fov = PE.camera.fov;
      PE.camera.fov = 72;
      PE.camera.updateProjectionMatrix();
      if (PE.princess) {
        const north = camLock === "cabin-n";
        PE.princess.position.set(north ? 18.7 : 17.55, 0.7, north ? -8.45 : -8.15);
        PE.princess.rotation.y = north ? -1.1 : 0.35;
      }
      const aurora = world && world.getObjectByName("v55-aurora");
      if (aurora) {
        const north = camLock === "cabin-n";
        aurora.position.set(north ? 0.15 : -1.45, 0, north ? -0.15 : -0.85);
        aurora.rotation.y = north ? -0.8 : -0.35;
      }
      PE.camera.position.set(face[0], face[1], face[2]);
      PE.camera.lookAt(face[3], face[4], face[5]);
      PE.camera.position.set(face[0], face[1], face[2]);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      fadePines();
      return;
    }
    if (camLock === "talk") {
      if (PE.princess) {
        PE.princess.position.set(18.65, 0.7, -8.75);
        PE.princess.rotation.y = 0.2;
      }
      const aurora = world && world.getObjectByName("v55-aurora");
      if (aurora) {
        aurora.position.set(-1.7, 0, -0.95);
        aurora.rotation.y = -0.15;
      }
      if (!PE.camera.userData.v55fov) PE.camera.userData.v55fov = PE.camera.fov;
      PE.camera.fov = 78;
      PE.camera.updateProjectionMatrix();
      PE.camera.position.set(17.3, 2.05, -6.28);
      PE.camera.lookAt(17.55, 1.72, -8.9);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      fadePines();
      return;
    }
    if (camLock === "fox" || camLock === "basin" || camLock === "penguin" || camLock === "bear") {
      const spot = {
        fox: [4.2, 1.55, 17.4, 8.0, 0.55, 21.8, 11.4, 0.35, 24.6],
        basin: [3.2, 1.9, 5.6, 0.2, 0.4, -0.4, 4.6, 0.35, 6.2],
        penguin: [-11.2, 1.45, -25.2, -8.2, 0.5, -27.6, -12.4, 0.35, -23.4],
        bear: [-19.2, 1.7, 14.8, -23.8, 0.6, 16.4, -17.6, 0.35, 14.2]
      }[camLock];
      if (PE.princess) PE.princess.position.set(spot[6], spot[7], spot[8]);
      PE.camera.position.set(spot[0], spot[1], spot[2]);
      PE.camera.lookAt(spot[3], spot[4], spot[5]);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      fadePines();
      return;
    }
    if (interior && !camLock) {
      const p = PE.princess.position;
      const x = Math.max(16.4, Math.min(19.6, p.x));
      const z = Math.max(-9.2, Math.min(-6.5, -6.45));
      PE.camera.position.set(x, p.y + 1.35, z);
      PE.camera.lookAt(p.x, p.y + 1.05, p.z);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (channel && !camLock) {
      placeChannel();
      if (PE.v54 && PE.v54.follow) PE.v54.follow({ x: channel.x, z: channel.z, yaw: channel.yaw }, Math.abs(channel.cruise || 0), 0.016);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (PE.camera.userData.v54chase && PE.camera.userData.v54fov) {
      PE.camera.userData.v54chase = 0;
      PE.camera.fov = PE.camera.userData.v54fov;
      PE.camera.updateProjectionMatrix();
    }
    if (arrivalUntil && !interior && !channel && !camLock) {
      const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
      if (nowMs < arrivalUntil) {
        PE.camera.position.set(-10.5, 13.5, -52.0);
        PE.camera.lookAt(7.5, 1.8, -22.0);
        if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
        return;
      }
      arrivalUntil = 0;
    }
    if (!PE.princess) return;
    const p = PE.princess.position;
    const yaw = PE.princess.rotation.y || 0;
    const back = interior ? 3.2 : 6.2;
    const lift = interior ? 1.8 : 3.3;
    const camX = p.x - Math.sin(yaw) * back;
    const rawZ = p.z - Math.cos(yaw) * back;
    // Keep the spawn camera out of the return-gate postcard marker, but never pull it
    // closer than 2.6 u behind her: a clamped camera she can walk past flips W/Z
    // (kingdom movement is camera-relative). Near the gate, lift the camera instead.
    const clampSpawn = !interior && Math.abs(camX) < 4.5 && p.z > -45.5 && rawZ < -43.2;
    const camZ = clampSpawn ? -43.2 : rawZ;
    const backX = -Math.sin(yaw), backZ = -Math.cos(yaw);
    const behind = (camX - p.x) * backX + (camZ - p.z) * backZ;
    const camY = clampSpawn && behind < 2.6 ? p.y + lift + 3.2 : p.y + lift;
    PE.camera.position.set(camX, camY, clampSpawn && behind < 2.6 ? rawZ : camZ);
    PE.camera.lookAt(p.x, p.y + 1.1, p.z);
    if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
  }

  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v55) return;
    const prev = renderer.render.bind(renderer);
    const raw = renderer._v54raw || prev;
    if (renderer._v54raw && !renderer._v55fade) {
      const draw = renderer._v54raw;
      renderer._v54raw = function (scene, camera) {
        const aurora = world && world.getObjectByName("v55-aurora");
        if (aurora && camera) aurora.visible = camera.position.y < 18;
        if (mode !== "frostmere" && PE.v51fade) PE.v51fade();
        return draw(scene, camera);
      };
      renderer._v55fade = 1;
    }
    renderer.render = function (scene, camera) {
        if (mode === "frostmere") {
        frameCam();
        if (PE.v51fade) PE.v51fade();
        if (renderer.shadowMap && renderer._v55shadow == null) {
          renderer._v55shadow = renderer.shadowMap.enabled;
          renderer.shadowMap.enabled = false;
        }
        if (!renderer._v55lights) {
          renderer._v55lights = [];
          PE.scene.traverse((o) => {
            if (!o.isLight || !o.shadow) return;
            renderer._v55lights.push([o, !!o.castShadow, !!o.shadow.autoUpdate]);
            o.castShadow = false;
            o.shadow.autoUpdate = false;
          });
        }
        if (PE.scene && THREE.Fog) {
          const high = camLock === "aerial" || camLock === "map" || PE.camera.position.y > 18;
          if (!frostFog) frostFog = new THREE.Fog("#c5e4fb", high ? 42 : 62, high ? 118 : 160);
          frostFog.near = high ? 42 : 62;
          frostFog.far = high ? 118 : 160;
          if (PE.scene.fog !== frostFog) PE.scene.fog = frostFog;
        }
        return raw(scene, camera);
      }
      if (renderer._v55shadow != null && renderer.shadowMap) {
        renderer.shadowMap.enabled = renderer._v55shadow;
        renderer._v55shadow = null;
      }
      if (renderer._v55lights) {
        renderer._v55lights.forEach(([o, cast, auto]) => {
          o.castShadow = cast;
          if (o.shadow) o.shadow.autoUpdate = auto;
        });
        renderer._v55lights = null;
      }
      const shot = PE.camera && PE.camera.userData.v55shot;
      if (shot) {
        const castle = PE.v3 && PE.v3.castle;
        if (castle) castle.inCastle = false;
        const lawn = PE.scene.getObjectByName("v54-world");
        const arch = PE.scene.getObjectByName("v55-home-gate");
        if (lawn) lawn.visible = true;
        if (arch) arch.visible = true;
        if (!frostBg) frostBg = new THREE.Color("#5aa6ea");
        if (PE.scene.background !== frostBg) PE.scene.background = frostBg;
        if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
        if (PE.scene && THREE.Fog) {
          if (!frostShotFog) frostShotFog = new THREE.Fog("#9ec8f5", 70, 220);
          if (PE.scene.fog !== frostShotFog) PE.scene.fog = frostShotFog;
        }
        PE.camera.userData.v51hold = true;
        PE.camera.position.set(shot[0], shot[1], shot[2]);
        PE.camera.lookAt(shot[3], shot[4], shot[5]);
        PE.camera.userData.v51hold = false;
      }
      if (PE.v51fade) PE.v51fade();
      return prev(scene, camera);
    };
    renderer._v55 = 1;
  }

  function lessonDue() {
    const v = bag();
    if (!v || v.lessonDay !== today()) return "full";
    return "none";
  }
  function cue(name) { if (window.PESfx) PESfx.play(name); }
  function collectPostcard(id) {
    const pc = PE.postcards || (typeof window !== "undefined" && window.PrincessExplorer && window.PrincessExplorer.postcards);
    if (pc && typeof pc.collect === "function") pc.collect(id);
  }
  function nextProof() {
    const q = (bag() && bag().quest) || {};
    if (!q.read) return { id: "read", name: "Go to Weather Watch to read the sky with Aurora" };
    return PROOF_SPOTS.find((spot) => !q[spot.id]) || null;
  }
  function nearProof() {
    if (mode !== "frostmere" || interior || !PE.princess) return null;
    const p = PE.princess.position;
    let best = null;
    let bestD = 2.6;
    PROOF_SPOTS.forEach((spot) => {
      const d = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (d < bestD) { bestD = d; best = spot; }
    });
    return best;
  }
  function questDone(id) {
    const v = ensure();
    v.quest[id] = 1;
    if (CHAIN.every((key) => v.quest[key])) {
      v.souvenir = 1;
      v.passport.watcher = 1;
    }
    refreshMedal();
    persist();
  }
  function refreshMedal() {
    const medal = world && world.getObjectByName("v55-medal");
    const v = bag();
    if (medal) medal.visible = !!(v && v.souvenir);
  }
  function openLesson() {
    if (lesson || mode !== "frostmere" || !interior) return { ok: false };
    lesson = {
      which: "read", i: 0, first: [1, 1, 1], phase: "ask", due: lessonDue(),
      bank: READING, practiceBank: READING_PRACTICE, title: "Weather Watch",
      shown: mix(READING[0]), practice: mix(READING_PRACTICE)
    };
    showLesson();
    return { ok: true, total: 3, due: lesson.due };
  }
  function openProof(id) {
    const pack = PROOF_PACKS[id];
    if (!pack || lesson) return { ok: false };
    lesson = {
      which: id, i: 0, first: [1, 1, 1], phase: "ask", due: "proof",
      bank: pack.bank, practiceBank: pack.practice, title: pack.title,
      shown: mix(pack.bank[0]), practice: mix(pack.practice)
    };
    showLesson();
    return { ok: true, total: 3, pay: 0, id };
  }
  function showLesson() {
    const el = document.getElementById("v55-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    el.classList.toggle("side", lesson.due === "proof");
    const teach = lesson.bank[lesson.i].teach;
    if (lesson.phase === "teach") {
      el.innerHTML = `<h2>Let's learn it</h2><p>${teach}</p><p>Practice next. It pays 0 coins.</p><button id="v55-next" type="button">Next</button>`;
    } else if (lesson.phase === "practice") {
      const q = lesson.practice;
      el.innerHTML = `<h2>Try one like it</h2><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("");
    } else {
      const q = lesson.shown;
      const payLine = lesson.due === "proof" ? "This proof pays 0 coins." : "The first clear today pays coins. Another set today pays 0.";
      const pass = lesson.which === "read" ? `<p class="pass">${PASSAGE}</p>` : "";
      el.innerHTML = `<h2>${lesson.title}</h2><p>${lesson.i + 1} of 3. ${payLine}</p>${pass}<p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-q="${i}" type="button">${c}</button>`).join("");
    }
  }
  function answerLesson(choice, practice) {
    if (!lesson) return { ok: false };
    if (practice || lesson.phase === "practice") {
      const right = choice === lesson.practice.answer;
      cue(right ? "right" : "wrong");
      if (right) lesson.phase = "ask";
      showLesson();
      return { ok: true, practice: true, pay: 0, right, score: coins(), feedback: right ? "yes" : "no" };
    }
    const right = choice === lesson.shown.answer;
    if (!right) {
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      cue("wrong");
      showLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const slot = [6, 7, 7][lesson.i];
    const pay = lesson.due === "full" && lesson.first[lesson.i] ? slot : 0;
    if (pay) {
      PE.state().score = coins() + pay;
      cue("coin");
    }
    cue("right");
    hud();
    lesson.i += 1;
    if (lesson.i >= 3) return finishLesson(pay);
    lesson.phase = "ask";
    lesson.shown = mix(lesson.bank[lesson.i]);
    lesson.practice = mix(lesson.practiceBank);
    showLesson();
    persist();
    return { ok: true, right: true, pay, score: coins() };
  }
  function finishLesson(lastPay) {
    const which = lesson.which || "read";
    const v = ensure();
    if (which === "read") {
      v.passport.frostmere = 1;
      v.lessonClears = (v.lessonClears || 0) + 1;
      v.lessonDay = today();
      collectPostcard("fm_aurora");
    } else if (which === "cycle" || which === "clouds") {
      collectPostcard("fm_penguin");
    }
    questDone(which);
    hud();
    const score = coins();
    const watcher = v.passport.watcher ? 1 : 0;
    lesson = null;
    talk = 0;
    const el = document.getElementById("v55-lesson");
    if (el) el.classList.remove("show");
    if (watcher) gateNote("Master Weather Watcher. 0 coins.");
    return { ok: true, done: true, pay: lastPay, bonus: 0, stamp: which === "read" ? 1 : v.passport.frostmere || 0, watcher, score };
  }

  function css() {
    if (document.getElementById("v55-css")) return;
    const s = document.createElement("style");
    s.id = "v55-css";
    s.textContent = [
      "#v55-map{position:fixed;inset:0;z-index:40;background:rgba(40,28,16,.35);display:none;align-items:center;justify-content:center}",
      "#v55-map.show{display:flex}",
      "#v55-map .sheet{width:min(720px,92vw);height:min(560px,86vh);background:#f3e2c2;border:8px solid #8d5a34;border-radius:18px;box-shadow:0 12px 0 rgba(0,0,0,.15);padding:12px 14px;display:flex;flex-direction:column;color:#3a2a22;font-family:Trebuchet MS,sans-serif}",
      "#v55-map header{display:flex;justify-content:space-between;align-items:center}",
      "#v55-map nav{display:flex;gap:8px;margin:8px 0}",
      "#v55-map nav button,#v55-map .sky,#v55-lesson button{border:3px solid #8d5a34;background:#fff8ec;border-radius:12px;padding:8px 12px;font-weight:700;min-height:48px;font-size:18px}",
      "#v55-map nav button.on{background:#d7f6ff}",
      "#v55-map .body{flex:1;overflow:auto;background:rgba(255,255,255,.35);border-radius:12px;padding:8px}",
      "#v55-map .pin{display:inline-block;margin:4px;padding:4px 8px;border-radius:10px;background:#fff}",
      "#v55-map .area{display:block;width:100%;text-align:left;margin:4px 0}",
      "#v55-map .area.on{background:#d7f6ff}",
      "#v55-lesson{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,94vw);max-height:calc(100vh - 96px);overflow:auto;background:#fff;border:5px solid #7eb6f2;border-radius:16px;padding:12px 14px 16px;z-index:45;display:none;font:700 18px Trebuchet MS,sans-serif;color:#1d3a5c;box-sizing:border-box}",
      "#v55-lesson.show{display:block}",
      "#v55-lesson.side{left:16px;right:auto;bottom:16px;transform:none;width:min(440px,42vw);max-height:calc(100vh - 120px)}",
      "#v55-lesson h2{margin:0 0 6px;font-size:26px}",
      "#v55-lesson p{margin:8px 0}",
      "#v55-lesson .pass{max-height:18vh;overflow:auto;background:#f4f8ff;border-radius:12px;padding:8px 10px}",
      "#v55-lesson button{display:block;width:100%;margin:6px 0;text-align:left}",
      "#v55-lesson .fb{font-weight:700}",
      "#v55-talk{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);max-width:min(480px,92vw);background:#fff;border:4px solid #7eb6f2;border-radius:16px;padding:12px 14px;z-index:44;display:none;font:700 18px Trebuchet MS,sans-serif;color:#1d3a5c}",
      "#v55-talk.show{display:block}",
      "#v55-quest{position:fixed;left:16px;top:188px;z-index:16;max-width:300px;background:#fffaf2;border:3px solid #7eb6f2;border-radius:12px;padding:8px 12px;font:700 16px Trebuchet MS,sans-serif;color:#1d3a5c;display:none;white-space:pre-line}",
      "#v55-e{display:none!important}"
    ].join("");
    document.head.appendChild(s);
    const map = document.createElement("div");
    map.id = "v55-map";
    map.innerHTML = `<div class="sheet"><header><h2>Kingdom map</h2><div style="display:flex;gap:8px;align-items:center"><button class="sky pe-map-extra" id="v55-sky" type="button">Look from the sky</button><button id="v55-map-x" type="button">Close</button></div></header><nav data-pe-tabs="6"><button data-tab="home" type="button">Home</button><button data-tab="frost" type="button">Frostmere</button><button data-tab="cove" type="button">Coral Cove</button><button data-tab="vale" type="button">Blossomvale</button><button data-tab="sunridge" type="button">Sunridge</button><button data-tab="kings" type="button">Kingdoms</button></nav><div class="body" id="v55-map-body"></div></div>`;
    document.body.appendChild(map);
    const lessonEl = document.createElement("div");
    lessonEl.id = "v55-lesson";
    document.body.appendChild(lessonEl);
    const e = document.createElement("button");
    e.id = "v55-e";
    e.type = "button";
    e.textContent = "E";
    document.body.appendChild(e);
    const quest = document.createElement("div");
    quest.id = "v55-quest";
    document.body.appendChild(quest);
    const exit = document.getElementById("castle-exit-btn");
    if (exit && !exit._v55) {
      exit.addEventListener("click", (ev) => {
        if (mode !== "frostmere") return;
        ev.preventDefault();
        ev.stopPropagation();
        leave(false, true);
      }, true);
      exit._v55 = 1;
    }
    const act = document.getElementById("act");
    if (act && !act._v55 && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
      window.PEZoneKit.bindActFallback(act, "_v55", () => homeInputBlocked(), tryUse);
    }
    // pe-zone-kit.js loads after this file, so css() at init cannot bind yet. Bind once the kit exists.
    const bindActWhenReady = () => {
      const readyAct = document.getElementById("act");
      if (readyAct && !readyAct._v55 && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
        window.PEZoneKit.bindActFallback(readyAct, "_v55", () => homeInputBlocked(), tryUse);
      }
    };
    if (window.PEZoneKit) bindActWhenReady();
    else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindActWhenReady, { once: true });
    else setTimeout(bindActWhenReady, 0);
    map.addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.id === "v55-map-x") { map.classList.remove("show"); if (window.PEInput && window.PEInput.reset) window.PEInput.reset("v55-map"); if (window.PEZoneKit && window.PEZoneKit.clearKeys) window.PEZoneKit.clearKeys(); return; }
      if (t.dataset.tab) drawMap(t.dataset.tab);
      if (t.dataset.area) {
        map.querySelectorAll(".area").forEach((b) => b.classList.toggle("on", b === t));
      }
      if (t.id === "v55-sky") skyLook();
    });
    lessonEl.addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.id === "v55-next" && lesson) { lesson.phase = "practice"; showLesson(); }
      if (t.dataset.q != null) answerLesson(+t.dataset.q, false);
      if (t.dataset.p != null) answerLesson(+t.dataset.p, true);
    });
    const zoom = document.getElementById("zoom");
    if (zoom) zoom.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openMap(); }, true);
  }
  let mapTab = "home";
  function worldTab() {
    if (PE.sunridge && PE.sunridge.world && PE.sunridge.world() === "sunridge") return "sunridge";
    if (PE.v57 && PE.v57.world && PE.v57.world() === "blossomvale") return "vale";
    if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return "cove";
    if (mode === "frostmere") return "frost";
    return "home";
  }
  function openMap(tab) {
    css();
    if (window.PEInput && window.PEInput.reset) window.PEInput.reset("v55-map");
    if (window.PEZoneKit && window.PEZoneKit.clearKeys) window.PEZoneKit.clearKeys();
    mapTab = tab || worldTab();
    document.getElementById("v55-map").classList.add("show");
    drawMap(mapTab);
  }
  let mapMark = null;
  function drawMap(tab) {
    mapTab = tab;
    const body = document.getElementById("v55-map-body");
    if (!body) return;
    if (window.PEZoneKit && window.PEZoneKit.maps) {
      window.PEZoneKit.maps.render({
        mapId: "v55-map",
        bodyId: "v55-map-body",
        tab: tab,
        onSelectTab: (nextTab) => drawMap(nextTab)
      });
      return;
    }
    const v = bag();
    const stamp = v && v.passport && v.passport.frostmere;
    const lilyLine = PE.v54 && PE.v54.passport && PE.v54.passport();
    body.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.width = 860;
    canvas.height = 560;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.cursor = "pointer";
    body.appendChild(canvas);
    const g = canvas.getContext("2d");
    const landId = tab === "frost" ? "frostmere" : tab === "cove" ? "cove" : tab === "vale" ? "blossomvale" : "home";
    const ownMap = !!(PE.maps && PE.maps.plate && tab !== "kings");
    const spots = ownMap && PE.maps.marks ? PE.maps.marks(landId) : tab === "frost" ? AREAS : tab === "home" ? [["Castle", 0, 8], ["Aurora Gate", -46, -52], ["Swan dock", 0, 11], ["Frost Lock", -23, -29], ["Cove Lock", 8, 46]] : NEIGHBORS.map((name, i) => [name, Math.cos(i / 7 * Math.PI * 2) * 30, Math.sin(i / 7 * Math.PI * 2) * 22]);
    const title = document.querySelector("#v55-map h2");
    if (title) title.textContent = ownMap ? (landId === "home" ? "Home map" : landId === "frostmere" ? "Frostmere" : landId === "cove" ? "Coral Cove" : "Blossomvale") : "Kingdom map";
    function project(x, z) {
      return [430 + x * 5.4, 290 + z * 4.6];
    }
    if (ownMap) {
      g.drawImage(PE.maps.plate(landId), 0, 0, 860, 560);
      canvas.dataset.land = landId;
    } else {
    g.fillStyle = "#e7c98a";
    g.fillRect(0, 0, 860, 560);
    g.fillStyle = "#f4e2bc";
    g.fillRect(18, 18, 824, 524);
    g.strokeStyle = "#8d5a34";
    g.lineWidth = 8;
    g.strokeRect(18, 18, 824, 524);
    }
    if (!ownMap && tab !== "kings") {
      g.strokeStyle = "#7eb6e8";
      g.lineWidth = 10;
      g.beginPath();
      [[0, -48], [2, -20], [0, 0], [-4, 20], [2, 48]].forEach((p, i) => {
        const [px, py] = project(p[0], p[1]);
        if (i) g.lineTo(px, py); else g.moveTo(px, py);
      });
      g.stroke();
      g.fillStyle = "#d7ecff";
      const pond = project(-6, -18);
      g.beginPath();
      g.ellipse(pond[0], pond[1], 36, 24, 0, 0, 7);
      g.fill();
    } else if (tab === "kings") {
      spots.forEach(([name, x, z]) => {
        const [px, py] = project(x, z);
        g.fillStyle = name === "Frostmere" && stamp ? "#d7f6ff" : "#efe2c4";
        g.beginPath();
        g.ellipse(px, py, 54, 36, 0, 0, 7);
        g.fill();
        g.strokeStyle = "#8d5a34";
        g.lineWidth = 3;
        g.stroke();
      });
    }
    g.font = "700 22px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    if (!ownMap) spots.forEach(([name, x, z]) => {
      const [px, py] = project(x, z);
      const on = mapMark === name;
      g.fillStyle = on ? "#1d6ea8" : "#3a2a22";
      g.beginPath();
      g.arc(px, py, on ? 11 : 7, 0, 7);
      g.fill();
      g.fillStyle = "#3a2a22";
      const label = name === "Frostmere" && stamp ? name + " stamp" : name;
      g.fillText(label, px, py - 16);
    });
    const here = ownMap ? (PE.maps.current && PE.maps.current() === landId) : ((tab === "frost" && mode === "frostmere") || (tab === "home" && mode === "home"));
    canvas.dataset.pin = here ? "1" : "0";
    const sheet = document.getElementById("v55-map");
    if (sheet) sheet.querySelectorAll("nav button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    if (!ownMap && PE.princess && here) {
      const [px, py] = project(PE.princess.position.x, PE.princess.position.z);
      g.fillStyle = "#e23b3b";
      g.beginPath();
      g.moveTo(px, py - 14);
      g.lineTo(px + 8, py + 8);
      g.lineTo(px - 8, py + 8);
      g.fill();
      g.fillText("You", px, py + 24);
    }
    const watcher = v && v.passport && v.passport.watcher;
    if (tab === "frost" && watcher) {
      g.fillStyle = "#1d4e89";
      g.font = "800 28px Trebuchet MS, sans-serif";
      g.fillText("Master Weather Watcher", 430, 520);
    }
    const compass = document.createElement("div");
    const nxtMap = nextSpot();
    let bearing = 0;
    if (nxtMap && PE.princess) {
      bearing = Math.round(Math.atan2(nxtMap.x - PE.princess.position.x, -(nxtMap.z - PE.princess.position.z)) * 180 / Math.PI);
    }
    compass.style.cssText = "position:relative;display:inline-flex;align-items:center;gap:8px;max-width:100%;flex-wrap:wrap;box-sizing:border-box;margin-top:4px;padding:4px 10px;border-radius:999px;background:#eef6fc;border:2px solid #7eb6e8;font:700 13px Trebuchet MS,sans-serif;color:#1d4e89";
    compass.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${bearing}deg);${motionPaused() ? "" : "transition:transform .35s ease;"}"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#1d6ea8" stroke-width="2"/><polygon points="12,3 15,12 12,10 9,12" fill="#e23b3b"/><polygon points="12,21 15,12 12,14 9,12" fill="#7eb6e8"/></svg><span>${nxtMap ? "Heading: " + nxtMap.name : "All Frostmere stops visited"}</span>`;
    const note = document.createElement("p");
    note.textContent = (mapMark ? mapMark + " is marked." : "Tap the painted map to mark a place.") + (stamp ? " Frostmere stamp." : "") + (watcher ? " Passport: Master Weather Watcher." : "") + (lilyLine ? " Passport line: swan lilies." : "");
    body.appendChild(compass);
    body.appendChild(note);
    canvas.addEventListener("click", (ev) => {
      const rect = canvas.getBoundingClientRect();
      const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
      const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
      let best = null;
      let bestD = 36;
      const pin = ownMap && PE.maps.project ? (x, z) => PE.maps.project(landId, x, z) : project;
      spots.forEach(([name, wx, wz]) => {
        const hit = pin(wx, wz);
        const px = ownMap ? hit[0] * (canvas.width / 360) : hit[0];
        const py = ownMap ? hit[1] * (canvas.height / 240) : hit[1];
        const d = Math.hypot(px - x, py - y);
        if (d < bestD) { bestD = d; best = name; }
      });
      mapMark = best;
      drawMap(tab);
    });
  }
  function skyLook() {
    document.getElementById("v55-map").classList.remove("show");
    if (mode === "frostmere") {
      camLock = "map";
      PE.camera.position.set(0, 46, 28);
      PE.camera.lookAt(0, 0, 0);
      return;
    }
    if (PE.v54.look) PE.v54.look("aerial");
  }

  function homeGateMesh() {
    if (mode !== "home" || parked) return;
    if (PE.sunridge && ((PE.sunridge.world && PE.sunridge.world() === "sunridge") || (PE.sunridge.isParked && PE.sunridge.isParked()))) return;
    if (PE.v57 && PE.v57.parked && PE.v57.parked()) return;
    if (PE.v56 && PE.v56.world && PE.v56.world() !== "home") return;
    let gate = PE.scene.getObjectByName("v55-home-gate");
    if (!gate) {
      gate = crystalArch();
      gate.name = "v55-home-gate";
      const host = PE.scene.getObjectByName("v54-world") || PE.scene;
      host.add(gate);
    }
    gate.position.set(GATE.x, groundAt(GATE.x, GATE.z), GATE.z);
    if (!gate.getObjectByName("v55-home-grass")) {
      const grass = new THREE.Mesh(new THREE.CircleGeometry(22, 28), new THREE.MeshLambertMaterial({ color: "#7cba62" }));
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = 0.12;
      grass.name = "v55-home-grass";
      gate.add(grass);
      const pathMat = new THREE.MeshLambertMaterial({ color: "#d7c07a" });
      const len = Math.hypot(GATE.x, GATE.z) || 1;
      const ux = -GATE.x / len, uz = -GATE.z / len;
      for (let i = 1; i <= 7; i++) {
        const d = 1.6 + i * 2.2;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(1.55, 16), pathMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(ux * d, 0.2, uz * d);
        gate.add(pad);
      }
      [[13.8, 3.2], [-8.6, 4.2], [6.2, -8.4], [-9.4, -5.2], [13.2, -1.2], [-13.4, 1.4]].forEach(([x, z]) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 6), new THREE.MeshLambertMaterial({ color: "#6b4632" }));
        trunk.position.set(x, 0.55, z);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.8, 7), new THREE.MeshLambertMaterial({ color: "#2f7a3e" }));
        crown.position.set(x, 2.2, z);
        gate.add(trunk, crown);
      });
    }
    if (!gate.userData.cleared) {
      gate.userData.cleared = 1;
      const origin = new THREE.Vector3();
      gate.getWorldPosition(origin);
      const mat4 = new THREE.Matrix4();
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      PE.scene.traverse((o) => {
        let up = o;
        while (up) { if (up === gate) return; up = up.parent; }
        if (o.isInstancedMesh && o.name !== "v55-pines") {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, mat4);
            mat4.decompose(p, q, s);
            const world = p.clone();
            o.localToWorld(world);
            if (Math.hypot(world.x - origin.x, world.z - origin.z) < 6 && Math.abs(world.y - origin.y) < 10) {
              p.x += 9;
              p.z += 5;
              mat4.compose(p, q, s);
              o.setMatrixAt(i, mat4);
              o.instanceMatrix.needsUpdate = true;
            }
          }
        }
        if (o.isMesh && o.geometry && o.geometry.type === "ConeGeometry") {
          const params = o.geometry.parameters || {};
          if ((params.height || 0) > 1.2 && (params.height || 0) < 8) {
            o.getWorldPosition(p);
            if (Math.hypot(p.x - origin.x, p.z - origin.z) < 5.5) o.position.z -= 9;
          }
        }
      });
    }
  }

  css();
  homeGateMesh();
  hookRender();
  function homeInputBlocked(ev) {
    if (mode !== "home" || parked) return true;
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked) {
      return window.PEZoneKit.isInputBlocked({ ev, mode, parked, selfZone: "frostmere" });
    }
    return false;
  }

  window.addEventListener("keydown", (ev) => {
    if (mode === "home" && (ev.key === "e" || ev.key === "E")) {
      if (homeInputBlocked(ev)) return;
      if (tryUse()) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      return;
    }
    if (mode !== "frostmere") return;
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked && window.PEZoneKit.isInputBlocked({ ev, mode, selfZone: "frostmere" })) return;
    if (ev.key === "x" || ev.key === "X") {
      ev.preventDefault();
      ev.stopPropagation();
      leave(false, true);
      return;
    }
    if (ev.key === "e" || ev.key === "E" || ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.key === "e" || ev.key === "E") tryUse();
    }
  }, true);
  document.addEventListener("click", (ev) => {
    if (mode !== "frostmere") return;
    const hit = ev.target && ev.target.closest && ev.target.closest("#prompt, #care-prompt");
    if (!hit) return;
    ev.preventDefault();
    ev.stopPropagation();
  }, true);
  const homeBar = document.getElementById("prompt");
  if (homeBar) {
    new MutationObserver(() => { if (mode === "frostmere") hushWorlds(); }).observe(homeBar, { attributes: true, attributeFilter: ["class"] });
  }
  requestAnimationFrame(function loop() {
    const swanOn = PE.v63 && PE.v63.swan && ((PE.v63.swan.homeParked && PE.v63.swan.homeParked()) || (PE.v63.swan.active && PE.v63.swan.active()));
    const sunridgeOn = PE.sunridge && ((PE.sunridge.world && PE.sunridge.world() === "sunridge") || (PE.sunridge.isParked && PE.sunridge.isParked()));
    const blossomOn = PE.v57 && ((PE.v57.world && PE.v57.world() === "blossomvale") || (PE.v57.parked && PE.v57.parked()));
    if (mode === "home" && !parked && !swanOn && !sunridgeOn && !blossomOn) homeGateMesh();
    const quest = document.getElementById("v55-quest");
    if (quest && mode !== "frostmere") quest.style.display = "none";
    if (!swanOn) poll();
    requestAnimationFrame(loop);
  });

  function tintFrost(on) {
    if (!PE.scene) return;
    PE.scene.traverse((o) => {
      if (!o.isLight || !o.color || !o.color.getHex) return;
      if (o.userData.v55hex == null) o.userData.v55hex = o.color.getHex();
      if (on) o.color.set(o.isHemisphereLight ? "#d7ecff" : "#eaf6ff");
      else o.color.setHex(o.userData.v55hex);
    });
  }
  if (PE.snapCamera && !PE.snapCamera._v55hall) {
    const origSnap = PE.snapCamera.bind(PE);
    const wrapped = function () {
      const c = PE.v3 && PE.v3.castle;
      const p = PE.princess;
      if (c && c.IC && p && p.position) {
        const dx = p.position.x - c.IC.x;
        const dz = p.position.z - c.IC.z;
        const canAuto = window.PECameraBus && window.PECameraBus.canAutoEnterCastle
          ? window.PECameraBus.canAutoEnterCastle()
          : !((PE.v54 && PE.v54.riding && PE.v54.riding()) || (PE.v56 && PE.v56.world && PE.v56.world() === "cove") || (PE.sunridge && PE.sunridge.world && PE.sunridge.world() === "sunridge"));
        if (canAuto && Math.abs(dx) < 22 && Math.abs(dz) < 22 && c.enterCastle && !c.inCastle) c.enterCastle();
      }
      const out = origSnap();
      if (c && c.IC && p && p.position && c.inCastle) {
        const dx = p.position.x - c.IC.x;
        const dz = p.position.z - c.IC.z;
        if (Math.abs(dx) < 1.25 && dz > 0.2 && dz < 3.4) {
          PE.camera.position.set(c.IC.x, Math.max(p.position.y, 0) + 7.05, c.IC.z + 12.6);
          PE.camera.lookAt(c.IC.x, p.position.y + 1.35, c.IC.z + 1.2);
        }
      }
      return out;
    };
    wrapped._v55hall = 1;
    PE.snapCamera = wrapped;
  }
  const saved = bag();
  if (saved && saved.world === "frostmere") enter(!!saved.boat, true);

  PE.v55 = {
    world: () => mode,
    gate: () => {
      const mesh = PE.scene.getObjectByName("v55-home-gate");
      return { x: GATE.x, z: GATE.z, y: mesh ? mesh.position.y : groundAt(GATE.x, GATE.z) };
    },
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    prompt: () => {
      refreshGateNote();
      const el = document.getElementById("v55-note");
      return el && el.style.display !== "none" ? el.textContent : "";
    },
    height: (x, z) => snowH(x, z),
    areas: () => AREAS.map((a) => a[0]),
    spots: () => QUEST.map((s) => ({ id: s.id, name: s.name, x: s.x, z: s.z })),
    neighbors: () => NEIGHBORS.slice(),
    bag: () => bag(),
    enter: () => enter(false),
    sail: () => enter(true),
    channel: () => (channel ? { x: channel.x, z: channel.z, yaw: channel.yaw, cruise: channel.cruise } : null),
    leave: (fountain) => leave(false, !!fountain),
    colliders: () => (world && world.userData.cols ? world.userData.cols.map((c) => Object.assign({}, c)) : []),
    talk: () => talk,
    key: () => (lesson ? (lesson.phase === "practice" ? lesson.practice.answer : lesson.shown.answer) : null),
    sampleKeys: (n) => {
      const out = [];
      const count = n || 12;
      for (let i = 0; i < count; i++) out.push(mix(READING[0]).answer);
      return out;
    },
    tab: () => mapTab,
    atGate: nearHomeGate,
    atReturn: nearReturn,
    use: tryUse,
    cabin: (on) => setInterior(!!on),
    inside: () => interior,
    lesson: () => lesson,
    openLesson,
    openProof: (id) => openProof(id),
    proofs: () => PROOF_SPOTS.map((spot) => ({ id: spot.id, name: spot.name, x: spot.x, z: spot.z })),
    chain: () => CHAIN.slice(),
    quest: () => (bag() && bag().quest) || {},
    souvenir: () => !!(bag() && bag().souvenir),
    answer: (choice) => answerLesson(choice, false),
    fact: () => "JetStream: a thick cloud looks gray because it blocks sunlight, snow is frozen water, and meltwater runs downhill to the river.",
    passage: () => PASSAGE,
    map: openMap,
    sky: skyLook,
    look: (name) => {
      camLock = name;
      if (name === "cabin" || name === "cabin-s" || name === "cabin-n" || name === "cabin-e" || name === "cabin-w" || name === "talk") setInterior(true);
      else if (name === "ground" || name === "aerial" || name === "map" || name === "gate" || name === "pair" || name === "fox" || name === "basin" || name === "penguin" || name === "bear") setInterior(name === "pair");
      frameCam();
      if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
    },
    clearHold,
    release: () => {
      camLock = null;
      if (PE.v54.release) PE.v54.release();
      if (mode === "frostmere") frameCam();
    },
    dispose: () => {
      if (world) {
        const sky = world.userData && world.userData.sky;
        disposeTree(world);
        if (sky) disposeTree(sky);
        world = null;
      }
      const note = document.getElementById("v55-note");
      if (note) note.style.display = "none";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("frostmere", false);
      camLock = null;
    },
    parked: () => !!parked,
    frostLoaded: () => !!world,
    homeLoaded: () => !parked
  };
})();
