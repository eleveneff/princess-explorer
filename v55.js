/* Princess Explorer 5.5 — Frostmere, round 1.
   The frozen kingdom is its own scene. Home is detached while it is up. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;
  const GATE = { x: -46, z: -52 };
  const AREAS = [
    ["Aurora Gate", 0, -46],
    ["White Channel", 0, -36],
    ["Glint Basin", 0, 0],
    ["Weather Watch", 18, -8],
    ["Mirror Rink", -16, 8],
    ["Fox Run", 8, 22],
    ["Penguin Shore", -8, -28],
    ["Polar Hollow", -24, 16],
    ["Fox Copse", 28, 14],
    ["Aurora Ridge", 0, 40]
  ];
  const NEIGHBORS = ["Frostmere", "Coral Cove", "Sunmead", "Starhollow", "Bramblewood", "Glassharbor", "Moonorchard"];
  const QS = [
    {
      prompt: "Aurora's cloud turns gray. JetStream says a cloud looks gray when what happens?",
      choices: ["It thickens and blocks the sunlight", "It is made of gold dust", "The wind has stopped", "The river has frozen"],
      answer: 0,
      teach: "JetStream: as clouds thicken, sunlight passing through them is diminished or blocked, so the cloud looks gray. NOAA and the National Weather Service watch those clouds so people can prepare."
    },
    {
      prompt: "The windsock sticks straight out. What is the wind doing?",
      choices: ["Blowing hard enough to fill the sock", "Falling upward as snow", "Stopping the river", "Setting the sun"],
      answer: 0,
      teach: "Wind is air in motion. A windsock fills and points with the wind. Straight out means the wind is strong. The thermometer beside it tells the temperature."
    },
    {
      prompt: "Snow falls on the mountain, then melts, and the ground cannot hold any more water. JetStream calls the extra water what?",
      choices: ["Runoff that feeds rivers", "A snowflake tiara", "Moonlight", "Only wind"],
      answer: 0,
      teach: "JetStream's hydrologic cycle: precipitation can fall as snow. When the ground is saturated, the extra water is runoff. Rivers are a result of that runoff, so mountain snow can feed the river Amara rode."
    }
  ];

  const GATE_PRICE = 40;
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
    if (!s.v55.world) s.v55.world = "home";
    return s.v55;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v55 || typeof s.v55 !== "object") s.v55 = { world: "home", pos: null, boat: 0, passport: { frostmere: 0 } };
    if (!s.v55.passport) s.v55.passport = { frostmere: 0 };
    return s.v55;
  }
  function persist() { if (PE.save) PE.save(); }

  let world = null;
  let parked = null;
  let mode = "home";
  let interior = false;
  let lesson = null;
  let busy = false;
  let camLock = null;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit()) return true;
    if (o.isLight) return true;
    return false;
  }
  function blockCastle() {
    const c = PE.v3 && PE.v3.castle;
    if (!c || c._v55block || !c.enterCastle) return;
    const orig = c.enterCastle.bind(c);
    c.enterCastle = function () {
      if (mode === "frostmere") return;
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
  }
  function disposeTree(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (!m || !m.dispose) return;
        ["map", "alphaMap", "emissiveMap"].forEach((k) => { if (m[k] && m[k].dispose) m[k].dispose(); });
        m.dispose();
      });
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

  function buildFrost() {
    const root = new THREE.Group();
    root.name = "v55-world";
    const ground = new THREE.Mesh(new THREE.CircleGeometry(52, 40), mat("#eef6fb"));
    ground.rotation.x = -Math.PI / 2;
    const pos = ground.geometry.attributes.position;
    const color = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = -pos.getY(i);
      const h = Math.max(0, Math.sin(x * 0.09) * Math.cos(z * 0.08) * 3.4 + Math.sin((x + z) * 0.05) * 1.6);
      pos.setZ(i, h);
      const snow = 0.82 + 0.12 * Math.sin(x * 0.2 + z);
      color[i * 3] = snow;
      color[i * 3 + 1] = snow;
      color[i * 3 + 2] = Math.min(1, snow + 0.06);
    }
    pos.needsUpdate = true;
    ground.geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    ground.material.vertexColors = true;
    ground.geometry.computeVertexNormals();
    ground.name = "v55-ground";
    root.add(ground);

    const creek = ribbon([[0, -48], [0, -30], [2, -16], [0, -4], [-2, 8]], 2.2, 0.2, "#d5ecf6");
    creek.name = "v55-creek";
    root.add(creek);
    const ice = ribbon([[0, -48], [0, -30], [2, -16], [0, -4], [-2, 8]], 1.5, 0.28, "#8ec8e4");
    ice.name = "v55-ice";
    root.add(ice);

    const pines = [];
    [[-20, 18], [24, 16], [30, 12], [-28, 8], [12, 28], [-8, 24], [20, -20], [-18, -18]].forEach((g, gi) => {
      for (let k = 0; k < 5; k++) {
        const a = ((gi * 17 + k * 5) % 20) / 20 * Math.PI * 2;
        const rad = 1.4 + (k % 3);
        pines.push([g[0] + Math.cos(a) * rad, g[1] + Math.sin(a) * rad, 0.8 + (k % 3) * 0.35]);
      }
    });
    const dummy = new THREE.Object3D();
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 6), mat("#6d4a32"), pines.length);
    const leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.9, 2.1, 7), mat("#2f6a45"), pines.length);
    const cap = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 0.7, 6), mat("#f4fbff"), pines.length);
    pines.forEach((p, i) => {
      dummy.position.set(p[0], 0.6, p[1]);
      dummy.scale.set(1, p[2], 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 1.5 * p[2];
      dummy.scale.set(p[2], p[2], p[2]);
      dummy.updateMatrix();
      leaf.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 2.3 * p[2];
      dummy.scale.set(p[2], p[2] * 0.7, p[2]);
      dummy.updateMatrix();
      cap.setMatrixAt(i, dummy.matrix);
    });
    root.add(trunks, leaf, cap);

    AREAS.forEach(([name, x, z]) => {
      const sign = signBoard(name);
      sign.position.set(x, 1.6, z);
      root.add(sign);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(name === "Mirror Rink" ? 6 : 2.2, 16), mat(name === "Mirror Rink" ? "#d7f3ff" : "#f7fbff"));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.08, z);
      root.add(pad);
    });

    const gate = crystalArch();
    gate.position.set(0, 0, -46);
    gate.name = "v55-return-gate";
    root.add(gate);
    const dock = add(root, new THREE.CylinderGeometry(1.1, 1.1, 3.6, 10), "#d9c4a4", 2.4, 0.3, -38, 0.7, 0.12, 1);
    dock.name = "v55-dock";
    const parkedBoat = dockSwan();
    parkedBoat.position.set(0, 0.15, -38);
    parkedBoat.name = "v55-dock-swan";
    parkedBoat.visible = false;
    root.add(parkedBoat);

    const knoll = add(root, new THREE.SphereGeometry(1, 12, 8), "#e7f2ea", 18, 0.4, -8, 4.5, 0.7, 4.5);
    knoll.name = "v55-knoll";
    const cabin = buildCabin();
    cabin.position.set(18, 1.1, -8);
    root.add(cabin);

    const sky = skyDome("#1d5ec4", "#9fd4ff");
    sky.name = "v55-sky";
    PE.scene.add(sky);
    root.userData.sky = sky;
    root.traverse((o) => { if (o.raycast) o.raycast = function () {}; });
    return root;
  }

  function ribbon(pts, half, y, color) {
    const pos = [];
    const idx = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      pos.push(pts[i][0] - dz * half, y, pts[i][1] + dx * half);
      pos.push(pts[i][0] + dz * half, y, pts[i][1] - dx * half);
      if (i) {
        const n = i * 2;
        idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, mat(color));
  }
  function signBoard(text) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#f4efe4";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#8d6a42";
    g.lineWidth = 8;
    g.strokeRect(6, 6, 244, 116);
    g.fillStyle = "#3a2a22";
    g.font = "700 36px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    g.fillText(text, 128, 74);
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    mesh.userData.tex = tex;
    return mesh;
  }
  function crystalArch() {
    const g = new THREE.Group();
    const ice = mat("#d7f6ff");
    const left = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6), ice);
    left.position.set(-1.6, 1.6, 0);
    const right = left.clone();
    right.position.x = 1.6;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.16, 8, 18, Math.PI), ice);
    crown.position.y = 3.1;
    crown.rotation.z = Math.PI;
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: "#7d5cff" }));
    swirl.position.y = 2.2;
    swirl.name = "v55-swirl";
    const curtainMat = new THREE.MeshBasicMaterial({ color: "#7dffb0", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), curtainMat);
    curtain.position.set(0, 1.8, 0.05);
    const curtain2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.4), new THREE.MeshBasicMaterial({ color: "#d7a0ff", transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
    curtain2.position.set(0.45, 2.0, -0.05);
    g.add(left, right, crown, swirl, curtain, curtain2);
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
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath();
    g.ellipse(10, 16, 6, 3, 0, 0, 7);
    g.ellipse(20, 22, 5, 2.5, 0, 0, 7);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    mesh.frustumCulled = false;
    mesh.userData.tex = tex;
    return mesh;
  }
  function buildCabin() {
    const g = new THREE.Group();
    g.name = "v55-cabin";
    const shell = new THREE.Group();
    shell.name = "v55-cabin-out";
    add(shell, new THREE.BoxGeometry(4.2, 2.4, 3.4), "#f7f4ef", 0, 1.2, 0);
    const roof = add(shell, new THREE.ConeGeometry(3.2, 1.4, 4), "#d7e7f2", 0, 2.9, 0);
    roof.rotation.y = Math.PI / 4;
    add(shell, new THREE.BoxGeometry(0.9, 1.5, 0.12), "#9fd4f2", 0, 0.8, 1.72);
    const sock = add(shell, new THREE.ConeGeometry(0.18, 0.7, 6), "#ff8fb8", 2.2, 2.4, 0);
    sock.rotation.z = -1.1;
    sock.name = "v55-windsock";
    add(shell, new THREE.BoxGeometry(0.08, 1.6, 0.08), "#c4b49a", 2.2, 1.4, 0);
    g.add(shell);
    const inside = new THREE.Group();
    inside.name = "v55-cabin-in";
    inside.visible = false;
    add(inside, new THREE.BoxGeometry(4, 0.1, 3.2), "#e7d7c4", 0, 0.05, 0);
    add(inside, new THREE.BoxGeometry(4, 2.2, 0.1), "#f4efe6", 0, 1.2, -1.5);
    add(inside, new THREE.BoxGeometry(0.1, 2.2, 3.2), "#f7f1e8", -1.95, 1.2, 0);
    add(inside, new THREE.BoxGeometry(0.1, 2.2, 3.2), "#f4efe6", 1.95, 1.2, 0);
    const thermo = add(inside, new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), "#e23b3b", -1.2, 1.4, -1.4);
    thermo.name = "v55-thermometer";
    add(inside, new THREE.BoxGeometry(0.5, 0.5, 0.08), "#f7fbff", 0.8, 1.6, -1.42);
    const aurora = buildAurora();
    aurora.position.set(0.2, 0, 0.2);
    inside.add(aurora);
    const plaque = signBoard("Amara rides the river");
    plaque.position.set(0, 1.7, -1.4);
    inside.add(plaque);
    g.add(inside);
    return g;
  }
  function dockSwan() {
    const g = new THREE.Group();
    const white = new THREE.MeshBasicMaterial({ color: "#fffefb" });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), white);
    hull.scale.set(1.4, 0.45, 1.9);
    hull.position.set(0, 0.55, 0);
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), white);
    wing.scale.set(0.35, 1.1, 1.1);
    wing.position.set(-0.95, 1.05, 0);
    const wingR = wing.clone();
    wingR.position.x = 0.95;
    const neck = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), white);
    neck.position.set(0, 1.5, 1.15);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), white);
    head.position.set(0, 1.9, 1.35);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 6), new THREE.MeshBasicMaterial({ color: "#f08a2a" }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.86, 1.58);
    g.add(hull, wing, wingR, neck, head, beak);
    return g;
  }
  function buildAurora() {
    const g = new THREE.Group();
    g.name = "v55-aurora";
    const gown = add(g, new THREE.ConeGeometry(0.48, 1.2, 12), "#9fd4f2", 0, 0.72, 0);
    gown.name = "v55-gown";
    add(g, new THREE.TorusGeometry(0.36, 0.07, 8, 14), "#f7fbff", 0, 0.22, 0);
    add(g, new THREE.TorusGeometry(0.22, 0.05, 8, 12), "#f7fbff", 0, 1.22, 0);
    add(g, new THREE.SphereGeometry(0.26, 12, 10), "#f7fbff", 0, 1.52, -0.04);
    add(g, new THREE.SphereGeometry(0.22, 12, 10), "#f3d2c4", 0, 1.48, 0.05);
    const hair = add(g, new THREE.CylinderGeometry(0.07, 0.09, 0.85, 8), "#f4f7fb", 0.16, 1.02, -0.02);
    hair.name = "v55-braid";
    add(g, new THREE.TorusGeometry(0.18, 0.035, 6, 12), "#e7f6ff", 0, 1.72, 0);
    add(g, new THREE.SphereGeometry(0.08, 8, 6), "#f7fbff", -0.32, 0.9, 0.12);
    add(g, new THREE.SphereGeometry(0.08, 8, 6), "#f7fbff", 0.32, 0.9, 0.12);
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
  function refreshGateNote() {
    if (mode !== "home" || !nearHomeGate() || gateOpen()) {
      const el = document.getElementById("v55-note");
      if (el && /Unlock Frostmere/.test(el.textContent || "")) gateNote("");
      return;
    }
    gateNote(coins() < GATE_PRICE ? "Unlock Frostmere: 40 coins. Not enough coins." : "Unlock Frostmere: 40 coins");
  }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      gateNote("Unlock Frostmere: 40 coins. Not enough coins.");
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    const v = ensure();
    v.gate = 1;
    persist();
    gateNote("");
    return true;
  }
  function enter(byBoat, restore) {
    if (mode === "frostmere" || busy) return false;
    if (!restore && !payGate()) return false;
    busy = true;
    fade(true, () => {
      if (PE.v54.riding && PE.v54.riding()) PE.v54.stop();
      releaseCastle();
      parkHome();
      world = buildFrost();
      PE.scene.add(world);
      PE.scene.fog = new THREE.Fog("#d7ecff", 38, 86);
      PE.scene.background = new THREE.Color("#5aa6ea");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
      mode = "frostmere";
      interior = false;
      const v = ensure();
      v.world = "frostmere";
      v.boat = byBoat ? 1 : 0;
      v.pos = byBoat ? { x: 0, y: 0.6, z: -38 } : { x: 0, y: 0, z: -40 };
      const p = PE.princess;
      if (p) {
        p.position.set(v.pos.x, v.pos.y, v.pos.z);
        p.rotation.y = 0;
      }
      const dog = biscuit();
      if (dog) dog.position.set(v.pos.x + 0.8, 0, v.pos.z + 0.4);
      if (byBoat && PE.princess) {
        PE.princess.position.set(0, 0.62, -38);
        const boat = world && world.getObjectByName("v55-dock-swan");
        if (boat) boat.visible = true;
      }
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(byBoat) {
    if (mode !== "frostmere" || busy) return;
    busy = true;
    fade(true, () => {
      if (PE.v54.riding && PE.v54.riding()) PE.v54.stop();
      interior = false;
      if (world) {
        const sky = world.userData.sky;
        disposeTree(world);
        disposeTree(sky);
        world = null;
      }
      restoreHome();
      mode = "home";
      const v = ensure();
      v.world = "home";
      v.boat = 0;
      v.pos = { x: GATE.x + 3, y: 0, z: GATE.z + 4 };
      if (PE.princess) PE.princess.position.set(v.pos.x, 0, v.pos.z);
      const dog = biscuit();
      if (dog) dog.position.set(v.pos.x + 0.8, 0, v.pos.z + 0.6);
      if (byBoat && PE.v54.start) PE.v54.start(0.08);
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
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .45s ease;background:radial-gradient(circle at 50% 40%, rgba(180,255,220,.2), rgba(40,80,160,.82) 55%, #071428 100%)";
      document.body.appendChild(el);
    }
    el.style.opacity = on ? "1" : "0";
    setTimeout(done, on ? 480 : 460);
  }

  function nearHomeGate() {
    if (!PE.princess || mode !== "home") return false;
    return Math.hypot(PE.princess.position.x - GATE.x, PE.princess.position.z - GATE.z) < 5.2;
  }
  function nearReturn() {
    if (!PE.princess || mode !== "frostmere" || interior) return false;
    return Math.hypot(PE.princess.position.x, PE.princess.position.z + 46) < 4.2;
  }
  function tryUse() {
    if (busy || lesson) return false;
    if (mode === "home" && nearHomeGate()) {
      const riding = PE.v54.riding && PE.v54.riding();
      if (riding && !(PE.v54.bag && PE.v54.bag().frost)) return false;
      return enter(!!riding);
    }
    if (mode === "frostmere" && nearReturn()) {
      leave(!!(PE.v54.riding && PE.v54.riding()));
      return true;
    }
    if (mode === "frostmere" && !interior && PE.princess) {
      const d = Math.hypot(PE.princess.position.x - 18, PE.princess.position.z + 8);
      if (d < 3.2) { setInterior(true); return true; }
    }
    if (mode === "frostmere" && interior && PE.princess && PE.princess.position.z > 0.8) {
      setInterior(false);
      return true;
    }
    return false;
  }
  function setInterior(on) {
    interior = on;
    if (!world) return;
    const cabin = world.getObjectByName("v55-cabin");
    if (!cabin) return;
    const out = cabin.getObjectByName("v55-cabin-out");
    const inn = cabin.getObjectByName("v55-cabin-in");
    if (out) out.visible = !on;
    if (inn) inn.visible = on;
    if (PE.princess) {
      if (on) PE.princess.position.set(18.2, 1.1, -7.2);
      else PE.princess.position.set(18, 1.1, -5.2);
    }
  }

  function poll() {
    if (mode === "frostmere") releaseCastle();
    if (busy) return;
    if (mode === "home" && PE.v54.riding && PE.v54.riding()) {
      const pose = PE.v54.pose();
      const open = PE.v54.bag && PE.v54.bag().frost;
      if (pose && open && Math.hypot(pose.x - GATE.x, pose.z - GATE.z) < 6) enter(true);
    }
    if (mode === "frostmere" && PE.princess) {
      const p = PE.princess.position;
      const r = Math.hypot(p.x, p.z);
      if (!interior && r > 50) {
        p.x *= 50 / r;
        p.z *= 50 / r;
      }
      const v = bag();
      if (v && v.world === "frostmere") v.pos = { x: p.x, y: p.y, z: p.z };
    }
    refreshGateNote();
    const btn = document.getElementById("v55-e");
    if (btn) {
      const show = nearHomeGate() || nearReturn() || (mode === "frostmere" && !interior && PE.princess && Math.hypot(PE.princess.position.x - 18, PE.princess.position.z + 8) < 3.2);
      btn.style.display = show ? "block" : "none";
    }
  }

  function frameCam() {
    if (mode !== "frostmere" || !PE.camera) return;
    releaseCastle();
    if (PE.scene.background && PE.scene.background.set) PE.scene.background.set("#5aa6ea");
    if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
    if (camLock === "ground") {
      PE.camera.position.set(-10, 2.3, -8);
      PE.camera.lookAt(-18, 1.5, -22);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "aerial" || camLock === "map") {
      PE.camera.position.set(0, 48, 30);
      PE.camera.lookAt(0, 0, 0);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (camLock === "cabin") {
      if (PE.princess) PE.princess.position.set(16.6, 1.1, -7.2);
      PE.camera.position.set(20.2, 2.9, -4.6);
      PE.camera.lookAt(17.8, 2.15, -7.6);
      if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
      return;
    }
    if (!PE.princess) return;
    const p = PE.princess.position;
    const yaw = PE.princess.rotation.y || 0;
    const back = interior ? 3.2 : 6.2;
    const lift = interior ? 1.8 : 3.3;
    PE.camera.position.set(p.x - Math.sin(yaw) * back, p.y + lift, p.z - Math.cos(yaw) * back);
    PE.camera.lookAt(p.x, p.y + 1.1, p.z);
    if (world && world.userData.sky) world.userData.sky.position.copy(PE.camera.position);
  }

  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v55) return;
    const prev = renderer.render.bind(renderer);
    const raw = renderer._v54raw || prev;
    renderer.render = function (scene, camera) {
      if (mode === "frostmere") {
        frameCam();
        if (PE.scene.fog && PE.scene.fog.color) {
          PE.scene.fog.color.set("#d7ecff");
          const high = camLock === "aerial" || camLock === "map" || PE.camera.position.y > 18;
          PE.scene.fog.near = high ? 70 : 38;
          PE.scene.fog.far = high ? 150 : 86;
        }
        return raw(scene, camera);
      }
      return prev(scene, camera);
    };
    renderer._v55 = 1;
  }

  function openLesson() {
    if (lesson || mode !== "frostmere" || !interior) return { ok: false };
    lesson = { i: 0, misses: 0, first: [1, 1, 1], phase: "ask" };
    showLesson();
    return { ok: true, total: 3 };
  }
  function showLesson() {
    const el = document.getElementById("v55-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    const q = QS[lesson.i];
    if (lesson.phase === "teach") {
      el.innerHTML = `<header><h2>Let's learn it</h2><button id="v55-next" type="button">Next</button></header><p>${q.teach}</p><p>Practice next. It pays 0 coins.</p>`;
    } else if (lesson.phase === "practice") {
      el.innerHTML = `<header><h2>Try one like it</h2></header><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("");
    } else {
      el.innerHTML = `<header><h2>Weather Watch</h2><span>${lesson.i + 1} of 3</span></header><p>Princess Aurora Snow reads the sky. Amara rode the river this snow becomes.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-q="${i}" type="button">${c}</button>`).join("");
    }
  }
  function answerLesson(choice, practice) {
    if (!lesson) return { ok: false };
    const q = QS[lesson.i];
    const right = choice === q.answer;
    if (practice) {
      lesson.phase = "ask";
      showLesson();
      return { ok: true, practice: true, pay: 0, right, score: coins() };
    }
    if (!right) {
      lesson.misses += 1;
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      showLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const pay = lesson.first[lesson.i] ? 8 : 4;
    PE.state().score = coins() + pay;
    lesson.i += 1;
    if (lesson.i >= 3) return finishLesson(pay);
    lesson.phase = "ask";
    showLesson();
    persist();
    return { ok: true, right: true, pay, score: coins() };
  }
  function finishLesson(lastPay) {
    let bonus = 0;
    if (lesson.first.every((n) => n === 1)) bonus = 4;
    if (bonus) PE.state().score = coins() + bonus;
    const v = ensure();
    v.passport.frostmere = 1;
    persist();
    const score = coins();
    lesson = null;
    const el = document.getElementById("v55-lesson");
    if (el) el.classList.remove("show");
    return { ok: true, done: true, pay: lastPay, bonus, stamp: 1, score };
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
      "#v55-map nav button,#v55-map .sky,#v55-lesson button{border:3px solid #8d5a34;background:#fff8ec;border-radius:12px;padding:6px 10px;font-weight:700}",
      "#v55-map .body{flex:1;overflow:auto;background:rgba(255,255,255,.35);border-radius:12px;padding:8px}",
      "#v55-map .pin{display:inline-block;margin:4px;padding:4px 8px;border-radius:10px;background:#fff}",
      "#v55-map .area{display:block;width:100%;text-align:left;margin:4px 0}",
      "#v55-map .area.on{background:#d7f6ff}",
      "#v55-lesson{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);width:min(560px,94vw);background:#fff;border:5px solid #7eb6f2;border-radius:16px;padding:12px;z-index:45;display:none}",
      "#v55-lesson.show{display:block}",
      "#v55-e{position:fixed;right:16px;bottom:90px;z-index:18;display:none;width:64px;height:64px;border-radius:50%;border:4px solid #7eb6f2;background:#fff;font-weight:800;font-size:22px}"
    ].join("");
    document.head.appendChild(s);
    const map = document.createElement("div");
    map.id = "v55-map";
    map.innerHTML = `<div class="sheet"><header><h2>Kingdom map</h2><button id="v55-map-x" type="button">Close</button></header><nav><button data-tab="home" type="button">Home</button><button data-tab="frost" type="button">Frostmere</button><button data-tab="kings" type="button">Kingdoms</button></nav><div class="body" id="v55-map-body"></div><button class="sky" id="v55-sky" type="button">Look from the sky</button></div>`;
    document.body.appendChild(map);
    const lessonEl = document.createElement("div");
    lessonEl.id = "v55-lesson";
    document.body.appendChild(lessonEl);
    const e = document.createElement("button");
    e.id = "v55-e";
    e.type = "button";
    e.textContent = "E";
    document.body.appendChild(e);
    e.addEventListener("click", () => tryUse());
    map.addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.id === "v55-map-x") { map.classList.remove("show"); return; }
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
    if (zoom) zoom.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openMap("home"); }, true);
  }
  let mapTab = "home";
  function openMap(tab) {
    css();
    mapTab = tab || (mode === "frostmere" ? "frost" : "home");
    document.getElementById("v55-map").classList.add("show");
    drawMap(mapTab);
  }
  function drawMap(tab) {
    mapTab = tab;
    const body = document.getElementById("v55-map-body");
    if (!body) return;
    const v = bag();
    const stamp = v && v.passport && v.passport.frostmere ? "Snowflake stamp" : "No stamp yet";
    const pins = `<div class="pin">Crown: you</div><div class="pin">Sir Biscuit</div><div class="pin">Aurora Gate</div><div class="pin">${stamp}</div>`;
    if (tab === "kings") {
      body.innerHTML = pins + NEIGHBORS.map((name) => `<button class="area" type="button">${name}${name === "Frostmere" ? (v && v.passport.frostmere ? " — stamped" : " — open") : " — coming soon"}</button>`).join("");
      return;
    }
    const list = tab === "frost" ? AREAS : [["Castle", 0, 0], ["Aurora Gate", GATE.x, GATE.z], ["Swan dock", 0, 11], ["Frost Lock", -23, -29], ["Cove Lock", 8, 46]];
    body.innerHTML = pins + `<p>${tab === "frost" ? "Frostmere" : "Home lawn"}. Tap a place to mark it.</p>` + list.map(([n]) => `<button class="area" data-area="${n}" type="button">${n}</button>`).join("");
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
    if (PE.scene.getObjectByName("v55-home-gate")) return;
    const gate = crystalArch();
    gate.name = "v55-home-gate";
    gate.position.set(GATE.x, 0, GATE.z);
    const host = PE.scene.getObjectByName("v54-world") || PE.scene;
    host.add(gate);
  }

  css();
  homeGateMesh();
  hookRender();
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (tryUse()) ev.stopPropagation();
  }, true);
  requestAnimationFrame(function loop() { poll(); requestAnimationFrame(loop); });

  const saved = bag();
  if (saved && saved.world === "frostmere") enter(!!saved.boat, true);

  PE.v55 = {
    world: () => mode,
    gate: () => Object.assign({}, GATE),
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    prompt: () => {
      refreshGateNote();
      const el = document.getElementById("v55-note");
      return el && el.style.display !== "none" ? el.textContent : "";
    },
    areas: () => AREAS.map((a) => a[0]),
    neighbors: () => NEIGHBORS.slice(),
    bag: () => bag(),
    enter: () => enter(false),
    leave: () => leave(false),
    atGate: nearHomeGate,
    atReturn: nearReturn,
    use: tryUse,
    cabin: (on) => setInterior(!!on),
    inside: () => interior,
    lesson: () => lesson,
    openLesson,
    answer: (choice) => answerLesson(choice, false),
    fact: () => "JetStream: a cloud turns gray when it thickens and blocks sunlight, and runoff from rain or melting snow feeds rivers.",
    map: openMap,
    sky: skyLook,
    look: (name) => {
      camLock = name;
      if (name === "cabin") setInterior(true);
      else if (name === "ground" || name === "aerial" || name === "map") setInterior(false);
      frameCam();
      if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
    },
    release: () => { camLock = null; if (PE.v54.release) PE.v54.release(); },
    parked: () => !!parked,
    frostLoaded: () => !!world,
    homeLoaded: () => !parked
  };
})();
