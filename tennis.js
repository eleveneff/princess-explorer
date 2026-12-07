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
    c.width = 512;
    c.height = 1024;
    const g = c.getContext("2d");
    g.fillStyle = "#3f9a56";
    g.fillRect(0, 0, 512, 1024);
    g.fillStyle = "#4eae68";
    for (let y = 0; y < 1024; y += 28) g.fillRect(0, y, 512, 14);
    g.strokeStyle = "#f7f4ee";
    g.lineWidth = 10;
    g.strokeRect(36, 36, 440, 952);
    g.beginPath();
    g.moveTo(36, 512);
    g.lineTo(476, 512);
    g.stroke();
    g.strokeRect(36, 250, 440, 524);
    g.beginPath();
    g.moveTo(256, 250);
    g.lineTo(256, 774);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(148, 36);
    g.lineTo(148, 250);
    g.moveTo(364, 36);
    g.lineTo(364, 250);
    g.moveTo(148, 774);
    g.lineTo(148, 988);
    g.moveTo(364, 774);
    g.lineTo(364, 988);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function paintNet(THREE) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 256, 128);
    g.strokeStyle = "rgba(255,255,255,0.92)";
    g.lineWidth = 2;
    for (let x = 4; x < 256; x += 10) {
      g.beginPath();
      g.moveTo(x, 4);
      g.lineTo(x, 124);
      g.stroke();
    }
    for (let y = 4; y < 128; y += 10) {
      g.beginPath();
      g.moveTo(4, y);
      g.lineTo(252, y);
      g.stroke();
    }
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 8;
    g.strokeRect(2, 2, 252, 124);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function lambert(THREE, color) {
    return new THREE.MeshLambertMaterial({ color: color });
  }
  function add(THREE, parent, geo, color, x, y, z) {
    const mesh = new THREE.Mesh(geo, lambert(THREE, color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function keepSkin(mat, dress) {
    if (!mat || !mat.color) return mat;
    const c = mat.clone();
    const hex = c.color.getHexString();
    const r = c.color.r, g = c.color.g, b = c.color.b;
    const skin = hex === "ffdcc6" || (r > 0.9 && g > 0.7 && b > 0.55 && r > g);
    if (skin || hex === "4a2a3c") return c;
    if (hex === "ff8ec8" || hex === "fff5f8" || hex === "ff5fa2" || hex === "ff3f8e") c.color.set(dress);
    return c;
  }
  function visor(THREE, parent, color, y) {
    const band = add(THREE, parent, new THREE.TorusGeometry(0.13, 0.022, 10, 22), color, 0, y, 0.08);
    band.rotation.x = Math.PI / 2.4;
    const brim = add(THREE, parent, new THREE.SphereGeometry(0.08, 12, 8), color, 0, y - 0.02, 0.16);
    brim.scale.set(1.1, 0.22, 0.55);
    return band;
  }
  function wrist(THREE, parent, color) {
    [-0.28, 0.28].forEach((x) => add(THREE, parent, new THREE.SphereGeometry(0.045, 10, 8), color, x, 0.95, 0.08));
  }
  function racket(THREE, parent, color) {
    const g = new THREE.Group();
    g.position.set(0.34, 0.62, 0.16);
    add(THREE, g, new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), "#f4efe4", 0, 0.16, 0);
    const hoop = add(THREE, g, new THREE.TorusGeometry(0.16, 0.02, 8, 18), color, 0, 0.48, 0);
    hoop.rotation.y = Math.PI / 2;
    parent.add(g);
    parent.userData.rk = g;
    return g;
  }
  function makeBunny(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-pip";
    add(THREE, g, new THREE.SphereGeometry(0.34, 22, 16), look.fur, 0, 0.72, 0).scale.set(1, 1.05, 0.92);
    add(THREE, g, new THREE.SphereGeometry(0.24, 20, 16), look.fur, 0, 1.22, 0.04);
    [-1, 1].forEach((s) => {
      const ear = add(THREE, g, new THREE.SphereGeometry(0.06, 12, 10), look.fur, s * 0.1, 1.62, 0);
      ear.scale.set(0.7, 2.4, 0.45);
      const inner = add(THREE, g, new THREE.SphereGeometry(0.035, 10, 8), look.inner, s * 0.1, 1.6, 0.03);
      inner.scale.set(0.45, 1.7, 0.2);
    });
    add(THREE, g, new THREE.SphereGeometry(0.08, 12, 10), look.inner, 0, 0.7, -0.28);
    const skirt = add(THREE, g, new THREE.SphereGeometry(0.38, 18, 14), look.dress, 0, 0.58, 0);
    skirt.scale.set(1.15, 0.45, 1.15);
    visor(THREE, g, look.band, 1.28);
    wrist(THREE, g, look.trim);
    racket(THREE, g, look.dress);
    return g;
  }
  function makeFox(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-fern";
    add(THREE, g, new THREE.SphereGeometry(0.32, 22, 16), look.fur, 0, 0.7, 0).scale.set(1, 1.08, 0.9);
    add(THREE, g, new THREE.SphereGeometry(0.22, 20, 16), look.fur, 0, 1.18, 0.06);
    add(THREE, g, new THREE.SphereGeometry(0.1, 12, 10), look.inner, 0, 1.12, 0.2);
    [-1, 1].forEach((s) => {
      const ear = add(THREE, g, new THREE.ConeGeometry(0.07, 0.2, 12), look.fur, s * 0.12, 1.42, 0);
      add(THREE, g, new THREE.ConeGeometry(0.035, 0.1, 10), look.inner, s * 0.12, 1.4, 0.02);
    });
    const tail = add(THREE, g, new THREE.SphereGeometry(0.1, 12, 10), look.fur, 0, 0.62, -0.32);
    tail.scale.set(0.7, 0.7, 1.6);
    add(THREE, g, new THREE.SphereGeometry(0.05, 10, 8), look.inner, 0, 0.62, -0.46);
    const skirt = add(THREE, g, new THREE.SphereGeometry(0.36, 18, 14), look.dress, 0, 0.52, 0);
    skirt.scale.set(1.2, 0.42, 1.2);
    const band = add(THREE, g, new THREE.TorusGeometry(0.18, 0.03, 8, 18), look.band, 0, 1.32, 0);
    band.rotation.x = Math.PI / 2.2;
    wrist(THREE, g, look.trim);
    racket(THREE, g, look.trim);
    return g;
  }
  function makeFriend(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-lila";
    const PE = window.PrincessExplorer;
    if (PE && PE.princess) {
      const body = PE.princess.clone(true);
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      body.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const next = mats.map((m) => keepSkin(m, look.dress));
        o.material = Array.isArray(o.material) ? next : next[0];
      });
      g.add(body);
      const box = new THREE.Box3().setFromObject(body);
      visor(THREE, g, look.band, box.max.y - 0.2);
    } else {
      add(THREE, g, new THREE.SphereGeometry(0.28, 20, 16), look.dress, 0, 0.7, 0);
      add(THREE, g, new THREE.SphereGeometry(0.2, 20, 16), look.skin, 0, 1.25, 0);
      visor(THREE, g, look.band, 1.42);
    }
    wrist(THREE, g, look.trim);
    racket(THREE, g, look.dress);
    return g;
  }
  function buildRoster(THREE, arena) {
    const makers = { princess: makeFriend, bunny: makeBunny, fox: makeFox };
    const roster = OPPONENTS.map((look) => {
      const mesh = makers[look.kind](THREE, look);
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
      if (!o.isMesh || !o.geometry || !o.geometry.parameters || !o.material || !o.material.color) return;
      if (o.material.color.getHexString() !== "ffffff") return;
      const p = o.geometry.parameters;
      if (p.height != null && p.height < 0.2) o.visible = false;
      if (p.height != null && p.height > 0.6 && p.height < 1.1 && p.depth != null && p.depth < 0.1) o.visible = false;
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 21.2), new THREE.MeshLambertMaterial({ map: paintCourt(THREE) }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.1;
    floor.name = "v-tennis-floor";
    const net = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 0.9), new THREE.MeshLambertMaterial({ map: paintNet(THREE), transparent: true, side: THREE.DoubleSide, alphaTest: 0.2 }));
    net.position.set(0, 0.62, 0);
    net.name = "v-tennis-net";
    arena.add(floor, net);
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
      if (state.ball) state.ball.name = "v-tennis-ball";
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
        if (actor.userData.rk) {
          actor.userData.rk.rotation.z = state.bSwing > 0 ? -Math.sin((1 - state.bSwing / 0.3) * Math.PI) * 1.2 : 0;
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
      if (ball) ball.position.set(x, y, z);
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
    game.cam = function (state) {
      const ball = state.ball && state.ball.position;
      const x = ball ? ball.x * 0.35 : 0;
      const z = ball ? ball.z : 4;
      return [x, 4.8, z + 8.2, x * 0.25, 1.05, z - 1.5];
    };
  }
  window.PETennisRules = { freshMatch, scorePoint, pointText, statusLine, opponentReturns, clip, OPPONENTS };
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
