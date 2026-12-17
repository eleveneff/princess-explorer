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
    el.style.cssText = "position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:62;display:none;align-items:center;gap:18px;min-width:280px;padding:8px 18px;background:#fffaf2;border:4px solid " + (accent || "#2f6b45") + ";border-radius:18px;font:800 20px Trebuchet MS,sans-serif;color:#234028;box-shadow:0 4px 0 rgba(0,0,0,.12)";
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
    const px = player ? player.x : 0;
    const pz = player ? player.z : 8.4;
    const x = px * 0.55 + 1.55;
    const z = pz + 5.25;
    const lookX = px * 0.42 + (ball ? ball.x * 0.32 : 0);
    const lookZ = ball ? Math.min(2.0, ball.z * 0.42 - 2.2) : -2.4;
    return [x, 3.55, z, lookX, 1.05, lookZ];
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
    const arenas = scene.getObjectByName("v35-arenas");
    if (!hide && arenas) {
      arenas.children.forEach((child) => {
        if (child.userData._matchWas != null) {
          child.visible = child.userData._matchWas;
          child.userData._matchWas = null;
        }
      });
    }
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
    if (hide) {
      ["v53-sky", "v55-sky", "v53-panorama"].forEach((name) => {
        const sky = scene.getObjectByName(name);
        if (sky) sky.visible = false;
      });
      const THREE = PE.gfx43 && PE.gfx43.THREE;
      if (THREE && scene.userData._matchBg === undefined) {
        scene.userData._matchBg = scene.background || null;
        scene.background = new THREE.Color("#f0d7a4");
      }
    } else if (scene.userData._matchBg !== undefined) {
      scene.background = scene.userData._matchBg;
      scene.userData._matchBg = undefined;
    }
  }
  function parkScene(arena) {
    const PE = window.PrincessExplorer;
    const arenas = PE && PE.scene && PE.scene.getObjectByName("v35-arenas");
    if (arenas) hushWorld(arenas, true);
    if (arena && arena.parent) {
      arena.parent.children.forEach((child) => {
        if (child !== arena && !child.isLight) {
          if (child.userData._matchWas == null) child.userData._matchWas = child.visible;
          child.visible = false;
        }
      });
    }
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
    mask.rotation.x = up ? -0.85 : 0;
    mask.position.set(0, up ? 0.14 : 0.0, up ? -0.06 : 0.0);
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
    const colors = [];
    parts.forEach((geo) => {
      pos.set(geo.attributes.position.array, offset);
      nrm.set(geo.attributes.normal.array, offset);
      if (geo.attributes.color) colors.push(geo.attributes.color.array);
      offset += geo.attributes.position.array.length;
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    if (colors.length === parts.length) {
      const col = new Float32Array(count * 3);
      let cOff = 0;
      colors.forEach((arr) => { col.set(arr, cOff); cOff += arr.length; });
      merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
    return merged;
  }
  function paintGeo(THREE, geo, hex) {
    const c = new THREE.Color(hex);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geo;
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
  function bearExtra(THREE, kind) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const parts = [];
    function push(geo, x, y, z, sx, sy, sz) {
      const g = geo.toNonIndexed();
      m.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      parts.push(g);
    }
    if (kind === "face") {
      push(paintGeo(THREE, new THREE.SphereGeometry(0.07, 10, 8), "#fff6ea"), 0, 0.64, 0.1, 1.15, 0.85, 0.7);
      push(paintGeo(THREE, new THREE.SphereGeometry(0.022, 8, 6), "#2a241c"), -0.035, 0.7, 0.15, 1, 1.2, 0.8);
      push(paintGeo(THREE, new THREE.SphereGeometry(0.022, 8, 6), "#2a241c"), 0.035, 0.7, 0.15, 1, 1.2, 0.8);
      const smile = new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI);
      smile.rotateX(Math.PI / 2);
      smile.rotateZ(Math.PI);
      push(paintGeo(THREE, smile, "#c45a6a"), 0, 0.56, 0.16, 1, 1, 1);
    } else {
      push(new THREE.SphereGeometry(0.248, 16, 12), 0, 0.34, 0, 1.08, 1.02, 0.94);
    }
    return mergeParts(THREE, parts);
  }
  function bakeColoredCrowd(THREE, baseGeo, matrices, hexColors) {
    const parts = [];
    for (let i = 0; i < matrices.length; i++) {
      const g = baseGeo.clone();
      g.applyMatrix4(matrices[i]);
      paintGeo(THREE, g, hexColors[i]);
      parts.push(g);
    }
    return mergeParts(THREE, parts);
  }
  function placeBears(THREE, parent, mode) {
    const court = mode !== "bench";
    const count = court ? 18 : 8;
    const dummy = new THREE.Object3D();
    const colors = ["#f2d8b8", "#e0bc90", "#f7dfc2", "#d0a478", "#fae8d4"];
    const shirtColors = ["#ff5fa2", "#3d7dff", "#ffd84a", "#5ec97a", "#ff8a3d"];
    const seats = [];
    const mats = [];
    const furCols = [];
    const shirtCols = [];
    for (let i = 0; i < count; i++) {
      let seat;
      if (!court) {
        seat = { x: -6.6 - (i % 3) * 0.15, y: 0.42 + Math.floor(i / 4) * 0.48, z: -3.6 + (i % 4) * 2.4, yaw: 1.15, roll: 0, scale: 1.05 };
      } else if (i < 12) {
        const side = i < 6 ? -1 : 1;
        const j = i % 6;
        const tier = j < 4 ? 0 : 1;
        const idx = tier === 0 ? j : j - 4;
        const z = tier === 0 ? -5.4 + idx * 3.6 : -2.6 + idx * 5.2;
        seat = { x: side * (8.5 + tier * 1.2), y: 0.48 + tier * 0.52, z: z, yaw: side > 0 ? -1.25 : 1.25, roll: j % 2 ? -0.06 : 0.05, scale: 1.48 + (j % 3) * 0.08 };
      } else {
        const k = i - 12;
        seat = { x: -5.5 + k * 2.2, y: 0.2, z: -11.6, yaw: 0, roll: k % 2 ? -0.05 : 0.05, scale: 1.5 };
      }
      const k = i % 5;
      seats.push(seat);
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.rotation.set(seat.roll, seat.yaw, 0);
      dummy.scale.setScalar(seat.scale);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      furCols.push(colors[k % colors.length]);
      shirtCols.push(shirtColors[i % shirtColors.length]);
    }
    const crowd = new THREE.Mesh(bakeColoredCrowd(THREE, bearMesh(THREE), mats, furCols), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }));
    const shirts = new THREE.Mesh(bakeColoredCrowd(THREE, bearExtra(THREE, "shirt"), mats, shirtCols), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }));
    const faceBase = bearExtra(THREE, "face");
    const faceParts = mats.map((m) => { const g = faceBase.clone(); g.applyMatrix4(m); return g; });
    const faces = new THREE.Mesh(mergeParts(THREE, faceParts), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }));
    crowd.frustumCulled = false;
    faces.frustumCulled = false;
    shirts.frustumCulled = false;
    crowd.name = court ? "v-tennis-crowd" : "v-match-crowd";
    faces.name = "v-match-faces";
    shirts.name = "v-match-shirts";

    const which = court ? [0, 3, 6, 9, 13, 16] : [0, 2, 5, 7];
    const flagColors = ["#ff5fa2", "#ffd84a", "#4fc3ff", "#ff8a3d", "#5ec97a", "#b388ff", "#ff5fa2"];
    const hand = court ? new THREE.Vector3(0.2, 1.08, 0.1) : new THREE.Vector3(0.28, 1.22, 0.16);
    const pMats = [];
    const pCols = [];
    which.forEach((bear, n) => {
      dummy.position.copy(hand).applyMatrix4(mats[bear]);
      dummy.rotation.set(0, seats[bear].yaw, 0);
      dummy.scale.setScalar(court ? 1.2 : 1.45);
      dummy.updateMatrix();
      pMats.push(dummy.matrix.clone());
      pCols.push(flagColors[n % flagColors.length]);
    });
    const pennants = new THREE.Mesh(bakeColoredCrowd(THREE, pennantGeo(THREE), pMats, pCols), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide }));
    pennants.frustumCulled = false;
    pennants.name = court ? "v-tennis-pennants" : "v-match-pennants";
    parent.add(crowd, faces, shirts, pennants);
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
    const R = window.PrincessExplorer && window.PrincessExplorer.rooms;
    const box = (x, y, z, w, h, d) => ({ kind: "box", x: x, y: y, z: z, w: w, h: h, d: d });
    const plane = (x, y, z, w, h, ry, u0, u1) => ({ kind: "plane", x: x, y: y, z: z, w: w, h: h, ry: ry, u0: u0 || 0, v0: 0, u1: u1 == null ? 1 : u1, v1: 1 });
    if (R) {
      R.drop(arena, "wood", [box(0, 0.08, 0, 22, 0.16, 22)]);
      const walls = R.drop(arena, "plaster", [
        box(-11, 2.45, 0, 0.28, 4.9, 22), box(11, 2.45, 0, 0.28, 4.9, 22),
        box(0, 2.45, -11, 22, 4.9, 0.28), box(0, 2.45, 11, 22, 4.9, 0.28),
        box(0, 4.9, 0, 22.4, 0.2, 22.4)
      ]);
      if (walls && walls.material && walls.material.map) {
        walls.material = walls.material.clone();
        walls.material.map = walls.material.map.clone();
        walls.material.map.repeat.set(4, 4);
      }
      R.drop(arena, "woodDark", [
        box(0, 0.7, -10.82, 21.2, 1.2, 0.16), box(0, 0.7, 10.82, 21.2, 1.2, 0.16),
        box(-10.82, 0.7, 0, 0.16, 1.2, 21.2), box(10.82, 0.7, 0, 0.16, 1.2, 21.2),
        box(0, 4.55, -4, 21, 0.2, 0.28), box(0, 4.55, 0, 21, 0.2, 0.28), box(0, 4.55, 4, 21, 0.2, 0.28),
        box(-7.2, 0.36, 0, 1.5, 0.1, 8.4), box(-7.2, 0.86, 0, 1.5, 0.1, 8.4)
      ]);
      if (kind !== "dojo") {
        R.drop(arena, "rug", [box(-4.2, 0.18, 0, 3.2, 0.04, 8)]);
        R.drop(arena, "cloth", [
          plane(-10.72, 2.7, -5.2, 2.2, 2.6, Math.PI / 2, 0, 0.333),
          plane(-10.72, 2.7, 5.2, 2.2, 2.6, Math.PI / 2, 0.333, 0.666)
        ]);
      } else {
        if (R.garden) {
          const painting = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), R.garden);
          painting.position.set(-10.74, 2.55, -4.8);
          painting.rotation.y = Math.PI / 2;
          arena.add(painting);
        }
        if (R.portrait) {
          const scroll = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.1), R.portrait);
          scroll.position.set(-10.74, 2.45, 4.8);
          scroll.rotation.y = Math.PI / 2;
          arena.add(scroll);
        }
        R.drop(arena, "paper", [
          plane(-10.8, 2.35, -2.3, 1.55, 1.45, Math.PI / 2, 0, 1)
        ]);
        R.drop(arena, "woodDark", [
          { kind: "box", x: -10.76, y: 2.35, z: -2.3, w: 0.04, h: 1.5, d: 0.04 },
          { kind: "box", x: -10.76, y: 2.35, z: -2.85, w: 0.05, h: 1.5, d: 0.05 },
          { kind: "box", x: -10.76, y: 2.35, z: -1.75, w: 0.05, h: 1.5, d: 0.05 },
          { kind: "box", x: -10.76, y: 1.65, z: -2.3, w: 0.05, h: 0.05, d: 1.2 },
          { kind: "box", x: -10.76, y: 3.05, z: -2.3, w: 0.05, h: 0.05, d: 1.2 },
          { kind: "box", x: -10.78, y: 2.35, z: 2.3 - 0.85, w: 0.08, h: 1.6, d: 0.08 },
          { kind: "box", x: -10.78, y: 2.35, z: 2.3 + 0.85, w: 0.08, h: 1.6, d: 0.08 },
          { kind: "box", x: -10.78, y: 1.55, z: 2.3, w: 0.08, h: 0.08, d: 1.8 },
          { kind: "box", x: -10.78, y: 3.15, z: 2.3, w: 0.08, h: 0.08, d: 1.8 }
        ]);
        if (R.garden) {
          const open = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.45), R.garden);
          open.position.set(-10.84, 2.35, 2.3);
          open.rotation.y = Math.PI / 2;
          arena.add(open);
        }
        if (R.lantern) {
          R.lantern(arena, -1.4, 3.55, -2.2, "red");
          R.lantern(arena, 1.6, 3.55, 2.4, "cream");
        }
      }
      if (kind !== "dojo" && R.arch) {
        R.arch(arena, -10.78, 2.55, -2.4);
        R.arch(arena, -10.78, 2.55, 2.6);
      }
      if (R.sign) {
        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), new THREE.MeshLambertMaterial({ map: R.sign(kind === "dojo" ? "Practice" : "0  -  0", kind === "dojo" ? "gentle" : "to five") }));
        board.position.set(-10.7, 3.4, 0);
        board.rotation.y = Math.PI / 2;
        arena.add(board);
      }
      if (kind !== "dojo") R.light(arena, 0, 3.35, -0.4);
      R.flowers(arena, kind === "dojo"
        ? [{ x: -9.1, y: 0, z: 2.3 }, { x: -8.6, y: 0, z: -6.8 }, { x: -8.6, y: 0, z: 6.8 }]
        : [{ x: -8.6, y: 0, z: -7.2 }, { x: 8.2, y: 0, z: -7.2 }, { x: -8.6, y: 0, z: 7.2 }]);
      if (R.topiary) R.topiary(arena, [{ x: -8.8, y: 0, z: -3.2 }, { x: -8.8, y: 0, z: 3.4 }, { x: 8.6, y: 0, z: 4.8 }]);
    }
    placeBears(THREE, arena, "bench");
    const warm = new THREE.PointLight("#ffe0b0", 0.85, 16);
    warm.position.set(0, 3.5, 0);
    arena.add(warm);
    if (kind === "fence") {
      if (R) R.drop(arena, "woodDark", [{ kind: "cyl", x: 1.45, y: 0.55, z: 4.7, rt: 0.055, rb: 0.08, h: 1.05, seg: 8 }]);
      const red = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshLambertMaterial({ color: "#e24b6a", emissive: "#e24b6a", emissiveIntensity: 0.15 }));
      const green = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshLambertMaterial({ color: "#3ddc84", emissive: "#3ddc84", emissiveIntensity: 0.15 }));
      red.position.set(1.45, 1.18, 4.7);
      green.position.set(1.45, 0.96, 4.7);
      red.name = "v-fence-red";
      green.name = "v-fence-green";
      arena.add(red, green);
      arena.userData.scoreLamps = { red: red, green: green };
    }
    if (kind === "dojo") {
      const pad = [];
      pad.push(boxPart(THREE, 6.4, 0.12, 0.28, 0, 0.22, -3.3));
      pad.push(boxPart(THREE, 6.4, 0.12, 0.28, 0, 0.22, 3.3));
      pad.push(boxPart(THREE, 0.28, 0.12, 6.4, -3.1, 0.22, 0));
      pad.push(boxPart(THREE, 0.28, 0.12, 6.4, 3.1, 0.22, 0));
      arena.add(new THREE.Mesh(mergeParts(THREE, pad), new THREE.MeshLambertMaterial({ color: "#f4efe4" })));
      const woodShelf = [];
      woodShelf.push(boxPart(THREE, 0.36, 0.1, 1.6, -10.4, 1.35, 4.2));
      woodShelf.push(boxPart(THREE, 0.36, 0.7, 0.08, -10.4, 1.0, 3.45));
      woodShelf.push(boxPart(THREE, 0.36, 0.7, 0.08, -10.4, 1.0, 4.95));
      const cups = [];
      [-0.4, 0, 0.4].forEach((z) => {
        const cup = new THREE.CylinderGeometry(0.08, 0.06, 0.18, 10).toNonIndexed();
        cup.translate(-10.2, 1.52, 4.2 + z);
        cups.push(cup);
        const top = new THREE.SphereGeometry(0.07, 10, 8).toNonIndexed();
        top.translate(-10.2, 1.64, 4.2 + z);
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
    parkScene: parkScene,
    hushWorld: hushWorld,
    lamp: lamp,
    meter: meter
  };
})();
