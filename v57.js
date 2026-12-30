/* Princess Explorer — Blossomvale.
   A kingdom kit Sunridge can copy: gate, park and restore, a 3-question
   reading that pays 8/4/4 once a day, proofs that pay 0, a souvenir, and a map.
   Home is detached while this scene is up. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  if (!PE.blossomvaleData || typeof PE.blossomvaleData !== "object") {
    console.error("[v57] Missing PE.blossomvaleData (blossomvale-data.js) — Blossomvale aborted.");
    return;
  }
  if (Object.keys(PE.blossomvaleData).length !== 27) {
    console.error("[v57] PE.blossomvaleData expected 27 keys, got " + Object.keys(PE.blossomvaleData).length + ".");
  }
  const THREE = PE.gfx43.THREE;
  const {
    GATE, HOUSE, POND, BED, FLY, ROOM,
    PASSAGE, READING, READING_PRACTICE,
    BEES, BEES_PRACTICE, CYCLE, CYCLE_PRACTICE,
    ORCHARD, ORCHARD_PRACTICE, CHAIN, CHAIN_PRACTICE,
    BURROW, BURROW_PRACTICE, WING, WING_PRACTICE,
    PROOF_PACKS, PROOF_SPOTS, QUEST_CHAIN,
    NEIGHBORS, WING_PAY, GATE_PRICE
  } = PE.blossomvaleData;
  const QUEST_LABELS = {
    read: "Visit the Treehouse to read with Rosalind",
    bees: "Count the bees at the pond",
    cycle: "Follow the flower life cycle",
    orchard: "Count the orchard trees",
    chain: "Follow the food chain",
    burrow: "Count the bunnies at the burrow"
  };
  function questLabel(id) {
    return QUEST_LABELS[id] || id;
  }

  function coins() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function bag() {
    const s = PE.state();
    if (!s.v57 || typeof s.v57 !== "object") return null;
    if (!s.v57.passport) s.v57.passport = { vale: 0, gardener: 0 };
    if (s.v57.passport.gardener == null) s.v57.passport.gardener = 0;
    if (!s.v57.quest) s.v57.quest = {};
    if (!s.v57.world) s.v57.world = "home";
    return s.v57;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v57 || typeof s.v57 !== "object") s.v57 = { world: "home", pos: null, gate: 0, passport: { vale: 0, gardener: 0 }, quest: {}, bloom: 0, bloomDay: 0 };
    if (!s.v57.passport) s.v57.passport = { vale: 0, gardener: 0 };
    if (s.v57.passport.gardener == null) s.v57.passport.gardener = 0;
    if (!s.v57.quest) s.v57.quest = {};
    return s.v57;
  }
  function gateOpen() { const v = bag(); return !!(v && v.gate); }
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
  function cue(name) { if (window.PESfx) PESfx.play(name); }

  let world = null;
  let parked = null;
  let savedFog = undefined;
  let savedBg = undefined;
  let valeBg = null;
  let valeClassBg = null;
  let valeFog = null;
  let mode = "home";
  let interior = false;
  let lesson = null;
  let talk = 0;
  let busy = false;
  let camLock = null;
  let playing = false;
  let playLoop = 0;
  let flies = [];
  let caught = 0;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit() || o === PE.camera) return true;
    if (o.isLight) return true;
    if (o.name === "v35-arenas") return true;
    return false;
  }
  function blockCastle() {
    const c = PE.v3 && PE.v3.castle;
    if (!c || c._v57block || !c.enterCastle) return;
    const orig = c.enterCastle.bind(c);
    c.enterCastle = function () {
      if (mode === "blossomvale") return;
      return orig();
    };
    c._v57block = 1;
  }
  function releaseCastle() {
    blockCastle();
    const c = PE.v3 && PE.v3.castle;
    if (c) c.inCastle = false;
    if (world) world.visible = true;
  }
  function parkHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o) || o.name === "v57-world" || o.name === "v57-sky") return;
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
  function lambert(color) { return new THREE.MeshLambertMaterial({ color: color }); }
  function add(parent, geo, color, x, y, z) {
    const mesh = new THREE.Mesh(geo, lambert(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }
  function woodMat() {
    const t = new THREE.TextureLoader().load("assets/frost/wood.jpg");
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshLambertMaterial({ color: "#ffffff", map: t });
  }
  function triangles(geo, x, y, z) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const attr = src.attributes.position;
    const pos = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i);
      pos.push(v.x + x, v.y + y, v.z + z);
    }
    return pos;
  }
  function linearHex(hex) {
    return new THREE.Color(hex);
  }
  function bunnyGeo() {
    const pos = [];
    const col = [];
    const white = linearHex("#f6f1ea");
    const pink = linearHex("#f3a0b8");
    function paint(geo, x, y, z, sx, sy, sz, color) {
      const src = geo.index ? geo.toNonIndexed() : geo;
      const attr = src.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        pos.push(v.x * sx + x, v.y * sy + y, v.z * sz + z);
        col.push(color.r, color.g, color.b);
      }
    }
    paint(new THREE.SphereGeometry(0.32, 24, 18), 0, 0.32, 0, 1.05, 0.9, 1.15, white);
    paint(new THREE.SphereGeometry(0.18, 20, 16), 0, 0.56, 0.16, 1, 0.95, 1, white);
    paint(new THREE.SphereGeometry(0.05, 14, 12), -0.07, 0.96, 0.04, 0.65, 2.5, 0.4, white);
    paint(new THREE.SphereGeometry(0.05, 14, 12), 0.07, 0.96, 0.04, 0.65, 2.5, 0.4, white);
    paint(new THREE.SphereGeometry(0.028, 10, 8), -0.07, 0.94, 0.08, 0.4, 1.7, 0.18, pink);
    paint(new THREE.SphereGeometry(0.028, 10, 8), 0.07, 0.94, 0.08, 0.4, 1.7, 0.18, pink);
    paint(new THREE.SphereGeometry(0.07, 14, 12), 0, 0.36, -0.24, 1, 0.85, 0.9, pink);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function flowerGeo() {
    const pos = [];
    const col = [];
    const stem = linearHex("#3f8f45");
    const petal = linearHex("#ff8eb4");
    const heart = linearHex("#ffe08a");
    function paint(geo, x, y, z, sx, sy, sz, color) {
      const src = geo.index ? geo.toNonIndexed() : geo;
      const attr = src.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        pos.push(v.x * sx + x, v.y * sy + y, v.z * sz + z);
        col.push(color.r, color.g, color.b);
      }
    }
    paint(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 6), 0, 0.21, 0, 1, 1, 1, stem);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      paint(new THREE.SphereGeometry(0.1, 8, 6), Math.cos(a) * 0.12, 0.46, Math.sin(a) * 0.12, 1.3, 0.45, 1, petal);
    }
    paint(new THREE.SphereGeometry(0.06, 8, 6), 0, 0.5, 0, 1, 1, 1, heart);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function cherryGeo() {
    const pos = [];
    const col = [];
    const wood = linearHex("#8a5a32");
    const pinks = [linearHex("#f7b7c8"), linearHex("#f48eae"), linearHex("#ffd0dc")];
    function paint(geo, x, y, z, s, color) {
      const src = geo.index ? geo.toNonIndexed() : geo;
      const attr = src.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        pos.push(v.x * s + x, v.y * s + y, v.z * s + z);
        col.push(color.r, color.g, color.b);
      }
    }
    paint(new THREE.CylinderGeometry(0.12, 0.2, 1.6, 8), 0, 0.8, 0, 1, wood);
    paint(new THREE.SphereGeometry(0.72, 12, 10), 0, 1.85, 0, 1, pinks[0]);
    paint(new THREE.SphereGeometry(0.48, 10, 8), 0.42, 2.15, 0.1, 1, pinks[1]);
    paint(new THREE.SphereGeometry(0.4, 10, 8), -0.38, 2.05, -0.08, 1, pinks[2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function meadowDisc() {
    const rings = 16;
    const segs = 28;
    const pos = [];
    const col = [];
    const idx = [];
    function push(x, z) {
      let h = Math.max(0, Math.sin(x * 0.08) * Math.cos(z * 0.07) * 0.7);
      [[HOUSE.x, HOUSE.z, 8], [POND.x, POND.z, 7], [BED.x, BED.z, 8], [0, -34, 6], [24, 16, 7]].forEach(([px, pz, pr]) => {
        const d = Math.hypot(x - px, z - pz);
        if (d < pr * 0.55) h = 0;
        else if (d < pr) h *= (d - pr * 0.55) / (pr * 0.45);
      });
      pos.push(x, h, z);
      const tint = new THREE.Color(Math.sin(x * 0.35) * Math.cos(z * 0.3) > 0.45 ? "#c5e39a" : "#7dce6a");
      col.push(tint.r, tint.g, tint.b);
    }
    push(0, 0);
    for (let i = 1; i <= rings; i++) {
      const rad = (i / rings) * 44;
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        push(Math.cos(a) * rad, Math.sin(a) * rad);
      }
    }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
    for (let i = 1; i < rings; i++) {
      const row = 1 + (i - 1) * segs;
      const next = 1 + i * segs;
      for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % segs;
        idx.push(row + j, next + j2, next + j);
        idx.push(row + j, row + j2, next + j2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function sign(title, sub) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#6b3a4a";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#fff6ee";
    ctx.fillRect(28, 28, 968, 456);
    ctx.strokeStyle = "#6b3a4a";
    ctx.lineWidth = 16;
    ctx.strokeRect(48, 48, 928, 416);
    ctx.fillStyle = "#3a2430";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 120px Trebuchet MS, sans-serif";
    ctx.fillText(title, 512, 200);
    ctx.font = "700 72px Trebuchet MS, sans-serif";
    ctx.fillText(sub, 512, 330);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }));
    board.rotation.y = Math.PI;
    board.position.y = 2.45;
    const g = new THREE.Group();
    g.name = "v57-sign";
    add(g, new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8), "#6b4632", 0, 0.85, 0);
    g.add(board);
    return g;
  }
  function recolor(mesh) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = mats.map((m) => {
      if (!m || !m.color) return m;
      const c = m.clone();
      const hex = c.color.getHexString();
      const r = c.color.r, g = c.color.g, b = c.color.b;
      const skin = hex === "ffdcc6" || (r > 0.9 && g > 0.7 && b > 0.55 && r > g && g > b * 0.9);
      if (skin || hex === "4a2a3c") return c;
      if (hex === "ff8ec8" || hex === "ff5fa2" || hex === "ff8cc6" || hex === "ff3f8e") c.color.set("#6aaa62");
      else if (hex === "fff5f8") c.color.set("#f4efe4");
      if (m.vertexColors && m.color) {
        const linear = new THREE.Color(c.color.getHex());
        c.color.copy(linear);
      }
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  }
  function buildRosalind() {
    const g = new THREE.Group();
    g.name = "v57-rosalind";
    const src = PE.princess;
    if (!src) return g;
    const body = src.clone(true);
    body.traverse((o) => { if (o.isMesh) recolor(o); });
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.copy(src.scale);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), lambert("#f2b6c8"));
    crown.position.set(0, 1.55, 0.02);
    crown.rotation.x = Math.PI / 2.4;
    body.add(crown);
    [0, 1.2, 2.4, 3.6, 4.8].forEach((a) => {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lambert("#ff8eb0"));
      petal.position.set(Math.cos(a) * 0.16, 1.58, Math.sin(a) * 0.08);
      body.add(petal);
    });
    g.add(body);
    return g;
  }
  function blossomArch() {
    const g = new THREE.Group();
    {
      const blooms = new THREE.InstancedMesh(flowerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), 10);
      const d = new THREE.Object3D();
      for (let i = 0; i < 10; i++) {
        const a = (i / 8) * Math.PI * 2;
        d.position.set(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.7);
        d.updateMatrix();
        blooms.setMatrixAt(i, d.matrix);
      }
      blooms.instanceMatrix.needsUpdate = true;
      g.add(blooms);
    }
    const trunk = lambert("#8a5a32");
    const bloom = lambert("#f4a0b8");
    [-1.7, 1.7].forEach((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.4, 10), trunk);
      post.position.set(x, 1.7, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), bloom);
      head.position.set(x, 3.5, 0);
      g.add(post, head);
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.22, 6, 18, Math.PI), bloom);
    bow.position.y = 3.35;
    bow.rotation.z = Math.PI;
    g.add(bow);
    if (PE.propKit && PE.propKit.createBatch) {
      const ab = PE.propKit.createBatch();
      [-1.7, 1.7].forEach((px) => {
        PE.propKit.addCBox(ab, 0.92, 0.32, 0.92, 0.06, px, 0.16, 0, "#d9c8b4", 0, 0, 0);
        PE.propKit.addCBox(ab, 0.68, 0.18, 0.68, 0.04, px, 0.4, 0, "#efe3d4", 0, 0, 0);
      });
      g.add(PE.propKit.batchToMesh(ab, PE.propKit.lambertMaterial(), "v57-arch-plinths"));
    }
    const petals = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      petals[i * 3] = (Math.random() - 0.5) * 4.2;
      petals[i * 3 + 1] = 1.2 + Math.random() * 2.6;
      petals[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    const bits = new THREE.BufferGeometry();
    bits.setAttribute("position", new THREE.BufferAttribute(petals, 3));
    g.add(new THREE.Points(bits, new THREE.PointsMaterial({ color: "#ffd0e0", size: 0.08, transparent: true, opacity: 0.9, depthWrite: false })));
    {
      const fInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 4);
      const d = new THREE.Object3D();
      [[-2.4, 1.6, "#ff8eb4"], [2.2, 1.5, "#ffe08a"], [-1.2, -1.4, "#9fd0ff"], [1.4, -1.2, "#d7b0f2"]].forEach((f, i) => {
        d.position.set(f[0], 0.16, f[1]);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        fInst.setMatrixAt(i, d.matrix);
        fInst.setColorAt(i, new THREE.Color(f[2]));
      });
      fInst.instanceMatrix.needsUpdate = true;
      if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
      g.add(fInst);
    }
    const board = sign("Blossom Arch", "Blossomvale");
    board.position.set(-2.6, 0, 1.1);
    board.rotation.y = 0;
    g.add(board);
    return g;
  }
  function buildVale() {
    const root = new THREE.Group();
    root.name = "v57-world";
    const cols = [];
    function col(x, z, r) { cols.push({ x: x, z: z, r: r }); }
    const outdoor = new THREE.Group();
    outdoor.name = "v57-outdoor";
    root.add(outdoor);
    const groundMat = new THREE.MeshBasicMaterial({ color: "#6dbf62", side: THREE.DoubleSide, fog: false });
    const ground = new THREE.Mesh(meadowDisc(), groundMat);
    ground.name = "v57-ground";
    ground.frustumCulled = false;
    ground.renderOrder = 1;
    ground.userData.v51floor = true;
    outdoor.add(ground);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4.2, 28), lambert("#7ec8ea"));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(POND.x, 0.04, POND.z);
    pond.name = "v57-pond";
    outdoor.add(pond);
    const bank = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.1, 28), lambert("#d7ecc0"));
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(POND.x, 0.05, POND.z);
    outdoor.add(bank);
    const trees = [];
    function plantGrove(center, count, spread, scale) {
      for (let k = 0; k < count; k++) {
        const a = k * 2.1 + center[0] * 0.1;
        const rad = 0.8 + (k % 5) * spread;
        const x = center[0] + Math.cos(a) * rad;
        const z = center[1] + Math.sin(a) * rad;
        if (Math.hypot(x, z) > 40) continue;
        if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 6) continue;
        if (Math.hypot(x - BED.x, z - BED.z) < 4.5) continue;
        if (Math.hypot(x - POND.x, z - POND.z) < 6.2) continue;
        if (Math.hypot(x, z + 30) < 4.2) continue;
        trees.push([x, z, scale * (0.85 + (k % 4) * 0.12)]);
      }
    }
    [[-10, -14], [9, -16], [-16, -4], [14, -2]].forEach((c) => plantGrove(c, 5, 0.55, 0.85));
    [[-18, 10], [8, 20], [-10, 20], [16, -12], [-20, -8], [6, -16]].forEach((c) => plantGrove(c, 6, 0.7, 1.05));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      trees.push([Math.cos(a) * 34, Math.sin(a) * 32, 1.35]);
    }
    const dummy = new THREE.Object3D();
    const treeMesh = new THREE.InstancedMesh(cherryGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, trees.length));
    treeMesh.name = "v57-blossoms";
    treeMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(treeMesh.count * 3).fill(1), 3);
    trees.forEach((p, i) => {
      dummy.position.set(p[0], 0, p[1]);
      dummy.scale.set(p[2], p[2], p[2]);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      treeMesh.setMatrixAt(i, dummy.matrix);
      col(p[0], p[1], 0.85);
    });
    outdoor.add(treeMesh);
    const stones = [];
    function walk(ax, az, bx, bz) {
      const d = Math.hypot(bx - ax, bz - az);
      const n = Math.max(2, Math.round(d / 1.15));
      for (let i = 0; i <= n; i++) stones.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]);
    }
    walk(0, -30, -3, -10);
    walk(-2.4, -12.8, 6.2, -9.2);
    walk(-3, -10, 2, 7);
    walk(2, 7, 14, -6);
    walk(14, -6, 22, 14);
    walk(2, 7, 10, 12);
    walk(10, 12, 22, 14);
    walk(-3, -10, -14, -8);
    walk(-14, -8, -16, 10);
    walk(-16, 10, 10, 12);
    for (let i = stones.length - 1; i >= 0; i--) {
      if (Math.hypot(stones[i][0] - POND.x, stones[i][1] - POND.z) < 5.4) stones.splice(i, 1);
    }
    function nearStone(x, z, pad) {
      for (let i = 0; i < stones.length; i++) {
        if (Math.hypot(x - stones[i][0], z - stones[i][1]) < pad) return true;
      }
      return false;
    }
    const meadow = [];
    for (let i = 0; i < 42; i++) {
      const a = i * 2.35;
      const rad = 6 + (i % 7) * 2.4;
      const x = Math.cos(a) * rad;
      const z = -8 + Math.sin(a) * rad * 0.65;
      if (Math.hypot(x, z + 30) < 5) continue;
      if (Math.hypot(x - POND.x, z - POND.z) < 6) continue;
      if (nearStone(x, z, 0.85)) continue;
      meadow.push([x, z, ["#ff8eb4", "#ffe08a", "#ffffff", "#f7b7d4"][i % 4]]);
    }
    // Foreground arrival flower clusters flanking the stepping stones (0 extra draw calls)
    [
      [1.8, -17.6], [2.4, -17.1], [2.9, -16.2], [3.6, -15.6],
      [4.2, -14.8], [1.6, -13.8], [2.3, -13.4], [3.1, -12.9],
      [-2.1, -17.2], [-2.7, -16.0], [-3.3, -15.1], [0.9, -11.9],
      [4.9, -13.3], [5.5, -12.5]
    ].forEach((p, i) => {
      if (!nearStone(p[0], p[1], 0.8)) meadow.push([p[0], p[1], ["#ff8eb4", "#ffe08a", "#ffffff", "#f7b7d4"][i % 4]]);
    });
    const meadowFlowers = new THREE.InstancedMesh(flowerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, meadow.length));
    meadowFlowers.name = "v57-meadow-flowers";
    meadow.forEach((f, i) => {
      dummy.position.set(f[0], 0.02, f[1]);
      dummy.scale.set(0.85, 0.85, 0.85);
      dummy.rotation.y = i;
      dummy.updateMatrix();
      meadowFlowers.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(meadowFlowers);
    root.userData.trees = trees;
    root.userData.treeMesh = treeMesh;
    const colors = ["#ff8eb4", "#ffe08a", "#9fd0ff", "#d7b0f2", "#ffb07a", "#fff6ea"];
    const soil = new THREE.Mesh(new THREE.CircleGeometry(3.15, 40), lambert("#c4a06a"));
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(BED.x, 0.14, BED.z);
    outdoor.add(soil);
    if (PE.propKit && PE.propKit.createBatch) {
      const rb = PE.propKit.createBatch();
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const r = 3.22;
        PE.propKit.addCBox(rb, 1.82, 0.26, 0.28, 0.04, BED.x + Math.cos(a) * r, 0.16, BED.z + Math.sin(a) * r, i % 2 ? "#a8734d" : "#8f5e3e", 0, -a + Math.PI / 2, 0);
      }
      outdoor.add(PE.propKit.batchToMesh(rb, PE.propKit.lambertMaterial(), "v57-bed-rim"));
    }
    const flowers = [];
    [0.7, 1.25, 1.8, 2.35].forEach((rad, ring) => {
      const count = 8 + ring * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.2;
        flowers.push([BED.x + Math.cos(a) * rad, BED.z + Math.sin(a) * rad, colors[ring % colors.length]]);
      }
    });
    const flowerMesh = new THREE.InstancedMesh(flowerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), flowers.length);
    flowerMesh.name = "v57-bed";
    flowerMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(flowers.length * 3), 3);
    const tint = new THREE.Color();
    flowers.forEach((f, i) => {
      dummy.position.set(f[0], 0.14, f[1]);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
      tint.set(f[2]);
      flowerMesh.setColorAt(i, tint);
    });
    flowerMesh.instanceColor.needsUpdate = true;
    outdoor.add(flowerMesh);
    root.userData.flowers = flowers;
    root.userData.flowerMesh = flowerMesh;
    const bedSign = sign("Rainbow bed", "Grows each day");
    bedSign.position.set(BED.x + 3.2, 0, BED.z + 0.4);
    bedSign.rotation.y = Math.atan2(4 - bedSign.position.x, 16 - bedSign.position.z);
    outdoor.add(bedSign);
    const tufts = [];
    const wild = [];
    const bushes = [];
    const logs = [];
    [[-16, 16], [12, 18], [-8, -16], [18, -8], [4, -20], [-20, 0], [-4, 16], [8, 4], [-12, -8], [20, 8], [-2, -8], [14, 10], [0, 2], [-10, 8], [6, -2], [-6, 12], [16, 2], [-14, -4]].forEach((center, ci) => {
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2 + ci * 0.4;
        const rad = 0.35 + (k % 4) * 0.38;
        const x = center[0] + Math.cos(a) * rad;
        const z = center[1] + Math.sin(a) * rad;
        if (Math.hypot(x - POND.x, z - POND.z) < 5.6) continue;
        if (Math.hypot(x - BED.x, z - BED.z) < 3.4) continue;
        if (nearStone(x, z, 0.85)) continue;
        wild.push([x, z]);
        if (k % 2 === 0) tufts.push([x + 0.28, z - 0.18, 0.85 + (k % 3) * 0.35]);
      }
      if (ci % 2 === 0) bushes.push([center[0] + 1.4, center[1] - 0.6, 0.7 + (ci % 3) * 0.15]);
    });
    for (let i = 0; i < 80; i++) {
      const a = i * 0.55;
      const rad = 7 + (i % 7) * 2.4;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad * 0.86;
      if (Math.hypot(x - POND.x, z - POND.z) < 5.6) continue;
      if (nearStone(x, z, 0.78)) continue;
      tufts.push([x, z, 0.7 + (i % 4) * 0.28]);
    }
    [[2.1, -17.3, 0.8], [3.2, -15.8, 0.9], [4.0, -14.4, 0.75], [1.8, -13.6, 0.85], [-2.4, -16.8, 0.85], [-3.0, -15.4, 0.78], [5.1, -13.0, 0.9]].forEach((p) => {
      if (!nearStone(p[0], p[1], 0.75)) tufts.push(p);
    });
    [[-6, 2, 0.4], [11, -2, 1.2], [-14, 4, 0.2], [6, 14, 2.1], [18, 4, 0.8]].forEach((p) => logs.push(p));
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.62, 5), lambert("#3c8f46"), Math.max(1, tufts.length));
    grass.name = "v57-grass";
    tufts.forEach((p, i) => {
      dummy.position.set(p[0], 0.22 * p[2], p[1]);
      dummy.scale.set(1, p[2], 1);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    });
    const wildMesh = new THREE.InstancedMesh(flowerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, wild.length));
    wildMesh.name = "v57-wild";
    wild.forEach((p, i) => {
      dummy.position.set(p[0], 0.02, p[1]);
      dummy.rotation.y = i * 0.4;
      dummy.scale.set(0.85, 0.85, 0.85);
      dummy.updateMatrix();
      wildMesh.setMatrixAt(i, dummy.matrix);
    });
    const bushMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.55, 0), lambert("#4f9a52"), Math.max(1, bushes.length));
    bushMesh.name = "v57-bushes";
    bushes.forEach((p, i) => {
      dummy.position.set(p[0], 0.32 * p[2], p[1]);
      dummy.scale.set(p[2], p[2] * 0.72, p[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bushMesh.setMatrixAt(i, dummy.matrix);
    });
    const logMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 8), lambert("#8a5a32"), logs.length);
    logMesh.name = "v57-logs";
    logs.forEach((p, i) => {
      dummy.position.set(p[0], 0.14, p[1]);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.rotation.y = p[2];
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      logMesh.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(grass, wildMesh, bushMesh, logMesh);

    const border = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      border.push([Math.cos(a) * 30, Math.sin(a) * 26]);
    }
    const path = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 8), lambert("#e4c98a"), stones.length);
    path.name = "v57-path";
    stones.forEach((p, i) => {
      dummy.position.set(p[0], 0.05, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      path.setMatrixAt(i, dummy.matrix);
    });
    const posts = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      posts.push([Math.cos(a) * 26, Math.sin(a) * 22]);
    }
    const fence = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 6), lambert("#c4a574"), posts.length);
    fence.name = "v57-fence";
    posts.forEach((p, i) => {
      dummy.position.set(p[0], 0.45, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fence.setMatrixAt(i, dummy.matrix);
    });
    const rim = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.28, 0), lambert("#d9d0c2"), border.length);
    rim.name = "v57-border";
    border.forEach((p, i) => {
      dummy.position.set(p[0], 0.16, p[1]);
      dummy.scale.set(1, 0.55, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      rim.setMatrixAt(i, dummy.matrix);
    });
    const hedge = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.42, 0), lambert("#3f8a48"), posts.length);
    hedge.name = "v57-hedge";
    posts.forEach((p, i) => {
      dummy.position.set(p[0] * 0.96, 0.28, p[1] * 0.96);
      dummy.scale.set(1, 0.7, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      hedge.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(path, fence, rim, hedge);
    const orchard = [];
    for (let i = 0; i < 8; i++) orchard.push([22 + (i % 4) * 2.2, 14 + Math.floor(i / 4) * 2.4, 0.75]);
    const fruitTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 6), lambert("#8a5a32"), orchard.length);
    const fruit = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.55, 0), lambert("#c45b8a"), orchard.length);
    fruit.name = "v57-orchard";
    orchard.forEach((p, i) => {
      dummy.position.set(p[0], 0.6, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fruitTrunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p[0], 1.45, p[1]);
      dummy.scale.set(p[2], p[2], p[2]);
      dummy.updateMatrix();
      fruit.setMatrixAt(i, dummy.matrix);
      col(p[0], p[1], 0.6);
    });
    const plums = [];
    [[0, 6], [1, 4]].forEach(([tree, count]) => {
      const base = orchard[tree];
      for (let n = 0; n < count; n++) {
        const col = n % 3;
        const row = Math.floor(n / 3);
        plums.push([base[0] + 0.5 + (col - 1) * 0.32, base[1] - 0.34]);
      }
    });
    const plumMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1, 1), lambert("#ff4d6a"), plums.length);
    plumMesh.name = "v57-plums";
    plums.forEach((p, i) => {
      const n = i < 6 ? i : i - 6;
      dummy.position.set(p[0], 1.28 + Math.floor(n / 3) * 0.28, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      plumMesh.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(fruitTrunk, fruit, plumMesh);
    const orchardSign = sign("Plum orchard", "Count the fruit");
    orchardSign.position.set(19.2, 0, 12.2);
    orchardSign.rotation.y = Math.atan2(4 - 19.2, 16 - 12.2);
    outdoor.add(orchardSign);
    const burrow = new THREE.Group();
    burrow.name = "v57-burrow";
    const mound = add(burrow, new THREE.SphereGeometry(1.1, 10, 7), "#c4a574", 0, 0.35, 0);
    mound.scale.y = 0.45;
    const hole = add(burrow, new THREE.CircleGeometry(0.38, 16), "#5a4030", 0.15, 0.42, 0.72);
    hole.rotation.x = -0.8;
    if (PE.propKit && PE.propKit.createBatch) {
      const bb = PE.propKit.createBatch();
      PE.propKit.addCBox(bb, 0.96, 0.16, 0.24, 0.04, 0.15, 0.68, 0.66, "#8a5a32", 0, 0, 0);
      PE.propKit.addLiner(bb, 0.78, 0.56, 0.2, 0.15, 0.36, 0.62, "+z", 0.05, "#2c2219", 0.01);
      burrow.add(PE.propKit.batchToMesh(bb, PE.propKit.lambertMaterial(), "v57-burrow-trim"));
    }
    burrow.position.set(-16, 0, 10);
    outdoor.add(burrow);
    col(-16, 10, 1.1);
    const nook = new THREE.Group();
    nook.name = "v57-nook";
    add(nook, new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8), "#8a5a32", -0.35, 0.7, 0);
    add(nook, new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8), "#8a5a32", 0.35, 0.7, 0);
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 256;
    const cg = canvas.getContext("2d");
    cg.fillStyle = "#fff8ee";
    cg.fillRect(0, 0, 256, 256);
    ["#ff8eb4", "#ffe08a", "#9fd0ff", "#d7b0f2"].forEach((color, i) => {
      cg.fillStyle = color;
      cg.beginPath();
      cg.arc(70 + (i % 2) * 110, 80 + Math.floor(i / 2) * 90, 28, 0, 7);
      cg.fill();
    });
    const paint = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) paint.colorSpace = THREE.SRGBColorSpace;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.85), new THREE.MeshLambertMaterial({ map: paint }));
    sheet.position.set(0, 1.15, 0);
    sheet.rotation.y = Math.atan2(14, 10);
    nook.add(sheet);
    nook.position.set(-10, 0, 6);
    outdoor.add(nook);
    const wingSign = sign("Butterfly net", "3 in a row");
    wingSign.position.set(7.2, 0, 9.2);
    wingSign.rotation.y = Math.atan2(4 - 7.2, 16 - 9.2);
    wingSign.name = "v57-wing-sign";
    outdoor.add(wingSign);
    const bunnies = [[2.2, 2.4], [3.1, 3.2], [4.0, 2.2], [4.8, 3.4], [5.6, 2.6]];
    const herd = new THREE.InstancedMesh(bunnyGeo(), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), bunnies.length);
    herd.name = "v57-herd";
    bunnies.forEach((p, i) => {
      dummy.position.set(p[0], 0, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      herd.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(herd);
    root.userData.herd = herd;
    root.userData.bunnies = bunnies.map((p) => p.slice());
    const ducks = [[POND.x + 1.2, POND.z + 0.4], [POND.x - 0.8, POND.z + 1.1], [POND.x + 0.4, POND.z - 1.2], [POND.x + 1.6, POND.z - 0.6]];
    const duckGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const duckMesh = new THREE.InstancedMesh(duckGeo, lambert("#ffe08a"), ducks.length);
    duckMesh.name = "v57-ducks";
    ducks.forEach((p, i) => {
      dummy.position.set(p[0], 0.2, p[1]);
      dummy.updateMatrix();
      duckMesh.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(duckMesh);
    const house = new THREE.Group();
    house.name = "v57-house";
    const trunkH = add(house, new THREE.CylinderGeometry(1.3, 1.6, 3.2, 12), "#8a5a32", 0, 1.6, 0);
    trunkH.name = "v57-trunk";
    col(HOUSE.x, HOUSE.z, 1.5);
    add(house, new THREE.CylinderGeometry(2.4, 2.6, 0.28, 16), "#e7c9a4", 0, 3.3, 0);
    add(house, new THREE.SphereGeometry(2.1, 16, 12), "#f4a0b8", 0, 5.1, 0);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), lambert("#6b4632"));
    door.position.set(0, 1.15, 1.45);
    house.add(door);
    if (PE.propKit && PE.propKit.createBatch) {
      const hb = PE.propKit.createBatch();
      PE.propKit.addCBox(hb, 1.24, 0.14, 0.26, 0.03, 0, 1.72, 1.46, "#a8734d", 0, 0, 0);
      PE.propKit.addCBox(hb, 0.16, 1.22, 0.22, 0.03, -0.58, 1.12, 1.46, "#8a5a32", 0, 0, 0);
      PE.propKit.addCBox(hb, 0.16, 1.22, 0.22, 0.03, 0.58, 1.12, 1.46, "#8a5a32", 0, 0, 0);
      PE.propKit.addLiner(hb, 1.04, 1.18, 0.16, 0, 1.12, 1.41, "+z", 0.05, "#2c2219", 0.01);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        PE.propKit.addCBox(hb, 0.14, 0.62, 0.14, 0.02, Math.cos(a) * 2.25, 3.68, Math.sin(a) * 2.25, "#c49a6a", 0, 0, 0);
      }
      house.add(PE.propKit.batchToMesh(hb, PE.propKit.lambertMaterial(), "v57-house-trim"));
    }
    const houseSign = sign("Treehouse", "Rosalind's class");
    houseSign.position.set(3.2, 0, 1.6);
    houseSign.rotation.y = Math.atan2(4 - (HOUSE.x + 3.2), 16 - (HOUSE.z + 1.6));
    house.add(houseSign);
    house.position.set(HOUSE.x, 0, HOUSE.z);
    outdoor.add(house);
    const ret = blossomArch();
    ret.position.set(0, 0, -48);
    ret.name = "v57-return";
    outdoor.add(ret);
    const medal = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 18), lambert("#f2b6c8"));
    medal.position.set(HOUSE.x + 2.4, 2.2, HOUSE.z + 1.2);
    medal.name = "v57-medal";
    medal.visible = false;
    outdoor.add(medal);
    const room = new THREE.Group();
    room.name = "v57-room";
    room.visible = false;
    room.position.set(ROOM.x, 0, ROOM.z);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.18, 6.9), woodMat());
    floor.position.set(0, 0.05, 0.1);
    room.add(floor);
    const decorPos = [];
    const decorCol = [];
    function decor(geo, x, y, z, color) {
      const tint = linearHex(color);
      const src = geo.index ? geo.toNonIndexed() : geo;
      const attr = src.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        decorPos.push(v.x + x, v.y + y, v.z + z);
        decorCol.push(tint.r, tint.g, tint.b);
      }
    }
    ["#6b4632", "#8a5a32", "#c48a55"].forEach((tone, i) => {
      const y = 0.48 + i * 0.9;
      decor(new THREE.BoxGeometry(3.4, 0.96, 0.28), -2.15, y, -3.2, tone);
      decor(new THREE.BoxGeometry(2.2, 0.96, 0.28), 2.75, y, -3.2, tone);
      decor(new THREE.BoxGeometry(0.28, 0.96, 6.8), -3.85, y, 0.1, tone);
      decor(new THREE.BoxGeometry(0.28, 0.96, 6.8), 3.85, y, 0.1, tone);
      decor(new THREE.BoxGeometry(7.7, 0.96, 0.28), 0, y, 3.4, tone);
    });
    decor(new THREE.BoxGeometry(2.15, 1.05, 0.22), 0.7, 0.55, -3.16, "#5c3a24");
    decor(new THREE.BoxGeometry(2.15, 0.7, 0.22), 0.7, 2.45, -3.16, "#5c3a24");
    decor(new THREE.BoxGeometry(0.12, 1.35, 0.16), -0.32, 1.55, -3.12, "#5c3a24");
    decor(new THREE.BoxGeometry(0.12, 1.35, 0.16), 1.72, 1.55, -3.12, "#5c3a24");
    decor(new THREE.SphereGeometry(0.28, 18, 14), 0.25, 1.7, -3.05, "#f4a0b8");
    decor(new THREE.SphereGeometry(0.24, 18, 14), 0.85, 1.85, -3.02, "#ffd0dc");
    decor(new THREE.SphereGeometry(0.22, 16, 12), 1.25, 1.55, -3.04, "#f7b7c8");
    decor(new THREE.SphereGeometry(0.16, 14, 12), 0.55, 1.35, -3.0, "#ffe08a");
    const leftRoof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.16, 6.9), lambert("#a86b3c"));
    leftRoof.position.set(-1.7, 3.15, 0.1);
    leftRoof.rotation.z = 0.28;
    const rightRoof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.16, 6.9), lambert("#c48a55"));
    rightRoof.position.set(1.7, 3.15, 0.1);
    rightRoof.rotation.z = -0.28;
    room.add(leftRoof, rightRoof);
    decor(new THREE.BoxGeometry(1.7, 0.05, 1.15), -0.7, 0.1, -0.9, "#e07a9a");
    decor(new THREE.SphereGeometry(0.22, 24, 18), -1.15, 0.24, -0.8, "#fff6ea");
    decor(new THREE.SphereGeometry(0.22, 24, 18), -0.25, 0.24, -1.05, "#d7ecc0");
    decor(new THREE.BoxGeometry(1.15, 0.08, 0.55), 2.3, 0.62, 0.4, "#6b4632");
    decor(new THREE.BoxGeometry(0.08, 0.55, 0.08), 1.9, 0.32, 0.2, "#5c3a24");
    decor(new THREE.BoxGeometry(0.08, 0.55, 0.08), 2.7, 0.32, 0.6, "#5c3a24");
    decor(new THREE.SphereGeometry(0.16, 16, 12), 2.3, 0.78, 0.4, "#f4efe4");
    decor(new THREE.BoxGeometry(1.25, 0.08, 0.28), -1.7, 1.15, -3.0, "#5c3a24");
    decor(new THREE.SphereGeometry(0.12, 14, 10), -2.05, 1.32, -2.95, "#3f9a48");
    decor(new THREE.SphereGeometry(0.12, 14, 10), -1.4, 1.32, -2.95, "#6aaa62");
    decor(new THREE.BoxGeometry(0.42, 0.36, 0.26), -1.7, 0.34, -2.3, "#9fd0ff");
    decor(new THREE.SphereGeometry(0.08, 12, 10), -1.7, 0.58, -2.3, "#3f9a48");
    decor(new THREE.SphereGeometry(0.12, 20, 16), -0.5, 2.55, -1.2, "#ffe08a");
    decor(new THREE.SphereGeometry(0.12, 20, 16), 1.1, 2.55, -1.4, "#ffe08a");
    decor(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), -0.5, 2.85, -1.2, "#5c3a24");
    decor(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), 1.1, 2.85, -1.4, "#5c3a24");
    decor(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), 0.05, 2.15, -3.05, "#3f8f45");
    decor(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), 1.55, 2.25, -3.05, "#3f8f45");
    const shell = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    shell.geometry.setAttribute("position", new THREE.Float32BufferAttribute(decorPos, 3));
    shell.geometry.setAttribute("color", new THREE.Float32BufferAttribute(decorCol, 3));
    shell.geometry.computeVertexNormals();
    shell.name = "v57-room-shell";
    shell.frustumCulled = false;
    room.add(shell);
    const boardC = document.createElement("canvas");
    boardC.width = 512; boardC.height = 320;
    const bg = boardC.getContext("2d");
    bg.fillStyle = "#fff6ee";
    bg.fillRect(0, 0, 512, 320);
    bg.strokeStyle = "#6b4632";
    bg.lineWidth = 12;
    bg.strokeRect(16, 16, 480, 288);
    bg.fillStyle = "#3a2430";
    bg.font = "700 36px Trebuchet MS, sans-serif";
    bg.textAlign = "center";
    [["seed", 90, "#c4a06a"], ["sprout", 250, "#6aaa62"], ["flower", 410, "#f4a0b8"]].forEach(([label, x, color]) => {
      bg.fillStyle = color;
      bg.beginPath();
      bg.arc(x, 140, label === "flower" ? 36 : 22, 0, 7);
      bg.fill();
      bg.fillStyle = "#3a2430";
      bg.fillText(label, x, 240);
    });
    const boardTex = new THREE.CanvasTexture(boardC);
    if (THREE.SRGBColorSpace) boardTex.colorSpace = THREE.SRGBColorSpace;
    const chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshLambertMaterial({ map: boardTex }));
    chalk.scale.set(0.62, 0.7, 1);
    chalk.position.set(-1.85, 1.62, -2.95);
    chalk.rotation.y = 0.42;
    room.add(chalk);
    const rosa = buildRosalind();
    rosa.position.set(1.55, 0, 0.15);
    rosa.rotation.y = -0.9;
    room.add(rosa);
    root.add(room);
    const skyPaint = document.createElement("canvas");
    skyPaint.width = 64;
    skyPaint.height = 48;
    const skyG = skyPaint.getContext("2d");
    const skyGrad = skyG.createLinearGradient(0, 0, 0, 48);
    [["0", "#5eb0ee"], ["0.55", "#f7d5e6"], ["1", "#ffe9f2"]].forEach(([t, col]) => skyGrad.addColorStop(+t, col));
    skyG.fillStyle = skyGrad;
    skyG.fillRect(0, 0, 64, 48);
    skyG.fillStyle = "rgba(255,255,255,0.75)";
    [[12, 16, 7], [34, 12, 6], [50, 18, 5]].forEach(([x, y, r]) => { skyG.beginPath(); skyG.ellipse(x, y, r, r * 0.42, 0, 0, 7); skyG.fill(); });
    const skyTex = new THREE.CanvasTexture(skyPaint);
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 64, 48), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
    sky.name = "v57-sky";
    sky.renderOrder = -1;
    root.add(sky);
    const VALE_PC_SPOTS = [
      { id: "bv_honey", x: POND.x, z: POND.z },
      { id: "bv_blossom", x: BED.x, z: BED.z },
      { id: "bv_bunny", x: -16, z: 10 }
    ];
    if (THREE.InstancedMesh && THREE.OctahedronGeometry) {
      const pcGeo = new THREE.OctahedronGeometry(0.58, 0);
      const pcMat = new THREE.MeshBasicMaterial({ color: "#ffbe24" });
      const pcMarks = new THREE.InstancedMesh(pcGeo, pcMat, VALE_PC_SPOTS.length);
      pcMarks.name = "v57-postcard-markers";
      pcMarks.userData.spots = VALE_PC_SPOTS;
      const outMat = new THREE.MeshBasicMaterial({ color: "#2a1c0e", side: THREE.BackSide !== undefined ? THREE.BackSide : 1 });
      const pcOut = new THREE.InstancedMesh(pcGeo, outMat, VALE_PC_SPOTS.length);
      pcOut.name = "v57-postcard-markers-outline";
      const pmDummy = new THREE.Object3D();
      pcMarks.userData.dummy = pmDummy;
      pcMarks.userData.outline = pcOut;
      const pcApiInit = window.PrincessExplorer && window.PrincessExplorer.postcards;
      let initMask = 0;
      VALE_PC_SPOTS.forEach((sp, i) => {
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
          pmDummy.position.set(sp.x, 2.25, sp.z);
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
    root.userData.cols = cols;
    root.userData.sky = sky;
    root.userData.outdoor = outdoor;
    root.userData.room = room;
    return root;
  }

  function note(text) {
    let el = document.getElementById("v57-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:30;background:#fffaf2;border:4px solid #e7a0b8;border-radius:16px;padding:10px 16px;font:700 18px Trebuchet MS,sans-serif;color:#5a3040;display:none;text-align:center;max-width:92vw";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }
  function refreshGateNote() {
    if (mode !== "home" || !nearHomeGate() || gateOpen()) {
      const el = document.getElementById("v57-note");
      if (el && /Unlock Blossomvale/.test(el.textContent || "")) note("");
      return;
    }
    if (coins() >= GATE_PRICE) { note(""); return; }
    note("Unlock Blossomvale: 40 coins. Not enough coins.");
  }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      note("Unlock Blossomvale: 40 coins. Not enough coins.");
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    ensure().gate = 1;
    persist();
    hud();
    note("");
    return true;
  }
  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
  }
  function adoptObstacles() {
    const list = PE.obstacles;
    const cols = world && world.userData.cols;
    if (!list || !cols) return;
    if (!list._v57home) list._v57home = list.slice();
    list.length = 0;
    cols.forEach((c) => list.push(c));
  }
  function releaseObstacles() {
    const list = PE.obstacles;
    if (!list || !list._v57home) return;
    list.length = 0;
    list._v57home.forEach((c) => list.push(c));
    delete list._v57home;
  }
  function visitBloom() {
    const v = ensure();
    const day = today();
    if (v.bloomDay !== day) {
      v.bloom = Math.min(6, (v.bloom || 0) + 1);
      v.bloomDay = day;
      persist();
    }
    applyBloom();
    return v.bloom || 0;
  }
  function applyBloom() {
    const mesh = world && world.userData.flowerMesh;
    const flowers = world && world.userData.flowers;
    if (!mesh || !flowers) return;
    const step = 0.45 + Math.min(6, (bag() && bag().bloom) || 0) * 0.12;
    const dummy = new THREE.Object3D();
    flowers.forEach((f, i) => {
      dummy.position.set(f[0], 0.02, f[1]);
      dummy.scale.set(step, step, step);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  function fade(on, done) {
    let el = document.getElementById("v57-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-fade";
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .32s ease;background:radial-gradient(circle at 50% 40%, rgba(255,220,230,.35), rgba(90,150,90,.55) 50%, #143018 100%)";
      document.body.appendChild(el);
    }
    el.style.opacity = on ? "1" : "0";
    if (!on) {
      setTimeout(done, 340);
      return;
    }
    // Commit style and wait for an opaque frame to paint before running
    // the synchronous kingdom swap (prevents repeat entries from skipping #v57-fade).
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
  function enter(restore) {
    if (mode === "blossomvale" || busy) return false;
    if (!restore && !payGate()) return false;
    if (PE.v55 && typeof PE.v55.clearHold === "function") PE.v55.clearHold();
    if (PE.v56 && typeof PE.v56.clearHold === "function") PE.v56.clearHold();
    hud();
    busy = true;
    endBoats();
    fade(true, () => {
      if (PE.v55 && typeof PE.v55.clearHold === "function") PE.v55.clearHold();
      if (PE.v56 && typeof PE.v56.clearHold === "function") PE.v56.clearHold();
      if (PE.camera && PE.camera.userData && PE.camera.userData.v54chase) PE.camera.userData.v54chase = 0;
      endBoats();
      releaseCastle();
      parkHome();
      world = buildVale();
      PE.scene.add(world);
      if (PE.fixes && PE.fixes.softenParticles) PE.fixes.softenParticles(world);
      adoptObstacles();
      if (savedFog === undefined && PE.scene) {
        savedFog = PE.scene.fog && PE.scene.fog.clone ? PE.scene.fog.clone() : (PE.scene.fog || null);
      }
      if (savedBg === undefined && PE.scene) {
        savedBg = PE.scene.background && PE.scene.background.clone ? PE.scene.background.clone() : (PE.scene.background || null);
      }
      PE.scene.fog = new THREE.Fog("#ffe9f2", 28, 90);
      PE.scene.background = new THREE.Color("#8fd4f8");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#8fd4f8");
      mode = "blossomvale";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("blossomvale", true);
      interior = false;
      talk = 0;
      const v = ensure();
      v.world = "blossomvale";
      v.pos = { x: 0, y: 0, z: -16 };
      if (PE.princess) {
        PE.princess.position.set(0, 0, -16);
        PE.princess.rotation.y = 0.26;
        if (PE.princess.userData && PE.princess.userData.vel && typeof PE.princess.userData.vel.set === "function") {
          PE.princess.userData.vel.set(0, 0, 0);
        }
      }
      const dog = biscuit();
      if (dog) dog.position.set(1.2, 0, -14.6);
      visitBloom();
      refreshMedal();
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(fountain) {
    if (mode !== "blossomvale" || busy) return;
    busy = true;
    closePlay();
    endBoats();
    fade(true, () => {
      interior = false;
      talk = 0;
      releaseObstacles();
      if (world) {
        disposeTree(world);
        world = null;
      }
      restoreHome();
      mode = "home";
      if (PE.v54 && PE.v54.restoreShellHidden) PE.v54.restoreShellHidden();
      if (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.cleanupReturnState) window.PEZoneKit.guards.cleanupReturnState("blossomvale");
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("blossomvale", false);
      const v = ensure();
      v.world = "home";
      const retSpawn = (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.RETURN_SPAWN) || { x: 8.08, z: 8.14 };
      const spot = fountain ? { x: retSpawn.x, z: retSpawn.z } : { x: GATE.x - 6, z: GATE.z + 4 };
    if (fountain && PE.v54 && PE.v54.triggerReturnRipple) PE.v54.triggerReturnRipple(spot.x, spot.z);
      const y = groundAt(spot.x, spot.z);
      v.pos = { x: spot.x, y: y, z: spot.z };
      if (PE.princess) PE.princess.position.set(spot.x, y, spot.z);
      const dog = biscuit();
      if (dog) dog.position.set(spot.x - 1, y, spot.z + 0.8);
      const exit = document.getElementById("castle-exit-btn");
      if (exit) exit.classList.remove("show");
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
  }
  function nearHomeGate() {
    if (!PE.princess || mode !== "home") return false;
    return Math.hypot(PE.princess.position.x - GATE.x, PE.princess.position.z - GATE.z) < 5.4;
  }
  function nearReturn() {
    if (!PE.princess || mode !== "blossomvale" || interior) return false;
    return Math.hypot(PE.princess.position.x, PE.princess.position.z + 48) < 4.4;
  }
  function nearHouse() {
    if (!PE.princess || interior) return false;
    return Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - HOUSE.z) < 3.4;
  }
  function setInterior(on) {
    interior = !!on;
    talk = 0;
    if (!world) return;
    const out = world.userData.outdoor;
    const room = world.userData.room;
    const sky = world.userData.sky;
    if (out) out.visible = !on;
    if (room) room.visible = on;
    if (sky) sky.visible = !on;
    if (PE.princess) {
      if (on) {
        PE.princess.position.set(ROOM.x - 0.6, 0, ROOM.z + 1.8);
        PE.princess.rotation.y = 0.4;
      } else {
        PE.princess.position.set(HOUSE.x, 0, HOUSE.z + 3.2);
        PE.princess.rotation.y = Math.PI;
      }
    }
    const dog = biscuit();
    if (dog) dog.position.set(on ? ROOM.x + 1.4 : HOUSE.x + 1.2, 0, on ? ROOM.z + 2.2 : HOUSE.z + 3.6);
  }
  function nearProof() {
    if (mode !== "blossomvale" || interior || !PE.princess) return null;
    const p = PE.princess.position;
    let best = null;
    let bestD = 6.5;
    PROOF_SPOTS.forEach((spot) => {
      const d = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (d < bestD) { bestD = d; best = spot; }
    });
    return best;
  }
  function nearWing() {
    if (mode !== "blossomvale" || interior || !PE.princess) return false;
    return Math.hypot(PE.princess.position.x - 10, PE.princess.position.z - 12) < 6.5;
  }
  function tryUse() {
    if (busy || lesson || playing) return false;
    if (mode === "home" && nearHomeGate()) return enter(false);
    if (mode !== "blossomvale") return false;
    if (nearReturn() && !interior) { leave(false); return true; }
    if (interior && PE.princess && Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z + 4.6)) < 2.2) {
      setInterior(false);
      return true;
    }
    if (interior) {
      if (!talk) {
        talk = 1;
        showTalk("Hello, Amara. The meadow is in bloom. Want to read it with me?");
        return true;
      }
      hideTalk();
      openLesson();
      return true;
    }
    if (nearHouse()) { setInterior(true); return true; }
    if (nearWing()) { openWing(); return true; }
    const proof = nearProof();
    if (proof) {
      const done = bag() && bag().quest && bag().quest[proof.id];
      if (done) note(proof.name + " is already proved. 0 coins.");
      else openProof(proof.id);
      return true;
    }
    return false;
  }
  function showTalk(text) {
    let el = document.getElementById("v57-talk");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-talk";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
  }
  function hideTalk() {
    const el = document.getElementById("v57-talk");
    if (el) el.classList.remove("show");
  }
  function lessonDue(which) {
    const v = bag();
    const dayKey = which === "wing" ? "wingDay" : "lessonDay";
    if (!v || v[dayKey] !== today()) return which === "wing" ? "wing" : "full";
    return "none";
  }
  function questDone(id) {
    const v = ensure();
    v.quest[id] = 1;
    if (QUEST_CHAIN.every((key) => v.quest[key])) {
      v.souvenir = 1;
      v.passport.gardener = 1;
    }
    refreshMedal();
    persist();
  }
  function refreshMedal() {
    const medal = world && world.getObjectByName("v57-medal");
    const v = bag();
    if (medal) medal.visible = !!(v && v.souvenir);
  }
  function openLesson() {
    if (lesson || mode !== "blossomvale" || !interior) return { ok: false };
    lesson = {
      which: "read", i: 0, first: [1, 1, 1], phase: "ask", due: lessonDue("read"),
      bank: READING, practiceBank: READING_PRACTICE, title: "Meadow reading",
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
  function openWing() {
    if (lesson || playing) return { ok: false };
    lesson = {
      which: "wing", i: 0, first: [1, 1, 1], phase: "ask", due: lessonDue("wing"),
      bank: WING, practiceBank: WING_PRACTICE, title: "Butterfly gate",
      shown: mix(WING[0]), practice: mix(WING_PRACTICE)
    };
    showLesson();
    return { ok: true, total: 3, due: lesson.due };
  }
  function showLesson() {
    const el = document.getElementById("v57-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    el.classList.toggle("side", lesson.due === "proof");
    const teach = lesson.bank[lesson.i].teach;
    if (lesson.phase === "teach") {
      el.innerHTML = `<h2>Let's learn it</h2><p>${teach}</p><p>Practice next. It pays 0 coins.</p><button id="v57-next" type="button">Next</button>`;
    } else if (lesson.phase === "practice") {
      const q = lesson.practice;
      el.innerHTML = `<h2>Try one like it</h2><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("");
    } else {
      const q = lesson.shown;
      const payLine = lesson.due === "proof" ? "This proof pays 0 coins." : lesson.due === "wing" || lesson.which === "wing" ? "Three in a row opens the net. The first clear today pays 20 coins in all. The game pays 0." : "The first clear today pays coins. Another set today pays 0.";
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
      return { ok: true, practice: true, pay: 0, right, score: coins() };
    }
    const right = choice === lesson.shown.answer;
    if (!right) {
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      cue("wrong");
      showLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const table = lesson.which === "wing" ? WING_PAY : [6, 7, 7];
    const slot = table[lesson.i];
    const pay = (lesson.due === "full" || lesson.due === "wing") && lesson.first[lesson.i] ? slot : 0;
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
  function collectPostcard(id) {
    const pc = PE.postcards || (typeof window !== "undefined" && window.PrincessExplorer && window.PrincessExplorer.postcards);
    if (pc && typeof pc.collect === "function") pc.collect(id);
  }
  function finishLesson(lastPay) {
    const which = lesson.which || "read";
    const v = ensure();
    if (which === "read") {
      v.passport.vale = 1;
      v.lessonDay = today();
    }
    if (which === "bees") collectPostcard("bv_honey");
    if (which === "cycle" || which === "orchard" || which === "chain" || which === "read") collectPostcard("bv_blossom");
    if (which === "burrow") collectPostcard("bv_bunny");
    if (which === "wing") v.wingDay = today();
    if (which !== "wing") questDone(which);
    hud();
    const watcher = v.passport.gardener ? 1 : 0;
    lesson = null;
    talk = 0;
    const el = document.getElementById("v57-lesson");
    if (el) el.classList.remove("show");
    if (which === "wing") openPlay();
    if (watcher) note("Master Gardener! Your garden is complete.");
    return { ok: true, done: true, pay: lastPay, stamp: v.passport.vale || 0, gardener: watcher, score: coins() };
  }
  function wingMat(kind) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 160;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 160);
    g.beginPath();
    g.moveTo(10, 78);
    g.bezierCurveTo(18, 18, 96, 8, 118, 62);
    g.bezierCurveTo(124, 96, 96, 148, 36, 142);
    g.bezierCurveTo(8, 132, 4, 100, 10, 78);
    g.closePath();
    if (kind === "monarch") {
      g.fillStyle = "#ff8a1f";
      g.fill();
      g.strokeStyle = "#1c120c";
      g.lineWidth = 8;
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(16, 80); g.lineTo(90, 40);
      g.moveTo(16, 86); g.lineTo(100, 78);
      g.moveTo(18, 96); g.lineTo(78, 120);
      g.stroke();
      g.fillStyle = "#f4f1ea";
      [ [100, 36], [108, 58], [96, 70] ].forEach((p) => { g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); });
    } else if (kind === "morpho") {
      g.fillStyle = "#2f6dff";
      g.fill();
      g.strokeStyle = "#12306e";
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = "#9ec0ff";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(24, 70); g.bezierCurveTo(50, 40, 80, 50, 100, 86);
      g.stroke();
    } else if (kind === "swallowtail") {
      g.fillStyle = "#ffe14a";
      g.fill();
      g.strokeStyle = "#1c120c";
      g.lineWidth = 7;
      g.stroke();
      g.fillStyle = "#1c120c";
      g.fillRect(28, 48, 10, 70);
      g.fillRect(52, 36, 8, 78);
      g.fillStyle = "#e23b4a";
      g.beginPath(); g.arc(78, 108, 7, 0, 7); g.fill();
      g.fillStyle = "#2f6dff";
      g.beginPath(); g.arc(78, 108, 3, 0, 7); g.fill();
    } else {
      g.fillStyle = "#ff8eb4";
      g.fill();
      g.strokeStyle = "#a84868";
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = "#fff6ea";
      [ [48, 60], [78, 78], [62, 108] ].forEach((p) => { g.beginPath(); g.arc(p[0], p[1], 8, 0, 7); g.fill(); });
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.35 });
  }
  function butterflyNet() {
    const g = new THREE.Group();
    g.name = "v57-net";
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.9, 8), lambert("#8a5a32"));
    handle.position.y = 0.45;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 24), lambert("#e7d7b0"));
    hoop.position.y = 0.98;
    hoop.rotation.x = 0.55;
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.7), new THREE.MeshLambertMaterial({ color: "#f3fff6", transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
    bag.position.y = 0.9;
    bag.scale.y = 1.15;
    g.add(handle, hoop, bag);
    return g;
  }
  function openPlay() {
    playing = true;
    caught = 0;
    flies = [];
    const old = world && world.getObjectByName("v57-glade");
    if (old && world) world.remove(old);
    const kinds = ["monarch", "morpho", "swallowtail", "pink", "monarch"];
    const root = new THREE.Group();
    root.name = "v57-glade";
    const glass = new THREE.MeshLambertMaterial({ color: "#bfefff", transparent: true, opacity: 0.72 });
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.46, 16), glass);
    jar.position.set(FLY.x + 0.72, 0.28, FLY.z + 1.15);
    jar.name = "v57-jar";
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 20), lambert("#f4fbff"));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(FLY.x + 0.72, 0.5, FLY.z + 1.15);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.07, 12), lambert("#c4a06a"));
    cork.position.set(FLY.x + 0.72, 0.56, FLY.z + 1.15);
    root.add(jar, rim, cork);
    const net = butterflyNet();
    net.position.set(FLY.x - 0.85, 0, FLY.z + 1.05);
    net.rotation.y = 0.4;
    root.add(net);
    for (let i = 0; i < 5; i++) {
      const flower = new THREE.Mesh(flowerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      const a = (i / 5) * Math.PI * 2;
      flower.position.set(FLY.x + Math.cos(a) * 0.9, 0, FLY.z + 0.4 + Math.sin(a) * 0.7);
      flower.scale.setScalar(0.65);
      root.add(flower);
    }
    const now = performance.now();
    kinds.forEach((kind, i) => {
      const b = new THREE.Group();
      const bodyMat = lambert("#2a1c14");
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), bodyMat);
      body.scale.set(0.85, 2.4, 0.85);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), bodyMat);
      head.position.y = 0.055;
      [-1, 1].forEach((side) => {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.055, 6), bodyMat);
        ant.position.set(side * 0.01, 0.09, 0);
        ant.rotation.z = side * 0.5;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), bodyMat);
        tip.position.set(side * 0.022, 0.115, 0);
        b.add(ant, tip);
      });
      const mat = wingMat(kind);
      function wing(upper, side) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(upper ? 0.2 : 0.14, upper ? 0.15 : 0.11), mat);
        mesh.position.x = side * (upper ? 0.1 : 0.07);
        mesh.scale.x = side;
        const hinge = new THREE.Group();
        hinge.add(mesh);
        hinge.rotation.z = side * (upper ? 0.95 : 0.58);
        hinge.position.y = upper ? 0.02 : -0.02;
        hinge.userData.base = hinge.rotation.z;
        b.add(hinge);
        return hinge;
      }
      const foreL = wing(true, 1);
      const foreR = wing(true, -1);
      const hindL = wing(false, 1);
      const hindR = wing(false, -1);
      b.add(body, head);
      b.scale.setScalar(0.85);
      b.position.set(FLY.x + (i - 2) * 0.38, 0.95, FLY.z + 0.55);
      b.rotation.x = -0.55;
      b.visible = false;
      root.add(b);
      flies.push({ group: b, foreL, foreR, hindL, hindR, caught: false, born: now + i * 400, home: b.position.clone(), phase: i * 1.3 });
    });
    if (world) world.add(root);
    if (world) world.traverse((o) => { if (o.name === "v57-sign") o.visible = false; });
    note("Apprentice. The jar is here. Catch 5 butterflies. No timer. 0 coins.");
  }
  function flapButterflies() {
    if (!playing) return;
    const now = performance.now();
    flies.forEach((f, i) => {
      if (!f.group) return;
      if (now < f.born) { f.group.visible = false; return; }
      f.group.visible = true;
      const t = now * 0.001;
      const flap = Math.sin(t * 7 + f.phase) * 0.22;
      [f.foreL, f.foreR, f.hindL, f.hindR].forEach((hinge) => {
        if (!hinge) return;
        const lift = hinge.userData.base > 0 ? 1 : -1;
        hinge.rotation.z = hinge.userData.base + flap * lift;
      });
      if (!f.caught) {
        f.group.position.x = f.home.x + Math.sin(t * 0.7 + f.phase) * 0.28;
        f.group.position.y = f.home.y + Math.sin(t * 1.3 + f.phase) * 0.12;
        f.group.position.z = f.home.z + Math.cos(t * 0.55 + f.phase) * 0.22;
        f.group.rotation.y = Math.sin(t * 0.45 + f.phase) * 0.5;
      }
    });
    note("Apprentice. Jar " + caught + " / 5. 0 coins.");
  }
  function catchFly(x, y) {
    if (!playing) return { ok: false, pay: 0 };
    const now = performance.now();
    let hit = false;
    flies.forEach((f) => {
      if (f.caught || hit || now < f.born || !f.group || !PE.camera) return;
      const v = f.group.getWorldPosition(new THREE.Vector3());
      v.project(PE.camera);
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      if (Math.hypot(sx - x, sy - y) < 90) {
        f.caught = true;
        hit = true;
        caught += 1;
        f.group.position.set(FLY.x + 1.3, 0.45 + caught * 0.02, FLY.z + 0.4);
        cue("right");
      }
    });
    if (caught >= 5) {
      note("The butterflies rest in the jar. 0 coins.");
      closePlay();
      return { ok: true, done: true, pay: 0, score: coins() };
    }
    return { ok: true, caught, pay: 0, score: coins() };
  }
  function closePlay(keep) {
    playing = false;
    if (playLoop) cancelAnimationFrame(playLoop);
    playLoop = 0;
    const el = document.getElementById("v57-play");
    if (el) el.classList.remove("show");
    if (!keep && world) {
      const glade = world.getObjectByName("v57-glade");
      if (glade) world.remove(glade);
      world.traverse((o) => { if (o.name === "v57-sign") o.visible = true; });
    }
  }
  function herdStep() {
    const herd = world && world.userData.herd;
    const bunnies = world && world.userData.bunnies;
    if (!herd || !bunnies || interior) return;
    const dummy = new THREE.Object3D();
    bunnies.forEach((p, i) => {
      const dx = POND.x - p[0];
      const dz = POND.z - p[1];
      const d = Math.hypot(dx, dz) || 1;
      if (d > 1.6) {
        p[0] += (dx / d) * 0.02;
        p[1] += (dz / d) * 0.02;
      } else {
        p[0] = 2 + (i % 3);
        p[1] = 2 + i * 0.4;
      }
      dummy.position.set(p[0], 0, p[1]);
      dummy.rotation.y = Math.atan2(dx, dz);
      dummy.updateMatrix();
      herd.setMatrixAt(i, dummy.matrix);
    });
    herd.instanceMatrix.needsUpdate = true;
  }
  function fadeTrees() {
    const mesh = world && world.userData.treeMesh;
    const trees = world && world.userData.trees;
    if (!mesh || !trees || !PE.camera || !PE.princess || interior) return;
    const cam = PE.camera.position;
    const p = PE.princess.position;
    const dummy = new THREE.Object3D();
    trees.forEach((tree, i) => {
      const ax = cam.x, az = cam.z, bx = p.x, bz = p.z;
      const abx = bx - ax, abz = bz - az;
      const ab2 = abx * abx + abz * abz || 1;
      let t = ((tree[0] - ax) * abx + (tree[1] - az) * abz) / ab2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + abx * t, cz = az + abz * t;
      const along = Math.hypot(tree[0] - cx, tree[1] - cz);
      const nearCam = Math.hypot(tree[0] - ax, tree[1] - az);
      const hide = (along < 1.8 && t < 0.96) || nearCam < 2.4;
      dummy.position.set(tree[0], hide ? -40 : 0, tree[1]);
      dummy.scale.set(tree[2], tree[2], tree[2]);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  function frameCam() {
    if (!PE.camera || !PE.princess) return;
    const sky = world && world.userData.sky;
    if (sky) sky.position.copy(PE.camera.position);
    if (mode === "blossomvale" && camLock !== "class" && !interior && PE.scene.background && PE.scene.background.getHexString && PE.scene.background.getHexString() === "c4a06a") {
      if (!valeBg) valeBg = new THREE.Color("#8fd4f8");
      if (PE.scene.background !== valeBg) PE.scene.background = valeBg;
    }
    if (camLock === "close") {
      const p = PE.princess.position;
      const dog = biscuit();
      if (dog) {
        if (dog.parent !== PE.scene) PE.scene.add(dog);
        dog.visible = true;
        dog.position.set(p.x + 1.15, p.y, p.z + 0.45);
        dog.rotation.y = 0.4;
      }
      PE.camera.position.set(p.x + 0.2, p.y + 1.2, p.z + 3.2);
      PE.camera.lookAt(p.x + 0.4, p.y + 0.55, p.z);
      return;
    }
    if (camLock === "aerial" || camLock === "map") {
      PE.camera.position.set(4, 14, 16);
      PE.camera.lookAt(2, 1.1, 2);
      return;
    }
    if (camLock === "gate") {
      const lawn = PE.scene.getObjectByName("v54-world");
      if (lawn) lawn.visible = true;
      const grass = PE.scene.getObjectByName("v54-lawn");
      if (grass) {
        grass.visible = true;
        grass.userData.v51floor = 1;
        const saved = grass.userData.v51fade;
        if (saved && saved.material) {
          grass.material = saved.material;
          if (saved.raycast) grass.raycast = saved.raycast;
          delete grass.userData.v51fade;
        }
      }
      if (!valeBg) valeBg = new THREE.Color("#8fd4f8");
      if (PE.scene.background !== valeBg) PE.scene.background = valeBg;
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#8fd4f8");
      const y = groundAt(GATE.x, GATE.z);
      const span = Math.hypot(GATE.x, GATE.z) || 1;
      const ix = -GATE.x / span;
      const iz = -GATE.z / span;
      PE.camera.position.set(GATE.x + ix * 6.4, y + 1.65, GATE.z + iz * 6.4);
      PE.camera.lookAt(GATE.x, y + 2.05, GATE.z);
      const dome = PE.scene.userData.v54sky;
      if (dome) dome.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "bed") {
      PE.camera.position.set(BED.x + 2.2, 2.6, BED.z + 7.2);
      PE.camera.lookAt(BED.x, 0.5, BED.z);
      return;
    }
    if (camLock === "orchard") {
      PE.camera.position.set(25.4, 1.85, 11.4);
      PE.camera.lookAt(23.1, 1.55, 14);
      return;
    }
    if (camLock === "wing") {
      PE.camera.position.set(FLY.x + 0.1, 1.35, FLY.z + 3.15);
      PE.camera.lookAt(FLY.x, 0.85, FLY.z + 0.7);
      return;
    }
    if (interior || camLock === "class") {
      if (!valeClassBg) valeClassBg = new THREE.Color("#c4a06a");
      if (PE.scene.background !== valeClassBg) PE.scene.background = valeClassBg;
      PE.camera.position.set(ROOM.x + 0.55, 1.38, ROOM.z + 2.55);
      PE.camera.lookAt(ROOM.x - 0.15, 1.5, ROOM.z - 2.5);
      return;
    }
    const p = PE.princess.position;
    const yaw = PE.princess.rotation.y || 0;
    PE.camera.position.set(p.x - Math.sin(yaw) * 5.2, p.y + 2.4, p.z - Math.cos(yaw) * 5.2);
    PE.camera.lookAt(p.x, p.y + 1.15, p.z);
  }
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v57) return;
    const prev = renderer.render.bind(renderer);
    const raw = renderer._v54raw || prev;
    renderer.render = function (scene, camera) {
      if (camLock === "gate" && mode === "home") {
        frameCam();
        return raw(scene, camera);
      }
      if (mode === "blossomvale") {
        frameCam();
        if (renderer.shadowMap && renderer._v57shadow == null) {
          renderer._v57shadow = renderer.shadowMap.enabled;
          renderer.shadowMap.enabled = false;
        }
        if (playing || (document.getElementById("v57-lesson") && document.getElementById("v57-lesson").classList.contains("show"))) return;
        return raw(scene, camera);
      }
      if (renderer._v57shadow != null && renderer.shadowMap) {
        renderer.shadowMap.enabled = renderer._v57shadow;
        renderer._v57shadow = null;
      }
      return prev(scene, camera);
    };
    renderer._v57 = 1;
  }
  function pushOut(p) {
    const cols = world && world.userData.cols;
    if (!cols || interior) return;
    cols.forEach((c) => {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const need = c.r + 0.45;
      if (d < need && d > 0.001) {
        p.x = c.x + (dx / d) * need;
        p.z = c.z + (dz / d) * need;
      }
    });
  }
  function actionVerb() {
    const touch = (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return touch ? "Tap" : "Press E";
  }
  function actionLabel() {
    if (lesson || playing) return "";
    const act = actionVerb();
    if (mode === "home" && nearHomeGate()) return gateOpen() ? act + " to enter Blossomvale" : act + " to unlock";
    if (mode !== "blossomvale") return "";
    if (interior) return talk ? act + " to start the lesson" : act + " to talk";
    if (nearHouse()) return act + " to go inside";
    if (nearReturn()) return act + " to go home";
    if (nearWing()) return act + " for the butterfly gate";
    const proof = nearProof();
    if (proof) return act + " to prove it. 0 coins.";
    return "";
  }
  function poll() {
    if (PE.camera) PE.camera.userData.v51hold = mode === "blossomvale";
    const covered = document.getElementById("v57-lesson") && document.getElementById("v57-lesson").classList.contains("show");
    if (playing && !motionPaused()) flapButterflies();
    if (mode === "blossomvale" && !covered && !busy) {
      releaseCastle();
      if (!motionPaused()) herdStep();
      fadeTrees();
      if (PE.princess && !interior) {
        const p = PE.princess.position;
        const r = Math.hypot(p.x, p.z);
        if (r > 44) {
          const pull = 44 / r;
          p.x *= pull;
          p.z *= pull;
          const dog = PE.scene.getObjectByName("v34-biscuit");
          if (dog && dog.parent === PE.scene) { dog.position.x *= pull; dog.position.z *= pull; }
        }
        pushOut(p);
        const v = bag();
        if (v) v.pos = { x: p.x, y: p.y, z: p.z };
        if (Math.hypot(p.x - POND.x, p.z - POND.z) < 6.0) collectPostcard("bv_honey");
        if (Math.hypot(p.x - BED.x, p.z - BED.z) < 5.5) collectPostcard("bv_blossom");
        if (Math.hypot(p.x + 16, p.z - 10) < 4.5) collectPostcard("bv_bunny");
        const pcMarks = world && world.getObjectByName("v57-postcard-markers");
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
            const pcOut = pcMarks.userData.outline || (world && world.getObjectByName("v57-postcard-markers-outline"));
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
                pmDummy.position.set(sp.x, 2.25 + (paused ? 0 : Math.sin(t + i * 1.7) * 0.16), sp.z);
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
      const quest = document.getElementById("v57-quest");
      if (quest) {
        if (playing) quest.style.display = "none";
        else {
          const qState = (bag() && bag().quest) || {};
          const next = QUEST_CHAIN.find((id) => !qState[id]);
          const doneCount = QUEST_CHAIN.filter((id) => qState[id]).length;
          const stepBar = QUEST_CHAIN.map((id) => (qState[id] ? "●" : id === next ? "◉" : "○")).join(" ");
          const NEXT_POSTCARD = { bees: "bv_honey", cycle: "bv_blossom", burrow: "bv_bunny" };
          const pcApi = window.PrincessExplorer && window.PrincessExplorer.postcards;
          const nearPcId = next && NEXT_POSTCARD[next];
          const pcHint = nearPcId && pcApi && typeof pcApi.has === "function" && !pcApi.has(nearPcId) ? " · postcard nearby" : "";
          quest.style.display = "block";
          quest.textContent = (next ? (next === "read" ? questLabel(next) : "Next: " + questLabel(next)) : "Master Gardener! Garden complete.") + " (" + doneCount + "/6) " + stepBar + pcHint;
        }
      }
    }
    const quest = document.getElementById("v57-quest");
    if (quest && mode !== "blossomvale") quest.style.display = "none";
    if (mode === "blossomvale" && PE.scene) {
      if (!valeFog && THREE.Fog) valeFog = new THREE.Fog("#ffe9f2", 28, 90);
      if (valeFog && PE.scene.fog !== valeFog) PE.scene.fog = valeFog;
    }
    refreshGateNote();
    const bar = document.getElementById("prompt");
    const promptText = document.getElementById("prompt-text");
    if (mode === "blossomvale") {
      if (bar) { bar.classList.add("hidden"); bar.style.pointerEvents = "none"; }
    } else if (bar) {
      bar.style.pointerEvents = "";
      if ((nearHomeGate() || camLock === "gate") && promptText) {
        bar.classList.remove("hidden");
        promptText.textContent = gateOpen() ? "Blossom Arch. " + actionVerb() + " to enter." : "Blossom Arch, 40 coins.";
      }
    }
    const act = document.getElementById("act");
    const hint = document.getElementById("act-hint");
    const label = actionLabel();
    if (act && hint && label && (mode === "blossomvale" || nearHomeGate())) hint.textContent = label;
    const exit = document.getElementById("castle-exit-btn");
    if (exit) {
      if (mode === "blossomvale") {
        exit.classList.remove("show");
        exit.dataset.v57on = "";
      } else if (exit.dataset.v57on === "1") {
        exit.classList.remove("show");
        exit.dataset.v57on = "";
      }
    }
  }
  function nudgeTreesOffGate() {
    if (PE.scene.userData.v57gateClear) return;
    PE.scene.userData.v57gateClear = 1;
    const dummy = new THREE.Object3D();
    const mat = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    ["v54-trunks", "v54-leaves-0", "v54-leaves-1", "v54-leaves-2"].forEach((name) => {
      const mesh = PE.scene.getObjectByName(name);
      if (!mesh || !mesh.isInstancedMesh) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, mat);
        mat.decompose(p, q, s);
        const dx = p.x - GATE.x;
        const dz = p.z - GATE.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.05 || d > 9 || s.x === 0) continue;
        const push = 12 / d;
        dummy.position.set(GATE.x + dx * push, p.y, GATE.z + dz * push);
        dummy.quaternion.copy(q);
        dummy.scale.copy(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
  function homeGateMesh() {
    if (mode !== "home" || parked) return;
    if (PE.sunridge && ((PE.sunridge.world && PE.sunridge.world() === "sunridge") || (PE.sunridge.isParked && PE.sunridge.isParked()))) return;
    if (PE.v55 && PE.v55.parked && PE.v55.parked()) return;
    if (PE.v56 && PE.v56.world && PE.v56.world() !== "home") return;
    let gate = PE.scene.getObjectByName("v57-home-gate");
    if (!gate) {
      gate = blossomArch();
      gate.name = "v57-home-gate";
      const host = PE.scene.getObjectByName("v54-world") || PE.scene;
      host.add(gate);
    }
    gate.position.set(GATE.x, groundAt(GATE.x, GATE.z), GATE.z);
    const face = Math.atan2(-GATE.x, -GATE.z);
    gate.rotation.y = face;
    nudgeTreesOffGate();
  }
  function css() {
    if (document.getElementById("v57-css")) return;
    const s = document.createElement("style");
    s.id = "v57-css";
    s.textContent = [
      "#v57-map{position:fixed;inset:0;z-index:40;background:rgba(40,28,16,.35);display:none;align-items:center;justify-content:center}",
      "#v57-map.show{display:flex}",
      "#v57-map .sheet{width:min(720px,92vw);height:min(560px,86vh);background:#f6e4c4;border:8px solid #8d5a34;border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;color:#3a2a22;font-family:Trebuchet MS,sans-serif}",
      "#v57-map header{display:flex;justify-content:space-between;align-items:center}",
      "#v57-map nav{display:flex;gap:8px;margin:8px 0}",
      "#v57-map nav button,#v57-map #v57-map-x,#v57-map .sky,#v57-lesson button,#v57-play button{border:3px solid #8d5a34;background:#fff8ec;border-radius:12px;padding:8px 12px;font-weight:700;min-height:48px;font-size:18px;cursor:pointer}",
      "#v57-map nav button.on{background:#ffdce8}",
      "#v57-map .body{flex:1;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(255,255,255,.35);border-radius:12px;padding:8px}",
      "#v57-lesson{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,94vw);max-height:calc(100vh - 96px);overflow:auto;background:#fff;border:5px solid #e7a0b8;border-radius:16px;padding:12px 14px 16px;z-index:45;display:none;font:700 18px Trebuchet MS,sans-serif;color:#5a3040;box-sizing:border-box}",
      "#v57-lesson.show{display:block}",
      "#v57-lesson.side{left:16px;right:auto;bottom:16px;transform:none;width:min(440px,42vw);max-height:calc(100vh - 120px)}",
      "#v57-lesson h2{margin:0 0 6px;font-size:26px}",
      "#v57-lesson p{margin:8px 0}",
      "#v57-lesson .pass{max-height:16vh;overflow:auto;background:#fff4f8;border-radius:12px;padding:8px 10px}",
      "#v57-lesson button{display:block;width:100%;margin:6px 0;text-align:left}",
      "#v57-talk{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);max-width:min(480px,92vw);background:#fff;border:4px solid #e7a0b8;border-radius:16px;padding:12px 14px;z-index:44;display:none;font:700 18px Trebuchet MS,sans-serif;color:#5a3040}",
      "#v57-talk.show{display:block}",
      "#v57-quest{position:fixed;left:16px;top:188px;z-index:16;max-width:280px;background:#fffaf2;border:3px solid #e7a0b8;border-radius:12px;padding:8px 12px;font:700 16px Trebuchet MS,sans-serif;color:#5a3040;display:none}",
      "#v57-play{position:fixed;inset:0;z-index:80;display:none;background:#e7f6ff}",
      "#v57-play.show{display:block}",
      "#v57-play canvas{width:100%;height:100%;display:block;touch-action:none}",
      "#v57-play .bar{position:absolute;top:12px;right:12px}"
    ].join("");
    document.head.appendChild(s);
    const map = document.createElement("div");
    map.id = "v57-map";
    map.innerHTML = `<div class="sheet"><header><h2>Blossomvale map</h2><button id="v57-map-x" type="button">Close</button></header><nav data-pe-tabs="6"><button data-tab="home" type="button">Home</button><button data-tab="frost" type="button">Frostmere</button><button data-tab="cove" type="button">Coral Cove</button><button data-tab="vale" type="button">Blossomvale</button><button data-tab="sunridge" type="button">Sunridge</button><button data-tab="kings" type="button">Kingdoms</button></nav><div class="body" id="v57-map-body"></div></div>`;
    document.body.appendChild(map);
    const lessonEl = document.createElement("div");
    lessonEl.id = "v57-lesson";
    document.body.appendChild(lessonEl);
    const play = document.createElement("div");
    play.id = "v57-play";
    play.innerHTML = `<canvas id="v57-fly"></canvas><div class="bar"><button id="v57-play-x" type="button">Close</button></div>`;
    document.body.appendChild(play);
    const quest = document.createElement("div");
    quest.id = "v57-quest";
    document.body.appendChild(quest);
    map.addEventListener("click", (ev) => {
      const tab = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-tab");
      if (tab) paintMap(tab);
      if (ev.target && ev.target.id === "v57-map-x") { map.classList.remove("show"); clearMapInputs(); }
    });
    const fly = document.getElementById("v57-fly");
    if (fly) fly.addEventListener("pointerdown", (ev) => catchFly(ev.clientX, ev.clientY));
    const close = document.getElementById("v57-play-x");
    if (close) close.addEventListener("click", () => closePlay());
    lessonEl.addEventListener("click", (ev) => {
      const q = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-q");
      const p = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-p");
      if (q != null) answerLesson(+q, false);
      if (p != null) answerLesson(+p, true);
      if (ev.target && ev.target.id === "v57-next" && lesson && lesson.phase === "teach") {
        lesson.phase = "practice";
        showLesson();
      }
    });
    const exit = document.getElementById("castle-exit-btn");
    if (exit && !exit._v57) {
      exit.addEventListener("click", (ev) => {
        if (mode !== "blossomvale") return;
        ev.preventDefault();
        ev.stopPropagation();
        leave(true);
      }, true);
      exit._v57 = 1;
    }
    const act = document.getElementById("act");
    if (act && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
      window.PEZoneKit.bindActFallback(act, "_v57", () => valeInputBlocked(), tryUse);
    }
    // pe-zone-kit.js loads after this file, so css() at init cannot bind yet. Bind once the kit exists.
    const bindActWhenReady = () => {
      const readyAct = document.getElementById("act");
      if (readyAct && !readyAct._v57 && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
        window.PEZoneKit.bindActFallback(readyAct, "_v57", () => valeInputBlocked(), tryUse);
      }
    };
    if (window.PEZoneKit) bindActWhenReady();
    else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindActWhenReady, { once: true });
    else setTimeout(bindActWhenReady, 0);
  }
  function paintMap(tab) {
    const body = document.getElementById("v57-map-body");
    if (!body) return;
    if (window.PEZoneKit && window.PEZoneKit.maps) {
      window.PEZoneKit.maps.render({
        mapId: "v57-map",
        bodyId: "v57-map-body",
        tab: tab,
        onSelectTab: (nextTab) => paintMap(nextTab)
      });
      return;
    }
    document.querySelectorAll("#v57-map nav button").forEach((b) => b.classList.toggle("on", b.getAttribute("data-tab") === tab));
    const stamp = bag() && bag().passport && bag().passport.gardener;
    if (tab === "kings") {
      body.innerHTML = NEIGHBORS.map((name) => {
        const here = name === "Blossomvale" && stamp ? name + " — Master Gardener" : name === "Sunridge" ? name + " — coming next" : name === "Blossomvale" || name === "Frostmere" || name === "Coral Cove" ? name : name + " — coming soon";
        return `<div class="pin">${here}</div>`;
      }).join("");
      return;
    }
    const c = document.createElement("canvas");
    c.width = 640; c.height = 420;
    c.style.cssText = "width:100%;max-height:calc(100% - 44px);height:auto;display:block;object-fit:contain";
    const g = c.getContext("2d");
    // Match Frostmere (v55.js) double parchment frame
    g.fillStyle = "#e7c98a";
    g.fillRect(0, 0, 640, 420);
    g.fillStyle = "#f4e2bc";
    g.fillRect(16, 16, 608, 388);
    g.strokeStyle = "#8d5a34";
    g.lineWidth = 8;
    g.strokeRect(16, 16, 608, 388);
    function drawYouPin(px, py) {
      const clampedX = Math.max(46, Math.min(594, px));
      const clampedY = Math.max(46, Math.min(370, py));
      g.fillStyle = "#e23b3b";
      g.beginPath();
      g.moveTo(clampedX, clampedY - 14);
      g.lineTo(clampedX + 8, clampedY + 8);
      g.lineTo(clampedX - 8, clampedY + 8);
      g.closePath();
      g.fill();
      g.strokeStyle = "#fff8ec";
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = "#3a2a22";
      g.font = "700 18px Trebuchet MS, sans-serif";
      g.textAlign = "center";
      g.fillText("You", clampedX, clampedY + 24);
    }
    if (tab === "home") {
      g.fillStyle = "#8dce72";
      g.beginPath();
      g.arc(320, 224, 148, 0, 7);
      g.fill();
      g.strokeStyle = "#d9b77c";
      g.lineWidth = 14;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(320, 232);
      g.quadraticCurveTo(372, 168, 430, 120);
      g.stroke();
      g.strokeStyle = "#eed5a2";
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = "#f4a0b8";
      g.beginPath();
      g.arc(430, 120, 16, 0, 7);
      g.fill();
      g.fillStyle = "#3a2430";
      g.textAlign = "center";
      g.font = "700 24px Trebuchet MS, sans-serif";
      g.fillText("Blossom Arch", 430, 96);
      g.fillText("Home meadow", 312, 260);
      if (mode === "home" && PE.princess) {
        drawYouPin(320 + PE.princess.position.x * 2.6, 224 + PE.princess.position.z * 2.2);
      }
    } else {
      g.fillStyle = "#b7e39a";
      g.fillRect(42, 42, 556, 336);
      // Painted garden paths matching Frostmere (v55.js) curved path language
      function paintTrail(pts) {
        g.beginPath();
        pts.forEach((p, i) => { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
        g.lineCap = "round";
        g.lineJoin = "round";
        g.strokeStyle = "#d9b77c";
        g.lineWidth = 16;
        g.stroke();
        g.strokeStyle = "#eed5a2";
        g.lineWidth = 8;
        g.stroke();
      }
      paintTrail([[308, 76], [308, 130], [310, 195]]);
      paintTrail([[308, 130], [372, 136], [420, 145]]);
      paintTrail([[308, 130], [232, 168], [180, 225]]);
      paintTrail([[310, 195], [388, 240], [470, 290]]);
      paintTrail([[180, 225], [162, 272], [150, 315]]);
      paintTrail([[310, 195], [310, 265], [150, 315]]);
      paintTrail([[310, 265], [470, 290]]);
      g.fillStyle = "#d9f0ba";
      g.beginPath();
      g.arc(470, 290, 44, 0, 7);
      g.fill();
      g.fillStyle = "#c49a6c";
      g.beginPath();
      g.ellipse(150, 315, 32, 20, 0, 0, 7);
      g.fill();
      g.fillStyle = "#7ec8ea";
      g.beginPath();
      g.ellipse(180, 225, 50, 34, 0, 0, 7);
      g.fill();
      g.fillStyle = "#f4a0b8";
      g.beginPath();
      g.arc(420, 145, 36, 0, 7);
      g.fill();
      g.fillStyle = "#ff8eb4";
      g.beginPath();
      g.arc(310, 195, 22, 0, 7);
      g.fill();
      g.fillStyle = "#3a2430";
      g.textAlign = "center";
      g.font = "700 20px Trebuchet MS, sans-serif";
      g.fillText("Arch", 308, 66);
      g.fillText("Treehouse", 420, 98);
      g.fillText("Pond", 180, 180);
      g.fillText("Flower bed", 310, 162);
      g.fillText("Orchard", 470, 352);
      g.fillText("Burrow", 150, 354);
      const qPin = (bag() && bag().quest) || {};
      const pinOrder = QUEST_CHAIN.find((id) => !qPin[id]);
      const mapPins = { read: [420, 145], bees: [180, 225], cycle: [310, 195], orchard: [470, 290], chain: [310, 265], burrow: [150, 315] };
      if (pinOrder && mapPins[pinOrder]) {
        const [mx, my] = mapPins[pinOrder];
        g.strokeStyle = "#e04f7a";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(mx, my, 20, 0, 7);
        g.stroke();
        g.fillStyle = "#fff8ec";
        g.beginPath();
        g.arc(mx, my, 7, 0, 7);
        g.fill();
      }
      if (mode === "blossomvale" && PE.princess) {
        drawYouPin(310 + PE.princess.position.x * 7.8, 195 + PE.princess.position.z * 5.2);
      }
      if (stamp) {
        g.textAlign = "left";
        g.font = "800 20px Trebuchet MS, sans-serif";
        g.fillStyle = "#5a3040";
        g.fillText("Master Gardener", 56, 72);
      }
    }
    const qMap = (bag() && bag().quest) || {};
    const nxtKey = QUEST_CHAIN.find((id) => !qMap[id]);
    const spotsMap = { read: HOUSE, bees: POND, cycle: BED, orchard: { x: 24, z: 16 }, chain: { x: 10, z: 12 }, burrow: { x: -16, z: 12 } };
    const tgt = nxtKey ? spotsMap[nxtKey] : HOUSE;
    let bearing = 0;
    if (tgt && PE.princess) {
      bearing = Math.round(Math.atan2(tgt.x - PE.princess.position.x, -(tgt.z - PE.princess.position.z)) * 180 / Math.PI);
    }
    const compass = document.createElement("div");
    compass.style.cssText = "display:inline-flex;align-items:center;gap:8px;max-width:100%;flex-wrap:wrap;box-sizing:border-box;margin-top:6px;padding:4px 10px;border-radius:999px;background:#fff4f8;border:2px solid #e7a0b8;font:700 13px Trebuchet MS,sans-serif;color:#5a3040";
    compass.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${bearing}deg);${motionPaused() ? "" : "transition:transform .35s ease;"}"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#e07a9a" stroke-width="2"/><polygon points="12,3 15,12 12,10 9,12" fill="#e04f7a"/><polygon points="12,21 15,12 12,14 9,12" fill="#f7c4d6"/></svg><span>${nxtKey ? "Heading: " + questLabel(nxtKey) : "Master Gardener!"}</span>`;
    body.innerHTML = "";
    body.appendChild(c);
    body.appendChild(compass);
  }
  function clearMapInputs() {
    if (window.PEInput && typeof window.PEInput.reset === "function") window.PEInput.reset("v57-map");
    if (window.PEZoneKit && typeof window.PEZoneKit.clearKeys === "function") window.PEZoneKit.clearKeys();
  }
  function openMap() {
    const map = document.getElementById("v57-map");
    if (!map) return;
    clearMapInputs();
    map.classList.add("show");
    paintMap(mode === "blossomvale" ? "vale" : "home");
  }

  css();
  hookRender();
  function valeInputBlocked(ev) {
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked) {
      return window.PEZoneKit.isInputBlocked({ ev, mode, parked, selfZone: "blossomvale" });
    }
    return false;
  }
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (valeInputBlocked(ev)) return;
    if (tryUse()) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);
  requestAnimationFrame(function loop() {
    const swanOn = PE.v63 && PE.v63.swan && ((PE.v63.swan.homeParked && PE.v63.swan.homeParked()) || (PE.v63.swan.active && PE.v63.swan.active()));
    const sunridgeOn = PE.sunridge && ((PE.sunridge.world && PE.sunridge.world() === "sunridge") || (PE.sunridge.isParked && PE.sunridge.isParked()));
    const frostOn = PE.v55 && ((PE.v55.world && PE.v55.world() === "frostmere") || (PE.v55.parked && PE.v55.parked()));
    if (mode === "home" && !parked && !swanOn && !sunridgeOn && !frostOn) homeGateMesh();
    if (!swanOn) poll();
    requestAnimationFrame(loop);
  });
  const saved = bag();
  if (saved && saved.world === "blossomvale") enter(true);

  PE.v57 = {
    world: () => mode,
    gate: () => ({ x: GATE.x, z: GATE.z, y: groundAt(GATE.x, GATE.z) }),
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    use: tryUse,
    enter: () => enter(false),
    leave: (fountain) => leave(!!fountain),
    bag: () => bag(),
    quest: () => (bag() && bag().quest) || {},
    souvenir: () => !!(bag() && bag().souvenir),
    lesson: () => lesson,
    openLesson,
    openProof,
    openWing,
    answer: (choice) => answerLesson(choice, false),
    key: () => (lesson ? (lesson.phase === "practice" ? lesson.practice.answer : lesson.shown.answer) : null),
    proofs: () => PROOF_SPOTS.map((spot) => ({ id: spot.id, name: spot.name, x: spot.x, z: spot.z })),
    chain: () => QUEST_CHAIN.slice(),
    passage: () => PASSAGE,
    fact: () => "Bees carry pollen so flowers can make seeds. A habitat is a living thing's home. Plants need sun, water, and soil.",
    bloom: () => (bag() && bag().bloom) || 0,
    grow: () => visitBloom(),
    spots: () => [
      { id: "gate", x: 0, z: -30 },
      { id: "bed", x: BED.x, z: BED.z },
      { id: "house", x: HOUSE.x, z: HOUSE.z + 3 },
      { id: "orchard", x: 24, z: 16 },
      { id: "pond", x: POND.x + 2, z: POND.z + 2 },
      { id: "wing", x: 10, z: 12 },
      { id: "burrow", x: -16, z: 12 }
    ],
    neighbors: () => NEIGHBORS.slice(),
    map: openMap,
    look: (name) => {
      camLock = name;
      if (name === "class") setInterior(true);
      else if (name === "ground" || name === "aerial" || name === "map" || name === "gate" || name === "bed" || name === "orchard" || name === "wing") setInterior(false);
      frameCam();
      if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
    },
    clearHold: () => { camLock = null; },
    release: () => { camLock = null; },
    dispose: () => {
      if (world) {
        if (world.parent) world.parent.remove(world);
        disposeTree(world);
        world = null;
      }
      const note = document.getElementById("v57-note");
      if (note) note.style.display = "none";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("blossomvale", false);
      camLock = null;
    },
    cabin: (on) => setInterior(!!on),
    inside: () => interior,
    play: () => playing,
    closePlay,
    catch: catchFly,
    wingPay: () => WING_PAY.slice(),
    parked: () => !!parked,
    paused: () => {
      const lessonEl = document.getElementById("v57-lesson");
      const playEl = document.getElementById("v57-play");
      const mapEl = document.getElementById("v57-map");
      return !!((lessonEl && lessonEl.classList.contains("show")) || (playEl && playEl.classList.contains("show")) || (mapEl && mapEl.classList.contains("show")));
    }
  };
})();
