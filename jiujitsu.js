/* Upgrades the existing Balance Flow dojo in place.
   A gentle timing game: bow, grip, sweep, and a pin.
   No strikes, no locks, and no match score. */
(function () {
  const MOVES = ["Grip", "Sweep", "Pin"];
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
    if (document.getElementById("v-jiu-phone-css")) return;
    const style = document.createElement("style");
    style.id = "v-jiu-phone-css";
    style.textContent = "@media (max-width:560px){"
      + "#v-jiu-bar{max-width:calc(100vw - 16px)!important;width:calc(100vw - 16px)!important;flex-wrap:wrap!important;gap:4px 10px!important;font-size:14px!important;padding:6px 10px!important;box-sizing:border-box!important}"
      + "#v-jiu-meter{width:calc(100vw - 24px)!important;max-width:calc(100vw - 24px)!important;bottom:118px!important;padding:8px 12px 10px!important;font-size:16px!important;box-sizing:border-box!important}"
      + "#v-jiu-recap{max-width:calc(100vw - 24px)!important;font-size:14px!important;box-sizing:border-box!important;word-break:break-word}"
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
      _prevArena.userData.dust = null;
      _prevArena.userData._w7bJiuDressed = false;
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
    if (window.PEJiu) window.PEJiu._vMatch = 0;
  }
  function freshSession(name) {
    return { name: name || "Lila", step: 0, log: [], phase: "bow" };
  }
  function inWindow(t) {
    return t >= 0.42 && t <= 0.62;
  }
  function matTex(THREE) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c4a36a";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#e6d3a1";
    g.fillRect(22, 22, 212, 212);
    g.strokeStyle = "rgba(120, 84, 40, 0.35)";
    g.lineWidth = 2;
    for (let y = 28; y < 230; y += 10) {
      g.beginPath();
      g.moveTo(28, y);
      g.lineTo(228, y + (y % 20 ? 2 : -1));
      g.stroke();
    }
    g.strokeStyle = "#2f6b45";
    g.lineWidth = 10;
    g.strokeRect(18, 18, 220, 220);
    g.strokeStyle = "rgba(110, 82, 42, 0.28)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, 30); g.lineTo(128, 226);
    g.moveTo(30, 128); g.lineTo(226, 128);
    g.stroke();
    g.strokeStyle = "#f4efe4";
    g.lineWidth = 3;
    g.strokeRect(30, 30, 196, 196);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    _ownedTex.push(tex);
    return tex;
  }
  function dressMats(THREE, arena) {
    const M = window.PEMatch;
    M.indoor(THREE, arena, "dojo");
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshLambertMaterial({ map: matTex(THREE) }));
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.2;
    _ownedObjs.push(mat);
    arena.add(mat);
    const jDust = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.11, 6, 5),
      new THREE.MeshBasicMaterial({ color: "#f6efe0", transparent: true, opacity: 0.52, depthWrite: false }),
      4
    );
    jDust.name = "v-jiu-dust";
    jDust.visible = false;
    _ownedInst.push(jDust);
    _ownedObjs.push(jDust);
    arena.add(jDust);
    arena.userData.dust = jDust;
    const warmGlow = new THREE.PointLight("#ffd6a1", 0.55, 14);
    warmGlow.position.set(0, 3.6, -2.5);
    warmGlow.name = "v-jiu-warm-glow";
    _ownedObjs.push(warmGlow);
    arena.add(warmGlow);
    if (arena.userData) arena.userData._w7bJiuDressed = true;
    _prevArena = arena;
    const roster = M.fillRoster(THREE, arena, M.sportLooks("gi"), -1.4);
    roster.forEach((mesh) => M.contact(THREE, mesh, 0.38));
  }
  function boot() {
    const game = window.PEJiu;
    if (!game || game._vMatch) return;
    game._vMatch = 1;
    _disposed = false;
    ensurePhoneCss();
    addTracked(window, "pagehide", onPageHide);
    addTracked(window, "pageshow", onPageShow);
    if (typeof document !== "undefined") addTracked(document, "visibilitychange", onVisibilityChange);
    const baseBuild = game.build;
    const baseInit = game.init;
    game.tagline = "Bow, then time a grip, a sweep, and a pin.";
    game.keys = "Press when the bead is in the green. W Z A S or arrows.";
    game.pad = { dirs: ["up", "down", "left", "right"], acts: [{ k: "act", icon: "\u2728", label: "Now", bg: "#3ddc84" }] };
    game.build = function (shell, arena) {
      baseBuild.call(game, shell, arena);
      dressMats(shell.THREE, arena);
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
      const idx = M.rotate(bag, "jiuOpp");
      const look = M.sportLooks("gi")[idx];
      const arena = state.dyn && state.dyn.parent;
      if (arena && arena.userData && !arena.userData._w7bJiuDressed) dressMats(shell.THREE, arena);
      _prevArena = arena || _prevArena;
      if (arena && M.parkScene) M.parkScene(arena);
      if (arena && !arena.userData.roster) {
        const rebuilt = M.fillRoster(shell.THREE, arena, M.sportLooks("gi"), -1.4);
        rebuilt.forEach((mesh) => M.contact(shell.THREE, mesh, 0.38));
      }
      M.showActor(state, arena && arena.userData.roster, idx, [0.9, 0, -1.3, 0.4]);
      if (state.kai) state.kai.visible = false;
      if (state.flowBar) state.flowBar.visible = false;
      (state.tiles || []).forEach((tile) => { tile.visible = false; });
      state.session = freshSession(look.name);
      state.meter = 0;
      state.dir = 1;
      state.bow = 1.15;
      state.poseT = 0;
      state.pose = "";
      if (PE.chars) PE.chars.wearPrincess({ sport: "gi", gi: "#3d7dff", belt: "#fff4c8" });
      M.contact(shell.THREE, PE.princess, 0.46);
      if (shell.say) shell.say(M.clip("Bow with " + look.name), 900);
      M.paintLine("v-jiu-bar", "#2a6b8a", "Grip", "Bow", look.name, false);
      M.meter("Bow", 0.5);
      _onOppPickRef = function (nextIdx, sportId) {
        if (sportId !== "jiujitsu") return;
        const r2 = arena && arena.userData.roster;
        const nextLook = M.sportLooks("gi")[nextIdx];
        M.showActor(state, r2, nextIdx, [0.9, 0, -1.3, 0.4]);
        if (nextLook && state.session) {
          state.session.name = nextLook.name;
          M.paintLine("v-jiu-bar", "#2a6b8a", "Grip", "Bow", nextLook.name, false);
          if (shell.say) shell.say(M.clip("Bow with " + nextLook.name), 900);
        }
      };
      M.onOppPick = _onOppPickRef;
      if (M.mountLobbyPicker) M.mountLobbyPicker("jiujitsu", "jiuOpp");
    };
    game.update = function (state, dt, input, shell) {
      if (_paused || _hiddenPaused || _disposed) return;
      dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0;
      _lastDt = dt;
      _clock += dt;
      const M = window.PEMatch;
      const _jArena = state.dyn && state.dyn.parent;
      if (M.parkScene) M.parkScene(_jArena);
      const session = state.session || (state.session = freshSession("Lila"));
      const s = shell.P;
      shell.face(Math.PI, dt * 6);
      s.x = -0.7;
      s.z = 1.15;
      const press = input.hit.act || input.hit.up || input.hit.down || input.hit.left || input.hit.right;
      const actor = state.actor;
      const princess = shell.princess;
      state.poseT = Math.max(0, (state.poseT || 0) - dt);
      const lean = state.poseT > 0 ? Math.sin((state.poseT / 0.45) * Math.PI) : 0;
      const rm = reducedMotion();
      const breath = rm ? 0 : Math.sin((state.t || 0) * 2.4) * 0.014;
      if (princess) {
        princess.rotation.x = session.phase === "bow" ? 0.22 : (state.pose === "Pin" ? 0.16 * lean : 0.06 * lean);
        princess.scale.y = 1 + breath;
      }
      if (actor) {
        actor.rotation.x = session.phase === "bow" ? 0.2 : (state.pose === "Sweep" ? -0.12 * lean : 0.04 * lean);
        actor.scale.y = 1 - breath * 0.85;
        if (actor.userData.arm) actor.userData.arm.rotation.x = state.pose === "Grip" ? -1.1 * Math.max(lean, 0.2) : -0.4;
      }
      const arms = shell.rArm && shell.rArm();
      if (arms) arms.rotation.x = state.pose === "Grip" ? -1.2 : -0.35;
      const jDust = _jArena && _jArena.userData.dust;
      if (jDust) {
        if (rm) {
          state.dustT = 0;
          jDust.visible = false;
        } else if (state.dustT > 0) {
          state.dustT = Math.max(0, state.dustT - dt);
          const dp = 1 - state.dustT / 0.34;
          jDust.visible = true;
          const m4 = state._dustM4 || (state._dustM4 = new shell.THREE.Matrix4());
          const v3 = state._dustV3 || (state._dustV3 = new shell.THREE.Vector3());
          for (let i = 0; i < 4; i++) {
            const ox = (i - 1.5) * 0.26 * (1 + dp);
            const oz = 0.2 + dp * 0.3;
            const sc = Math.max(0.01, (1 - dp) * (0.85 + (i % 2) * 0.3));
            m4.makeTranslation(ox, 0.25 + dp * 0.22, oz);
            v3.set(sc, sc * 0.7, sc);
            m4.scale(v3);
            jDust.setMatrixAt(i, m4);
          }
          jDust.instanceMatrix.needsUpdate = true;
        } else {
          jDust.visible = false;
        }
      }
      const hud = document.getElementById("a35-hud");
      const on = hud && !hud.classList.contains("hidden");
      const move = MOVES[session.step % MOVES.length];
      if (session.phase === "bow") {
        state.bow -= dt;
        M.meter("Bow", 0.5);
        if (state.bow <= 0) {
          session.phase = "meter";
          state.meter = 0;
          state.dir = 1;
          session.log.push("Friendly bow");
        }
      } else {
        const _jBag = window.PrincessExplorer && window.PrincessExplorer.state ? window.PrincessExplorer.state() : null;
        state.meter += state.dir * (dt * (M.paceMul ? M.paceMul(_jBag) : 1)) / 0.95;
        if (state.meter >= 1) { state.meter = 1; state.dir = -1; }
        if (state.meter <= 0) { state.meter = 0; state.dir = 1; }
        M.meter(move, state.meter);
        if (press) {
          if (inWindow(state.meter)) {
            const label = move === "Pin" ? "Gentle pin" : "Soft " + move.toLowerCase();
            session.log.push(label);
            state.pose = move;
            state.poseT = 0.45;
            state.dustT = 0.34;
            playSfx("right");
            shell.stat(move === "Pin" ? "flow" : "perfect");
            shell.best("combo", session.log.length);
            shell.add(move === "Pin" ? 2 : 1, label, s.x, 1.6, s.z, "#3ddc84");
            if (shell.say) shell.say(M.clip(label), 700);
            if (window.sportPill) sportPill("NICE", "\u2728", "#1d4ed8");
            session.step += 1;
            if (session.step % MOVES.length === 0) {
              session.phase = "bow";
              state.bow = 1.05;
              state.pose = "";
              if (shell.petCheer) shell.petCheer(1.2);
              if (shell.juice) shell.juice("great", s.x, 1.3, s.z, { noStop: true });
            }
          } else if (shell.say) shell.say(M.clip("Wait for the green"), 500);
        }
      }
      M.paintLine("v-jiu-bar", "#2a6b8a", move, session.phase === "bow" ? "Bow" : "Soft", session.name, on);
    };
    game.cam = function (state, shell) {
      const pz = shell && shell.P ? shell.P.z : 1;
      const oz = state.actor ? state.actor.position.z : -1.4;
      const mid = (pz + oz) / 2;
      return [4.4, 1.85, mid, 0, 1.15, mid];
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
      const session = state && state.session;
      const bar = document.getElementById("v-jiu-bar");
      if (bar) bar.style.display = "none";
      if (!session) return;
      const title = "Practice with " + session.name;
      window.PEMatch.attachRecap("v-jiu-recap", window.PEMatch.recap("v-jiu-recap", title, session.log.length ? session.log : ["A friendly bow"]));
    };
    window.PEMatch.watchClose();
  }
  window.PEJiuRules = { freshSession: freshSession, inWindow: inWindow, moves: MOVES, reducedMotion: reducedMotion, isMuted: isMuted, playSfx: playSfx, pause: pause, resume: resume, close: close, getDebugState: getDebugState, dispose: dispose };
  if (document.readyState === "complete") boot();
  else addTracked(window, "load", function onLoad() { clearListeners(); boot(); });
})();
