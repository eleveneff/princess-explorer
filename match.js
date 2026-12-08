/* Shared match pieces for tennis, fencing, and jiu jitsu.
   Tennis scoring stays in tennis.js. This module is the bar, the roster
   turn, the recap, the camera, and the input-close restore. */
(function () {
  const LOOKS = [
    { id: "lila", name: "Lila", kind: "princess", line: "Cheers every rally", dress: "#5ec8ff", trim: "#fff4a8", band: "#ff5fa2", skin: "#ffdcc6", gi: "#ff4d88", belt: "#fffdf8" },
    { id: "pip", name: "Pip", kind: "bunny", line: "Hops to every ball", dress: "#ff8eb4", trim: "#ffffff", band: "#7ec8ff", fur: "#f7f4ef", inner: "#f3a0b8", gi: "#ff8a3d", belt: "#fff4c8" },
    { id: "fern", name: "Fern", kind: "fox", line: "Loves a cross-court", dress: "#7dce6a", trim: "#ffe08a", band: "#ff8a3d", fur: "#e07a32", inner: "#fff6ea", gi: "#3ecf8e", belt: "#fffdf8" }
  ];

  function clip(text) {
    const s = String(text || "");
    return s.length <= 30 ? s : s.slice(0, 30);
  }
  function rotate(bag, key) {
    const prev = bag && bag[key];
    const idx = typeof prev === "number" ? (prev + 1) % LOOKS.length : 0;
    if (bag) bag[key] = idx;
    return idx;
  }
  function sportLooks(sport) {
    return LOOKS.map((look) => Object.assign({}, look, sport ? { sport: sport } : {}));
  }
  function ensureBar(id, accent) {
    let el = document.getElementById(id);
    if (el) return el;
    el = document.createElement("div");
    el.id = id;
    el.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:62;display:none;align-items:center;gap:18px;min-width:280px;padding:8px 18px;background:#fffaf2;border:4px solid " + (accent || "#2f6b45") + ";border-radius:18px;font:800 20px Trebuchet MS,sans-serif;color:#234028;box-shadow:0 4px 0 rgba(0,0,0,.12)";
    document.body.appendChild(el);
    return el;
  }
  function showBar(id, accent, on) {
    const el = ensureBar(id, accent);
    el.style.display = on ? "flex" : "none";
    return el;
  }
  function paintTennis(m) {
    const el = ensureBar("v-tennis-bar", "#2f6b45");
    const hud = document.getElementById("a35-hud");
    const on = hud && !hud.classList.contains("hidden") && m && !m.over;
    el.style.display = on ? "flex" : "none";
    if (!m) return el;
    const points = ["Love", "15", "30", "40"];
    const you = m.adv === "you" ? "Ad" : points[Math.min(3, m.you)];
    const opp = m.adv === "opp" ? "Ad" : points[Math.min(3, m.opp)];
    const mid = m.you >= 3 && m.opp >= 3 && !m.adv ? "Deuce" : "Games " + m.youG + "–" + m.oppG;
    el.innerHTML = "<span>You: " + you + "</span><span style=\"color:#2f6b45\">" + mid + "</span><span>" + (m.name || "Opp") + ": " + opp + "</span>";
    return el;
  }
  function paintLine(id, accent, left, mid, right, on) {
    ["v-tennis-bar", "v-fence-bar", "v-jiu-bar"].forEach((other) => {
      if (other === id) return;
      const node = document.getElementById(other);
      if (node) node.style.display = "none";
    });
    const el = showBar(id, accent, on);
    el.innerHTML = "<span>" + left + "</span><span style=\"color:" + accent + "\">" + mid + "</span><span>" + right + "</span>";
    return el;
  }
  function tennisRecap(m) {
    const rows = (m.log || []).slice(-6).map((row) => "<li>" + clip(row.cause) + "</li>").join("");
    const title = m.winner === "you" ? "You won the match" : m.name + " took the match";
    return "<div id=\"v-tennis-recap\" style=\"margin-top:8px;text-align:left\"><p style=\"font-weight:800\">" + title + " " + m.youG + "–" + m.oppG + "</p><ul style=\"margin:6px 0 0 18px\">" + rows + "</ul></div>";
  }
  function recap(id, title, rows) {
    const items = (rows || []).slice(-6).map((row) => "<li>" + clip(row) + "</li>").join("");
    return "<div id=\"" + id + "\" style=\"margin-top:8px;text-align:left\"><p style=\"font-weight:800\">" + title + "</p><ul style=\"margin:6px 0 0 18px\">" + items + "</ul></div>";
  }
  function holdLet(state, dt) {
    if (!(state.letT > 0)) return false;
    state.letT -= dt;
    return true;
  }
  function holdWait(state, dt, over) {
    if (state.fl) return "live";
    state.wait = (state.wait == null ? 1 : state.wait) - dt;
    if (state.wait <= 0 && !over) return "serve";
    return "wait";
  }
  function tennisCam(state, shell) {
    const ball = state.ball && state.ball.position;
    const player = shell && shell.P;
    const x = player ? player.x * 0.55 : (ball ? ball.x * 0.3 : 0);
    const z = player ? player.z + 3.4 : 11.5;
    const lookX = ball ? ball.x * 0.45 : 0;
    const lookZ = ball ? ball.z : 0;
    return [x, 3.5, z, lookX, 1.2, lookZ];
  }
  function followCam(player, focus, y, back) {
    const x = player ? player.x * 0.45 : 0;
    const z = player ? player.z + back : back;
    const lookX = focus ? focus.x * 0.35 : 0;
    const lookZ = focus ? focus.z : 0;
    return [x, y, z, lookX, 1.2, lookZ];
  }
  function hushWorld(arena, hide) {
    const PE = window.PrincessExplorer;
    const scene = PE && PE.scene;
    if (!scene) return;
    const keep = new Set();
    let node = arena;
    while (node) { keep.add(node); node = node.parent; }
    if (PE.princess) keep.add(PE.princess);
    scene.children.forEach((child) => {
      if (keep.has(child) || child.isLight) return;
      if (hide) {
        if (child.userData._matchWas == null) child.userData._matchWas = child.visible;
        child.visible = false;
      } else if (child.userData._matchWas != null) {
        child.visible = child.userData._matchWas;
        child.userData._matchWas = null;
      }
    });
  }
  function hideScenery(arena) {
    arena.children.slice().forEach((child) => {
      if (child.isLight) return;
      child.visible = false;
    });
  }
  function fillRoster(THREE, arena, looks, z) {
    const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
    const roster = (looks || LOOKS).map((look) => {
      const mesh = chars.character(look);
      mesh.visible = false;
      mesh.position.set(0, 0, z || -3);
      arena.add(mesh);
      mesh.userData.look = look;
      return mesh;
    });
    arena.userData.roster = roster;
    return roster;
  }
  function showActor(state, roster, idx, spot) {
    const actor = roster && roster[idx];
    state.actor = actor || state.bunny;
    if (roster) roster.forEach((mesh, i) => { mesh.visible = i === idx; });
    if (state.actor) {
      state.actor.visible = true;
      state.actor.position.set(spot[0], spot[1], spot[2]);
      state.actor.rotation.set(0, spot[3] || 0, 0);
    }
    return state.actor;
  }
  function setMask(root, up) {
    if (!root) return;
    const mask = root.getObjectByName("chars-mask");
    if (!mask) return;
    mask.rotation.x = up ? -0.7 : 0;
    mask.position.set(0, up ? 0.08 : 0.12, up ? 0.04 : 0.1);
  }
  function watchClose() {
    const sports = window.PESports;
    if (!sports || sports._matchClose) return;
    const close = sports.close;
    sports.close = function () {
      const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
      if (chars) chars.restorePrincess();
      hushWorld(null, false);
      muteDecals(false);
      const meter = document.getElementById("v-jiu-meter");
      if (meter) meter.style.display = "none";
      return close.apply(this, arguments);
    };
    sports._matchClose = 1;
  }
  function attachRecap(id, html) {
    setTimeout(function () {
      const card = document.getElementById("a35-card");
      if (!card || document.getElementById(id)) return;
      card.insertAdjacentHTML("beforeend", html);
    }, 30);
  }
  function muteDecals(hide) {
    const PE = window.PrincessExplorer;
    if (!PE || !PE.scene) return;
    PE.scene.traverse((o) => {
      if (!o.name) return;
      if (o.name === "pe-contact" || o.name === "v-blob-shadow") o.visible = !hide;
    });
  }
  function contact(THREE, parent, radius) {
    if (!parent || parent.getObjectByName("v-match-contact")) return;
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius || 0.42, 18),
      new THREE.MeshBasicMaterial({ color: "#2a241c", transparent: true, opacity: 0.4, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.23;
    mesh.name = "v-match-contact";
    parent.add(mesh);
  }
  function mergeParts(THREE, parts) {
    let count = 0;
    parts.forEach((geo) => { count += geo.attributes.position.count; });
    const pos = new Float32Array(count * 3);
    const nrm = new Float32Array(count * 3);
    let offset = 0;
    parts.forEach((geo) => {
      pos.set(geo.attributes.position.array, offset);
      nrm.set(geo.attributes.normal.array, offset);
      offset += geo.attributes.position.array.length;
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    return merged;
  }
  function boxPart(THREE, w, h, d, x, y, z) {
    const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    geo.translate(x, y, z);
    return geo;
  }
  function bearMesh(THREE) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const parts = [];
    function push(geo, x, y, z, sx, sy, sz) {
      const g = geo.toNonIndexed();
      m.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      parts.push(g);
    }
    push(new THREE.SphereGeometry(0.24, 16, 12), 0, 0.34, 0, 1.05, 1.1, 0.9);
    push(new THREE.SphereGeometry(0.15, 16, 12), 0, 0.68, 0.02, 1, 0.95, 0.92);
    push(new THREE.SphereGeometry(0.065, 12, 10), -0.09, 0.84, 0, 0.65, 0.8, 0.45);
    push(new THREE.SphereGeometry(0.065, 12, 10), 0.09, 0.84, 0, 0.65, 0.8, 0.45);
    push(new THREE.SphereGeometry(0.055, 12, 8), 0, 0.62, 0.13, 1.05, 0.7, 0.75);
    push(new THREE.SphereGeometry(0.07, 12, 8), -0.22, 0.42, 0.06, 0.55, 1.15, 0.55);
    push(new THREE.SphereGeometry(0.07, 12, 8), 0.18, 0.92, 0.08, 0.5, 1.25, 0.5);
    push(new THREE.SphereGeometry(0.07, 12, 8), -0.08, 0.08, 0.02, 0.7, 0.55, 0.7);
    push(new THREE.SphereGeometry(0.07, 12, 8), 0.08, 0.08, 0.02, 0.7, 0.55, 0.7);
    return mergeParts(THREE, parts);
  }
  function pennantGeo(THREE) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.28, 0.07);
    shape.lineTo(0, 0.14);
    const flag = new THREE.ShapeGeometry(shape);
    flag.translate(0, 0.16, 0);
    const stick = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8);
    stick.translate(0, 0.08, 0);
    return mergeParts(THREE, [flag.toNonIndexed(), stick.toNonIndexed()]);
  }
  function placeBears(THREE, parent, mode) {
    const court = mode !== "bench";
    const count = court ? 10 : 8;
    const crowd = new THREE.InstancedMesh(bearMesh(THREE), new THREE.MeshLambertMaterial({ color: "#ffffff" }), count);
    const dummy = new THREE.Object3D();
    const colors = ["#f4e6d4", "#e4cbb4", "#d2b396", "#c4a384", "#efe2d2"];
    const seats = [];
    const mat = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const side = court ? (i < 5 ? -1 : 1) : (i < 4 ? -1 : 1);
      const k = court ? i % 5 : i % 4;
      const seat = court
        ? { x: side * 7.05, y: 0, z: -5.4 + k * 2.5, yaw: side > 0 ? -1.15 : 1.15, roll: k % 2 ? -0.08 : 0.05, scale: 1.55 + (k % 3) * 0.08 }
        : { x: side * 4.55, y: 0.48, z: -2.1 + k * 1.45, yaw: side > 0 ? -1.35 : 1.35, roll: 0, scale: 1.35 };
      seats.push(seat);
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.rotation.set(seat.roll, seat.yaw, 0);
      dummy.scale.setScalar(seat.scale);
      dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix);
      crowd.setColorAt(i, new THREE.Color(colors[k % colors.length]));
    }
    crowd.instanceMatrix.needsUpdate = true;
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
    crowd.frustumCulled = false;
    crowd.name = court ? "v-tennis-crowd" : "v-match-crowd";
    const which = court ? [0, 2, 4, 7, 9] : [0, 2, 5, 7];
    const pennants = new THREE.InstancedMesh(pennantGeo(THREE), new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), which.length);
    const flagColors = ["#ff5fa2", "#ffd84a", "#4fc3ff", "#ff8a3d", "#7dce6a"];
    const hand = court ? new THREE.Vector3(0.2, 1.08, 0.1) : new THREE.Vector3(0.28, 1.22, 0.16);
    which.forEach((bear, n) => {
      crowd.getMatrixAt(bear, mat);
      dummy.position.copy(hand).applyMatrix4(mat);
      dummy.rotation.set(0, seats[bear].yaw, 0);
      dummy.scale.setScalar(court ? 1.2 : 1.45);
      dummy.updateMatrix();
      pennants.setMatrixAt(n, dummy.matrix);
      pennants.setColorAt(n, new THREE.Color(flagColors[n]));
    });
    pennants.instanceMatrix.needsUpdate = true;
    if (pennants.instanceColor) pennants.instanceColor.needsUpdate = true;
    pennants.frustumCulled = false;
    pennants.name = court ? "v-tennis-pennants" : "v-match-pennants";
    parent.add(crowd, pennants);
    return crowd;
  }
  function hangPennants(THREE, arena) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42);
    shape.lineTo(-0.22, -0.28);
    shape.lineTo(0.22, -0.28);
    const geo = new THREE.ShapeGeometry(shape);
    const flags = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), 6);
    const dummy = new THREE.Object3D();
    const colors = ["#e24b6a", "#3d7fd6", "#f0c14a", "#7dce6a", "#ff8a3d", "#b388ff"];
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      dummy.position.set(side * 12.4, 3.25, -3.6 + (i % 3) * 2.4);
      dummy.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      dummy.rotation.z = side * 0.08;
      dummy.updateMatrix();
      flags.setMatrixAt(i, dummy.matrix);
      flags.setColorAt(i, new THREE.Color(colors[i]));
    }
    flags.instanceMatrix.needsUpdate = true;
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
    const rods = [];
    [-12.2, 12.2].forEach((x) => rods.push(boxPart(THREE, 0.06, 0.06, 6.4, x, 3.5, 0)));
    arena.add(flags, new THREE.Mesh(mergeParts(THREE, rods), new THREE.MeshLambertMaterial({ color: "#6b3e22" })));
  }
  function indoor(THREE, arena, kind) {
    hideScenery(arena);
    hushWorld(arena, true);
    if (arena.parent) arena.parent.children.forEach((child) => { if (child !== arena && !child.isLight) child.visible = false; });
    muteDecals(true);
    const wood = [];
    const plaster = [];
    const trim = [];
    const beams = [];
    wood.push(boxPart(THREE, 26, 0.16, 26, 0, 0.08, 0));
    [[-13, 0], [13, 0]].forEach((p) => plaster.push(boxPart(THREE, 0.28, 4.9, 26.2, p[0], 2.45, p[1])));
    [[0, -13], [0, 13]].forEach((p) => plaster.push(boxPart(THREE, 26.2, 4.9, 0.28, p[0], 2.45, p[1])));
    [-6, -2, 2, 6].forEach((z) => beams.push(boxPart(THREE, 15.6, 0.22, 0.32, 0, 4.48, z)));
    [-5, 0, 5].forEach((x) => beams.push(boxPart(THREE, 0.26, 0.18, 15.6, x, 4.32, 0)));
    [-12.6, 12.6].forEach((x) => trim.push(boxPart(THREE, 0.18, 1.15, 25.2, x, 0.7, 0)));
    [-12.6, 12.6].forEach((z) => trim.push(boxPart(THREE, 25.2, 1.15, 0.18, 0, 0.7, z)));
    [-4.6, 4.6].forEach((x) => {
      wood.push(boxPart(THREE, 1.3, 0.12, 5.2, x, 0.42, 0));
      wood.push(boxPart(THREE, 1.2, 0.55, 0.12, x, 0.72, -2.5));
      [-1.6, 0, 1.6].forEach((z) => wood.push(boxPart(THREE, 0.1, 0.36, 0.1, x, 0.2, z)));
    });
    const floor = new THREE.Mesh(mergeParts(THREE, wood), new THREE.MeshLambertMaterial({ color: "#a56b3c" }));
    const walls = new THREE.Mesh(mergeParts(THREE, plaster), new THREE.MeshLambertMaterial({ color: "#f6ead8", emissive: "#3a2a18", emissiveIntensity: 0.08 }));
    const rails = new THREE.Mesh(mergeParts(THREE, trim), new THREE.MeshLambertMaterial({ color: "#8a5a32" }));
    const beamMesh = new THREE.Mesh(mergeParts(THREE, beams), new THREE.MeshLambertMaterial({ color: "#6b3e22" }));
    const ceiling = new THREE.Mesh(boxPart(THREE, 26.6, 0.22, 26.6, 0, 4.78, 0), new THREE.MeshLambertMaterial({ color: "#f0c48a", emissive: "#e7b56a", emissiveIntensity: 0.45 }));
    arena.add(floor, walls, rails, beamMesh, ceiling);
    [-3.4, 3.4].forEach((z) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 1.5), new THREE.MeshLambertMaterial({ color: "#6b3e22" }));
      frame.position.set(-12.7, 2.55, z);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), new THREE.MeshBasicMaterial({ color: "#fff6d0" }));
      glass.position.set(-12.62, 2.55, z);
      glass.rotation.y = Math.PI / 2;
      arena.add(frame, glass);
    });
    const muntin = [];
    [-3.4, 3.4].forEach((z) => {
      muntin.push(boxPart(THREE, 0.04, 1.35, 0.06, -12.55, 2.55, z));
      muntin.push(boxPart(THREE, 0.04, 0.06, 1.15, -12.55, 2.55, z));
    });
    arena.add(new THREE.Mesh(mergeParts(THREE, muntin), new THREE.MeshLambertMaterial({ color: "#6b3e22" })));
    const board = document.createElement("canvas");
    board.width = 256;
    board.height = 128;
    const bg = board.getContext("2d");
    bg.fillStyle = "#2a241c";
    bg.fillRect(0, 0, 256, 128);
    bg.fillStyle = "#fff6d0";
    bg.font = "700 42px Trebuchet MS, sans-serif";
    bg.fillText(kind === "dojo" ? "12:00" : "0  -  0", 48, 78);
    const boardTex = new THREE.CanvasTexture(board);
    if (THREE.SRGBColorSpace) boardTex.colorSpace = THREE.SRGBColorSpace;
    const score = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: boardTex }));
    score.position.set(-12.62, 3.2, 0);
    score.rotation.y = Math.PI / 2;
    arena.add(score);
    const pots = [];
    const leaves = [];
    [[-11.2, 4.8], [-11.2, -4.8]].forEach((p) => {
      pots.push(boxPart(THREE, 0.36, 0.32, 0.36, p[0], 0.28, p[1]));
      const leaf = new THREE.SphereGeometry(0.28, 12, 10).toNonIndexed();
      leaf.translate(p[0], 0.72, p[1]);
      leaves.push(leaf);
    });
    arena.add(
      new THREE.Mesh(mergeParts(THREE, pots), new THREE.MeshLambertMaterial({ color: "#c46a3a" })),
      new THREE.Mesh(mergeParts(THREE, leaves), new THREE.MeshLambertMaterial({ color: "#3e9a4a" }))
    );
    hangPennants(THREE, arena);
    placeBears(THREE, arena, "bench");
    const warm = new THREE.PointLight("#ffe0b0", 1.35, 18);
    warm.position.set(0, 3.8, 0);
    const fill = new THREE.PointLight("#ffd8b0", 0.45, 14);
    fill.position.set(0, 2.2, 3);
    const rim = new THREE.PointLight("#d7e8ff", 0.55, 16);
    rim.position.set(5.2, 2.6, -3);
    arena.add(warm, fill, rim);
    if (kind === "fence") {
      const lampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.18), new THREE.MeshLambertMaterial({ color: "#fffaf2", emissive: "#ffe14a", emissiveIntensity: 0.15 }));
      lampMesh.position.set(1.7, 0.7, 0);
      lampMesh.name = "v-fence-lamp";
      arena.add(lampMesh);
      arena.userData.scoreLamp = lampMesh;
    }
    if (kind === "dojo") {
      const pad = [];
      pad.push(boxPart(THREE, 6.4, 0.12, 0.28, 0, 0.22, -3.3));
      pad.push(boxPart(THREE, 6.4, 0.12, 0.28, 0, 0.22, 3.3));
      pad.push(boxPart(THREE, 0.28, 0.12, 6.4, -3.1, 0.22, 0));
      pad.push(boxPart(THREE, 0.28, 0.12, 6.4, 3.1, 0.22, 0));
      arena.add(new THREE.Mesh(mergeParts(THREE, pad), new THREE.MeshLambertMaterial({ color: "#f4efe4" })));
      const woodShelf = [];
      woodShelf.push(boxPart(THREE, 0.36, 0.1, 1.6, -12.3, 1.35, 4.2));
      woodShelf.push(boxPart(THREE, 0.36, 0.7, 0.08, -12.3, 1.0, 3.45));
      woodShelf.push(boxPart(THREE, 0.36, 0.7, 0.08, -12.3, 1.0, 4.95));
      const cups = [];
      [-0.4, 0, 0.4].forEach((z) => {
        const cup = new THREE.CylinderGeometry(0.08, 0.06, 0.18, 10).toNonIndexed();
        cup.translate(-12.1, 1.52, 4.2 + z);
        cups.push(cup);
        const top = new THREE.SphereGeometry(0.07, 10, 8).toNonIndexed();
        top.translate(-12.1, 1.64, 4.2 + z);
        cups.push(top);
      });
      arena.add(new THREE.Mesh(mergeParts(THREE, woodShelf), new THREE.MeshLambertMaterial({ color: "#8a5a32" })));
      arena.add(new THREE.Mesh(mergeParts(THREE, cups), new THREE.MeshLambertMaterial({ color: "#f0c14a" })));
    }
    return arena;
  }
  function lamp(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.background = "#fff3b0";
    el.style.boxShadow = "0 0 22px #ffe14a";
    setTimeout(function () {
      el.style.background = "#fffaf2";
      el.style.boxShadow = "0 4px 0 rgba(0,0,0,.12)";
    }, 240);
  }
  function meter(label, t) {
    let el = document.getElementById("v-jiu-meter");
    if (!el) {
      el = document.createElement("div");
      el.id = "v-jiu-meter";
      el.style.cssText = "position:fixed;left:50%;bottom:150px;transform:translateX(-50%);width:min(560px,88vw);z-index:70;padding:10px 14px 12px;background:#fffaf2;border:4px solid #2a6b8a;border-radius:16px;font:800 20px Trebuchet MS,sans-serif;color:#234028";
      el.innerHTML = "<div id=\"v-jiu-move\" style=\"margin-bottom:6px\"></div><div style=\"position:relative;height:28px;background:#efe6d6;border-radius:14px;overflow:hidden\"><div style=\"position:absolute;left:42%;width:20%;top:0;bottom:0;background:#b7ebc6\"></div><div id=\"v-jiu-bead\" style=\"position:absolute;top:2px;width:22px;height:22px;border-radius:50%;background:#ffd84a;border:3px solid #2a6b8a\"></div></div>";
      document.body.appendChild(el);
    }
    el.style.display = "block";
    const move = document.getElementById("v-jiu-move");
    if (move) move.textContent = label;
    const bead = document.getElementById("v-jiu-bead");
    if (bead) bead.style.left = "calc(" + Math.round(t * 100) + "% - 11px)";
    return el;
  }
  function softSky(THREE, arena, top, mid, low) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, top);
    sky.addColorStop(0.55, mid);
    sky.addColorStop(1, low);
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "rgba(255,255,255,0.8)";
    [[70, 90], [180, 70], [300, 100], [420, 78]].forEach((cloud) => {
      g.beginPath();
      g.ellipse(cloud[0], cloud[1], 54, 18, 0, 0, 7);
      g.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(36, 28, 18), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }));
    dome.frustumCulled = false;
    dome.name = "v-match-sky";
    arena.add(dome);
    return dome;
  }

  window.PEMatch = {
    looks: LOOKS,
    clip: clip,
    rotate: rotate,
    sportLooks: sportLooks,
    ensureBar: ensureBar,
    paintTennis: paintTennis,
    paintLine: paintLine,
    tennisRecap: tennisRecap,
    recap: recap,
    holdLet: holdLet,
    holdWait: holdWait,
    tennisCam: tennisCam,
    followCam: followCam,
    hideScenery: hideScenery,
    fillRoster: fillRoster,
    showActor: showActor,
    setMask: setMask,
    watchClose: watchClose,
    attachRecap: attachRecap,
    softSky: softSky,
    indoor: indoor,
    placeBears: placeBears,
    contact: contact,
    muteDecals: muteDecals,
    lamp: lamp,
    meter: meter
  };
})();
