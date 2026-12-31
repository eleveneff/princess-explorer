/* Princess Explorer — Coral Cove.
   The lagoon is its own scene. Home is detached while it is up.
   Plan: docs/plan-coral-cove.md. No new coin source. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;
  if (!PE.coveData || typeof PE.coveData !== "object") {
    console.error("[v56] Missing PE.coveData (cove-data.js) — Coral Cove aborted.");
    return;
  }
  if (Object.keys(PE.coveData).length !== 19) {
    console.error("[v56] PE.coveData expected 19 keys, got " + Object.keys(PE.coveData).length + ".");
  }
  const {
    GATE_PRICE, HOUSE, POOLS, SHELLS, LOOK, SHRINE, ROOM,
    READING, READING_PRACTICE, SCALE, SCALE_PRACTICE, TIDE, TIDE_PRACTICE,
    SHELL_SET, SHELL_PRACTICE, DEPTH_SET, DEPTH_PRACTICE, LESSONS, STEPS
  } = PE.coveData;

  function coins() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function bag() {
    const s = PE.state();
    if (!s.v56 || typeof s.v56 !== "object") return null;
    return s.v56;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v56 || typeof s.v56 !== "object") {
      s.v56 = { world: "home", gate: 0, quest: {}, shrine: 0, passport: { cove: 0 }, lessonDay: 0, lessonClears: 0 };
    }
    if (!s.v56.quest) s.v56.quest = {};
    if (!s.v56.passport) s.v56.passport = { cove: 0 };
    return s.v56;
  }
  function persist() { if (PE.save) PE.save(); }
  function hud() { if (PE.renderHUD) PE.renderHUD(); }
  function today() { return Math.floor(Date.now() / 86400000); }
  function mix(q) {
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = order[i]; order[i] = order[j]; order[j] = t;
    }
    return { prompt: q.prompt, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer), teach: q.teach };
  }
  function setSpace(map, kind) {
    if (!map) return map;
    if (kind === "normal") map.colorSpace = THREE.NoColorSpace !== undefined ? THREE.NoColorSpace : "";
    else if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }
  const coveTexCache = new Map();
  const coveTexSet = new Set();
  function cachedTex(key, factory) {
    if (coveTexCache.has(key)) return coveTexCache.get(key);
    const t = factory();
    if (t) {
      coveTexCache.set(key, t);
      coveTexSet.add(t);
    }
    return t;
  }
  function disposeCachedTextures() {
    coveTexCache.forEach((t) => {
      if (t && typeof t.dispose === "function") t.dispose();
    });
    coveTexCache.clear();
    coveTexSet.clear();
  }
  const TEX_SLOTS = ["map", "alphaMap", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "lightMap"];
  function detachCachedMaps(root) {
    if (!root || !root.traverse) return;
    root.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        for (let s = 0; s < TEX_SLOTS.length; s++) {
          const k = TEX_SLOTS[s];
          if (m[k] && (coveTexSet.has(m[k]) || (m[k].userData && m[k].userData.shared))) m[k] = null;
        }
      }
    });
  }
  function disposeTree(root) {
    if (!root || !root.traverse) return;
    root.traverse((o) => {
      if (o.userData && o.userData.shared) return;
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && typeof o.geometry.dispose === "function") {
        o.geometry.dispose();
      }
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m || (m.userData && m.userData.shared) || typeof m.dispose !== "function") continue;
        for (let s = 0; s < TEX_SLOTS.length; s++) {
          const t = m[TEX_SLOTS[s]];
          if (t && !(t.userData && t.userData.shared) && !coveTexSet.has(t) && typeof t.dispose === "function") t.dispose();
        }
        m.dispose();
      }
      if (o.isInstancedMesh && typeof o.dispose === "function") o.dispose();
    });
    if (root.parent) root.parent.remove(root);
  }
  function covePropMat() {
    const pk = PE.propKit;
    const m = pk && pk.lambertMaterial ? pk.lambertMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (m) {
      m.userData = m.userData || {};
      m.userData.shared = true;
    }
    return m;
  }
  function tex(url, rx, ry, kind) {
    const k = "url:" + url + "|" + (rx || 1) + "|" + (ry || 1) + "|" + (kind || "color");
    return cachedTex(k, () => {
      const t = new THREE.TextureLoader().load(url);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      setSpace(t, kind || "color");
      t.repeat.set(rx || 1, ry || 1);
      return t;
    });
  }
  function lambert(color, map) {
    return new THREE.MeshLambertMaterial({ color, map: map || null });
  }
  function add(parent, geo, material, x, y, z) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  let world = null;
  let parked = null;
  let savedFog = undefined;
  let savedBg = undefined;
  let coveBg = null;
  let coveFog = null;
  function motionPaused() {
    if (typeof window !== "undefined" && window.__videoPause) return true;
    if (PE && PE.reduceMotion) return true;
    try {
      if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (_e) { /* matchMedia optional in Node */ }
    return false;
  }
  let trackedTextures = new Set();
  function trackTex(t) {
    if (t && typeof t.dispose === "function") trackedTextures.add(t);
    return t;
  }
  function disposeTrackedTextures() {
    trackedTextures.forEach((t) => {
      if (t && typeof t.dispose === "function") t.dispose();
    });
    trackedTextures.clear();
  }
  let mode = "home";
  let interior = false;
  let boating = false;
  let busy = false;
  let lesson = null;
  let card = null;
  let camLock = null;
  function clearHold() {
    camLock = null;
  }
  let talk = 0;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function dockPoint() {
    const d = PE.scene.getObjectByName("v54-cove-dock");
    if (!d) return { x: 13.4, z: 56 };
    const v = new THREE.Vector3();
    d.getWorldPosition(v);
    return { x: v.x, z: v.z };
  }
  function nearDock() {
    if (!PE.princess || mode !== "home") return false;
    const g = dockPoint();
    return Math.hypot(PE.princess.position.x - g.x, PE.princess.position.z - g.z) < 5.2;
  }
  function note(text) {
    let el = document.getElementById("v56-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v56-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:31;background:#fffaf2;border:4px solid #2f9fd4;border-radius:16px;padding:10px 16px;font:700 18px Trebuchet MS,sans-serif;color:#14344a;display:none;text-align:center;max-width:92vw";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }
  function gateOpen() { const v = bag(); return !!(v && v.gate); }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      note("Unlock Coral Cove: 40 coins. Not enough coins.");
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    ensure().gate = 1;
    persist();
    hud();
    note("");
    return true;
  }

  function swan() {
    const g = new THREE.Group();
    g.name = "v56-harbor-swan";
    const white = new THREE.MeshBasicMaterial({ color: "#fffdf8" });
    const pink = new THREE.MeshBasicMaterial({ color: "#f4b7c8" });
    const ink = new THREE.MeshBasicMaterial({ color: "#243044" });
    const profile = [[0.08, 0.04], [0.62, 0.14], [0.95, 0.36], [1.05, 0.58], [0.82, 0.78], [0.4, 0.86], [0.16, 0.74]].map(([x, y]) => new THREE.Vector2(x, y));
    const hull = add(g, new THREE.LatheGeometry(profile, 12), white, 0, 0.08, 0);
    hull.scale.set(0.95, 0.72, 1.55);
    const seat = add(g, new THREE.BoxGeometry(0.62, 0.1, 0.48), pink, 0, 0.78, -0.02);
    seat.name = "v56-swan-seat";
    [-1, 1].forEach((s) => {
      const wing = add(g, new THREE.SphereGeometry(0.42, 10, 8), white, s * 0.62, 0.78, -0.02);
      wing.scale.set(0.32, 0.72, 1.05);
      wing.rotation.z = s * -0.55;
    });
    const neck = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.62, 0.45),
      new THREE.Vector3(0, 1.05, 0.95),
      new THREE.Vector3(0, 1.55, 1.15),
      new THREE.Vector3(0, 1.85, 0.95)
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 10, 0.09, 5, false), white));
    add(g, new THREE.SphereGeometry(0.2, 10, 8), white, 0, 1.95, 0.98);
    const beak = add(g, new THREE.ConeGeometry(0.06, 0.28, 6), pink, 0, 1.9, 1.22);
    beak.rotation.x = Math.PI / 2;
    [-0.07, 0.07].forEach((x) => add(g, new THREE.SphereGeometry(0.028, 6, 5), ink, x, 2.02, 1.08));
    g.scale.set(1.15, 1.15, 1.15);
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    return g;
  }
  function turtle() {
    const g = new THREE.Group();
    const shell = lambert("#3f8f6b");
    const skin = lambert("#7d9a4a");
    add(g, new THREE.SphereGeometry(0.55, 18, 14), shell, 0, 0.45, 0).scale.y = 0.62;
    add(g, new THREE.SphereGeometry(0.22, 14, 12), skin, 0, 0.38, 0.62);
    [[-0.4, 0.4], [0.4, 0.4], [-0.35, -0.35], [0.35, -0.35]].forEach((p) => {
      const fin = add(g, new THREE.SphereGeometry(0.16, 12, 10), skin, p[0], 0.22, p[1]);
      fin.scale.set(1.4, 0.35, 0.8);
    });
    const eye = lambert("#1c2430");
    [-0.08, 0.08].forEach((x) => add(g, new THREE.SphereGeometry(0.035, 8, 8), eye, x, 0.48, 0.78));
    g.rotation.y = Math.PI;
    return g;
  }
  function rayFish() {
    const g = new THREE.Group();
    const body = add(g, new THREE.SphereGeometry(0.7, 18, 12), lambert("#5b6fbf"), 0, 0.28, 0);
    body.scale.set(1.3, 0.22, 0.9);
    [-1, 1].forEach((s) => {
      const fin = add(g, new THREE.SphereGeometry(0.45, 14, 10), lambert("#7f93d6"), s * 0.85, 0.28, 0);
      fin.scale.set(1.1, 0.16, 0.55);
    });
    [-0.12, 0.12].forEach((x) => add(g, new THREE.SphereGeometry(0.04, 8, 8), lambert("#1c2430"), x, 0.4, 0.35));
    return g;
  }
  function gull() {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.28, 14, 12), lambert("#fffdf8"), 0, 0.4, 0).scale.set(0.8, 0.7, 1.3);
    [-1, 1].forEach((s) => {
      const wing = add(g, new THREE.SphereGeometry(0.34, 12, 10), lambert("#f4f7fb"), s * 0.45, 0.48, 0);
      wing.scale.set(1.3, 0.12, 0.45);
      wing.rotation.z = s * 0.3;
    });
    add(g, new THREE.ConeGeometry(0.06, 0.2, 8), lambert("#e0a04a"), 0, 0.38, 0.32).rotation.x = Math.PI / 2;
    [-0.08, 0.08].forEach((x) => add(g, new THREE.SphereGeometry(0.03, 8, 8), lambert("#1c2430"), x, 0.5, 0.16));
    return g;
  }
  function friend() {
    const g = new THREE.Group();
    g.name = "v56-nia";
    const src = PE.princess;
    if (src) {
      const body = src.clone(true);
      body.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
          if (!m || !m.color) return m;
          const c = m.clone();
          TEX_SLOTS.forEach((k) => {
            if (c[k]) {
              c[k].userData = c[k].userData || {};
              c[k].userData.shared = true;
            }
          });
          const r = c.color.r, gv = c.color.g, b = c.color.b;
          if (r > 0.7 && gv > 0.45 && b < 0.55) c.color.set("#4a3428");
          else if (r > 0.75 && b > 0.4 && r - gv > 0.12) c.color.set("#2f9a8a");
          return c;
        });
        o.material = Array.isArray(o.material) ? mats : mats[0];
      });
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      body.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
      const rel = new THREE.Matrix4();
      const buckets = new Map();
      const meshes = [];
      body.traverse((o) => { if (o.isMesh && o.geometry && !Array.isArray(o.material)) meshes.push(o); });
      meshes.forEach((o) => {
        rel.multiplyMatrices(inv, o.matrixWorld);
        const baked = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        baked.applyMatrix4(rel);
        const mapId = o.material.map ? o.material.map.uuid : "";
        const key = (o.material.color ? o.material.color.getHexString() : "x") + "|" + mapId;
        if (!buckets.has(key)) buckets.set(key, { material: o.material, geos: [] });
        else if (o.material !== buckets.get(key).material && typeof o.material.dispose === "function") o.material.dispose();
        buckets.get(key).geos.push(baked);
      });
      buckets.forEach((bucket) => {
        const positions = [];
        bucket.geos.forEach((geo) => {
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        });
        const merged = new THREE.BufferGeometry();
        merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        if (bucket.geos[0].attributes.uv) {
          const uvs = [];
          bucket.geos.forEach((geo) => {
            const uv = geo.attributes.uv;
            if (!uv) return;
            for (let i = 0; i < uv.count; i++) uvs.push(uv.getX(i), uv.getY(i));
          });
          if (uvs.length === positions.length / 3 * 2) merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        }
        bucket.geos.forEach((geo) => { if (geo && typeof geo.dispose === "function") geo.dispose(); });
        merged.computeVertexNormals();
        const mesh = new THREE.Mesh(merged, bucket.material);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        g.add(mesh);
      });
    }
    return g;
  }
  function mapTexture() {
    return cachedTex("canvas:map", () => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#f6e7c3";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#3cb8c8";
      g.beginPath();
      g.ellipse(128, 150, 70, 48, 0, 0, 7);
      g.fill();
      g.fillStyle = "#1f6f9a";
      g.fillRect(150, 40, 90, 70);
      g.fillStyle = "#14344a";
      g.font = "700 22px Trebuchet MS, sans-serif";
      g.fillText("Ocean", 158, 80);
      g.fillText("Cove", 96, 156);
      const t = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
  }

  function paintRaw(draw, w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    setSpace(t, "color");
    t.needsUpdate = true;
    return t;
  }
  const CULL = 72;
  function flat(color, map, useFog) {
    return new THREE.MeshBasicMaterial({ color: color || "#ffffff", map: map || null, side: THREE.DoubleSide, fog: !!useFog });
  }
  function scatter(parent, geo, material, places, name) {
    const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, places.length));
    if (name) mesh.name = name;
    mesh.userData.v56places = places;
    mesh.userData.v56cull = CULL;
    const dummy = new THREE.Object3D();
    places.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0);
      dummy.scale.set(p[6] == null ? 1 : p[6], p[7] == null ? 1 : p[7], p[8] == null ? 1 : p[8]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    parent.add(mesh);
    return mesh;
  }
  function mergeColored(parts) {
    const positions = [];
    const colors = [];
    const v = new THREE.Vector3();
    const dummy = new THREE.Object3D();
    parts.forEach((part) => {
      let geo = part.geo;
      if (geo.index) geo = geo.toNonIndexed();
      const pos = geo.attributes.position;
      dummy.position.set(part.x || 0, part.y || 0, part.z || 0);
      dummy.rotation.set(part.rx || 0, part.ry || 0, part.rz || 0);
      dummy.scale.set(part.sx || 1, part.sy || 1, part.sz || 1);
      dummy.updateMatrix();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(dummy.matrix);
        positions.push(v.x, v.y, v.z);
        colors.push(part.color[0], part.color[1], part.color[2]);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }
  function cullFar(camera) {
    const out = world && world.getObjectByName("v56-outdoor");
    if (!out || !out.visible || !camera) return;
    const cam = camera.position;
    const dummy = cullFar.dummy || (cullFar.dummy = new THREE.Object3D());
    out.traverse((mesh) => {
      if (!mesh.isInstancedMesh || !mesh.userData.v56places || mesh.name === "v56-fish") return;
      const places = mesh.userData.v56places;
      const limit = mesh.userData.v56cull || CULL;
      const limit2 = limit * limit;
      let changed = false;
      places.forEach((p, i) => {
        const dx = p[0] - cam.x;
        const dz = p[2] - cam.z;
        const far = dx * dx + dz * dz > limit2;
        if (mesh.userData.v56far && mesh.userData.v56far[i] === far) return;
        changed = true;
        dummy.position.set(p[0], far ? -40 : p[1], p[2]);
        dummy.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0);
        dummy.scale.set(p[6] == null ? 1 : p[6], p[7] == null ? 1 : p[7], p[8] == null ? 1 : p[8]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (!mesh.userData.v56far) mesh.userData.v56far = [];
        mesh.userData.v56far[i] = far;
      });
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    });
  }
  function swim() {
    if (motionPaused()) return;
    const t = performance.now() / 1000;
    const fish = world && world.getObjectByName("v56-fish");
    if (fish && fish.userData.v56places) {
      const dummy = swim.dummy || (swim.dummy = new THREE.Object3D());
      fish.userData.v56places.forEach((p, i) => {
        const a = t * 0.55 + i * 2.1;
        dummy.position.set(p[0] + Math.sin(a) * 0.65, p[1] + Math.sin(a * 2) * 0.04, p[2] + Math.cos(a * 0.8) * 0.45);
        dummy.rotation.set(0, a, 0);
        dummy.scale.set(p[6] == null ? 1 : p[6], p[7] == null ? 1 : p[7], p[8] == null ? 1 : p[8]);
        dummy.updateMatrix();
        fish.setMatrixAt(i, dummy.matrix);
      });
      fish.instanceMatrix.needsUpdate = true;
    }
    const turtleM = world && world.getObjectByName("v56-turtle");
    if (turtleM) {
      turtleM.position.y = 0.04 + Math.sin(t * 1.3) * 0.05;
      turtleM.rotation.y = 0.4 + Math.sin(t * 0.35) * 0.55;
    }
  }
  function lagoonTex() {
    return cachedTex("canvas:lagoon", () => paintRaw((g, w, h) => {
      const cx = w / 2, cy = h / 2, r = w * 0.48;
      const grd = g.createRadialGradient(cx, cy * 0.96, r * 0.08, cx, cy, r);
      grd.addColorStop(0, "#3ec8d4");
      grd.addColorStop(0.38, "#3dcec8");
      grd.addColorStop(0.7, "#8ef3e6");
      grd.addColorStop(1, "#d8fffb");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = 5;
      [0.4, 1.8, 3.3, 4.7].forEach((a, i) => {
        g.beginPath();
        g.arc(cx, cy, r * (0.35 + i * 0.12), a, a + 0.7);
        g.stroke();
      });
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 8;
      g.beginPath();
      g.arc(cx, cy, r * 0.92, 0.4, 1.3);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r * 0.92, 2.6, 3.5);
      g.stroke();
    }, 1024, 1024));
  }
  function roseTex() {
    return cachedTex("canvas:rose", () => paintRaw((g, w, h) => {
      g.fillStyle = "#f6e6c4";
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.46, 0, 7);
      g.fill();
      g.strokeStyle = "#8a4e2a";
      g.lineWidth = 16;
      g.stroke();
      g.strokeStyle = "#1d6d86";
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(w / 2, h * 0.14);
      g.lineTo(w / 2, h * 0.86);
      g.moveTo(w * 0.14, h / 2);
      g.lineTo(w * 0.86, h / 2);
      g.stroke();
      g.fillStyle = "#e07a62";
      g.beginPath();
      g.moveTo(w / 2, h * 0.2);
      g.lineTo(w * 0.4, h * 0.52);
      g.lineTo(w * 0.6, h * 0.52);
      g.fill();
      g.fillStyle = "#14344a";
      g.font = "700 96px Trebuchet MS, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("N", w / 2, h * 0.18);
      g.fillText("E", w * 0.82, h / 2);
      g.fillText("S", w / 2, h * 0.82);
      g.fillText("W", w * 0.18, h / 2);
    }, 512, 512));
  }
  function chartTex() {
    return cachedTex("canvas:chart", () => paintRaw((g, w, h) => {
      g.fillStyle = "#f6e7c3";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 18;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = "#7ed6df";
      g.beginPath();
      g.ellipse(w * 0.42, h * 0.58, 150, 100, 0, 0, 7);
      g.fill();
      g.fillStyle = "#2f9a8a";
      g.beginPath();
      g.ellipse(w * 0.7, h * 0.28, 90, 50, 0.2, 0, 7);
      g.fill();
      g.fillStyle = "#14344a";
      g.font = "700 42px Trebuchet MS, sans-serif";
      g.fillText("Coral Cove", 48, 70);
      g.font = "700 28px Trebuchet MS, sans-serif";
      g.fillText("1 inch = 4 miles", 48, h - 48);
      g.fillText("Ocean", w * 0.62, h * 0.3);
      g.fillText("Lagoon", w * 0.32, h * 0.6);
    }, 768, 512));
  }

  function buildCove() {
    const root = new THREE.Group();
    root.name = "v56-world";
    const outdoor = new THREE.Group();
    outdoor.name = "v56-outdoor";
    root.add(outdoor);
    const woodMap = tex("assets/frost/wood.jpg", 2, 1);
    const wood = flat("#ffe6c2", woodMap);
    const deck = flat("#ffffff", cachedTex("canvas:deck", () => paintRaw((g, w, h) => {
      g.fillStyle = "#5c341c";
      g.fillRect(0, 0, w, h);
      const n = 8;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? "#e0b27a" : "#8d5a32";
        g.fillRect(0, i * (h / n) + 3, w, h / n - 6);
        g.fillStyle = "rgba(40, 18, 8, 0.45)";
        g.fillRect(0, i * (h / n), w, 4);
      }
    }, 128, 256)));
    const sandMat = flat("#ffffff", cachedTex("canvas:sand", () => paintRaw((g, w, h) => {
      g.fillStyle = "#f3ddb4";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        g.fillStyle = i % 3 ? "rgba(196,150,90,0.35)" : "rgba(255,246,226,0.5)";
        g.beginPath();
        g.arc((i * 53) % w, (i * 31) % h, 3 + (i % 6), 0, 7);
        g.fill();
      }
    }, 256, 256)));
    const ocean = add(outdoor, new THREE.RingGeometry(54, 900, 64), flat("#5ed4e2"), 0, 0.0, 14);
    ocean.rotation.x = -Math.PI / 2;
    const shelf = add(outdoor, new THREE.RingGeometry(34, 54, 40), flat("#49c8da"), 0, 0.012, 12);
    shelf.rotation.x = -Math.PI / 2;
    const beach = add(outdoor, new THREE.RingGeometry(16.2, 34, 48), sandMat, 0, 0.02, 12);
    beach.rotation.x = -Math.PI / 2;
    const wet = add(outdoor, new THREE.RingGeometry(15.7, 17.6, 56), flat("#f0d7a8"), 0, 0.035, 12);
    wet.rotation.x = -Math.PI / 2;
    wet.name = "v56-sand-ring";
    const sea = add(outdoor, new THREE.CircleGeometry(16, 56), flat("#ffffff", lagoonTex()), 0, 0.05, 12);
    sea.rotation.x = -Math.PI / 2;
    sea.name = "v56-lagoon";
    const foam = add(outdoor, new THREE.RingGeometry(15.5, 17.4, 64), flat("#f4efe2"), 0, 0.045, 12);
    foam.rotation.x = -Math.PI / 2;
    function tint(mesh, hexes) {
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, new THREE.Color(hexes[i % hexes.length]));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const reef = ["#f4a3b8", "#f0a15a", "#c9a0e0", "#f7d27a", "#7fd6c8"];
    function ring(n, rad, y, sc) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.35;
        const x = Math.sin(a) * rad;
        const z = 12 + Math.cos(a) * rad * 0.82;
        if (Math.abs(x) < 2.4 && z < 8.2) continue;
        if (Math.hypot(x - 4.5, z - 3.2) < 4.2) continue;
        out.push([x, y, z, 0, a, 0, sc, sc * (0.85 + (i % 3) * 0.12), sc]);
      }
      return out;
    }
    function staghorn() {
      const arm = new THREE.CylinderGeometry(0.045, 0.08, 0.85, 5);
      const parts = [{ geo: new THREE.SphereGeometry(0.22, 8, 6), y: 0.16, color: [1, 1, 1] }];
      [0.4, 2.0, 3.6, 5.2].forEach((a) => parts.push({ geo: arm, x: Math.cos(a) * 0.12, y: 0.55, z: Math.sin(a) * 0.12, rx: 0.7, ry: a, color: [1, 1, 1] }));
      return mergeColored(parts);
    }
    function brainGeo() {
      const g = new THREE.SphereGeometry(0.5, 14, 10);
      const pos = g.attributes.position;
      const n = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        n.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
        const w = 0.07 * Math.sin(n.x * 9) * Math.cos(n.z * 8);
        pos.setXYZ(i, n.x * (0.5 + w), n.y * (0.32 + w * 0.4), n.z * (0.5 + w));
      }
      g.computeVertexNormals();
      return g;
    }
    function reefStag() {
      const parts = [{ geo: new THREE.SphereGeometry(0.06, 6, 5), y: 0.05, color: [1, 1, 1] }];
      [[0.28, 0.3], [0.5, 1.5], [0.42, 2.7], [0.72, 4.0], [0.95, 5.2]].forEach(([rx, ry]) => {
        parts.push({ geo: new THREE.CylinderGeometry(0.008, 0.022, 0.22, 5), y: 0.14, rx, ry, color: [1, 1, 1] });
      });
      return mergeColored(parts);
    }
    function reefBrain() {
      const g = new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const pos = g.attributes.position;
      const n = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        n.set(pos.getX(i), pos.getY(i), pos.getZ(i));
        const len = n.length() || 1;
        n.multiplyScalar(1 / len);
        const w = 0.016 * Math.sin(n.x * 11) * Math.cos(n.z * 9);
        pos.setXYZ(i, n.x * (0.16 + w), Math.max(0, n.y * (0.16 + w)), n.z * (0.16 + w));
      }
      g.computeVertexNormals();
      return g;
    }
    function reefFan() {
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const a = -0.9 + i * 0.36;
        parts.push({ geo: new THREE.CylinderGeometry(0.01, 0.022, 0.28, 5), x: Math.sin(a) * 0.04, y: 0.14, rz: -a * 0.8, color: [1, 1, 1] });
      }
      parts.push({ geo: new THREE.TorusGeometry(0.15, 0.022, 4, 10, Math.PI), y: 0.16, rz: Math.PI, color: [1, 1, 1] });
      return mergeColored(parts);
    }
    function clusters(rad, y, sc) {
      const out = [];
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2 + 0.5;
        const cx = Math.sin(a) * rad;
        const cz = 12 + Math.cos(a) * rad * 0.78;
        if (cz < 8.5 && Math.abs(cx) < 3.2) continue;
        if (Math.hypot(cx - 4.5, cz - 3.2) < 3.6) continue;
        if (Math.hypot(cx - 7.2, cz - 17.6) < 4.2) continue;
        if (Math.hypot(cx, cz - 26) < 4.5) continue;
        for (let k = 0; k < 3; k++) {
          const j = s * 1.7 + k * 2.2;
          out.push([cx + Math.cos(j) * 0.38, y, cz + Math.sin(j) * 0.38, 0, j, 0, sc, sc, sc]);
        }
      }
      return out;
    }
    const stag = scatter(outdoor, reefStag(), flat("#ffffff"), clusters(7.4, 0.02, 1.7), "v56-coral");
    tint(stag, reef);
    const brains = scatter(outdoor, reefBrain(), flat("#ffffff"), clusters(5.8, 0.02, 1.8), "v56-brain");
    tint(brains, ["#f0a15a", "#c9a0e0", "#f4a3b8", "#f7d27a", "#7fd6c8"]);
    const fans = scatter(outdoor, reefFan(), flat("#ffffff"), clusters(9.2, 0.02, 1.55), "v56-fan");
    tint(fans, ["#f7d27a", "#7fd6c8", "#f4a3b8", "#c9a0e0", "#f0a15a"]);
    const blades = [];
    for (let i = 0; i < 24; i++) {
      const a = i * 0.55;
      const rad = 11.4 + (i % 4) * 0.85;
      blades.push([Math.sin(a) * rad, 0.32, 12 + Math.cos(a) * rad * 0.78, 0, a, 0.15, 0.85, 1.15, 0.85]);
    }
    scatter(outdoor, new THREE.ConeGeometry(0.06, 0.7, 4), flat("#7dce6e", null, true), blades, "v56-seagrass");
    function fishGeo() {
      return mergeColored([
        { geo: new THREE.SphereGeometry(0.18, 8, 6), color: [1, 1, 1] },
        { geo: new THREE.ConeGeometry(0.1, 0.22, 5), z: -0.24, rx: Math.PI / 2, color: [1, 1, 1] }
      ]);
    }
    const fish = scatter(outdoor, fishGeo(), flat("#ffffff"), ring(6, 7.2, 0.28, 1).map((p) => [p[0], 0.26, p[2], 0, p[4], 0, 1, 0.42, 1.25]), "v56-fish");
    tint(fish, reef);
    const trunks = [[-18, 0, 8], [-22, 0, 18], [-10, 0, 30], [16, 0, 6], [20, 0, 18], [11, 0, 31], [-4, 0, 34], [5, 0, 36], [22, 0, 28], [-16, 0, 26], [24, 0, 10], [-26, 0, 10]];
    const leaf = new THREE.SphereGeometry(0.42, 6, 5);
    const palmParts = [{ geo: new THREE.CylinderGeometry(0.18, 0.28, 4.6, 6), y: 2.3, color: [0.79, 0.52, 0.29] }];
    for (let i = 0; i < 6; i++) palmParts.push({ geo: leaf, y: 4.35, rx: 1.15, ry: i * 1.05, sx: 1.7, sy: 0.18, sz: 0.55, color: [0.24, 0.69, 0.38] });
    const palmMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide });
    scatter(outdoor, mergeColored(palmParts), palmMat, trunks.map((p) => [p[0], 0, p[2], 0.08, p[0] * 0.15, 0, 1, 1, 1]), "v56-palms");
    const grass = [];
    for (let i = 0; i < 28; i++) {
      const a = i * 0.72;
      const rad = 23 + (i % 4) * 1.6;
      grass.push([Math.sin(a) * rad, 0.25, 12 + Math.cos(a) * rad * 0.85, 0, a, 0, 0.7, 1, 0.7]);
    }
    scatter(outdoor, new THREE.ConeGeometry(0.16, 0.55, 5), flat("#8dce72", null, true), grass, "v56-grass");
    scatter(outdoor, new THREE.SphereGeometry(0.55, 10, 8), flat("#d9c7a6", null, true), [
      [-8, 0.28, 4, 0, 0, 0, 1.4, 0.6, 1.1],
      [14, 0.32, -1.5, 0, 0.4, 0, 1.1, 0.55, 1.3],
      [-14, 0.3, 22, 0, 1, 0, 1.6, 0.7, 1.2],
      [15, 0.26, 26, 0, 0.2, 0, 1.2, 0.5, 1],
      [18, 0.22, 14, 0, 0.6, 0, 0.7, 0.4, 0.8],
      [-20, 0.2, 12, 0, 1.1, 0, 0.85, 0.45, 0.7]
    ], "v56-rocks");
    const boat = swan();
    boat.position.set(4.5, 0, 3.2);
    boat.rotation.y = -2.35;
    outdoor.add(boat);
    const row = new THREE.Group();
    row.name = "v56-rowboat";
    const hull = add(row, new THREE.SphereGeometry(0.7, 10, 8), flat("#c4894f"), 0, 0.16, 0);
    hull.scale.set(0.62, 0.3, 1.4);
    add(row, new THREE.CylinderGeometry(0.03, 0.03, 1.25, 5), flat("#6b3e22"), 0.4, 0.3, 0).rotation.z = Math.PI / 2;
    row.position.set(-11.5, 0.04, 8);
    row.rotation.y = 0.45;
    outdoor.add(row);
    scatter(outdoor, new THREE.ConeGeometry(2.4, 1.1, 6), flat("#e7d7b4", null, true), [
      [78, 0.15, 55, 0, 0.2, 0, 1.2, 0.7, 1],
      [-70, 0.12, 96, 0, 1, 0, 1.6, 0.55, 1.3],
      [36, 0.1, 120, 0, 0.5, 0, 0.8, 0.45, 0.9]
    ], "v56-islands").userData.v56cull = 500;
    const sail = new THREE.Group();
    sail.name = "v56-sail";
    add(sail, new THREE.SphereGeometry(0.7, 10, 8), flat("#f7f1e4"), 0, 0.25, 0).scale.set(1.4, 0.45, 0.7);
    add(sail, new THREE.ConeGeometry(0.55, 1.3, 4), flat("#fffdf8"), 0.15, 1.15, 0);
    sail.position.set(28, 0.05, 78);
    outdoor.add(sail);
    const dock = new THREE.Group();
    dock.name = "v56-dock";
    if (PE.propKit && PE.propKit.createBatch) {
      const pk = PE.propKit;
      const db = pk.createBatch();
      const plankPalette = ["#ecc48c", "#c89054", "#e3b679"];
      for (let i = 0; i < 6; i++) {
        pk.addCBox(db, 0.22, 0.06, 6.52, 0.014, (i - 2.5) * 0.24, 0.34, 3.35, plankPalette[i % 3], 0, 0, 0);
      }
      // Shore apron steps bridging sand (y=0.02) to pier deck (y=0.37)
      pk.addCBox(db, 1.58, 0.14, 0.34, 0.020, 0, 0.09, -0.02, "#d8a872", 0, 0, 0);
      pk.addCBox(db, 1.58, 0.14, 0.30, 0.020, 0, 0.21, 0.14, "#c89054", 0, 0, 0);
      // Shore header and outer bumper beams
      pk.addCBox(db, 1.70, 0.08, 0.22, 0.018, 0, 0.36, 0.16, "#8d5a32", 0, 0, 0);
      pk.addCBox(db, 1.70, 0.08, 0.22, 0.018, 0, 0.36, 6.54, "#8d5a32", 0, 0, 0);
      // Side timber curbs seated flush atop planks (y=0.37..0.43)
      [-0.72, 0.72].forEach((cx) => {
        pk.addCBox(db, 0.10, 0.06, 6.16, 0.014, cx, 0.40, 3.35, "#9c683c", 0, 0, 0);
      });
      for (let i = 0; i < 5; i++) {
        const pz = 0.5 + i * 1.45;
        pk.addCBox(db, 1.56, 0.08, 0.14, 0.014, 0, 0.28, pz, "#7a4d2c", 0, 0, 0);
        [-0.78, 0.78].forEach((px) => {
          pk.addCBox(db, 0.18, 1.02, 0.18, 0.028, px, 0.08, pz, "#6b4632", 0, 0, 0);
          pk.addCBox(db, 0.24, 0.06, 0.24, 0.018, px, 0.60, pz, "#b6814e", 0, 0, 0);
          if (i === 4) {
            // Harbor-end mooring posts: collared #2c2219 socket + brass bollard knob
            pk.addCBox(db, 0.22, 0.04, 0.035, 0.008, px, 0.65, pz - 0.0925, "#9c683c", 0, 0, 0);
            pk.addCBox(db, 0.22, 0.04, 0.035, 0.008, px, 0.65, pz + 0.0925, "#9c683c", 0, 0, 0);
            pk.addCBox(db, 0.035, 0.04, 0.15, 0.008, px - 0.0925, 0.65, pz, "#9c683c", 0, 0, 0);
            pk.addCBox(db, 0.035, 0.04, 0.15, 0.008, px + 0.0925, 0.65, pz, "#9c683c", 0, 0, 0);
            pk.addLiner(db, 0.145, 0.038, 0.145, px, 0.648, pz, "+y", 0.018, "#2c2219", 0.004);
            pk.addCBox(db, 0.09, 0.06, 0.09, 0.020, px, 0.665, pz, "#f0d078", 0, 0, 0);
          } else {
            pk.addCBox(db, 0.15, 0.05, 0.15, 0.020, px, 0.655, pz, "#d8a872", 0, 0, 0);
          }
        });
      }
      const pier = pk.batchToMesh(db, covePropMat(), "v56-pier");
      dock.add(pier);
    } else {
      const plankPos = [];
      const plankUv = [];
      for (let i = 0; i < 6; i++) {
        const geo = new THREE.BoxGeometry(0.2, 0.045, 6.5).toNonIndexed();
        geo.translate((i - 2.5) * 0.24, 0.34, 3.35);
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        for (let v = 0; v < pos.count; v++) {
          plankPos.push(pos.getX(v), pos.getY(v), pos.getZ(v));
          plankUv.push(uv.getX(v), (i + uv.getY(v)) / 6);
        }
      }
      const plankGeo = new THREE.BufferGeometry();
      plankGeo.setAttribute("position", new THREE.Float32BufferAttribute(plankPos, 3));
      plankGeo.setAttribute("uv", new THREE.Float32BufferAttribute(plankUv, 2));
      const pier = new THREE.Mesh(plankGeo, deck);
      pier.name = "v56-pier";
      dock.add(pier);
      const posts = [];
      for (let i = 0; i < 5; i++) {
        posts.push([-0.78, 0.05, 0.5 + i * 1.45, 0, 0, 0, 1, 1, 1]);
        posts.push([0.78, 0.05, 0.5 + i * 1.45, 0, 0, 0, 1, 1, 1]);
      }
      scatter(dock, new THREE.CylinderGeometry(0.07, 0.09, 1.05, 6), wood, posts, "v56-posts");
    }
    outdoor.add(dock);
    const sign = board("Coral Cove", Math.PI);
    sign.position.set(2.15, 1.7, 0.15);
    sign.scale.set(1.55, 1.55, 1.55);
    outdoor.add(sign);
    const rose = add(outdoor, new THREE.CircleGeometry(1.35, 32), flat("#ffffff", roseTex()), 2.3, 0.07, 1.5);
    rose.rotation.x = -Math.PI / 2;
    rose.name = "v56-rose";
    const stones = [];
    for (let i = 0; i < 7; i++) {
      const t = (i + 1) / 8;
      stones.push([2.3 + t * 9.2, 0.06, 1.8 + t * 7.4, 0, t, 0, 0.7, 0.18, 0.48]);
    }
    scatter(outdoor, new THREE.CylinderGeometry(0.42, 0.46, 0.12, 8), flat("#f7e7c4"), stones);
    const chart = board("Tide chart\n6 am high\n12 pm low\n6 pm high");
    chart.position.set(POOLS.x + 1.5, 1.45, POOLS.z + 1.4);
    chart.name = "v56-tide-board";
    outdoor.add(chart);
    if (PE.propKit && PE.propKit.createBatch) {
      const pk = PE.propKit;
      const pb = pk.createBatch();
      // Main coral-stone basin: recessed base + 4 rim walls so water & liner are visible (zero burying)
      pk.addCBox(pb, 3.20, 0.14, 2.20, 0.035, 0, 0.07, 0, "#d8c4a0", 0, 0, 0);
      pk.addCBox(pb, 3.20, 0.22, 0.26, 0.035, 0, 0.20, -0.97, "#e8d8bc", 0, 0, 0);
      pk.addCBox(pb, 3.20, 0.22, 0.26, 0.035, 0, 0.20, 0.97, "#e8d8bc", 0, 0, 0);
      pk.addCBox(pb, 0.26, 0.22, 1.68, 0.035, -1.47, 0.20, 0, "#d8c4a0", 0, 0, 0);
      pk.addCBox(pb, 0.26, 0.22, 1.68, 0.035, 1.47, 0.20, 0, "#d8c4a0", 0, 0, 0);
      pk.addLiner(pb, 2.66, 0.15, 1.66, 0, 0.205, 0, "+y", 0.04, "#2c2219", 0.008);
      // Stepped water depth: lighter shallow shelf -> deeper teal center (no coplanar z-fighting)
      pk.addCBox(pb, 2.54, 0.04, 1.54, 0.012, 0, 0.22, 0, "#6ad6d8", 0, 0, 0);
      pk.addCBox(pb, 1.62, 0.03, 0.92, 0.010, 0, 0.245, 0, "#268ea4", 0, 0, 0);
      // Seated shells & coral accent resting in the shallow shelf (yMin=0.22..0.23, zero hovering)
      pk.addCBox(pb, 0.18, 0.06, 0.18, 0.020, -0.98, 0.26, -0.45, "#f4a3b8", 0, 0.3, 0);
      pk.addCBox(pb, 0.16, 0.07, 0.22, 0.022, 1.00, 0.265, 0.42, "#f0a15a", 0, -0.4, 0);
      pk.addCBox(pb, 0.16, 0.05, 0.16, 0.018, 0.96, 0.255, -0.48, "#fff6ea", 0, 0.7, 0);
      pk.addCBox(pb, 0.12, 0.10, 0.12, 0.025, -1.02, 0.27, 0.46, "#e07a9a", 0, 0.2, 0);
      // Coping stones seated flush on the rim (yMin=0.26..0.27, yMax=0.37..0.38)
      pk.addCBox(pb, 0.72, 0.12, 0.30, 0.030, -0.95, 0.31, -0.97, "#f0e2c8", 0, 0.06, 0);
      pk.addCBox(pb, 0.84, 0.14, 0.32, 0.030, 0.85, 0.32, -0.97, "#cbb490", 0, -0.05, 0);
      pk.addCBox(pb, 0.68, 0.12, 0.30, 0.030, -0.82, 0.31, 0.97, "#cbb490", 0, -0.04, 0);
      pk.addCBox(pb, 0.78, 0.14, 0.32, 0.030, 0.62, 0.32, 0.97, "#f0e2c8", 0, 0.04, 0);
      // Secondary tidal pocket (axis-aligned for flush #2c2219 liner & stepped depth water)
      pk.addCBox(pb, 1.45, 0.12, 1.15, 0.030, -2.05, 0.06, 0.85, "#d8c4a0", 0, 0, 0);
      pk.addCBox(pb, 1.45, 0.18, 0.18, 0.028, -2.05, 0.16, 0.365, "#e8d8bc", 0, 0, 0);
      pk.addCBox(pb, 1.45, 0.18, 0.18, 0.028, -2.05, 0.16, 1.335, "#e8d8bc", 0, 0, 0);
      pk.addCBox(pb, 0.18, 0.18, 0.79, 0.028, -2.685, 0.16, 0.85, "#d8c4a0", 0, 0, 0);
      pk.addCBox(pb, 0.18, 0.18, 0.79, 0.028, -1.415, 0.16, 0.85, "#d8c4a0", 0, 0, 0);
      pk.addLiner(pb, 1.07, 0.12, 0.77, -2.05, 0.175, 0.85, "+y", 0.035, "#2c2219", 0.006);
      pk.addCBox(pb, 0.98, 0.03, 0.68, 0.010, -2.05, 0.19, 0.85, "#6ad6d8", 0, 0, 0);
      pk.addCBox(pb, 0.58, 0.025, 0.38, 0.008, -2.05, 0.208, 0.85, "#3aa6ba", 0, 0, 0);
      // Boardwalk step planks grounded cleanly into sand (yMin=0.02) toward the chart sign
      pk.addCBox(pb, 0.92, 0.08, 0.34, 0.018, 1.25, 0.06, 1.24, "#c4894f", 0, 0.25, 0);
      pk.addCBox(pb, 0.92, 0.08, 0.34, 0.018, 1.52, 0.06, 0.84, "#d6a168", 0, 0.25, 0);
      const poolsMesh = pk.batchToMesh(pb, covePropMat(), "v56-pools-kit");
      poolsMesh.position.set(POOLS.x, 0, POOLS.z);
      outdoor.add(poolsMesh);
    }
    const turtleG = turtle();
    turtleG.name = "v56-turtle";
    turtleG.position.set(5.2, 0, 8.4);
    const rayG = rayFish();
    rayG.position.set(-5.5, 0, 13.5);
    rayG.rotation.y = 0.5;
    const gullG = gull();
    gullG.position.set(8, 2.2, 22);
    gullG.rotation.y = Math.PI;
    outdoor.add(turtleG, rayG, gullG);
    scatter(outdoor, new THREE.SphereGeometry(0.28, 10, 8), flat("#fff6ea", null, true), [0, 1, 2, 3, 4, 5, 6].map((i) => [SHELLS.x + (i - 3) * 0.5, 0.16, SHELLS.z, 0, i, 0, 1, 0.55, 1]), "v56-shells");
    const bed = add(outdoor, new THREE.CircleGeometry(2.4, 18), flat("#d5ecc0"), SHELLS.x, 0.03, SHELLS.z);
    bed.rotation.x = -Math.PI / 2;
    const tower = add(outdoor, new THREE.CylinderGeometry(1.15, 1.55, 6.4, 16), flat("#ffffff", cachedTex("canvas:tower", () => paintRaw((g, w, h) => {
      g.fillStyle = "#f7f4ee";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#e07a62";
      g.fillRect(0, h * 0.22, w, h * 0.07);
      g.fillRect(0, h * 0.58, w, h * 0.07);
      g.fillStyle = "#d7f6ff";
      g.fillRect(w * 0.4, h * 0.08, w * 0.2, h * 0.1);
    }, 128, 256))), HOUSE.x, 3.2, HOUSE.z + 1.2);
    tower.name = "v56-lighthouse";
    add(outdoor, new THREE.CylinderGeometry(1.35, 1.35, 0.18, 16), flat("#f7f4ee"), HOUSE.x, 5.55, HOUSE.z + 1.2);
    add(outdoor, new THREE.CylinderGeometry(0.72, 0.9, 1.15, 14), flat("#d7f6ff"), HOUSE.x, 6.2, HOUSE.z + 1.2);
    add(outdoor, new THREE.ConeGeometry(1.2, 1.15, 14), flat("#e07a62"), HOUSE.x, 7.2, HOUSE.z + 1.2);
    add(outdoor, new THREE.SphereGeometry(0.22, 12, 10), flat("#fff4c4"), HOUSE.x, 6.2, HOUSE.z + 1.95);
    const hut = add(outdoor, new THREE.CylinderGeometry(1.7, 1.85, 2.3, 16), flat("#f6e2c4"), HOUSE.x - 0.2, 1.15, HOUSE.z - 3.1);
    hut.name = "v56-hut";
    add(outdoor, new THREE.ConeGeometry(2.15, 1.35, 16), flat("#e07a62"), HOUSE.x - 0.2, 2.85, HOUSE.z - 3.1);
    const doorZ = HOUSE.z - 5.08;
    const door = new THREE.Group();
    door.name = "v56-door";
    door.position.set(HOUSE.x - 0.2, 0, doorZ);
    if (PE.propKit && PE.propKit.createBatch) {
      const pk = PE.propKit;
      const dorb = pk.createBatch();
      // Recessed #2c2219 "+z" doorframe backing + chamfered jambs, lintel, panel, brass knob & mat
      pk.addLiner(dorb, 0.80, 1.18, 0.14, 0, 0.60, 0.01, "+z", 0.022, "#2c2219", 0.008);
      pk.addCBox(dorb, 0.70, 1.12, 0.07, 0.016, 0, 0.56, 0.0, "#8d5a34", 0, 0, 0);
      pk.addCBox(dorb, 0.11, 1.22, 0.10, 0.020, -0.39, 0.61, 0.02, "#6a432c", 0, 0, 0);
      pk.addCBox(dorb, 0.11, 1.22, 0.10, 0.020, 0.39, 0.61, 0.02, "#6a432c", 0, 0, 0);
      pk.addCBox(dorb, 0.92, 0.11, 0.11, 0.020, 0, 1.18, 0.02, "#6a432c", 0, 0, 0);
      pk.addCBox(dorb, 0.09, 0.09, 0.08, 0.018, 0.20, 0.54, 0.06, "#f0d078", 0, 0, 0);
      pk.addCBox(dorb, 0.96, 0.06, 0.50, 0.015, 0, 0.06, -0.42, "#c4894f", 0, 0, 0);
      const doorMesh = pk.batchToMesh(dorb, covePropMat(), "v56-doormat");
      door.add(doorMesh);
    } else {
      add(door, new THREE.BoxGeometry(0.7, 1.12, 0.06), flat("#8d5a34"), 0, 0.56, 0);
      add(door, new THREE.BoxGeometry(0.08, 1.2, 0.08), flat("#6a432c"), -0.39, 0.6, 0.02);
      add(door, new THREE.BoxGeometry(0.08, 1.2, 0.08), flat("#6a432c"), 0.39, 0.6, 0.02);
      add(door, new THREE.BoxGeometry(0.86, 0.08, 0.08), flat("#6a432c"), 0, 1.16, 0.02);
      add(door, new THREE.SphereGeometry(0.045, 8, 6), flat("#f0d078"), 0.2, 0.54, 0.05);
      const doormat = add(door, new THREE.BoxGeometry(0.92, 0.04, 0.48), flat("#c4894f"), 0, 0.06, -0.42);
      doormat.name = "v56-doormat";
    }
    outdoor.add(door);
    const houseSign = board("Map house", Math.PI);
    houseSign.position.set(HOUSE.x + 2.6, 1.55, HOUSE.z - 4.9);
    outdoor.add(houseSign);
    const look = add(outdoor, new THREE.CylinderGeometry(0.7, 0.74, 0.06, 16), wood, LOOK.x, 0.05, LOOK.z);
    look.name = "v56-lookout";
    function conch() {
      const body = new THREE.SphereGeometry(0.2, 8, 6);
      const tip = new THREE.ConeGeometry(0.1, 0.36, 6);
      const ring = new THREE.TorusGeometry(0.16, 0.03, 4, 8);
      return mergeColored([
        { geo: body, y: 0.16, sy: 0.72, color: [1, 0.96, 0.9] },
        { geo: tip, y: 0.46, color: [0.98, 0.86, 0.72] },
        { geo: ring, y: 0.14, rx: Math.PI / 2, color: [0.95, 0.78, 0.68] }
      ]);
    }
    function scallop() {
      const parts = [{ geo: new THREE.CircleGeometry(0.34, 10, 0, Math.PI), y: 0.02, color: [1, 0.62, 0.72] }];
      for (let i = 0; i < 7; i++) {
        const a = -1.05 + i * 0.35;
        parts.push({ geo: new THREE.ConeGeometry(0.07, 0.42, 4), x: Math.sin(a) * 0.06, y: 0.16, rz: -a, color: [1, 0.78, 0.82] });
      }
      return mergeColored(parts);
    }
    const shrine = new THREE.Group();
    shrine.name = "v56-shrine";
    shrine.visible = false;
    if (PE.propKit && PE.propKit.createBatch) {
      const pk = PE.propKit;
      const sb = pk.createBatch();
      // Tiered sunlit limestone plinths
      pk.addCBox(sb, 2.36, 0.14, 2.36, 0.045, 0, 0.07, 0, "#f6e4c4", 0, 0, 0);
      pk.addCBox(sb, 1.72, 0.10, 1.72, 0.030, 0, 0.18, 0, "#edd6ae", 0, Math.PI / 4, 0);
      // Central pedestal column & cornice cap
      pk.addCBox(sb, 0.58, 0.36, 0.58, 0.050, 0, 0.40, 0, "#e7d3b0", 0, 0, 0);
      pk.addCBox(sb, 0.72, 0.08, 0.72, 0.025, 0, 0.60, 0, "#f4e3c5", 0, 0, 0);
      // Recessed pearl cradle collar (outer 0.60 inside 0.72 cap; inner cavity 0.46)
      pk.addCBox(sb, 0.60, 0.06, 0.07, 0.012, 0, 0.67, -0.265, "#edd6ae", 0, 0, 0);
      pk.addCBox(sb, 0.60, 0.06, 0.07, 0.012, 0, 0.67, 0.265, "#edd6ae", 0, 0, 0);
      pk.addCBox(sb, 0.07, 0.06, 0.46, 0.012, -0.265, 0.67, 0, "#edd6ae", 0, 0, 0);
      pk.addCBox(sb, 0.07, 0.06, 0.46, 0.012, 0.265, 0.67, 0, "#edd6ae", 0, 0, 0);
      pk.addLiner(sb, 0.44, 0.06, 0.44, 0, 0.665, 0, "+y", 0.022, "#2c2219", 0.008);
      // Pearl gem cradled cleanly above liner bottom (diagonal 0.396 < cavity 0.424)
      pk.addCBox(sb, 0.28, 0.28, 0.28, 0.080, 0, 0.80, 0, "#fffdf8", 0, Math.PI / 4, 0);
      // Flanking coral-banded landmark pylons seated flush on Tier 1 plinth (yMin=0.14)
      [-0.86, 0.86].forEach((px) => {
        pk.addCBox(sb, 0.28, 0.72, 0.28, 0.032, px, 0.50, -0.35, "#f4e3c5", 0, 0, 0);
        pk.addCBox(sb, 0.32, 0.10, 0.32, 0.020, px, 0.66, -0.35, "#f4a3b8", 0, 0, 0);
        pk.addCBox(sb, 0.34, 0.08, 0.34, 0.020, px, 0.90, -0.35, "#f0d078", 0, 0, 0);
      });
      // Warm pearl glow folded into the existing shrine material (0 extra meshes / +0 draws vs base)
      const shrineMat = covePropMat().clone();
      shrineMat.userData = { shared: false };
      if (shrineMat.emissive && typeof shrineMat.emissive.set === "function") {
        shrineMat.emissive.set("#fff4c4");
        shrineMat.emissiveIntensity = 0.16;
      }
      const shrineBase = pk.batchToMesh(sb, shrineMat, "v56-shrine-plinth");
      shrine.add(shrineBase);
    } else {
      add(shrine, new THREE.CylinderGeometry(1.15, 1.25, 0.12, 16), flat("#f6e4c4"), 0, 0.06, 0);
      add(shrine, new THREE.CylinderGeometry(0.22, 0.28, 0.32, 10), flat("#e7d3b0"), 0, 0.24, 0);
      add(shrine, new THREE.SphereGeometry(0.16, 12, 10), flat("#fffdf8"), 0, 0.5, 0);
    }
    const spirals = [];
    const scallops = [];
    const shellMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      const ang = Math.PI * (0.12 + 0.76 * t);
      spirals.push([Math.cos(ang) * 0.72, Math.sin(ang) * 0.64 + 0.3, -0.02, 0, 0, ang - Math.PI / 2, 0.9, 0.9, 0.9]);
    }
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const ang = Math.PI * (0.06 + 0.88 * t);
      scallops.push([Math.cos(ang) * 1.02, Math.sin(ang) * 0.92 + 0.18, 0.18, 0, 0, ang - Math.PI / 2, 1.05, 1.05, 1.05]);
    }
    scatter(shrine, conch(), shellMat, spirals, "v56-shrine-spiral");
    scatter(shrine, scallop(), shellMat, scallops, "v56-shrine-scallop");
    scatter(shrine, staghorn(), flat("#e07a9a"), [
      [-1.05, 0.08, 0.2, 0, 0.5, 0, 0.7, 0.7, 0.7],
      [1.05, 0.08, 0.16, 0, 1.2, 0, 0.65, 0.65, 0.65]
    ], "v56-shrine-coral");
    const path = [];
    for (let i = 0; i < 4; i++) path.push([0.1, 0.05, 0.85 + i * 0.48, 0, 0.2, 0, 0.7, 0.14, 0.46]);
    scatter(shrine, new THREE.CylinderGeometry(0.32, 0.36, 0.08, 6), flat("#f3d7a4"), path, "v56-shrine-path");
    shrine.position.set(SHRINE.x, 0, SHRINE.z);
    shrine.scale.set(1.35, 1.35, 1.35);
    outdoor.add(shrine);
    const room = new THREE.Group();
    room.name = "v56-room";
    room.position.set(ROOM.x, 0, ROOM.z);
    room.visible = false;
    add(room, new THREE.BoxGeometry(8, 0.2, 8), flat("#ffffff", tex("assets/frost/wood.jpg", 2, 2)), 0, 0, 0);
    add(room, new THREE.CircleGeometry(1.6, 20), flat("#e7f4ea"), 0, 0.12, -0.2).rotation.x = -Math.PI / 2;
    [[-4, 0], [4, 0]].forEach((p) => add(room, new THREE.BoxGeometry(0.3, 3.4, 8), flat("#f7f1e4"), p[0], 1.7, 0));
    add(room, new THREE.BoxGeometry(8, 3.4, 0.3), flat("#f7f1e4"), 0, 1.7, -4);
    let table;
    if (PE.propKit && PE.propKit.createBatch) {
      const pk = PE.propKit;
      const tb = pk.createBatch();
      pk.addCBox(tb, 1.84, 0.10, 1.14, 0.024, 0, 0.75, 0, "#c8965d", 0, 0, 0);
      pk.addCBox(tb, 1.62, 0.12, 0.94, 0.018, 0, 0.65, 0, "#8d5a34", 0, 0, 0);
      [[-0.72, -0.38], [0.72, -0.38], [-0.72, 0.38], [0.72, 0.38]].forEach(([lx, lz]) => {
        pk.addCBox(tb, 0.13, 0.62, 0.13, 0.022, lx, 0.39, lz, "#6b4632", 0, 0, 0);
      });
      pk.addLiner(tb, 1.56, 0.06, 0.92, 0, 0.774, 0, "+y", 0.018, "#2c2219", 0.008);
      table = pk.batchToMesh(tb, covePropMat(), "v56-table");
      table.position.set(0, 0.02, -0.6);
      room.add(table);
    } else {
      table = add(room, new THREE.BoxGeometry(1.8, 0.7, 1.1), wood, 0, 0.45, -0.6);
      table.name = "v56-table";
    }
    const cloth = add(room, new THREE.PlaneGeometry(1.5, 0.9), flat("#ffffff", mapTexture()), 0, 0.824, -0.6);
    cloth.rotation.x = -Math.PI / 2;
    const wallMap = add(room, new THREE.PlaneGeometry(3.2, 2.1), flat("#ffffff", chartTex()), 0, 2.05, -3.72);
    wallMap.name = "v56-wall-map";
    const sideMap = add(room, new THREE.PlaneGeometry(2.2, 1.5), flat("#ffffff", mapTexture()), -3.72, 1.9, -0.4);
    sideMap.rotation.y = Math.PI / 2;
    const nia = friend();
    nia.position.set(1.05, 0.1, -2.2);
    nia.rotation.y = Math.PI;
    room.add(nia);
    root.add(room);
    const skyTex = cachedTex("canvas:sky", () => {
      const skyPaint = document.createElement("canvas");
      skyPaint.width = 64;
      skyPaint.height = 48;
      const skyG = skyPaint.getContext("2d");
      const skyGrad = skyG.createLinearGradient(0, 0, 0, 48);
      [["0", "#3cc6ee"], ["0.45", "#8fe3ff"], ["1", "#d5f6ff"]].forEach(([t, col]) => skyGrad.addColorStop(+t, col));
      skyG.fillStyle = skyGrad;
      skyG.fillRect(0, 0, 64, 48);
      skyG.fillStyle = "rgba(255,255,255,0.8)";
      [[10, 14, 8], [28, 10, 6], [46, 16, 7]].forEach(([x, y, r]) => { skyG.beginPath(); skyG.ellipse(x, y, r, r * 0.4, 0, 0, 7); skyG.fill(); });
      const st = new THREE.CanvasTexture(skyPaint);
      if (THREE.SRGBColorSpace) st.colorSpace = THREE.SRGBColorSpace;
      return st;
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 64, 48), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
    sky.renderOrder = -1;
    sky.name = "v56-sky";
    root.userData.cols = [
      { x: HOUSE.x, z: HOUSE.z, r: 1.8, kind: "lighthouse" },
      { x: HOUSE.x, z: HOUSE.z - 3.1, r: 1.9, kind: "hut" },
      { x: 5.2, z: 8.4, r: 0.8, kind: "turtle" }
    ];
    root.userData.sky = sky;
    return { root, sky };
  }

  function board(text, yaw) {
    const t = cachedTex("board:" + String(text), () => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#fff8ec";
      g.fillRect(0, 0, 512, 256);
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 16;
      g.strokeRect(8, 8, 496, 240);
      g.fillStyle = "#14344a";
      const big = String(text).indexOf("\n") < 0 && String(text).length < 3;
      const title = text === "Coral Cove";
      g.font = big ? "700 150px Trebuchet MS, sans-serif" : title ? "700 78px Trebuchet MS, sans-serif" : "700 40px Trebuchet MS, sans-serif";
      g.textAlign = "center";
      String(text).split("\n").forEach((line, i) => g.fillText(line, 256, (title ? 155 : 70) + i * 48));
      const texObj = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) texObj.colorSpace = THREE.SRGBColorSpace;
      return texObj;
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: t, side: THREE.FrontSide }));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.2, 8), lambert("#6b4632"));
    const group = new THREE.Group();
    post.position.y = -0.7;
    mesh.position.y = 0.15;
    group.rotation.y = yaw || 0;
    group.add(post, mesh);
    return group;
  }

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit()) return true;
    if (o.isLight) return true;
    if (o.name === "v55-world" || o.name === "v55-sky" || o.name === "v56-world" || o.name === "v56-sky") return true;
    if (o.name === "v35-arenas") return true;
    return false;
  }
  function parkHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o)) return;
      // Park the parent itself when it is a plain Object3D or Group, so its children leave with it.
      const kind = o.type || "";
      if (o.isMesh || kind === "Group" || kind === "Object3D" || o.isObject3D) {
        PE.scene.remove(o);
        parked.push(o);
      }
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
      const homeBg = savedBg !== undefined ? savedBg : new THREE.Color("#5eb2f2");
      savedBg = undefined;
      PE.scene.background = homeBg;
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5eb2f2");
      if (PE.scene.userData && PE.scene.userData.v54bg) {
        PE.scene.userData.v54bg = homeBg;
      }
    }
  }
  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
  }
  function adoptObstacles() {
    const list = PE.obstacles;
    const cols = world && world.userData.cols;
    if (!list || !cols) return;
    if (!list._v56home) list._v56home = list.slice();
    list.length = 0;
    cols.forEach((c) => list.push(c));
  }
  function releaseObstacles() {
    const list = PE.obstacles;
    if (!list || !list._v56home) return;
    list.length = 0;
    list._v56home.forEach((c) => list.push(c));
    delete list._v56home;
  }
  function prefersReducedMotion() {
    return motionPaused();
  }
  function fade(on, done) {
    let el = document.getElementById("v56-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v56-fade";
      const rm = motionPaused();
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:" + (rm ? "none" : "opacity .32s ease") + ";background:radial-gradient(circle at 50% 45%, rgba(255,244,196,0.28) 0%, rgba(14,106,134,0.96) 58%, #0e6a86 100%)";
      document.body.appendChild(el);
    }
    el.style.transition = motionPaused() ? "none" : "opacity .32s ease";
    el.style.opacity = on ? "1" : "0";
    if (!on) {
      if (motionPaused()) {
        done();
        return;
      }
      setTimeout(done, 340);
      return;
    }
    // Commit style and wait for an opaque frame to paint before running
    // the synchronous kingdom swap (prevents repeat entries from skipping #v56-fade).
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
  function placeHero(x, y, z, yaw) {
    if (PE.princess) {
      PE.princess.position.set(x, y, z);
      PE.princess.rotation.y = yaw || 0;
    }
    const dog = biscuit();
    if (dog) dog.position.set(x + 0.9, y, z + 0.4);
  }
  function enter(byBoat, restore) {
    if (mode === "cove" || busy) return false;
    if (PE.v55 && PE.v55.world && PE.v55.world() === "frostmere") return false;
    if (!restore && !payGate()) return false;
    if (PE.v55 && typeof PE.v55.clearHold === "function") PE.v55.clearHold();
    if (PE.v57 && typeof PE.v57.clearHold === "function") PE.v57.clearHold();
    hud();
    busy = true;
    endBoats();
    fade(true, () => {
      if (PE.v55 && typeof PE.v55.clearHold === "function") PE.v55.clearHold();
      if (PE.v57 && typeof PE.v57.clearHold === "function") PE.v57.clearHold();
      if (PE.camera && PE.camera.userData && PE.camera.userData.v54chase) PE.camera.userData.v54chase = 0;
      const castle = PE.v3 && PE.v3.castle;
      if (castle) castle.inCastle = false;
      parkHome();
      if (world) {
        const oldSky = world.userData && world.userData.sky;
        if (world.parent) world.parent.remove(world);
        if (oldSky && oldSky.parent) oldSky.parent.remove(oldSky);
        detachCachedMaps(world);
        detachCachedMaps(oldSky);
        clearBoardRefs(world);
        disposeTree(world);
        if (oldSky) disposeTree(oldSky);
        disposeTrackedTextures();
        world = null;
      }
      const built = buildCove();
      world = built.root;
      PE.scene.add(world);
      PE.scene.add(built.sky);
      if (PE.fixes && PE.fixes.softenParticles) {
        PE.fixes.softenParticles(world);
        PE.fixes.softenParticles(built.sky);
        [world, built.sky].forEach((r) => {
          if (!r || !r.traverse) return;
          r.traverse((o) => {
            const m = o && o.material;
            if (o && o.isPoints && m && m.map && !coveTexSet.has(m.map)) {
              m.map.userData = m.map.userData || {};
              m.map.userData.shared = true;
            }
          });
        });
      }
      hookGate();
      adoptObstacles();
      if (savedFog === undefined && PE.scene) {
        savedFog = PE.scene.fog && PE.scene.fog.clone ? PE.scene.fog.clone() : (PE.scene.fog || null);
      }
      if (savedBg === undefined && PE.scene) {
        savedBg = PE.scene.background && PE.scene.background.clone ? PE.scene.background.clone() : (PE.scene.background || null);
      }
      mode = "cove";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("cove", true);
      interior = false;
      boating = !!byBoat;
      talk = 0;
      const v = ensure();
      v.world = "cove";
      v.pos = byBoat ? { x: 0, y: 0.7, z: 1.2 } : { x: 1.8, y: 0, z: 0.2 };
      placeHero(v.pos.x, v.pos.y, v.pos.z, byBoat ? 0 : Math.PI);
      if (PE.princess && PE.princess.userData && PE.princess.userData.vel && typeof PE.princess.userData.vel.set === "function") {
        PE.princess.userData.vel.set(0, 0, 0);
      }
      const swanMesh = world.getObjectByName("v56-harbor-swan");
      if (swanMesh) swanMesh.visible = true;
      refreshShrine();
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(fountain) {
    if (mode !== "cove" || busy) return;
    busy = true;
    fade(true, () => {
      interior = false;
      boating = false;
      talk = 0;
      hideCard();
      const sky = world && world.userData.sky;
      if (world && world.parent) world.parent.remove(world);
      if (sky && sky.parent) sky.parent.remove(sky);
      detachCachedMaps(world);
      detachCachedMaps(sky);
      clearBoardRefs(world);
      if (world) disposeTree(world);
      if (sky) disposeTree(sky);
      disposeTrackedTextures();
      world = null;
      releaseObstacles();
      restoreHome();
      mode = "home";
      if (PE.v54 && PE.v54.restoreShellHidden) PE.v54.restoreShellHidden();
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("cove", false);
      const v = ensure();
      v.world = "home";
      const retSpawn = (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.RETURN_SPAWN) || { x: 8.08, z: 8.14 };
      const spot = fountain ? { x: retSpawn.x, z: retSpawn.z } : { x: dockPoint().x + 2, z: dockPoint().z - 3 };
      if (fountain && PE.v54 && PE.v54.triggerReturnRipple) PE.v54.triggerReturnRipple(spot.x, spot.z);
      const y = PE.groundH ? +PE.groundH(spot.x, spot.z) || 0 : 0;
      placeHero(spot.x, y, spot.z, 0);
      v.pos = { x: spot.x, y, z: spot.z };
      if (window.PEZoneKit && window.PEZoneKit.guards && window.PEZoneKit.guards.cleanupReturnState) window.PEZoneKit.guards.cleanupReturnState("cove");
      else if (PE.fixes && typeof PE.fixes.prepHome === "function") PE.fixes.prepHome();
      hideCompass();
      const exit = document.getElementById("castle-exit-btn");
      if (exit) exit.classList.remove("show");
      persist();
      fade(false, () => { busy = false; });
    });
  }
  function setInterior(on) {
    interior = on;
    talk = 0;
    const room = world && world.getObjectByName("v56-room");
    const out = world && world.getObjectByName("v56-outdoor");
    if (room) room.visible = on;
    if (out) out.visible = !on;
    if (!PE.princess) return;
    if (on) placeHero(ROOM.x + 0.7, 0.1, ROOM.z + 1.4, Math.PI);
    else placeHero(HOUSE.x + 2.2, 0, HOUSE.z - 2.4, Math.PI);
    const dog = biscuit();
    if (dog && on) dog.position.set(ROOM.x + 1.6, 0.1, ROOM.z + 0.2);
  }

  function questDone(id) {
    const v = ensure();
    v.quest[id] = 1;
    if (STEPS.every(([key]) => v.quest[key])) {
      v.shrine = 1;
      v.passport.cove = 1;
    }
    refreshShrine();
    persist();
    paintLog();
  }
  function refreshShrine() {
    const shrine = world && world.getObjectByName("v56-shrine");
    const v = bag();
    if (shrine) shrine.visible = !!(v && v.shrine);
  }
  function showCard(html) {
    css();
    let el = document.getElementById("v56-card");
    el.innerHTML = html + `<button id="v56-card-x" type="button">Close</button>`;
    el.classList.add("show");
  }
  function hideCard() {
    card = null;
    const el = document.getElementById("v56-card");
    if (el) { el.classList.remove("show"); el.innerHTML = ""; }
  }
  function openChart() {
    card = { kind: "chart" };
    showCard(`<h2>Chart the ocean</h2><p>Which water touches the cove?</p><button data-chart="0" type="button">The ocean</button><button data-chart="1" type="button">A garden</button><button data-chart="2" type="button">A mountain</button><button data-chart="3" type="button">A castle</button>`);
  }
  function openMeasure() {
    card = { kind: "measure", i: 0, q: mix(SCALE[0]) };
    paintMeasure();
  }
  function paintMeasure() {
    const q = card.q;
    showCard(`<h2>Measure the voyage</h2><p>${card.i + 1} of 3. This proof pays 0 coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-measure="${i}" type="button">${c}</button>`).join("") + (card.note ? `<p>${card.note}</p>` : ""));
  }
  function collectPostcard(id) {
    const pc = PE.postcards || (typeof window !== "undefined" && window.PrincessExplorer && window.PrincessExplorer.postcards);
    if (pc && typeof pc.collect === "function") pc.collect(id);
  }
  function clearBoardRefs(root) {
    if (!root || !root.userData) return;
    root.userData.v56Rose = null;
    root.userData.v56TideBoard = null;
  }
  function boardRefs() {
    if (!world) return { rose: null, tb: null };
    const ud = world.userData || (world.userData = {});
    if (!ud.v56Rose) ud.v56Rose = world.getObjectByName("v56-rose") || null;
    if (!ud.v56TideBoard) ud.v56TideBoard = world.getObjectByName("v56-tide-board") || null;
    return { rose: ud.v56Rose, tb: ud.v56TideBoard };
  }
  function settleBoardHint() {
    if (!world) return;
    const { rose, tb } = boardRefs();
    if (rose && rose.material && rose.material.color) rose.material.color.setRGB(1, 1, 1);
    if (tb && tb.children) {
      for (let i = 0; i < tb.children.length; i++) {
        const ch = tb.children[i];
        if (ch && ch.isMesh && ch.material && ch.material.map && ch.material.color) ch.material.color.setRGB(1, 1, 1);
      }
    }
    if (world.userData) world.userData.v56BoardsSettled = 1;
  }
  function openTide() {
    const v = bag();
    if (v && !v.seenBoards) { v.seenBoards = 1; persist(); }
    settleBoardHint();
    card = { kind: "tide", i: 0, phase: "ask", q: mix(TIDE[0]), practice: mix(TIDE_PRACTICE), note: "" };
    paintTide();
  }
  function paintTide() {
    if (card.phase === "teach") {
      showCard(`<h2>Let's learn it</h2><p>${TIDE[card.i].teach}</p><p>Practice pays 0 coins.</p><button id="v56-tide-next" type="button">Next</button>`);
      return;
    }
    const q = card.phase === "practice" ? card.practice : card.q;
    showCard(`<h2>Read the tide chart</h2><p>${card.phase === "practice" ? "This practice does not change your coins." : (card.i + 1) + " of 3. This proof pays 0 coins."}</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-tide="${i}" type="button">${c}</button>`).join("") + (card.note ? `<p class="v56-why">${card.note}</p>` : ""));
  }
  function openMenu() {
    card = { kind: "menu" };
    showCard(`<h2>Map house</h2><p>Nia keeps the chart on the table. The first clear today pays coins. Another set today pays 0.</p><button data-menu="reading" type="button">Read the cove</button><button data-menu="math" type="button">Map scale</button><button data-menu="shells" type="button">Skip-count the shells</button><button data-menu="depths" type="button">Place-value depths</button>`);
  }
  function openLesson(which) {
    const pack = LESSONS[which] || LESSONS.reading;
    const v = bag();
    const due = v && v.lessonDay === today() ? "none" : "full";
    lesson = { which: pack === LESSONS.reading && which !== "reading" ? "reading" : (which || "reading"), i: 0, phase: "ask", due, first: [1, 1, 1], bank: pack.bank, practiceBank: pack.practice, title: pack.title, shown: mix(pack.bank[0]), practice: mix(pack.practice) };
    if (!LESSONS[lesson.which]) lesson.which = "reading";
    paintLesson();
    return { ok: true, total: 3, due };
  }
  function paintLesson() {
    css();
    const el = document.getElementById("v56-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    const title = lesson.title || "The cove and the ocean";
    if (lesson.phase === "teach") {
      el.innerHTML = `<h2>Let's learn it</h2><p>${lesson.bank[lesson.i].teach}</p><p>Practice next. It pays 0 coins.</p><button id="v56-next" type="button">Next</button>`;
    } else if (lesson.phase === "practice") {
      const q = lesson.practice;
      el.innerHTML = `<h2>Try one like it</h2><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("") + (lesson.note ? `<p class="v56-why">${lesson.note}</p>` : "");
    } else {
      const q = lesson.shown;
      el.innerHTML = `<h2>${title}</h2><p>${lesson.i + 1} of 3. Nia reads it with you.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-q="${i}" type="button">${c}</button>`).join("");
    }
  }
  function answerLesson(choice, practice) {
    if (!lesson) return { ok: false };
    if (practice || lesson.phase === "practice") {
      const right = choice === lesson.practice.answer;
      if (right) { lesson.note = ""; lesson.phase = "ask"; }
      else lesson.note = "Why: " + (lesson.practice.teach || (lesson.bank[lesson.i] && lesson.bank[lesson.i].teach) || "Re-read the clue and try again.");
      paintLesson();
      return { ok: true, practice: true, pay: 0, right, score: coins() };
    }
    const right = choice === lesson.shown.answer;
    if (!right) {
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      paintLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const slot = [6, 7, 7][lesson.i];
    const pay = lesson.due === "full" && lesson.first[lesson.i] ? slot : 0;
    if (pay) PE.state().score = coins() + pay;
    lesson.i += 1;
    if (lesson.i >= 3) return finishLesson(pay);
    lesson.phase = "ask";
    lesson.shown = mix(lesson.bank[lesson.i]);
    lesson.practice = mix(lesson.practiceBank);
    paintLesson();
    hud();
    persist();
    return { ok: true, right: true, pay, score: coins() };
  }
  function finishLesson(lastPay) {
    const v = ensure();
    v.lessonClears = (v.lessonClears || 0) + 1;
    v.lessonDay = today();
    v.passport.cove = 1;
    questDone("stamp");
    collectPostcard("cc_shell");
    hud();
    const score = coins();
    lesson = null;
    const el = document.getElementById("v56-lesson");
    if (el) el.classList.remove("show");
    note("The map house writes one passport line. 0 coins.");
    return { ok: true, done: true, pay: lastPay, stamp: 1, score };
  }

  function tryUse() {
    if (busy || lesson) return false;
    if (mode === "home" && nearDock()) {
      const riding = PE.v54 && PE.v54.riding && PE.v54.riding();
      return enter(!!riding);
    }
    if (mode !== "cove") return false;
    if (boating) {
      boating = false;
      placeHero(1.8, 0, 0.4, Math.PI);
      return true;
    }
    if (card) return false;
    if (!interior && PE.princess && Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - (HOUSE.z - 2.4)) < 6.5) {
      setInterior(true);
      return true;
    }
    if (interior && PE.princess && Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z + 3.2)) < 1.6) {
      setInterior(false);
      return true;
    }
    if (interior && PE.princess) {
      const d = Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z - 2.3));
      if (d < 2.2) {
        if (!talk) { talk = 1; note("Hello, Amara. The map is on the table. Want to read it with me?"); return true; }
        if (!bag() || !bag().quest || !bag().quest.chart) { note(""); openChart(); return true; }
        note("");
        openMenu();
        return true;
      }
    }
    if (!interior && PE.princess) {
      if (Math.hypot(PE.princess.position.x, PE.princess.position.z + 6) < 3) { leave(false); return true; }
      if (Math.hypot(PE.princess.position.x - POOLS.x, PE.princess.position.z - POOLS.z) < 6.5) {
        questDone("compass");
        collectPostcard("cc_tide");
        openTide();
        return true;
      }
      if (Math.hypot(PE.princess.position.x - 2.4, PE.princess.position.z + 0.2) < 2.2) {
        collectPostcard("cc_compass");
        openMeasure();
        return true;
      }
    }
    return false;
  }

  function frameCam() {
    if (!PE.camera || !PE.princess) return;
    if (world) world.visible = true;
    const castle = PE.v3 && PE.v3.castle;
    if (castle) castle.inCastle = false;
    const sky = world && world.userData.sky;
    if (sky) sky.visible = false;
    PE.camera.near = 0.1;
    PE.camera.far = 400;
    PE.camera.updateProjectionMatrix();
    const harborSwan = world && world.getObjectByName("v56-harbor-swan");
    if (harborSwan) harborSwan.visible = camLock !== "shrine" && camLock !== "shrine-close";
    [harborSwan, world && world.getObjectByName("v56-rowboat")].forEach((boat) => {
      if (!boat) return;
      if (boat.userData.v56baseY == null) {
        boat.userData.v56baseY = boat.position.y;
        boat.userData.v56baseYaw = boat.rotation.y;
      }
      if (motionPaused()) {
        boat.position.y = boat.userData.v56baseY;
        boat.rotation.y = boat.userData.v56baseYaw;
      } else {
        const t = performance.now() / 1000;
        boat.position.y = boat.userData.v56baseY + Math.sin(t * 1.5 + boat.position.x) * 0.035;
        boat.rotation.y = boat.userData.v56baseYaw + Math.sin(t * 0.85) * 0.04;
      }
    });
    const p = PE.princess.position;
    function aim(x, y, z, lx, ly, lz) {
      PE.camera.position.set(x, y, z);
      PE.camera.lookAt(lx, ly, lz);
      if (sky) sky.position.copy(PE.camera.position);
      PE.camera.updateMatrixWorld(true);
    }
    if (camLock === "aerial" || camLock === "map") { aim(16, 26, -34, 0, 0.4, 16); return; }
    if (camLock === "phone") { aim(1.6, 5.4, 1.6, 0.8, 1.2, 22); return; }
    if (interior || camLock === "lesson" || camLock === "math") { aim(ROOM.x + 0.6, 1.85, ROOM.z + 3.8, ROOM.x, 1.9, ROOM.z - 3.4); return; }
    if (camLock === "exterior") { aim(HOUSE.x + 6.8, 4.6, HOUSE.z - 14.8, HOUSE.x - 0.1, 3.15, HOUSE.z - 1.6); return; }
    if (camLock === "shrine") { aim(SHRINE.x + 2.6, 1.7, SHRINE.z + 3.0, SHRINE.x, 1.05, SHRINE.z); return; }
    if (camLock === "shrine-close") { aim(SHRINE.x + 1.65, 1.2, SHRINE.z + 1.9, SHRINE.x, 0.95, SHRINE.z); return; }
    if (camLock === "compass") { aim(1.2, 3.6, 6.4, 2.4, 0.15, 1.8); return; }
    if (camLock === "tide") { aim(POOLS.x - 0.4, 2.2, POOLS.z + 4.6, POOLS.x + 1.2, 1.15, POOLS.z + 0.4); return; }
    if (boating || camLock === "arrival") {
      placeHero(0.2, 0, -1.6, 0);
      const dog = biscuit();
      if (dog) dog.position.set(-0.9, 0, -1.15);
      aim(0.15, 2.85, -6.1, 0.5, 1.25, 16);
      return;
    }
    const yaw = PE.princess.rotation.y || 0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    aim(p.x - backX * 5.2, p.y + 2.3, p.z - backZ * 5.2, p.x, p.y + 1.1, p.z);
  }
  function paintLog() {
    const el = document.getElementById("v56-log");
    if (!el) return;
    const v = bag();
    const q = (v && v.quest) || {};
    el.innerHTML = `<h2>Quest log</h2>` + STEPS.map(([id, name]) => `<p>${q[id] ? "☑" : "☐"} ${name}</p>`).join("") + (v && v.shrine ? "<p>Shell shrine on the sand. 0 coins.</p>" : "");
  }
  function css() {
    if (document.getElementById("v56-css")) return;
    const s = document.createElement("style");
    s.id = "v56-css";
    s.textContent = [
      "#v56-card,#v56-lesson,#v56-log{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,94vw);max-height:calc(100vh - 120px);overflow:auto;background:#fffaf2;border:5px solid #2f9fd4;border-radius:16px;padding:12px 14px 16px;z-index:46;display:none;font:700 18px Trebuchet MS,sans-serif;color:#14344a;box-sizing:border-box}",
      "#v56-card.show,#v56-lesson.show,#v56-log.show{display:block}",
      "#v56-log h2,#v56-card h2,#v56-lesson h2{margin:0 0 6px;font-size:26px}",
      "#v56-log p,#v56-card p,#v56-lesson p{margin:4px 0}",
      "#v56-card button,#v56-lesson button,#v56-log button{display:block;width:100%;margin:5px 0;min-height:48px;border:3px solid #1f6f8a;background:#fff;border-radius:12px;font:700 18px Trebuchet MS,sans-serif;color:#14344a}",
      "#v56-map{position:fixed;inset:0;z-index:40;background:rgba(20,50,70,.35);display:none;align-items:center;justify-content:center}",
      "#v56-map canvas{touch-action:none}",
      "#v56-map.show{display:flex}",
      "#v56-map .sheet{width:min(980px,94vw);max-height:calc(100vh - 24px);overflow:auto;background:#f3e0b8;border:8px solid #8d5a34;border-radius:18px;padding:12px}",
      "@media (max-width:1100px) and (min-height:500px){#castle-exit-btn.show{top:auto !important;bottom:16px !important;left:50% !important;right:auto !important;transform:translateX(-50%) !important;height:56px !important;width:max-content !important}}",
      "#v56-compass{position:fixed;top:86px;left:50%;transform:translateX(-50%);z-index:35;display:none;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;max-width:calc(100vw - 24px);padding:6px 12px;background:rgba(16,60,82,.86);color:#fffaf2;border:2px solid #7fe1ef;border-radius:999px;font:700 13px/1.2 Trebuchet MS,sans-serif;pointer-events:none;box-sizing:border-box;text-align:center}",
      "#v56-compass.show{display:inline-flex}",
      "#v56-compass svg{width:22px;height:22px;flex:0 0 22px;display:block}",
      "#v56-compass span{overflow-wrap:anywhere}",
      "@media (max-width:480px){#v56-compass{top:74px;max-width:calc(100vw - 16px);padding:5px 10px;font-size:12px;border-radius:16px}}",
      "@media (max-width:560px) and (min-height:500px){#castle-exit-btn.show{top:auto !important;bottom:214px !important;left:auto !important;right:10px !important;transform:none !important;height:44px !important;font-size:14px !important;padding:0 12px !important;width:max-content !important;max-width:calc(100vw - 20px) !important}}",
      "@media (max-height:450px){#castle-exit-btn.show{top:auto !important;bottom:8px !important;left:50% !important;right:auto !important;transform:translateX(-50%) !important;height:40px !important;width:max-content !important;max-width:240px !important;margin:0 !important}}"
    ].join("");
    document.head.appendChild(s);
    ["v56-card", "v56-lesson", "v56-log"].forEach((id) => {
      const el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    });
    const compass = document.createElement("div");
    compass.id = "v56-compass";
    compass.setAttribute("aria-live", "polite");
    compass.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#0d4158" stroke="#7fe1ef" stroke-width="1.8"/><g id="v56-compass-needle" transform="rotate(0 12 12)"><polygon points="12,3 15.2,12 12,10.2 8.8,12" fill="#ffd970"/><polygon points="12,21 14.5,12 12,13.6 9.5,12" fill="#7fe1ef" opacity="0.72"/></g><circle cx="12" cy="12" r="1.5" fill="#fffaf2"/></svg><span id="v56-compass-txt"></span>`;
    document.body.appendChild(compass);
    const map = document.createElement("div");
    map.id = "v56-map";
    map.innerHTML = `<div class="sheet"><header><h2>Coral Cove map</h2><div style="display:flex;gap:8px;align-items:center"><button id="v56-log-btn" class="pe-map-extra" type="button">Quest log</button><button id="v56-map-x" type="button">Close</button></div></header><nav data-pe-tabs="6"><button data-tab="home" type="button">Home</button><button data-tab="frost" type="button">Frostmere</button><button data-tab="cove" type="button">Coral Cove</button><button data-tab="vale" type="button">Blossomvale</button><button data-tab="sunridge" type="button">Sunridge</button><button data-tab="kings" type="button">Kingdoms</button></nav><div class="body" id="v56-map-body"><canvas id="v56-map-canvas" width="960" height="560" style="width:100%;height:auto;touch-action:none"></canvas></div></div>`;
    document.body.appendChild(map);
    document.getElementById("v56-card").addEventListener("click", onCard);
    document.getElementById("v56-lesson").addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.id === "v56-next" && lesson) { lesson.phase = "practice"; paintLesson(); }
      if (t.dataset.q != null) answerLesson(+t.dataset.q, false);
      if (t.dataset.p != null) answerLesson(+t.dataset.p, true);
    });
    map.addEventListener("click", (ev) => {
      const t = ev.target;
      if (t && t.id === "v56-map-x") { map.classList.remove("show"); if (window.PEInput && window.PEInput.reset) window.PEInput.reset("v56-map"); if (window.PEZoneKit && window.PEZoneKit.clearKeys) window.PEZoneKit.clearKeys(); return; }
      if (t && t.id === "v56-log-btn") { paintLog(); document.getElementById("v56-log").classList.add("show"); return; }
      const tab = t && t.getAttribute && t.getAttribute("data-tab");
      if (tab) drawMap(tab);
    });
    const exit = document.getElementById("castle-exit-btn");
    if (exit && !exit._v56) {
      exit.addEventListener("click", (ev) => {
        if (mode !== "cove") return;
        ev.preventDefault();
        ev.stopPropagation();
        leave(true);
      }, true);
      exit._v56 = 1;
    }
    const act = document.getElementById("act");
    if (act && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
      window.PEZoneKit.bindActFallback(act, "_v56", () => coveInputBlocked(), tryUse);
    }
    // pe-zone-kit.js loads after this file, so css() at init cannot bind yet. Bind once the kit exists.
    const bindActWhenReady = () => {
      const readyAct = document.getElementById("act");
      if (readyAct && !readyAct._v56 && window.PEZoneKit && window.PEZoneKit.bindActFallback) {
        window.PEZoneKit.bindActFallback(readyAct, "_v56", () => coveInputBlocked(), tryUse);
      }
    };
    if (window.PEZoneKit) bindActWhenReady();
    else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindActWhenReady, { once: true });
    else setTimeout(bindActWhenReady, 0);
  }
  function onCard(ev) {
    const t = ev.target;
    if (!card) return;
    if (t.id === "v56-card-x") { hideCard(); return; }
    if (card.kind === "menu" && t.dataset.menu) {
      hideCard();
      openLesson(t.dataset.menu);
      return;
    }
    if (card.kind === "chart" && t.dataset.chart != null) {
      if (+t.dataset.chart === 0) {
        questDone("chart");
        hideCard();
        note("You charted the ocean. 0 coins.");
      } else note("The wide water beyond the cove is the ocean.");
      return;
    }
    if (card.kind === "measure" && t.dataset.measure != null) {
      if (+t.dataset.measure !== card.q.answer) { card.note = SCALE[card.i].teach; paintMeasure(); return; }
      card.i += 1;
      card.note = "";
      if (card.i >= 3) { questDone("measure"); hideCard(); note("The voyage is 12 miles. 0 coins."); return; }
      card.q = mix(SCALE[card.i]);
      paintMeasure();
      return;
    }
    if (card.kind === "tide") {
      if (t.id === "v56-tide-next") { card.phase = "practice"; paintTide(); return; }
      if (t.dataset.tide == null) return;
      const q = card.phase === "practice" ? card.practice : card.q;
      if (+t.dataset.tide !== q.answer) {
        if (card.phase !== "practice") { card.note = ""; card.phase = "teach"; paintTide(); }
        else { card.note = "Why: " + (q.teach || (TIDE[card.i] && TIDE[card.i].teach) || "Check the tide chart times."); paintTide(); }
        return;
      }
      card.note = "";
      if (card.phase === "practice") { card.phase = "ask"; paintTide(); return; }
      card.i += 1;
      if (card.i >= 3) { questDone("tide"); hideCard(); note("Low tide is 12 pm. 0 coins."); return; }
      card.q = mix(TIDE[card.i]);
      card.phase = "ask";
      paintTide();
    }
  }
  function drawMap(tab) {
    if (window.PEZoneKit && window.PEZoneKit.maps) {
      window.PEZoneKit.maps.render({
        mapId: "v56-map",
        bodyId: "v56-map-body",
        tab: tab || (mode === "cove" ? "cove" : "home"),
        onSelectTab: (nextTab) => drawMap(nextTab)
      });
      return;
    }
    const canvas = document.getElementById("v56-map-canvas");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    g.fillStyle = "#f3ddb0";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = i % 2 ? "rgba(166,120,70,0.08)" : "rgba(255,255,255,0.15)";
      g.fillRect((i * 97) % w, (i * 53) % h, 18, 8);
    }
    g.strokeStyle = "#8d5a34";
    g.lineWidth = 16;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = "#14344a";
    g.font = "700 36px Trebuchet MS, sans-serif";
    g.fillText("Coral Cove", 48, 64);
    g.font = "700 18px Trebuchet MS, sans-serif";
    g.fillText("A map of the lagoon kingdom", 48, 92);
    g.fillStyle = "#8fd8c8";
    g.beginPath();
    g.moveTo(180, 150);
    g.bezierCurveTo(260, 80, 520, 70, 700, 150);
    g.bezierCurveTo(860, 230, 820, 420, 620, 470);
    g.bezierCurveTo(420, 530, 180, 460, 140, 320);
    g.closePath();
    g.fill();
    g.strokeStyle = "#dfc07a";
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = "#3ec8d4";
    g.beginPath();
    g.ellipse(470, 300, 150, 100, -0.2, 0, 7);
    g.fill();
    function icon(x, y, label) {
      g.fillStyle = "#8d5a34";
      g.beginPath();
      g.arc(x, y, 10, 0, 7);
      g.fill();
      g.fillStyle = "#14344a";
      g.font = "700 20px Trebuchet MS, sans-serif";
      g.fillText(label, x + 16, y + 6);
    }
    icon(430, 360, "Harbor");
    icon(560, 250, "Tide pools");
    icon(500, 160, "Map house");
    icon(300, 280, "Shell garden");
    if (mode === "cove" && PE.princess) {
      const yp = [Math.max(40, Math.min(w - 40, 480 + PE.princess.position.x * 7.2)), Math.max(40, Math.min(h - 40, 220 + PE.princess.position.z * 5.2))];
      g.fillStyle = "#e23b3b";
      g.beginPath();
      g.arc(yp[0], yp[1], 7, 0, 7);
      g.fill();
      const facing = (PE.princess.rotation && +PE.princess.rotation.y) || 0;
      const fx = Math.sin(facing), fz = Math.cos(facing);
      g.beginPath();
      g.moveTo(yp[0] + fx * 18, yp[1] + fz * 18);
      g.lineTo(yp[0] + fx * 7 - fz * 6, yp[1] + fz * 7 + fx * 6);
      g.lineTo(yp[0] + fx * 7 + fz * 6, yp[1] + fz * 7 - fx * 6);
      g.closePath();
      g.fill();
      g.fillStyle = "#14344a";
      g.font = "700 16px Trebuchet MS, sans-serif";
      g.fillText("You", yp[0] + 20, yp[1] + 5);
    }
    g.save();
    g.translate(820, 430);
    g.strokeStyle = "#1d6d86";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 36, 0, 7);
    g.stroke();
    g.beginPath();
    g.moveTo(0, -28); g.lineTo(0, 28); g.moveTo(-28, 0); g.lineTo(28, 0);
    g.stroke();
    g.fillStyle = "#e07a62";
    g.beginPath();
    g.moveTo(0, -30); g.lineTo(-8, -4); g.lineTo(8, -4); g.closePath();
    g.fill();
    g.fillStyle = "#14344a";
    g.font = "700 16px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    g.fillText("N", 0, -42);
    g.restore();
    g.strokeStyle = "#14344a";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(70, 500);
    g.lineTo(190, 500);
    g.stroke();
    g.fillStyle = "#14344a";
    g.font = "700 18px Trebuchet MS, sans-serif";
    g.textAlign = "left";
    g.fillText("1 inch = 4 miles", 70, 480);
  }
  function openMap(tab) {
    css();
    if (window.PEInput && window.PEInput.reset) window.PEInput.reset("v56-map");
    if (window.PEZoneKit && window.PEZoneKit.clearKeys) window.PEZoneKit.clearKeys();
    drawMap(tab || (mode === "cove" ? "cove" : "home"));
    document.getElementById("v56-map").classList.add("show");
  }
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v56) return;
    const prev = renderer.render.bind(renderer);
    let savedShadow = null;
    function hostShadows(on) {
      if (!PE.scene) return;
      PE.scene.traverse((o) => {
        if (!o.isLight || !o.shadow) return;
        if (!on) {
          if (o.userData.v56cast == null) o.userData.v56cast = !!o.castShadow;
          o.castShadow = false;
          o.shadow.autoUpdate = false;
        } else if (o.userData.v56cast != null) {
          o.castShadow = o.userData.v56cast;
          o.shadow.autoUpdate = true;
          delete o.userData.v56cast;
        }
      });
    }
    renderer.render = function (scene, camera) {
      renderer._v56frames += 1;
      if (mode === "cove") {
        frameCam();
        // Keep unified ACESFilmicToneMapping across all kingdoms (WebGL2 Phase 4).
        if (renderer.shadowMap && savedShadow == null) savedShadow = renderer.shadowMap.enabled;
        if (renderer.shadowMap) renderer.shadowMap.enabled = false;
        if (!renderer._v56shadowsOff) {
          hostShadows(false);
          renderer._v56shadowsOff = true;
        }
        if (!coveFog) coveFog = new THREE.Fog("#c5eef8", 48, 170);
        if (PE.scene.fog !== coveFog) PE.scene.fog = coveFog;
        cullFar(camera);
        swim();
        if (world) {
          if (bag()?.seenBoards) {
            if (!(world.userData && world.userData.v56BoardsSettled)) settleBoardHint();
          } else {
            const paused = prefersReducedMotion() || !!window.__videoPause;
            const k = paused ? 1 : (0.93 + 0.07 * (0.5 + 0.5 * Math.sin((performance.now ? performance.now() : Date.now()) * 0.0032)));
            const { rose, tb } = boardRefs();
            if (rose && rose.material && rose.material.color) rose.material.color.setRGB(k, k, k);
            if (tb && tb.children) {
              for (let i = 0; i < tb.children.length; i++) {
                const ch = tb.children[i];
                if (ch && ch.isMesh && ch.material && ch.material.map && ch.material.color) ch.material.color.setRGB(k, k, k);
              }
            }
            if (world.userData) world.userData.v56BoardsSettled = 0;
          }
        }
        // JOH-84 last-mile: never recolor the shared home background (userData.v54bg) in place
        if (!coveBg) coveBg = new THREE.Color("#8fd4f6");
        if (PE.scene.background !== coveBg) PE.scene.background = coveBg;
        if (renderer.setClearColor) renderer.setClearColor("#8fd4f6");
        return prev(scene, camera);
      }
      if (savedShadow != null && renderer.shadowMap) {
        renderer.shadowMap.enabled = savedShadow;
        savedShadow = null;
      }
      if (renderer._v56shadowsOff) {
        hostShadows(true);
        renderer._v56shadowsOff = false;
      }
      return prev(scene, camera);
    };
    renderer._v56 = 1;
    renderer._v56frames = 0;
  }
  function actionVerb() {
    const touch = (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return touch ? "Tap" : "Press E";
  }
  function actionLabel() {
    if (lesson || card) return "";
    const act = actionVerb();
    if (mode === "home" && nearDock()) return gateOpen() ? act + " to enter Coral Cove" : act + " to unlock";
    if (mode !== "cove") return "";
    if (boating) return act + " to step onto the dock";
    if (!interior && PE.princess && Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - (HOUSE.z - 2.4)) < 6.5) return act + " to go inside";
    if (interior) return talk ? act + " to start the lesson" : act + " to talk";
    if (PE.princess && Math.hypot(PE.princess.position.x - POOLS.x, PE.princess.position.z - POOLS.z) < 6.5) return act + ". The pools are east of the dock.";
    if (PE.princess && Math.hypot(PE.princess.position.x, PE.princess.position.z + 6) < 3) return act + " to go home";
    return "";
  }
  function nextWaypoint() {
    const v = bag();
    const q = (v && v.quest) || {};
    if (!q.chart) return { label: "Map house", x: HOUSE.x, z: HOUSE.z - 2.4 };
    if (!q.measure) return { label: "Lookout", x: LOOK.x, z: LOOK.z };
    if (!q.tide) return { label: "Tide pools", x: POOLS.x, z: POOLS.z };
    if (!q.shell) return { label: "Shell garden", x: SHELLS.x, z: SHELLS.z };
    if (!q.compass) return { label: "Compass rose", x: 2.3, z: 1.5 };
    return { label: "Shell shrine", x: SHRINE.x, z: SHRINE.z };
  }
  function updateCompass() {
    const el = document.getElementById("v56-compass");
    if (!el) return;
    const mapEl = document.getElementById("v56-map");
    const blocked = !!(lesson || card || interior || (mapEl && mapEl.classList.contains("show")));
    if (mode !== "cove" || blocked || !PE.princess) {
      el.classList.remove("show");
      return;
    }
    const wp = nextWaypoint();
    const px = PE.princess.position.x;
    const pz = PE.princess.position.z;
    const dx = wp.x - px;
    const dz = wp.z - pz;
    const dist = Math.max(0, Math.round(Math.hypot(dx, dz)));
    const deg = Math.round((Math.atan2(dx, -dz) * 180) / Math.PI);
    const needle = document.getElementById("v56-compass-needle");
    if (needle) needle.setAttribute("transform", `rotate(${deg} 12 12)`);
    const txt = document.getElementById("v56-compass-txt");
    if (txt) txt.textContent = dist <= 3 ? `At ${wp.label}` : `${wp.label} · ${dist}m`;
    el.classList.add("show");
  }
  function hideCompass() {
    const el = document.getElementById("v56-compass");
    if (el) el.classList.remove("show");
  }
  function poll() {
    if (mode === "home" && nearDock() && !gateOpen()) {
      note(coins() < GATE_PRICE ? "Unlock Coral Cove: 40 coins. Not enough coins." : "Unlock Coral Cove: 40 coins");
    } else if (mode === "home") {
      const el = document.getElementById("v56-note");
      if (el && /Unlock Coral Cove/.test(el.textContent || "")) note("");
    }
    const hint = document.getElementById("act-hint");
    const label = actionLabel();
    if (hint && label && (mode === "cove" || nearDock())) hint.textContent = label;
    const exit = document.getElementById("castle-exit-btn");
    if (exit) {
      if (mode === "cove") {
        exit.classList.remove("show");
        exit.dataset.v56on = "";
      } else if (exit.dataset.v56on === "1") {
        exit.classList.remove("show");
        exit.dataset.v56on = "";
      }
    }
    const bar = document.getElementById("prompt");
    if (mode === "cove" && !interior && PE.princess) {
      const p = PE.princess.position;
      if (Math.hypot(p.x - SHELLS.x, p.z - SHELLS.z) < 4.5) collectPostcard("cc_shell");
      if (Math.hypot(p.x - POOLS.x, p.z - POOLS.z) < 6.5) collectPostcard("cc_tide");
      if (Math.hypot(p.x - 2.4, p.z + 0.2) < 2.0 && Math.hypot(p.x - 1.8, p.z - 0.2) > 0.35) collectPostcard("cc_compass");
    }
    if (mode === "cove" && bar && bar.dataset.play !== "1") bar.classList.add("hidden");
    updateCompass();
  }

  function hookGate() {
    const gate = PE.gate;
    if (!gate) return;
    if (typeof gate.collide === "function" && !gate._v56collide) {
      const prevCollide = gate.collide.bind(gate);
      gate.collide = function (pos, prevX, prevZ) {
        if (mode === "cove") return;
        return prevCollide(pos, prevX, prevZ);
      };
      gate._v56collide = 1;
    }
    if (typeof gate.liftAt === "function" && !gate._v56lift) {
      const prevLift = gate.liftAt.bind(gate);
      gate.liftAt = function (x, z) {
        if (mode === "cove") return 0;
        return prevLift(x, z);
      };
      gate._v56lift = 1;
    }
  }
  css();
  hookGate();
  hookRender();
  function coveInputBlocked(ev) {
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked) {
      return window.PEZoneKit.isInputBlocked({ ev, mode, selfZone: "cove" });
    }
    return false;
  }
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (coveInputBlocked(ev)) return;
    if (tryUse()) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);
  requestAnimationFrame(function loop() {
    if (!(PE.v63 && PE.v63.swan && ((PE.v63.swan.homeParked && PE.v63.swan.homeParked()) || (PE.v63.swan.active && PE.v63.swan.active())))) poll();
    requestAnimationFrame(loop);
  });
  const saved = bag();
  if (saved && saved.world === "cove") enter(false, true);

  PE.v56 = {
    world: () => mode,
    gate: dockPoint,
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    prompt: () => {
      const el = document.getElementById("v56-note");
      return el && el.style.display !== "none" ? el.textContent : "";
    },
    use: tryUse,
    enter: () => enter(false),
    sail: () => enter(true),
    leave: (fountain) => leave(!!fountain),
    bag: () => bag(),
    quest: () => (bag() && bag().quest) || {},
    shrine: () => !!(bag() && bag().shrine),
    inside: () => interior,
    boating: () => boating,
    openLesson: (which) => openLesson(which || "reading"),
    answer: (choice) => answerLesson(choice, false),
    key: () => (lesson ? (lesson.phase === "practice" ? lesson.practice.answer : lesson.shown.answer) : null),
    lesson: () => lesson,
    card: () => card,
    measure: () => openMeasure(),
    tide: () => openTide(),
    chart: () => openChart(),
    map: openMap,
    log: () => { css(); paintLog(); document.getElementById("v56-log").classList.add("show"); },
    look: (name) => {
      camLock = name;
      if (name === "lesson" || name === "math") setInterior(true);
      else if (interior) setInterior(false);
      frameCam();
      const raw = PE.renderer && PE.renderer._v54raw;
      if (raw) raw(PE.scene, PE.camera);
    },
    clearHold,
    release: () => { camLock = null; },
    dispose: () => {
      if (world) {
        const sky = world.userData && world.userData.sky;
        if (world.parent) world.parent.remove(world);
        if (sky && sky.parent) sky.parent.remove(sky);
        detachCachedMaps(world);
        detachCachedMaps(sky);
        disposeTree(world);
        if (sky) disposeTree(sky);
        disposeTrackedTextures();
        disposeCachedTextures();
        world = null;
      } else {
        disposeCachedTextures();
      }
      hideCompass();
      const note = document.getElementById("v56-note");
      if (note) note.style.display = "none";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("cove", false);
      camLock = null;
    },
    cull: () => CULL,
    spots: () => [{ id: "harbor", x: 0, z: 0 }, { id: "pools", x: POOLS.x, z: POOLS.z }, { id: "shells", x: SHELLS.x, z: SHELLS.z }, { id: "house", x: HOUSE.x, z: HOUSE.z }, { id: "look", x: LOOK.x, z: LOOK.z }],
    areas: () => ["Swan harbor", "Tide pools", "Shell garden", "Map house", "Lookout"]
  };
})();
