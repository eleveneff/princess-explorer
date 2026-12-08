/* Shared match pieces for tennis, fencing, and jiu jitsu.
   Tennis scoring stays in tennis.js. This module is the bar, the roster
   turn, the recap, the camera, and the input-close restore. */
(function () {
  const LOOKS = [
    { id: "lila", name: "Lila", kind: "princess", line: "Cheers every rally", dress: "#5ec8ff", trim: "#fff4a8", band: "#ff5fa2", skin: "#ffdcc6", gi: "#5ec8ff", belt: "#fffdf8" },
    { id: "pip", name: "Pip", kind: "bunny", line: "Hops to every ball", dress: "#ff8eb4", trim: "#ffffff", band: "#7ec8ff", fur: "#f7f4ef", inner: "#f3a0b8", gi: "#ff8eb4", belt: "#fff4c8" },
    { id: "fern", name: "Fern", kind: "fox", line: "Loves a cross-court", dress: "#7dce6a", trim: "#ffe08a", band: "#ff8a3d", fur: "#e07a32", inner: "#fff6ea", gi: "#7dce6a", belt: "#ffd84a" }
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
    if (mask) mask.rotation.x = up ? -1.35 : 0;
  }
  function watchClose() {
    const sports = window.PESports;
    if (!sports || sports._matchClose) return;
    const close = sports.close;
    sports.close = function () {
      const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
      if (chars) chars.restorePrincess();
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
      new THREE.MeshBasicMaterial({ color: "#2a241c", transparent: true, opacity: 0.22, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.05;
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
  function indoor(THREE, arena) {
    hideScenery(arena);
    muteDecals(true);
    const wood = [];
    const plaster = [];
    const trim = [];
    wood.push(boxPart(THREE, 16, 0.16, 16, 0, 0.08, 0));
    [[-8, 0], [8, 0]].forEach((p) => plaster.push(boxPart(THREE, 0.28, 4.8, 16, p[0], 2.4, p[1])));
    [[0, -8], [0, 8]].forEach((p) => plaster.push(boxPart(THREE, 16, 4.8, 0.28, p[0], 2.4, p[1])));
    plaster.push(boxPart(THREE, 16, 0.16, 16, 0, 4.7, 0));
    trim.push(boxPart(THREE, 15.4, 0.12, 0.12, 0, 0.28, -7.7));
    trim.push(boxPart(THREE, 15.4, 0.12, 0.12, 0, 0.28, 7.7));
    [-4.6, 4.6].forEach((x) => {
      wood.push(boxPart(THREE, 1.3, 0.12, 5.2, x, 0.42, 0));
      wood.push(boxPart(THREE, 1.2, 0.55, 0.12, x, 0.72, -2.5));
      [-1.6, 0, 1.6].forEach((z) => wood.push(boxPart(THREE, 0.1, 0.36, 0.1, x, 0.2, z)));
    });
    const floor = new THREE.Mesh(mergeParts(THREE, wood), new THREE.MeshLambertMaterial({ color: "#a56b3c" }));
    const walls = new THREE.Mesh(mergeParts(THREE, plaster), new THREE.MeshLambertMaterial({ color: "#f4e7d4" }));
    const rails = new THREE.Mesh(mergeParts(THREE, trim), new THREE.MeshLambertMaterial({ color: "#6b3e22" }));
    arena.add(floor, walls, rails);
    const colors = ["#e24b6a", "#3d7fd6", "#f0c14a", "#7dce6a", "#b388ff"];
    const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 1.05), new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      dummy.position.set(side * 7.7, 3.1, -3 + (i % 4) * 2);
      dummy.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      dummy.updateMatrix();
      flags.setMatrixAt(i, dummy.matrix);
      flags.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    }
    flags.instanceMatrix.needsUpdate = true;
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
    arena.add(flags);
    const bear = [];
    function push(geo, x, y, z, sx, sy, sz) {
      const g = geo.toNonIndexed();
      g.scale(sx, sy, sz);
      g.translate(x, y, z);
      bear.push(g);
    }
    push(new THREE.SphereGeometry(0.22, 12, 10), 0, 0.28, 0, 1, 0.9, 0.85);
    push(new THREE.SphereGeometry(0.14, 12, 10), 0, 0.58, 0.02, 1, 0.95, 0.9);
    push(new THREE.SphereGeometry(0.06, 8, 6), -0.08, 0.74, 0, 0.6, 0.8, 0.4);
    push(new THREE.SphereGeometry(0.06, 8, 6), 0.08, 0.74, 0, 0.6, 0.8, 0.4);
    push(new THREE.SphereGeometry(0.05, 8, 6), 0, 0.54, 0.1, 1, 0.7, 0.8);
    const fans = new THREE.InstancedMesh(mergeParts(THREE, bear), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 8);
    const fur = ["#f4e6d4", "#e4cbb4", "#d2b396", "#c4a384"];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      dummy.position.set(side * 4.6, 0.48, -2.2 + (i % 4) * 1.5);
      dummy.rotation.set(0, side > 0 ? -1.2 : 1.2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fans.setMatrixAt(i, dummy.matrix);
      fans.setColorAt(i, new THREE.Color(fur[i % fur.length]));
    }
    fans.instanceMatrix.needsUpdate = true;
    if (fans.instanceColor) fans.instanceColor.needsUpdate = true;
    arena.add(fans);
    const warm = new THREE.PointLight("#ffe0b0", 1.4, 18);
    warm.position.set(0, 3.6, 0);
    const fill = new THREE.PointLight("#ffd0a0", 0.55, 14);
    fill.position.set(0, 2.2, 3);
    arena.add(warm, fill);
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
    contact: contact,
    muteDecals: muteDecals,
    lamp: lamp,
    meter: meter
  };
})();
