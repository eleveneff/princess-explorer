/* Upgrades the existing Balance Flow dojo in place.
   A gentle timing game: bow, grip, sweep, and a pin.
   No strikes, no locks, and no match score. */
(function () {
  const MOVES = ["Grip", "Sweep", "Pin"];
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
    return tex;
  }
  function dressMats(THREE, arena) {
    const M = window.PEMatch;
    M.indoor(THREE, arena, "dojo");
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshLambertMaterial({ map: matTex(THREE) }));
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.2;
    arena.add(mat);
    const jDust = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.11, 6, 5),
      new THREE.MeshBasicMaterial({ color: "#f6efe0", transparent: true, opacity: 0.52, depthWrite: false }),
      4
    );
    jDust.name = "v-jiu-dust";
    jDust.visible = false;
    arena.add(jDust);
    arena.userData.dust = jDust;
    const warmGlow = new THREE.PointLight("#ffd6a1", 0.55, 14);
    warmGlow.position.set(0, 3.6, -2.5);
    warmGlow.name = "v-jiu-warm-glow";
    arena.add(warmGlow);
    const roster = M.fillRoster(THREE, arena, M.sportLooks("gi"), -1.4);
    roster.forEach((mesh) => M.contact(THREE, mesh, 0.38));
  }
  function boot() {
    const game = window.PEJiu;
    if (!game || game._vMatch) return;
    game._vMatch = 1;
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
      baseInit.call(game, state, shell);
      const M = window.PEMatch;
      const PE = window.PrincessExplorer;
      const bag = PE && PE.state ? PE.state() : null;
      const idx = M.rotate(bag, "jiuOpp");
      const look = M.sportLooks("gi")[idx];
      const arena = state.dyn && state.dyn.parent;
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
      M.onOppPick = function (nextIdx, sportId) {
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
      if (M.mountLobbyPicker) M.mountLobbyPicker("jiujitsu", "jiuOpp");
    };
    game.update = function (state, dt, input, shell) {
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
      const breath = Math.sin((state.t || 0) * 2.4) * 0.014;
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
        if (state.dustT > 0) {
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
    game.onFinish = function (state) {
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
  window.PEJiuRules = { freshSession: freshSession, inWindow: inWindow, moves: MOVES };
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
