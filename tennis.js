/* Upgrades the existing Tennis Rally (id "tennis") in place.
   Same game, gate, controls, and coin cap. Adds outfits, opponents,
   real scoring, a ball-follow camera, and a clearer court. */
(function () {
  const POINTS = ["Love", "15", "30", "40"];
  const OPPONENTS = [
    { id: "lila", name: "Lila", kind: "princess", line: "Cheers every rally", dress: "#5ec8ff", trim: "#fff4a8", band: "#ff5fa2", skin: "#ffdcc6" },
    { id: "pip", name: "Pip", kind: "bunny", line: "Hops to every ball", dress: "#ff8eb4", trim: "#ffffff", band: "#7ec8ff", fur: "#f7f4ef", inner: "#f3a0b8" },
    { id: "fern", name: "Fern", kind: "fox", line: "Loves a cross-court", dress: "#7dce6a", trim: "#ffe08a", band: "#ff8a3d", fur: "#e07a32", inner: "#fff6ea" }
  ];

  function clip(text) {
    const s = String(text || "");
    return s.length <= 30 ? s : s.slice(0, 30);
  }
  function freshMatch(name) {
    return { you: 0, opp: 0, youG: 0, oppG: 0, adv: null, server: "you", log: [], over: false, winner: null, name: name || "Pip", missLock: 0, careless: false };
  }
  function winGame(m, who) {
    if (who === "you") m.youG += 1;
    else m.oppG += 1;
    m.you = 0;
    m.opp = 0;
    m.adv = null;
    if (m.youG >= 2 || m.oppG >= 2) {
      m.over = true;
      m.winner = m.youG > m.oppG ? "you" : "opp";
    }
  }
  function scorePoint(m, who) {
    if (!m || m.over) return m;
    const mine = who === "you";
    if (m.you >= 3 && m.opp >= 3) {
      if (m.adv === who) winGame(m, who);
      else if (m.adv && m.adv !== who) m.adv = null;
      else m.adv = who;
    } else {
      if (mine) m.you += 1;
      else m.opp += 1;
      const lead = mine ? m.you - m.opp : m.opp - m.you;
      const minePts = mine ? m.you : m.opp;
      if (minePts >= 4 && lead >= 2) winGame(m, who);
    }
    return m;
  }
  function pointText(m) {
    if (!m) return "Love-Love";
    if (m.over) return m.winner === "you" ? "Game, you" : "Game, " + m.name;
    if (m.you >= 3 && m.opp >= 3) {
      if (m.adv === "you") return "Advantage you";
      if (m.adv === "opp") return "Advantage " + m.name;
      return "Deuce";
    }
    return POINTS[Math.min(3, m.you)] + "-" + POINTS[Math.min(3, m.opp)];
  }
  function statusLine(m) {
    const games = m ? m.youG + "-" + m.oppG : "0-0";
    return clip(pointText(m) + "  " + games);
  }
  function opponentReturns(m, placedWide, now) {
    if (!m) return true;
    if (m.missLock && now < m.missLock) return true;
    const chance = m.careless ? 0.85 : 0.28;
    if (placedWide && Math.random() < chance) {
      m.missLock = now + 4.5;
      return false;
    }
    return true;
  }

  function paintCourt(THREE) {
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 1280;
    const g = c.getContext("2d");
    g.fillStyle = "#f3d7b0";
    g.fillRect(0, 0, 720, 1280);
    g.fillStyle = "#e7b89a";
    g.fillRect(70, 70, 580, 1140);
    const court = { x: 110, y: 120, w: 500, h: 1040 };
    g.fillStyle = "#e08972";
    g.fillRect(court.x, court.y, court.w, court.h);
    g.fillStyle = "#d97862";
    g.fillRect(court.x + 18, court.y + 18, court.w - 36, court.h - 36);
    g.strokeStyle = "#fffaf4";
    g.lineWidth = 8;
    g.lineJoin = "round";
    g.strokeRect(court.x, court.y, court.w, court.h);
    const alley = court.w * (4.5 / 36);
    g.strokeRect(court.x + alley, court.y, court.w - alley * 2, court.h);
    const mid = court.y + court.h / 2;
    g.beginPath();
    g.moveTo(court.x, mid);
    g.lineTo(court.x + court.w, mid);
    g.stroke();
    const service = court.h * (21 / 78);
    g.strokeRect(court.x + alley, mid - service, court.w - alley * 2, service * 2);
    g.beginPath();
    g.moveTo(court.x + court.w / 2, mid - service);
    g.lineTo(court.x + court.w / 2, mid + service);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(court.x + court.w / 2, court.y);
    g.lineTo(court.x + court.w / 2, court.y + 28);
    g.moveTo(court.x + court.w / 2, court.y + court.h);
    g.lineTo(court.x + court.w / 2, court.y + court.h - 28);
    g.stroke();
    for (let i = 0; i < 520; i++) {
      const x = (i * 47) % 720;
      const y = (i * 91) % 1280;
      const n = 168 + ((i * 19) % 60);
      g.fillStyle = "rgba(" + n + "," + Math.floor(n * 0.48) + "," + Math.floor(n * 0.34) + ",0.16)";
      g.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
    }
    for (let i = 0; i < 70; i++) {
      const x = court.x + 8 + ((i * 97) % (court.w - 16));
      const y = court.y + 12 + ((i * 53) % (court.h - 24));
      g.fillStyle = i % 3 ? "rgba(120,48,32,0.14)" : "rgba(255,236,214,0.22)";
      g.beginPath();
      g.ellipse(x, y, 7 + (i % 6), 3 + (i % 4), i * 0.7, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(176,92,72,0.9)";
    g.lineWidth = 3;
    [[court.x + 40, court.y + 80, 26], [court.x + court.w - 70, court.y + court.h - 120, 34], [court.x + 180, court.y + 460, 18]].forEach((chip) => {
      g.beginPath();
      g.moveTo(chip[0], chip[1]);
      g.lineTo(chip[0] + chip[2], chip[1] + (chip[2] % 5) - 2);
      g.stroke();
    });
    g.fillStyle = "rgba(208,112,90,0.82)";
    for (let i = 0; i < 36; i++) {
      const x = court.x + ((i * 137) % court.w);
      const y = court.y + ((i * 89) % court.h);
      g.fillRect(x, y, 4 + (i % 3), 3);
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  function paintNet(THREE) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 256, 128);
    g.strokeStyle = "rgba(255,252,248,0.9)";
    g.lineWidth = 2;
    for (let x = 6; x < 256; x += 10) {
      g.beginPath();
      g.moveTo(x, 16);
      g.lineTo(x, 124);
      g.stroke();
    }
    for (let y = 16; y < 128; y += 10) {
      g.beginPath();
      g.moveTo(4, y);
      g.lineTo(252, y);
      g.stroke();
    }
    g.fillStyle = "#f7f4ee";
    g.fillRect(0, 0, 256, 14);
    g.fillRect(122, 14, 10, 114);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function ballTex(THREE) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#d6f25a";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 12;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(28, 36);
    g.bezierCurveTo(110, 70, 110, 186, 28, 220);
    g.stroke();
    g.beginPath();
    g.moveTo(228, 36);
    g.bezierCurveTo(146, 70, 146, 186, 228, 220);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function buildRoster(THREE, arena) {
    const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
    const roster = OPPONENTS.map((look) => {
      const mesh = chars.character(look);
      mesh.visible = false;
      mesh.position.set(0, 0, -8.2);
      arena.add(mesh);
      mesh.userData.look = look;
      return mesh;
    });
    arena.userData.roster = roster;
  }
  function dressCourt(THREE, arena) {
    arena.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const hex = o.material.color.getHexString();
      if (hex === "4f9e6b" || hex === "5fbf7f" || hex === "9be08a") o.visible = false;
      if (!o.geometry || !o.geometry.parameters || hex !== "ffffff") return;
      const p = o.geometry.parameters;
      if (p.height != null && p.height < 0.2) o.visible = false;
      if (p.height != null && p.height > 0.6 && p.height < 1.1 && p.depth != null && p.depth < 0.1) o.visible = false;
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), new THREE.MeshLambertMaterial({ map: paintCourt(THREE) }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.11;
    floor.name = "v-tennis-floor";
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(18, 48), new THREE.MeshLambertMaterial({ color: "#b7d48a" }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.07;
    lawn.name = "v-tennis-lawn";
    arena.add(lawn);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 0.95), new THREE.MeshLambertMaterial({ map: paintNet(THREE), transparent: true, side: THREE.DoubleSide, alphaTest: 0.15 }));
    net.position.set(0, 0.58, 0);
    net.name = "v-tennis-net";
    const tape = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.07, 0.05), new THREE.MeshLambertMaterial({ color: "#f7f4ee" }));
    tape.position.set(0, 1.05, 0);
    [-5.7, 5.7].forEach((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.15, 16), new THREE.MeshLambertMaterial({ color: "#f4f1ea" }));
      post.position.set(x, 0.58, 0);
      arena.add(post);
    });
    arena.add(floor, net, tape);
    dressSky(THREE, arena);
    dressCrowd(THREE, arena);
  }
  function dressSky(THREE, arena) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#6eace4");
    sky.addColorStop(0.3, "#8ec4f0");
    sky.addColorStop(0.46, "#d5ecf8");
    sky.addColorStop(0.58, "#f7f1e6");
    sky.addColorStop(1, "#f0d0b4");
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 512);
    [[90, 168], [280, 150], [500, 176], [720, 146], [910, 170]].forEach((cloud, n) => {
      g.fillStyle = "rgba(255,255,255,0.82)";
      [[0, 0, 78, 26], [-46, 8, 48, 20], [50, 10, 54, 22], [16, -16, 40, 18]].forEach((puff) => {
        g.beginPath();
        g.ellipse(cloud[0] + puff[0], cloud[1] + puff[1] + (n % 2) * 8, puff[2], puff[3], 0, 0, 7);
        g.fill();
      });
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(42, 48, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }));
    dome.name = "v-tennis-sky";
    dome.frustumCulled = false;
    dome.renderOrder = -2;
    arena.add(dome);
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
  function dressCrowd(THREE, arena) {
    (arena.userData.fans || []).forEach((fan) => { fan.visible = false; });
    arena.traverse((o) => {
      if (!o.isMesh || (o.userData && o.userData.kit === "chars")) return;
      if (o.geometry && o.geometry.type === "ConeGeometry" && o.geometry.parameters && o.geometry.parameters.radius < 0.45) o.visible = false;
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const parts = [];
    function push(geo, x, y, z, sx, sy, sz) {
      const g = geo.toNonIndexed();
      m.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      parts.push(g);
    }
    const body = new THREE.SphereGeometry(0.24, 16, 12);
    const head = new THREE.SphereGeometry(0.15, 16, 12);
    const ear = new THREE.SphereGeometry(0.065, 12, 10);
    const snout = new THREE.SphereGeometry(0.055, 12, 8);
    const paw = new THREE.SphereGeometry(0.07, 12, 8);
    push(body, 0, 0.34, 0, 1.05, 1.1, 0.9);
    push(head, 0, 0.68, 0.02, 1, 0.95, 0.92);
    push(ear, -0.09, 0.84, 0, 0.65, 0.8, 0.45);
    push(ear, 0.09, 0.84, 0, 0.65, 0.8, 0.45);
    push(snout, 0, 0.62, 0.13, 1.05, 0.7, 0.75);
    push(paw, -0.22, 0.42, 0.06, 0.55, 1.15, 0.55);
    push(paw, 0.18, 0.92, 0.08, 0.5, 1.25, 0.5);
    push(paw, -0.08, 0.08, 0.02, 0.7, 0.55, 0.7);
    push(paw, 0.08, 0.08, 0.02, 0.7, 0.55, 0.7);
    const merged = mergeParts(THREE, parts);
    const count = 10;
    const crowd = new THREE.InstancedMesh(merged, new THREE.MeshLambertMaterial({ color: "#ffffff" }), count);
    const dummy = new THREE.Object3D();
    const colors = ["#f4e6d4", "#e4cbb4", "#d2b396", "#c4a384", "#efe2d2"];
    const seats = [];
    for (let i = 0; i < count; i++) {
      const side = i < 5 ? -1 : 1;
      const k = i % 5;
      const seat = { x: side * 7.05, y: 0, z: -5.4 + k * 2.5, side: side, k: k };
      seats.push(seat);
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.rotation.set(k % 2 ? -0.08 : 0.05, side > 0 ? -1.15 : 1.15, 0);
      dummy.scale.setScalar(1.55 + (k % 3) * 0.08);
      dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix);
      crowd.setColorAt(i, new THREE.Color(colors[k]));
    }
    crowd.instanceMatrix.needsUpdate = true;
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
    crowd.frustumCulled = false;
    crowd.name = "v-tennis-crowd";
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.28, 0.07);
    shape.lineTo(0, 0.14);
    const flag = new THREE.ShapeGeometry(shape);
    flag.translate(0, 0.16, 0);
    const stick = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8);
    stick.translate(0, 0.08, 0);
    const pennantGeo = mergeParts(THREE, [flag.toNonIndexed(), stick.toNonIndexed()]);
    const pennants = new THREE.InstancedMesh(pennantGeo, new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), 5);
    const flagColors = ["#ff5fa2", "#ffd84a", "#4fc3ff", "#ff8a3d", "#7dce6a"];
    const hand = new THREE.Vector3(0.2, 1.08, 0.1);
    [0, 2, 4, 7, 9].forEach((bear, n) => {
      const seat = seats[bear];
      crowd.getMatrixAt(bear, m);
      dummy.position.copy(hand).applyMatrix4(m);
      dummy.rotation.set(0, seat.side > 0 ? -1.15 : 1.15, 0);
      dummy.scale.setScalar(1.2);
      dummy.updateMatrix();
      pennants.setMatrixAt(n, dummy.matrix);
      pennants.setColorAt(n, new THREE.Color(flagColors[n]));
    });
    pennants.instanceMatrix.needsUpdate = true;
    if (pennants.instanceColor) pennants.instanceColor.needsUpdate = true;
    pennants.frustumCulled = false;
    pennants.name = "v-tennis-pennants";
        arena.add(crowd, pennants);
  }
  function ensureBar() {
    let el = document.getElementById("v-tennis-bar");
    if (el) return el;
    el = document.createElement("div");
    el.id = "v-tennis-bar";
    el.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:62;display:none;align-items:center;gap:18px;min-width:280px;padding:8px 18px;background:#fffaf2;border:4px solid #2f6b45;border-radius:18px;font:800 20px Trebuchet MS,sans-serif;color:#234028;box-shadow:0 4px 0 rgba(0,0,0,.12)";
    document.body.appendChild(el);
    return el;
  }
  function paintBar(m) {
    const el = ensureBar();
    const hud = document.getElementById("a35-hud");
    const on = hud && !hud.classList.contains("hidden") && m && !m.over;
    el.style.display = on ? "flex" : "none";
    if (!m) return;
    const you = m.adv === "you" ? "Ad" : POINTS[Math.min(3, m.you)];
    const opp = m.adv === "opp" ? "Ad" : POINTS[Math.min(3, m.opp)];
    const mid = m.you >= 3 && m.opp >= 3 && !m.adv ? "Deuce" : "Games " + m.youG + "–" + m.oppG;
    el.innerHTML = "<span>You: " + you + "</span><span style=\"color:#2f6b45\">" + mid + "</span><span>" + (m.name || "Opp") + ": " + opp + "</span>";
  }
  function recapHtml(m) {
    const rows = (m.log || []).slice(-6).map((row) => "<li>" + clip(row.cause) + "</li>").join("");
    const title = m.winner === "you" ? "You won the match" : m.name + " took the match";
    return "<div id=\"v-tennis-recap\" style=\"margin-top:8px;text-align:left\"><p style=\"font-weight:800\">" + title + " " + m.youG + "–" + m.oppG + "</p><ul style=\"margin:6px 0 0 18px\">" + rows + "</ul></div>";
  }

  function boot() {
    const game = window.PETennis;
    if (!game || game._vMatch) return;
    game._vMatch = 1;
    game.rules = { scorePoint, freshMatch, statusLine, opponentReturns, clip, OPPONENTS };
    const baseBuild = game.build;
    const baseInit = game.init;
    game.tagline = "A short match with real scoring.";
    game.build = function (shell, arena) {
      baseBuild.call(game, shell, arena);
      const THREE = shell.THREE;
      dressCourt(THREE, arena);
      buildRoster(THREE, arena);
    };
    game.init = function (state, shell) {
      baseInit.call(game, state, shell);
      const arena = state.dyn && state.dyn.parent;
      const roster = arena && arena.userData.roster;
      state._stockBunny = state.bunny;
      if (state._stockBunny) state._stockBunny.visible = false;
      const PE = window.PrincessExplorer;
      const bag = PE && PE.state ? PE.state() : null;
      const prev = bag && bag.tennisOpp;
      const idx = typeof prev === "number" ? (prev + 1) % OPPONENTS.length : 0;
      if (bag) bag.tennisOpp = idx;
      const actor = roster && roster[idx];
      state.actor = actor || state.bunny;
      if (roster) roster.forEach((mesh, i) => { mesh.visible = i === idx; });
      if (state.actor) {
        state.actor.visible = true;
        state.actor.position.set(0, 0, -8.2);
        state.actor.rotation.set(0, 0, 0);
        state.bunny = state.actor;
      }
      const look = OPPONENTS[idx];
      state.match = freshMatch(look.name);
      state.match.line = look.line;
      const THREE = shell.THREE;
      if (window.PrincessExplorer.chars) window.PrincessExplorer.chars.wearPrincess({ frame: "#ff5fa2" });
      if (state.racket) {
        state.racket.visible = false;
        state.racket.traverse((o) => { o.visible = false; });
      }
      if (state.ball) {
        state.ball.name = "v-tennis-ball";
        state.ball.geometry = new THREE.SphereGeometry(0.32, 28, 20);
        state.ball.material = new THREE.MeshLambertMaterial({ map: ballTex(THREE) });
      }
      if (!state.trail || !state.trail.length) {
        state.trail = [];
        for (let i = 0; i < 5; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1 - i * 0.012, 16, 12), new THREE.MeshLambertMaterial({ color: "#e4ff7a", transparent: true, opacity: 0.45 - i * 0.07, depthWrite: false }));
          puff.position.y = -5;
          state.dyn.add(puff);
          state.trail.push(puff);
        }
      }
      state.hist = [];
      state.cause = "";
      state.letT = 0;
      state.toss = 0;
      if (shell.say) shell.say(clip(look.name + ": " + look.line), 1200);
      paintBar(state.match);
    };
    game.update = function (state, dt, input, shell) {
      const m = state.match || (state.match = freshMatch("Pip"));
      const s = shell.P;
      shell.walk(state, input, dt, shell.D(6.2, 6, 6), { x0: -5.8, x1: 5.8, z0: 6.6, z1: 10.2 });
      if (!state.moving && state.fl && state.fl.dir === 1) shell.face(Math.PI, dt * 6);
      state.pz = s.z;
      if (input.hit.act) {
        state.swingHeld = 0.42;
        if (state.swing <= 0) state.swing = 0.3;
      }
      state.swingHeld = Math.max(0, (state.swingHeld || 0) - dt);
      const arm = shell.rArm && shell.rArm();
      if (state.swing > 0) {
        state.swing -= dt;
        const d = 1 - state.swing / 0.3;
        if (arm) {
          arm.rotation.x = -1.2 + Math.sin(d * Math.PI) * -0.8;
          arm.rotation.z = 0.9 - d * 1.6;
        }
      } else if (arm) {
        arm.rotation.x = -0.5;
        arm.rotation.z = 0.35;
      }
      const actor = state.actor || state.bunny;
      if (actor) {
        if (state.tumble > 0) {
          state.tumble -= dt;
          actor.rotation.y += dt * 8;
          actor.position.y = Math.sin((1 - state.tumble) * Math.PI) * 0.35;
        } else {
          actor.rotation.y = 0;
          let aim = 0;
          if (state.fl && state.fl.dir === -1) aim = state.fl.tx;
          else if (state.fl) aim = state.fl.fx * 0.3;
          const step = Math.min(Math.abs(aim - actor.position.x), (state.bs || 4) * dt);
          actor.position.x += step * Math.sign(aim - actor.position.x);
          actor.position.y = 0;
        }
        if (actor.userData.arm) {
          actor.userData.arm.rotation.x = state.bSwing > 0 ? -Math.sin((1 - state.bSwing / 0.3) * Math.PI) * 1.15 : -0.2;
        }
      }
      if (state.bSwing > 0) state.bSwing -= dt;
      const ball = state.ball;
      if (state.letT > 0) {
        state.letT -= dt;
        if (shell.say && state.letT > 0.55) shell.say(clip("Let. Replay the serve"), 400);
        paintBar(m);
        return;
      }
      if (!state.fl) {
        state.wait = (state.wait == null ? 1 : state.wait) - dt;
        if (state.ring) state.ring.visible = false;
        if (state.wait <= 0 && !m.over) game.serve(state, shell);
        if (ball && actor) {
          ball.position.set(actor.position.x + 0.35, state.toss > 0 ? 1.6 : 1.15, -7.8);
          if (state.shadow) state.shadow.position.set(ball.position.x, 0.06, ball.position.z);
        }
        paintBar(m);
        return;
      }
      const flight = state.fl;
      flight.t += dt;
      const c = Math.min(1.25, flight.t / flight.T);
      const x = flight.fx + (flight.tx - flight.fx) * Math.min(1, c);
      const z = flight.fz + (flight.tz - flight.fz) * Math.min(1, c);
      let y = 1.1;
      if (c < 0.7) {
        const d = c / 0.7;
        y = 1.1 * (1 - d) + 3.2 * (flight.arc || 2) * d * (1 - d);
      } else {
        const d = (c - 0.7) / 0.3;
        y = Math.max(0.2, 2.2 * d * (1 - d) + d * 0.8);
      }
      if (flight.spin === "slice") y *= 0.85;
      if (ball) {
        ball.position.set(x, y, z);
        state.hist = state.hist || [];
        state.hist.unshift([x, y, z]);
        if (state.hist.length > 12) state.hist.pop();
        (state.trail || []).forEach((puff, i) => {
          const sample = state.hist[(i + 1) * 2];
          if (sample) puff.position.set(sample[0], sample[1], sample[2]);
          else puff.position.y = -5;
        });
      }
      if (state.shadow) state.shadow.position.set(x, 0.06, z);
      if (state.ring && flight.dir === 1) {
        state.ring.visible = true;
        state.ring.position.set(flight.tx, 0.07, flight.tz);
      }
      if (flight.dir === 1 && window.sportPill) {
        sportPill(c > 0.8 ? "NOW" : "WAIT", c > 0.8 ? "●" : "▲", c > 0.8 ? "#a67c00" : "#c2185b");
      }
      if (flight.dir === 1 && !flight.net && flight.fz > 0 && z <= 0 && y < 0.95) {
        flight.net = 1;
        state.fl = null;
        state.letT = 0.7;
        state.wait = 0.4;
        m.log.push({ who: "let", cause: "Let. Ball clipped the net" });
        paintBar(m);
        return;
      }
      if (flight.dir === 1 && c >= 1 && !flight.done) {
        flight.done = true;
        const nearX = Math.abs(s.x - flight.tx) < (state.reach || 1.7);
        const nearZ = Math.abs(s.z - flight.tz) < 1.6;
        if (nearX && nearZ) {
          const power = state.swingHeld > 0;
          state.swing = 0.3;
          state.rally = (state.rally || 0) + 1;
          shell.stat("ret");
          shell.best("rally", state.rally);
          const place = s.x - flight.tx;
          const wide = Math.abs(place) > 0.35;
          const targetX = wide ? (place > 0 ? -4.2 : 4.2) : shell.rnd(-2.2, 2.2);
          const spin = power ? "kick" : "slice";
          if (power) shell.stat("pow");
          shell.add(power ? 2 : 1, power ? "Power shot" : "Nice return", s.x, 2.2, s.z, power ? "#ff3f8e" : "#2e8b57");
          game.launch(state, shell, { x: s.x, z: s.z }, { x: targetX, z: -8.2 }, (state.T || 2) * (power ? 0.75 : 1), -1, power);
          if (state.fl) {
            state.fl.spin = spin;
            state.fl.wide = wide;
            state.fl.arc = spin === "kick" ? 1.3 : 2.3;
          }
        } else {
          const cause = !nearX ? "You were too far" : "You stood too deep";
          scorePoint(m, "opp");
          m.log.push({ who: "opp", cause: cause });
          state.cause = cause;
          state.rally = 0;
          shell.say(clip(cause), 800);
          shell.sfx("boop");
          state.fl = null;
          state.wait = 1.1;
        }
      }
      const back = state.fl;
      if (back && back.dir === -1 && back.t / back.T >= 1 && !back.done) {
        back.done = true;
        const reached = actor && Math.abs(actor.position.x - back.tx) < 1.35;
        const now = state.t || 0;
        const made = reached && opponentReturns(m, !!back.wide, now);
        if (made) {
          state.bSwing = 0.3;
          const spread = shell.D(2.4, 3.4, 4.2);
          game.launch(state, shell, { x: back.tx, z: -8.2 }, { x: shell.rnd(-spread, spread), z: state.pz }, state.T || 2, 1, false);
          if (state.fl) state.fl.arc = 2;
        } else {
          const cause = back.wide ? "You placed it wide" : "Opp could not reach";
          scorePoint(m, "you");
          m.log.push({ who: "you", cause: cause });
          shell.stat("win");
          shell.add(2, "Winner", back.tx, 2.2, -8.2, "#ff9f1a");
          shell.say(clip(cause), 800);
          state.fl = null;
          state.wait = 1.15;
          state.rally = 0;
        }
      }
      if (state.fl && state.fl.done && state.fl.t / state.fl.T >= 1.2) {
        state.fl = null;
        state.wait = 0.9;
      }
      if (m.over && !state.ended) {
        state.ended = true;
        state.time = 0.05;
        if (window.sportPill) sportPill(m.winner === "you" ? "YOU WIN" : "GAME OVER", "★", "#2f6b45");
        const bar = document.getElementById("v-tennis-bar");
        if (bar) bar.style.display = "none";
      }
      paintBar(m);
    };
    game.onFinish = function (state) {
      if (window.PrincessExplorer.chars) window.PrincessExplorer.chars.restorePrincess();
      const m = state && state.match;
      if (!m) return;
      const bar = document.getElementById("v-tennis-bar");
      if (bar) bar.style.display = "none";
      setTimeout(function () {
        const card = document.getElementById("a35-card");
        if (!card || document.getElementById("v-tennis-recap")) return;
        card.insertAdjacentHTML("beforeend", recapHtml(m));
      }, 30);
    };
    game.cam = function (state, shell) {
      const ball = state.ball && state.ball.position;
      const player = shell && shell.P;
      const x = player ? player.x * 0.55 : (ball ? ball.x * 0.3 : 0);
      const z = player ? player.z + 3.4 : 11.5;
      const lookX = ball ? ball.x * 0.45 : 0;
      const lookZ = ball ? ball.z : 0;
      return [x, 3.5, z, lookX, 1.2, lookZ];
    };
    if (window.PESports && !window.PESports._tennisWrap) {
      const close = window.PESports.close;
      window.PESports.close = function () {
        if (window.PrincessExplorer.chars) window.PrincessExplorer.chars.restorePrincess();
        return close.apply(this, arguments);
      };
      window.PESports._tennisWrap = 1;
    }
  }
  window.PETennisRules = { freshMatch, scorePoint, pointText, statusLine, opponentReturns, clip, OPPONENTS };
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
