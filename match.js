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
    if (mask) mask.rotation.x = up ? -1.7 : 0.15;
  }
  function watchClose() {
    const sports = window.PESports;
    if (!sports || sports._matchClose) return;
    const close = sports.close;
    sports.close = function () {
      const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
      if (chars) chars.restorePrincess();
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
    softSky: softSky
  };
})();
