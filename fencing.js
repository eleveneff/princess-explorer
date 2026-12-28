/* Upgrades the existing Royal Fencing bout in place.
   First to 5 touches. Advance, retreat, lunge, and parry.
   No right-of-way rules. */
(function () {
  const _listeners = [];
  const _ownedTex = [];
  const _ownedInst = [];
  const _ownedObjs = [];
  let _prevDyn = null;
  let _prevArena = null;
  let _disposed = false;
  let _active = false;
  let _paused = false;
  let _hiddenPaused = false;
  let _clock = 0;
  let _lastDt = 0;
  let _onOppPickRef = null;
  function addTracked(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== "function") return;
    if (_listeners.some((l) => l[0] === target && l[1] === type && l[2] === fn)) return;
    target.addEventListener(type, fn, opts);
    _listeners.push([target, type, fn, opts]);
  }
  function pause() {
    _paused = true;
  }
  function resume() {
    _paused = false;
  }
  function close() {
    _active = false;
    _paused = false;
  }
  function onPageHide() {
    _hiddenPaused = true;
  }
  function onPageShow() {
    _hiddenPaused = false;
  }
  function onVisibilityChange() {
    _hiddenPaused = !!(typeof document !== "undefined" && document.hidden);
  }
  function getDebugState() {
    return Object.freeze({
      active: _active,
      paused: _paused || _hiddenPaused,
      userPaused: _paused,
      hiddenPaused: _hiddenPaused,
      disposed: _disposed,
      rafCount: 0,
      listenerCount: _listeners.length,
      clock: +_clock.toFixed(4),
      lastDt: +_lastDt.toFixed(4),
      reducedMotion: reducedMotion(),
      muted: isMuted(),
      hasDyn: !!_prevDyn,
      hasArena: !!_prevArena
    });
  }
  function clearListeners() {
    for (let i = _listeners.length - 1; i >= 0; i--) {
      const [target, type, fn, opts] = _listeners[i];
      try { if (target && target.removeEventListener) target.removeEventListener(type, fn, opts); } catch (_) { /* ignore */ }
    }
    _listeners.length = 0;
  }
  function reducedMotion() {
    try {
      if (typeof window !== "undefined") {
        if (window.__videoPause) return true;
        if (window.__reduceMotion || window.__peReducedMotion) return true;
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
        const PE = window.PrincessExplorer;
        const st = PE && typeof PE.state === "function" ? PE.state() : null;
        if (st && (st.reducedMotion === true || st.reduceMotion === true)) return true;
      }
    } catch (_) { /* ignore media/state access errors */ }
    return false;
  }
  function isMuted() {
    try {
      if (typeof window === "undefined") return true;
      const PE = window.PrincessExplorer;
      const st = PE && typeof PE.state === "function" ? PE.state() : null;
      if (st && (st.sound === false || st.muted === true)) return true;
      if (window.PESfx && typeof window.PESfx.muted === "function" && window.PESfx.muted()) return true;
      if (typeof document !== "undefined") {
        const btn = document.getElementById("sound");
        if (btn && /off/i.test(btn.textContent || "")) return true;
      }
    } catch (_) { /* ignore audio state access errors */ }
    return false;
  }
  function playSfx(name) {
    if (isMuted()) return false;
    try {
      if (window.PESfx && typeof window.PESfx.play === "function") return !!window.PESfx.play(name);
    } catch (_) { /* benign: autoplay or missing audio */ }
    return false;
  }
  function ensurePhoneCss() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById("v-fence-phone-css")) return;
    const style = document.createElement("style");
    style.id = "v-fence-phone-css";
    style.textContent = "@media (max-width:560px){"
      + "#v-fence-bar{max-width:calc(100vw - 16px)!important;width:calc(100vw - 16px)!important;flex-wrap:wrap!important;gap:4px 10px!important;font-size:14px!important;padding:6px 10px!important;box-sizing:border-box!important}"
      + "#v-fence-recap{max-width:calc(100vw - 24px)!important;font-size:14px!important;box-sizing:border-box!important;word-break:break-word}"
      + "#a35-hud{max-width:calc(100vw - 12px)!important;box-sizing:border-box!important}"
      + "#a35-hud .a35-acts,#a35-hud button{flex-wrap:wrap!important;max-width:100%!important;box-sizing:border-box!important}"
      + "#sport-pill{max-width:calc(100vw - 16px)!important;font-size:13px!important;padding:5px 10px!important;white-space:normal!important;box-sizing:border-box!important}"
      + "}";
    document.head.appendChild(style);
  }
  function disposeDyn() {
    if (_prevDyn && window.PEMatch && window.PEMatch.disposeObjectGpu) {
      window.PEMatch.disposeObjectGpu(_prevDyn);
    }
    _prevDyn = null;
  }
  function disposeOwned() {
    disposeDyn();
    while (_ownedObjs.length) {
      const obj = _ownedObjs.pop();
      try {
        if (obj && window.PEMatch && window.PEMatch.disposeObjectGpu) window.PEMatch.disposeObjectGpu(obj);
        if (obj && typeof obj.dispose === "function") obj.dispose();
        if (obj && obj.parent && typeof obj.parent.remove === "function") obj.parent.remove(obj);
        else if (obj && _prevArena && typeof _prevArena.remove === "function") _prevArena.remove(obj);
      } catch (_) { /* ignore double dispose */ }
    }
    while (_ownedInst.length) {
      const mesh = _ownedInst.pop();
      try {
        if (mesh && window.PEMatch && window.PEMatch.disposeObjectGpu) window.PEMatch.disposeObjectGpu(mesh);
        if (mesh && typeof mesh.dispose === "function") mesh.dispose();
        if (mesh && mesh.parent) mesh.parent.remove(mesh);
      } catch (_) { /* ignore double dispose */ }
    }
    while (_ownedTex.length) {
      const tex = _ownedTex.pop();
      try { if (tex && typeof tex.dispose === "function") tex.dispose(); } catch (_) { /* ignore double dispose */ }
    }
    if (_prevArena && _prevArena.userData) {
      _prevArena.userData.line = null;
      _prevArena.userData.spark = null;
      _prevArena.userData.dust = null;
      _prevArena.userData._w7bFenceDressed = false;
    }
    _prevArena = null;
  }
  function dispose() {
    if (_disposed) return;
    _disposed = true;
    _active = false;
    _paused = false;
    _hiddenPaused = false;
    disposeOwned();
    const M = window.PEMatch;
    if (M && _onOppPickRef && M.onOppPick === _onOppPickRef) M.onOppPick = null;
    _onOppPickRef = null;
    clearListeners();
    if (window.PEFencing) window.PEFencing._vMatch = 0;
  }
  function freshBout(name) {
    return { you: 0, opp: 0, log: [], over: false, winner: null, name: name || "Lila", target: 5 };
  }
  function touch(m, who, cause) {
    if (!m || m.over) return m;
    if (who === "you") m.you += 1;
    else m.opp += 1;
    m.log.push({ who: who, cause: cause });
    if (m.you >= m.target || m.opp >= m.target) {
      m.over = true;
      m.winner = m.you >= m.target ? "you" : "opp";
    }
    return m;
  }
  function pisteTex(THREE) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = "#d5dde8";
    g.fillRect(0, 0, 128, 512);
    g.fillStyle = "#eef3f8";
    g.fillRect(18, 0, 92, 512);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect((i * 17) % 90 + 18, (i * 41) % 512, 8, 2);
    }
    g.strokeStyle = "#f4f7fb";
    g.lineWidth = 4;
    g.strokeRect(18, 8, 92, 496);
    g.strokeStyle = "#e24b6a";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(18, 62);
    g.lineTo(110, 62);
    g.moveTo(18, 78);
    g.lineTo(110, 78);
    g.stroke();
    g.strokeStyle = "#2f9e55";
    g.beginPath();
    g.moveTo(18, 430);
    g.lineTo(110, 430);
    g.moveTo(18, 448);
    g.lineTo(110, 448);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    _ownedTex.push(tex);
    return tex;
  }
  function dressPiste(THREE, arena) {
    const M = window.PEMatch;
    M.indoor(THREE, arena, "fence");
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 11), new THREE.MeshLambertMaterial({ map: pisteTex(THREE) }));
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.2;
    const line = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.14), new THREE.MeshLambertMaterial({ color: "#7ec8ff", emissive: "#7ec8ff", emissiveIntensity: 0.65 }));
    line.position.set(0, 0.26, 0);
    line.name = "v-fence-line";
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 10.6), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.2, depthWrite: false }));
    sheen.rotation.x = -Math.PI / 2;
    sheen.position.set(0, 0.21, 0);
    sheen.name = "v-fence-sheen";
    _ownedObjs.push(sheen);
    arena.add(sheen);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: "#fff9d6", transparent: true, opacity: 0.95 }));
    spark.position.set(0, 1.2, 0);
    spark.visible = false;
    spark.name = "v-fence-spark";
    const shaft = document.createElement("canvas");
    shaft.width = 32;
    shaft.height = 128;
    const sg = shaft.getContext("2d");
    const beam = sg.createLinearGradient(0, 0, 32, 0);
    beam.addColorStop(0, "rgba(255,244,214,0)");
    beam.addColorStop(0.5, "rgba(255,244,214,0.55)");
    beam.addColorStop(1, "rgba(255,244,214,0)");
    sg.fillStyle = beam;
    sg.fillRect(0, 0, 32, 128);
    const shaftTex = new THREE.CanvasTexture(shaft);
    if (THREE.SRGBColorSpace) shaftTex.colorSpace = THREE.SRGBColorSpace;
    _ownedTex.push(shaftTex);
    const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.FrontSide, color: "#fff4d2" });
    [-4.8, 4.8].forEach((x) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.2), shaftMat);
      pane.position.set(x, 2.6, -2.6);
      pane.rotation.z = x < 0 ? -0.22 : 0.22;
      pane.name = "v-fence-shaft";
      _ownedObjs.push(pane);
      arena.add(pane);
    });
    const dustGeo = new THREE.SphereGeometry(0.11, 6, 5);
    const dustMat = new THREE.MeshBasicMaterial({ color: "#f6efe0", transparent: true, opacity: 0.55, depthWrite: false });
    const dustPuffs = new THREE.InstancedMesh(dustGeo, dustMat, 4);
    dustPuffs.name = "v-fence-dust";
    dustPuffs.visible = false;
    _ownedInst.push(dustPuffs);
    _ownedObjs.push(dustPuffs, strip, line, spark);
    arena.add(dustPuffs);
    arena.add(strip, line, spark);
    arena.userData.line = line;
    arena.userData.spark = spark;
    arena.userData.dust = dustPuffs;
    if (arena.userData) arena.userData._w7bFenceDressed = true;
    _prevArena = arena;
    const roster = M.fillRoster(THREE, arena, M.sportLooks("fencing"), -3.1);
    roster.forEach((mesh) => M.contact(THREE, mesh, 0.38));
  }
  function paint(m, on) {
    const you = m ? m.you : 0;
    const opp = m ? m.opp : 0;
    window.PEMatch.paintLine("v-fence-bar", "#2a4a86", "You: " + you, "To 5", (m && m.name ? m.name : "Opp") + ": " + opp, on && m && !m.over);
  }
  function boot() {
    const game = window.PEFencing;
    if (!game || game._vMatch) return;
    game._vMatch = 1;
    _disposed = false;
    ensurePhoneCss();
    addTracked(window, "pagehide", onPageHide);
    addTracked(window, "pageshow", onPageShow);
    if (typeof document !== "undefined") addTracked(document, "visibilitychange", onVisibilityChange);
    const baseBuild = game.build;
    const baseInit = game.init;
    game.tagline = "First to 5 touches. Lunge and parry.";
    game.keys = "Advance W / \u2191 \u00b7 Retreat Z / \u2193 \u00b7 Parry A / \u2190 \u00b7 Lunge S / \u2192";
    game.pad = { dirs: ["up", "down", "left", "right"], acts: [{ k: "b", icon: "\u{1F6E1}\uFE0F", label: "Parry", bg: "#4fa3ff" }, { k: "act", icon: "\u2694\uFE0F", label: "Lunge" }] };
    game.build = function (shell, arena) {
      baseBuild.call(game, shell, arena);
      dressPiste(shell.THREE, arena);
    };
    game.init = function (state, shell) {
      _disposed = false;
      _active = true;
      _paused = false;
      _hiddenPaused = false;
      _clock = 0;
      _lastDt = 0;
      game._vMatch = 1;
      addTracked(window, "pagehide", onPageHide);
      addTracked(window, "pageshow", onPageShow);
      if (typeof document !== "undefined") addTracked(document, "visibilitychange", onVisibilityChange);
      if (_prevDyn && _prevDyn !== state.dyn && window.PEMatch && window.PEMatch.disposeObjectGpu) {
        window.PEMatch.disposeObjectGpu(_prevDyn);
        _prevDyn = null;
      }
      baseInit.call(game, state, shell);
      _prevDyn = state.dyn || null;
      const M = window.PEMatch;
      const PE = window.PrincessExplorer;
      const bag = PE && PE.state ? PE.state() : null;
      const idx = M.rotate(bag, "fenceOpp");
      const look = M.sportLooks("fencing")[idx];
      const arena = state.dyn && state.dyn.parent;
      if (arena && arena.userData && !arena.userData._w7bFenceDressed) dressPiste(shell.THREE, arena);
      _prevArena = arena || _prevArena;
      if (arena && M.parkScene) M.parkScene(arena);
      if (arena && !arena.userData.roster) {
        const rebuilt = M.fillRoster(shell.THREE, arena, M.sportLooks("fencing"), -3.1);
        rebuilt.forEach((mesh) => M.contact(shell.THREE, mesh, 0.38));
      }
      const roster = arena && arena.userData.roster;
      M.showActor(state, roster, idx, [0, 0, -3.1, 0]);
      if (state.robo) state.robo.visible = false;
      if (state.foil) state.foil.visible = false;
      if (state.ring) state.ring.visible = false;
      if (state.target) state.target.visible = false;
      state.match = freshBout(look.name);
      state.mode = "bow";
      state.wait = 1.1;
      state.phase = "idle";
      state.rt = 1.2;
      state.flash = 0;
      if (PE.chars) PE.chars.wearPrincess({ sport: "fencing" });
      M.contact(shell.THREE, PE.princess, 0.46);
      M.setMask(PE.princess, true);
      M.setMask(state.actor, true);
      if (shell.say) shell.say(M.clip(look.name + " salutes"), 900);
      paint(state.match, false);
      _onOppPickRef = function (nextIdx, sportId) {
        if (sportId !== "fencing") return;
        const r2 = arena && arena.userData.roster;
        const nextLook = M.sportLooks("fencing")[nextIdx];
        M.showActor(state, r2, nextIdx, [0, 0, -3.1, 0]);
        M.setMask(state.actor, true);
        if (nextLook && state.match) {
          state.match.name = nextLook.name;
          paint(state.match, false);
          if (shell.say) shell.say(M.clip(nextLook.name + " salutes"), 900);
        }
      };
      M.onOppPick = _onOppPickRef;
      if (M.mountLobbyPicker) M.mountLobbyPicker("fencing", "fenceOpp");
    };
    game.update = function (state, dt, input, shell) {
      if (_paused || _hiddenPaused || _disposed) return;
      dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0;
      _lastDt = dt;
      _clock += dt;
      const M = window.PEMatch;
      const _fArena = state.dyn && state.dyn.parent;
      if (M.parkScene) M.parkScene(_fArena);
      const m = state.match || (state.match = freshBout("Lila"));
      const s = shell.P;
      const hud = document.getElementById("a35-hud");
      const on = hud && !hud.classList.contains("hidden");
      shell.walk(state, input, dt, shell.D(3.2, 3.4, 3.6), { x0: -0.45, x1: 0.45, z0: 0.7, z1: 4.4 });
      shell.face(Math.PI, dt * 8);
      const parry = input.hit.b || input.hit.left || input.hit.down;
      const lunge = input.hit.act || input.hit.right || input.hit.up;
      const actor = state.actor;
      const line = state.dyn && state.dyn.parent && state.dyn.parent.userData.line;
      const rm = reducedMotion();
      const spark = _fArena && _fArena.userData.spark;
      if (spark) {
        spark.visible = !rm && state.flash > 0;
        if (!rm && state.flash > 0) {
          const fp = 1 - state.flash / 0.22;
          spark.scale.setScalar(0.75 + fp * 1.45);
          spark.rotation.y += dt * 12;
          spark.rotation.x += dt * 8;
        }
      }
      state.flash = Math.max(0, (state.flash || 0) - dt);
      const dust = _fArena && _fArena.userData.dust;
      if (dust) {
        if (rm) {
          state.dustT = 0;
          dust.visible = false;
        } else {
          if (lunge) state.dustT = 0.35;
          if (state.dustT > 0) {
            state.dustT = Math.max(0, state.dustT - dt);
            const p = 1 - state.dustT / 0.35;
            dust.visible = true;
            const m4 = state._dustM4 || (state._dustM4 = new shell.THREE.Matrix4());
            const v3 = state._dustV3 || (state._dustV3 = new shell.THREE.Vector3());
            for (let i = 0; i < 4; i++) {
              const ox = (i - 1.5) * 0.22 * (1 + p);
              const oz = s.z + 0.25 + p * 0.65;
              const sc = Math.max(0.01, (1 - p) * (0.9 + (i % 2) * 0.3));
              m4.makeTranslation(ox, 0.26 + p * 0.28, oz);
              v3.set(sc, sc * 0.7, sc);
              m4.scale(v3);
              dust.setMatrixAt(i, m4);
            }
            dust.instanceMatrix.needsUpdate = true;
          } else {
            dust.visible = false;
          }
        }
      }
      const bulbs = state.dyn && state.dyn.parent && state.dyn.parent.userData.scoreLamps;
      if (bulbs) {
        state.lampT = Math.max(0, (state.lampT || 0) - dt);
        const hot = state.lampT > 0;
        if (bulbs.red && bulbs.red.material) bulbs.red.material.emissiveIntensity = hot && state.lampWho === "opp" ? 1.8 : 0.15;
        if (bulbs.green && bulbs.green.material) bulbs.green.material.emissiveIntensity = hot && state.lampWho === "you" ? 1.8 : 0.15;
      }
      const arm = shell.rArm && shell.rArm();
      if (state.mode === "bow") {
        state.wait -= dt;
        M.setMask(shell.princess, true);
        M.setMask(actor, true);
        if (arm) arm.rotation.x = -0.4;
        if (state.wait <= 0) {
          state.mode = "fight";
          state.phase = "idle";
          state.rt = 0.8;
          M.setMask(shell.princess, false);
          M.setMask(actor, false);
        }
        paint(m, on);
        return;
      }
      if (m.over) {
        paint(m, false);
        return;
      }
      if (state.mode === "point") {
        state.wait -= dt;
        M.setMask(shell.princess, true);
        M.setMask(actor, true);
        if (actor) actor.position.z += (-3.1 - actor.position.z) * Math.min(1, dt * 3);
        if (state.wait <= 0) {
          state.mode = "fight";
          state.phase = "idle";
          state.rt = 0.9;
          M.setMask(shell.princess, false);
          M.setMask(actor, false);
        }
        paint(m, on);
        return;
      }
      M.setMask(shell.princess, false);
      M.setMask(actor, false);
      const _fBag = window.PrincessExplorer && window.PrincessExplorer.state ? window.PrincessExplorer.state() : null;
      state.rt -= dt * (M.paceMul ? M.paceMul(_fBag) : 1);
      const close = s.z < 1.75;
      if (line) {
        const color = state.phase === "open" ? "#3ddc84" : state.phase === "attack" && state.rt < 0.42 ? "#3ddc84" : state.phase === "attack" ? "#ffb020" : "#7ec8ff";
        line.material.color.set(color);
        line.material.emissive.set(color);
      }
      if (actor && state.phase === "attack") actor.position.z += (-1.5 - actor.position.z) * Math.min(1, dt * 2.2);
      else if (actor) actor.position.z += (-3.1 - actor.position.z) * Math.min(1, dt * 2);
      if (arm) {
        arm.rotation.x = lunge && close ? -1.5 : parry ? -1.15 : -0.7;
        arm.rotation.z = parry ? 0.7 : 0.15;
      }
      if (actor && actor.userData.arm) actor.userData.arm.rotation.x = state.phase === "attack" ? -1.35 : -0.55;
      function score(who, cause) {
        touch(m, who, cause);
        state.mode = "point";
        state.wait = 0.85;
        state.flash = 0.22;
        M.lamp("v-fence-bar");
        state.lampWho = who;
        state.lampT = 0.28;
        if (spark) {
          spark.visible = true;
          spark.position.set(0, 1.25, (s.z + (actor ? actor.position.z : 0)) * 0.5);
        }
        if (who === "you") {
          playSfx("hit");
          shell.stat("touch");
          shell.add(2, "Touch", s.x, 1.8, s.z, "#ff5fa2");
        }
        if (shell.say) shell.say(M.clip(cause), 800);
        if (m.over) {
          state.ended = true;
          state.time = 0.05;
          if (window.sportPill) sportPill(m.winner === "you" ? "YOU WIN" : "BOUT OVER", "\u2694", "#2a4a86");
        }
      }
      if (state.phase === "idle") {
        if (lunge && close) score("you", "You lunged in");
        else if (state.rt <= 0) {
          state.phase = "attack";
          state.rt = 1.05;
          if (window.sportPill) sportPill("READY", "\u25B2", "#c65c00");
        }
      } else if (state.phase === "attack") {
        const windowOpen = state.rt < 0.42 && state.rt > 0.05;
        if (windowOpen && window.sportPill) sportPill("PARRY", "\u25CF", "#157a3e");
        if (parry && windowOpen) {
          state.phase = "open";
          state.rt = 0.8;
          playSfx("right");
          shell.stat("parry");
          shell.add(1, "Parry", s.x, 1.6, s.z, "#4fa3ff");
          if (shell.say) shell.say(M.clip("Parry. Now lunge"), 700);
        } else if (state.rt <= 0) {
          score("opp", close ? "They reached you" : "You stepped back");
        }
      } else if (state.phase === "open") {
        if (window.sportPill) sportPill("LUNGE", "\u2694", "#2a4a86");
        if (lunge && close) score("you", "Riposte touch");
        else if (lunge) {
          if (shell.say) shell.say(M.clip("Step in, then lunge"), 600);
        } else if (state.rt <= 0) {
          state.phase = "idle";
          state.rt = 0.7;
          if (shell.say) shell.say(M.clip("They closed the line"), 600);
        }
      }
      paint(m, on);
    };
    game.cam = function (state, shell) {
      const pz = shell && shell.P ? shell.P.z : 2;
      const oz = state.actor ? state.actor.position.z : -3;
      const mid = (pz + oz) / 2;
      return [5.1, 2.05, mid, 0, 1.2, mid];
    };
    game.pause = pause;
    game.resume = resume;
    game.close = close;
    game.getDebugState = getDebugState;
    game.dispose = dispose;
    game.onFinish = function (state) {
      _active = false;
      if (_prevDyn && window.PEMatch && window.PEMatch.disposeObjectGpu) {
        window.PEMatch.disposeObjectGpu(_prevDyn);
        _prevDyn = null;
      }
      const M = window.PEMatch;
      if (M && _onOppPickRef && M.onOppPick === _onOppPickRef) M.onOppPick = null;
      _onOppPickRef = null;
      const chars = window.PrincessExplorer && window.PrincessExplorer.chars;
      if (chars) chars.restorePrincess();
      const m = state && state.match;
      if (!m) return;
      const bar = document.getElementById("v-fence-bar");
      if (bar) bar.style.display = "none";
      const title = m.winner === "you" ? "You won " + m.you + "\u2013" + m.opp : (m.name || "Opp") + " won " + m.opp + "\u2013" + m.you;
      const rows = (m.log || []).map((row) => row.cause);
      window.PEMatch.attachRecap("v-fence-recap", window.PEMatch.recap("v-fence-recap", title, rows));
    };
    window.PEMatch.watchClose();
  }
  window.PEFenceRules = { freshBout: freshBout, touch: touch, reducedMotion: reducedMotion, isMuted: isMuted, playSfx: playSfx, pause: pause, resume: resume, close: close, getDebugState: getDebugState, dispose: dispose };
  if (document.readyState === "complete") boot();
  else addTracked(window, "load", function onLoad() { clearListeners(); boot(); });
})();
