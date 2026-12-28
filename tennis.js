/* Upgrades the existing Tennis Rally (id "tennis") in place.
   Same game, gate, controls, and coin cap. Adds outfits, opponents,
   real scoring, a ball-follow camera, and a clearer court. */
(function () {
  const POINTS = ["Love", "15", "30", "40"];
  const OPPONENTS = window.PEMatch.looks;
  const _texCache = { court: null, net: null, ball: null, sky: null };
  const _fxCache = { arena: null, impactRing: null, impactSparks: null, bounceRing: null };
  const _listeners = [];
  let _recapTimer = null;
  let _oppPickFn = null;

  function reducedMotion() {
    if (typeof window === "undefined") return false;
    if (window.__videoPause) return true;
    const PE = window.PrincessExplorer;
    if (PE && PE.reduceMotion) return true;
    if (PE && PE.state && PE.state().reduceMotion) return true;
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (_e) { /* matchMedia optional in Node */ }
    return false;
  }
  function trackListener(target, type, fn, opts) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, opts);
    _listeners.push([target, type, fn, opts]);
  }
  function removeAllListeners() {
    for (let i = _listeners.length - 1; i >= 0; i--) {
      const entry = _listeners[i];
      if (entry[0] && entry[0].removeEventListener) entry[0].removeEventListener(entry[1], entry[2], entry[3]);
    }
    _listeners.length = 0;
  }
  function clearFxCache() {
    _fxCache.arena = null;
    _fxCache.impactRing = null;
    _fxCache.impactSparks = null;
    _fxCache.bounceRing = null;
  }
  function getFxRefs(arena) {
    if (!arena) return _fxCache;
    if (_fxCache.arena !== arena) {
      _fxCache.arena = arena;
      _fxCache.impactRing = arena.getObjectByName("v-tennis-impact-ring") || null;
      _fxCache.impactSparks = arena.getObjectByName("v-tennis-impact-sparks") || null;
      _fxCache.bounceRing = arena.getObjectByName("v-tennis-bounce-ring") || null;
    } else {
      if (!_fxCache.impactRing) _fxCache.impactRing = arena.getObjectByName("v-tennis-impact-ring") || null;
      if (!_fxCache.impactSparks) _fxCache.impactSparks = arena.getObjectByName("v-tennis-impact-sparks") || null;
      if (!_fxCache.bounceRing) _fxCache.bounceRing = arena.getObjectByName("v-tennis-bounce-ring") || null;
    }
    return _fxCache;
  }
  function disposeSharedTextures() {
    ["court", "net", "ball", "sky"].forEach((k) => {
      const tex = _texCache[k];
      if (tex) {
        if (tex.userData) tex.userData.shared = false;
        if (tex.dispose) tex.dispose();
        _texCache[k] = null;
      }
    });
  }
  function ensurePhoneStyle() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById("v-tennis-phone-style")) return;
    const style = document.createElement("style");
    style.id = "v-tennis-phone-style";
    style.textContent =
      "@media (max-width:560px){" +
      "#v-tennis-bar{min-width:0!important;max-width:calc(100vw - 16px)!important;width:auto!important;flex-wrap:wrap!important;justify-content:center!important;gap:4px 10px!important;padding:6px 12px!important;font-size:14px!important;line-height:1.2!important;bottom:max(140px,calc(env(safe-area-inset-bottom,0px) + 140px))!important;pointer-events:none!important;border-width:3px!important;border-radius:16px!important;box-sizing:border-box!important;text-align:center!important}" +
      "#v-tennis-recap{font-size:13px!important;max-height:42vh!important;overflow-y:auto!important}" +
      "#v-match-picker{max-width:calc(100vw - 24px)!important;gap:4px!important;padding:6px 8px!important;font-size:11px!important}" +
      "}" +
      "@media (prefers-reduced-motion:reduce){#v-tennis-bar,#v-tennis-recap{transition:none!important;animation:none!important}}";
    document.head.appendChild(style);
  }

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
    if (_texCache.court) return _texCache.court;
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 1280;
    const g = c.getContext("2d");
    g.fillStyle = "#f3d7b0";
    g.fillRect(0, 0, 720, 1280);
    g.fillStyle = "#e7b89a";
    g.fillRect(70, 70, 580, 1140);
    const court = { x: 110, y: 120, w: 500, h: 1040 };
    g.fillStyle = "#cc6852";
    g.fillRect(court.x, court.y, court.w, court.h);
    g.fillStyle = "#c25c47";
    g.fillRect(court.x + 18, court.y + 18, court.w - 36, court.h - 36);
    const alley = court.w * (4.5 / 36);
    const mid = court.y + court.h / 2;
    const service = court.h * (21 / 78);
    function drawCourtLines(color, wMain, wMark) {
      g.strokeStyle = color;
      g.lineWidth = wMain;
      g.lineJoin = "round";
      g.strokeRect(court.x, court.y, court.w, court.h);
      g.strokeRect(court.x + alley, court.y, court.w - alley * 2, court.h);
      g.beginPath();
      g.moveTo(court.x, mid);
      g.lineTo(court.x + court.w, mid);
      g.stroke();
      g.strokeRect(court.x + alley, mid - service, court.w - alley * 2, service * 2);
      g.beginPath();
      g.moveTo(court.x + court.w / 2, mid - service);
      g.lineTo(court.x + court.w / 2, mid + service);
      g.stroke();
      g.lineWidth = wMark;
      g.beginPath();
      g.moveTo(court.x + court.w / 2, court.y);
      g.lineTo(court.x + court.w / 2, court.y + 28);
      g.moveTo(court.x + court.w / 2, court.y + court.h);
      g.lineTo(court.x + court.w / 2, court.y + court.h - 28);
      g.stroke();
    }
    drawCourtLines("rgba(104,42,28,0.42)", 14, 10);
    drawCourtLines("#ffffff", 10, 7);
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
    tex.userData = tex.userData || {};
    tex.userData.shared = true;
    _texCache.court = tex;
    return _texCache.court;
  }
  function paintNet(THREE) {
    if (_texCache.net) return _texCache.net;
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
    tex.userData = tex.userData || {};
    tex.userData.shared = true;
    _texCache.net = tex;
    return _texCache.net;
  }
  function ballTex(THREE) {
    if (_texCache.ball) return _texCache.ball;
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
    tex.userData = tex.userData || {};
    tex.userData.shared = true;
    _texCache.ball = tex;
    return _texCache.ball;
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
    if (arena.getObjectByName("v-tennis-floor")) {
      dressSky(THREE, arena);
      dressCrowd(THREE, arena);
      if (window.PEMatch && window.PEMatch.addDaylightRig) window.PEMatch.addDaylightRig(THREE, arena);
      return;
    }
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
    if (window.PEMatch && window.PEMatch.addDaylightRig) window.PEMatch.addDaylightRig(THREE, arena);
  }
  function dressSky(THREE, arena) {
    if (arena.getObjectByName("v-tennis-sky")) return;
    let tex = _texCache.sky;
    if (!tex) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 512;
      const g = c.getContext("2d");
      const sky = g.createLinearGradient(0, 0, 0, 512);
      sky.addColorStop(0, "#4a96dc");
      sky.addColorStop(0.28, "#77bdf2");
      sky.addColorStop(0.48, "#bfe2fa");
      sky.addColorStop(0.62, "#f3ece0");
      sky.addColorStop(1, "#e8d2b6");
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
      tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.userData = tex.userData || {};
      tex.userData.shared = true;
      _texCache.sky = tex;
    }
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
    window.PEMatch.placeBears(THREE, arena, "court");
    // Cache bear-crowd meshes for gentle cheering bob on scored points (0 extra draws/tris)
    arena.userData.cheerMeshes = [
      arena.getObjectByName("v-tennis-crowd"),
      arena.getObjectByName("v-match-faces"),
      arena.getObjectByName("v-match-shirts"),
      arena.getObjectByName("v-tennis-pennants")
    ].filter(Boolean);
    arena.userData.cheerBaseY = arena.userData.cheerMeshes.map((o) => o.position.y);

    // Pooled golden power-shot impact ring & tiny sparkle starburst (~32 tris total, hidden when idle)
    if (!arena.getObjectByName("v-tennis-impact-ring")) {
      const impactRing = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.56, 16),
        new THREE.MeshBasicMaterial({ color: "#ffe066", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
      );
      impactRing.name = "v-tennis-impact-ring";
      impactRing.visible = false;
      impactRing.renderOrder = 10;
      arena.add(impactRing);

      const spPos = new Float32Array([
        0.55, 0, 0,  -0.55, 0, 0,  0, 0.55, 0,  0, -0.55, 0,
        0.38, 0.38, 0,  -0.38, 0.38, 0,  0.38, -0.38, 0,  -0.38, -0.38, 0
      ]);
      const spGeo = new THREE.BufferGeometry();
      spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
      const impactSparks = new THREE.Points(
        spGeo,
        new THREE.PointsMaterial({ color: "#fff29e", size: 0.28, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true })
      );
      impactSparks.name = "v-tennis-impact-sparks";
      impactSparks.visible = false;
      impactSparks.renderOrder = 11;
      arena.add(impactSparks);

      const bRing = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.34, 14),
        new THREE.MeshBasicMaterial({ color: "#fff0d6", transparent: true, opacity: 0.75, depthWrite: false, side: THREE.FrontSide })
      );
      bRing.rotation.x = -Math.PI / 2;
      bRing.position.set(0, 0.06, 0);
      bRing.name = "v-tennis-bounce-ring";
      bRing.visible = false;
      bRing.renderOrder = 9;
      arena.add(bRing);
    }
    clearFxCache();
    getFxRefs(arena);
  }
  function paintBar(m) {
    ensurePhoneStyle();
    window.PEMatch.paintTennis(m);
  }
  function recapHtml(m) {
    return window.PEMatch.tennisRecap(m);
  }

  function boot() {
    const game = window.PETennis;
    if (!game || game._vMatch) return;
    game._vMatch = 1;
    game.rules = { scorePoint, freshMatch, statusLine, opponentReturns, clip, OPPONENTS };
    const baseBuild = game.build;
    const baseInit = game.init;
    let _prevDyn = null;
    const _disposedDyns = typeof WeakSet !== "undefined" ? new WeakSet() : null;
    function disposeDynOnce(dyn) {
      if (!dyn) return;
      const disposeGpu = window.PEMatch && window.PEMatch.disposeObjectGpu;
      if (!disposeGpu) return;
      if (_disposedDyns) {
        if (_disposedDyns.has(dyn)) return;
        _disposedDyns.add(dyn);
      } else {
        if (dyn.userData && dyn.userData._peDisposed) return;
        dyn.userData = dyn.userData || {};
        dyn.userData._peDisposed = true;
      }
      disposeGpu(dyn);
    }
    ensurePhoneStyle();
    game.tagline = "A short match with real scoring.";
    game.build = function (shell, arena) {
      clearFxCache();
      baseBuild.call(game, shell, arena);
      const THREE = shell.THREE;
      dressCourt(THREE, arena);
      buildRoster(THREE, arena);
    };
    game.init = function (state, shell) {
      if (_recapTimer) {
        clearTimeout(_recapTimer);
        _recapTimer = null;
      }
      // Dispose any orphaned previous session dyn group (e.g. lobby init replaced by start())
      if (_prevDyn && _prevDyn !== state.dyn) {
        disposeDynOnce(_prevDyn);
        _prevDyn = null;
      }
      baseInit.call(game, state, shell);
      _prevDyn = state.dyn || null;
      if (window.PEMatch && window.PEMatch.parkScene) window.PEMatch.parkScene(state.dyn && state.dyn.parent);
      const arena = state.dyn && state.dyn.parent;
      if (arena && window.PEMatch && window.PEMatch.parkScene) window.PEMatch.parkScene(arena);
      if (arena && !arena.userData.roster) buildRoster(shell.THREE, arena);
      const roster = arena && arena.userData.roster;
      if (roster && window.PEMatch && window.PEMatch.contact) roster.forEach((m) => window.PEMatch.contact(shell.THREE, m, 0.38));
      state._stockBunny = state.bunny;
      if (state._stockBunny) state._stockBunny.visible = false;
      const PE = window.PrincessExplorer;
      const bag = PE && PE.state ? PE.state() : null;
      const idx = window.PEMatch.rotate(bag, "tennisOpp");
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
        if (state.ball.userData && state.ball.userData._peBallOwn) {
          if (state.ball.geometry && state.ball.geometry.dispose) state.ball.geometry.dispose();
          if (state.ball.material) {
            if (state.ball.material.map && state.ball.material.map.isCanvasTexture && !(state.ball.material.map.userData && state.ball.material.map.userData.shared) && state.ball.material.map.dispose) state.ball.material.map.dispose();
            if (state.ball.material.dispose) state.ball.material.dispose();
          }
        }
        state.ball.geometry = new THREE.SphereGeometry(0.32, 28, 20);
        state.ball.material = new THREE.MeshLambertMaterial({ map: ballTex(THREE) });
        state.ball.userData._peBallOwn = true;
      }
      if (!state.trail || !state.trail.length || !state.trail[0] || !state.trail[0].parent) {
        state.trail = [];
        for (let i = 0; i < 6; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12 - i * 0.013, 14, 10), new THREE.MeshLambertMaterial({ color: "#e4ff7a", transparent: true, opacity: 0.55 - i * 0.07, depthWrite: false }));
          puff.position.y = -5;
          state.dyn.add(puff);
          state.trail.push(puff);
        }
      }
      if (!state.timingRing || !state.timingRing.parent) {
        const tr = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
        tr.rotation.x = -Math.PI / 2;
        tr.position.y = 0.08;
        tr.visible = false;
        state.dyn.add(tr);
        state.timingRing = tr;
      }
      state.hist = [];
      state.cause = "";
      state.letT = 0;
      state.toss = 0;
      state.hitStop = 0;
      state.swingTier = null;
      state.trailGold = false;
      if (shell.say) shell.say(clip(look.name + ": " + look.line), 1200);
      paintBar(state.match);
      _oppPickFn = function (nextIdx, sportId) {
        if (sportId !== "tennis") return;
        const r2 = arena && arena.userData.roster;
        const nextActor = r2 && r2[nextIdx];
        if (r2) r2.forEach((mesh, i) => { mesh.visible = i === nextIdx; });
        if (nextActor) {
          state.actor = nextActor;
          state.actor.visible = true;
          state.actor.position.set(0, 0, -8.2);
          state.actor.rotation.set(0, 0, 0);
          state.bunny = state.actor;
        }
        const nextLook = OPPONENTS[nextIdx];
        if (nextLook && state.match) {
          state.match.name = nextLook.name;
          state.match.line = nextLook.line;
          paintBar(state.match);
          if (shell.say) shell.say(clip(nextLook.name + ": " + nextLook.line), 900);
        }
      };
      window.PEMatch.onOppPick = _oppPickFn;
      if (window.PEMatch.mountLobbyPicker) window.PEMatch.mountLobbyPicker("tennis", "tennisOpp");
    };
    game.update = function (state, dt, input, shell) {
      if (typeof window !== "undefined" && window.__videoPause) return;
      const rm = reducedMotion();
      const m = state.match || (state.match = freshMatch("Pip"));
      const _tArena = state.dyn && state.dyn.parent;
      if (_tArena && window.PEMatch && window.PEMatch.parkScene) window.PEMatch.parkScene(_tArena);
      if (state.hitStop > 0) {
        if (rm) state.hitStop = 0;
        else {
          state.hitStop = Math.max(0, state.hitStop - dt);
          return;
        }
      }
      const s = shell.P;
      shell.walk(state, input, dt, shell.D(6.2, 6, 6), { x0: -5.8, x1: 5.8, z0: 6.6, z1: 10.2 });
      if (!state.moving && state.fl && state.fl.dir === 1) shell.face(Math.PI, dt * 6);
      state.pz = s.z;
      if (input.hit.act) {
        const fc = state.fl && state.fl.dir === 1 ? state.fl.t / state.fl.T : 0;
        state.swingTier = (fc >= 0.78 && fc <= 1.12) ? "sweet" : "safe";
        state.swingHeld = 0.42;
        if (state.swing <= 0) state.swing = 0.3;
      }
      state.swingHeld = Math.max(0, (state.swingHeld || 0) - dt);
      const arm = shell.rArm && shell.rArm();
      if (state.swing > 0) {
        state.swing -= dt;
        const d = 1 - state.swing / 0.3;
        const sq = Math.sin(d * Math.PI);
        if (shell.princess) {
          if (rm) shell.princess.scale.set(1, 1, 1);
          else shell.princess.scale.set(1 + sq * 0.05, 1 - sq * 0.04, 1 + sq * 0.05);
        }
        if (arm) {
          arm.rotation.x = -1.2 + sq * -0.8;
          arm.rotation.z = 0.9 - d * 1.6;
        }
      } else {
        if (shell.princess && shell.princess.scale.x !== 1) shell.princess.scale.set(1, 1, 1);
        if (arm) {
          arm.rotation.x = -0.5;
          arm.rotation.z = 0.35;
        }
      }
      const actor = state.actor || state.bunny;
      if (actor) {
        if (state.tumble > 0) {
          state.tumble -= dt;
          if (rm) {
            actor.rotation.y = 0;
            actor.position.y = 0;
          } else {
            actor.rotation.y += dt * 8;
            actor.position.y = Math.sin((1 - state.tumble) * Math.PI) * 0.35;
          }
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
      // Golden power-shot impact ring/sparkle animation
      const fxArena = state.dyn && state.dyn.parent;
      if (fxArena) {
        const fx = getFxRefs(fxArena);
        const iRing = fx.impactRing;
        const iSparks = fx.impactSparks;
        if (!rm && state.impactT > 0) {
          state.impactT = Math.max(0, state.impactT - dt);
          const p = 1 - state.impactT / 0.38;
          if (iRing) {
            iRing.visible = state.impactT > 0;
            iRing.scale.setScalar(0.75 + p * 1.45);
            iRing.material.opacity = (1 - p) * 0.92;
          }
          if (iSparks) {
            iSparks.visible = state.impactT > 0;
            iSparks.scale.setScalar(0.8 + p * 1.65);
            iSparks.material.opacity = (1 - p) * 0.95;
          }
        } else {
          if (rm) state.impactT = 0;
          if (iRing) iRing.visible = false;
          if (iSparks) iSparks.visible = false;
        }
        const bRing = fx.bounceRing;
        if (bRing) {
          if (!rm && state.bounceT > 0) {
            state.bounceT = Math.max(0, state.bounceT - dt);
            const bp = 1 - state.bounceT / 0.28;
            bRing.visible = state.bounceT > 0;
            bRing.scale.setScalar(0.6 + bp * 1.4);
            bRing.material.opacity = (1 - bp) * 0.72;
          } else {
            if (rm) state.bounceT = 0;
            bRing.visible = false;
          }
        }
        // Gentle bear-crowd cheering bob on scored points (0 extra draws/tris)
        if (fxArena.userData.cheerMeshes && fxArena.userData.cheerBaseY) {
          const cm = fxArena.userData.cheerMeshes;
          const by = fxArena.userData.cheerBaseY;
          if (!rm && state.cheerT > 0) {
            state.cheerT = Math.max(0, state.cheerT - dt);
            const fade = Math.min(1, state.cheerT / 0.4);
            const hop = Math.abs(Math.sin(state.cheerT * 13.0)) * 0.28 * fade;
            for (let i = 0; i < cm.length; i++) cm[i].position.y = by[i] + hop;
          } else {
            if (rm) state.cheerT = 0;
            for (let i = 0; i < cm.length; i++) cm[i].position.y = by[i];
          }
        }
      }
      const ball = state.ball;
      if (window.PEMatch.holdLet(state, dt)) {
        if (shell.say && state.letT > 0.55) shell.say(clip("Let. Replay the serve"), 400);
        paintBar(m);
        return;
      }
      const turn = window.PEMatch.holdWait(state, dt, m.over);
      if (turn !== "live") {
        if (state.ring) state.ring.visible = false;
        if (state.timingRing) state.timingRing.visible = false;
        if (turn === "serve") game.serve(state, shell);
        if (ball && actor) {
          ball.position.set(actor.position.x + 0.35, state.toss > 0 ? 1.6 : 1.15, -7.8);
          if (state.shadow) state.shadow.position.set(ball.position.x, 0.06, ball.position.z);
        }
        paintBar(m);
        return;
      }
      const flight = state.fl;
      const _tBag = window.PrincessExplorer && window.PrincessExplorer.state ? window.PrincessExplorer.state() : null;
      flight.t += dt * (window.PEMatch && window.PEMatch.paceMul ? window.PEMatch.paceMul(_tBag) : 1);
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
          const sample = !rm && state.hist[(i + 1) * 2];
          if (sample) {
            puff.position.set(sample[0], sample[1], sample[2]);
            puff.material.color.set(state.trailGold ? "#ffd84a" : "#e4ff7a");
          } else {
            puff.position.y = -5;
          }
        });
      }
      if (state.shadow) state.shadow.position.set(x, 0.06, z);
      if (state.ring && flight.dir === 1) {
        state.ring.visible = true;
        state.ring.position.set(flight.tx, 0.07, flight.tz);
        state.ring.material.color.set(c >= 0.78 ? "#ffd84a" : "#ff5fa2");
      } else if (state.ring) {
        state.ring.visible = false;
      }
      if (state.timingRing && flight.dir === 1) {
        state.timingRing.visible = true;
        state.timingRing.position.set(flight.tx, 0.08, flight.tz);
        state.timingRing.scale.setScalar(rm ? 1 : Math.max(0.55, 1.85 - Math.min(1.15, c) * 0.95));
        state.timingRing.material.color.set(c >= 0.78 ? "#ffd84a" : "#ffffff");
      } else if (state.timingRing) {
        state.timingRing.visible = false;
      }
      if (flight.dir === 1 && window.sportPill) {
        sportPill(c >= 0.78 ? "SWEET!" : "WAIT", c >= 0.78 ? "★" : "▲", c >= 0.78 ? "#a67c00" : "#c2185b");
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
          state.swingHeld = 0;
          state.swingTier = null;
          state.trailGold = power;
          const hitArena = state.dyn && state.dyn.parent;
          if (!rm && hitArena) {
            const br = getFxRefs(hitArena).bounceRing;
            if (br) { br.position.set(flight.tx, 0.06, flight.tz); br.visible = true; br.scale.setScalar(0.6); state.bounceT = 0.28; }
          }
          if (power && !rm) {
            state.hitStop = 0.055;
            state.impactT = 0.38;
            if (hitArena) {
              const fxHit = getFxRefs(hitArena);
              const iRing = fxHit.impactRing;
              const iSparks = fxHit.impactSparks;
              if (iRing) { iRing.position.set(s.x, 1.2, s.z); iRing.visible = true; iRing.scale.setScalar(0.8); }
              if (iSparks) { iSparks.position.set(s.x, 1.2, s.z); iSparks.visible = true; iSparks.scale.setScalar(0.85); }
            }
          }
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
          game.launch(state, shell, { x: s.x, z: s.z }, { x: targetX, z: -8.2 }, (state.T || 2) * (power ? 0.68 : 1), -1, power);
          if (state.fl) {
            state.fl.spin = spin;
            state.fl.wide = wide;
            state.fl.arc = spin === "kick" ? 1.22 : 2.25;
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
          state.cheerT = Math.max(state.cheerT || 0, 0.45);
          const spread = shell.D(2.4, 3.4, 4.2);
          state.trailGold = false;
          game.launch(state, shell, { x: back.tx, z: -8.2 }, { x: shell.rnd(-spread, spread), z: state.pz }, state.T || 2, 1, false);
          if (state.fl) state.fl.arc = 2;
        } else {
          const cause = back.wide ? "You placed it wide" : "Opp could not reach";
          scorePoint(m, "you");
          state.cheerT = 1.25;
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
    game.dispose = function (state, opts) {
      if (_recapTimer) {
        clearTimeout(_recapTimer);
        _recapTimer = null;
      }
      removeAllListeners();
      if (window.PEMatch && _oppPickFn && window.PEMatch.onOppPick === _oppPickFn) {
        window.PEMatch.onOppPick = null;
      }
      _oppPickFn = null;
      const disposeGpu = window.PEMatch && window.PEMatch.disposeObjectGpu;
      if (_prevDyn) {
        disposeDynOnce(_prevDyn);
      }
      if (state && state.dyn && state.dyn !== _prevDyn) {
        disposeDynOnce(state.dyn);
      }
      _prevDyn = null;
      if (opts && opts.arena) {
        if (disposeGpu) disposeGpu(opts.arena);
        if (opts.arena.userData) {
          opts.arena.userData.cheerMeshes = null;
          opts.arena.userData.cheerBaseY = null;
        }
      }
      // Dispose shared textures only alongside arena teardown so live persistent meshes never reference disposed textures.
      if (opts && (opts.textures || opts.arena)) {
        disposeSharedTextures();
      }
      clearFxCache();
    };
    game.onFinish = function (state) {
      game.dispose(state);
      if (window.PrincessExplorer.chars) window.PrincessExplorer.chars.restorePrincess();
      if (window.PEMatch && window.PEMatch.hushWorld) window.PEMatch.hushWorld(null, false);
      const m = state && state.match;
      if (!m) return;
      const bar = document.getElementById("v-tennis-bar");
      if (bar) bar.style.display = "none";
      _recapTimer = setTimeout(function () {
        _recapTimer = null;
        const card = document.getElementById("a35-card");
        if (!card || document.getElementById("v-tennis-recap")) return;
        card.insertAdjacentHTML("beforeend", recapHtml(m));
      }, 30);
    };
    game.cam = function (state, shell) {
      return window.PEMatch.tennisCam(state, shell);
    };
    window.PEMatch.watchClose();
  }
  window.PETennisRules = { freshMatch, scorePoint, pointText, statusLine, opponentReturns, clip, reducedMotion, OPPONENTS };
  function onLoad() {
    removeAllListeners();
    boot();
  }
  if (document.readyState === "complete") boot();
  else trackListener(window, "load", onLoad);
})();
