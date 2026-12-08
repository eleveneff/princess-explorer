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
    g.fillStyle = "#f6efe4";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#d7ebf7";
    g.fillRect(28, 28, 200, 200);
    g.fillStyle = "#f7fbf8";
    g.beginPath();
    g.arc(128, 128, 46, 0, 7);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 6;
    g.strokeRect(28, 28, 200, 200);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = "rgba(80,120,160,0.08)";
      g.fillRect((i * 37) % 200 + 28, (i * 19) % 200 + 28, 10, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function dressMats(THREE, arena) {
    const M = window.PEMatch;
    M.hideScenery(arena);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(11, 36), new THREE.MeshLambertMaterial({ color: "#e7d3b0" }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.02;
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshLambertMaterial({ map: matTex(THREE) }));
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.07;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.16), new THREE.MeshLambertMaterial({ color: "#fffdf8" }));
    bar.position.set(0, 0.16, 2.15);
    const puck = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshLambertMaterial({ color: "#ffd84a", emissive: "#ffd84a", emissiveIntensity: 0.45 }));
    puck.position.set(-1.4, 0.32, 2.15);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.2), new THREE.MeshLambertMaterial({ color: "#3ddc84", emissive: "#3ddc84", emissiveIntensity: 0.4 }));
    glow.position.set(0, 0.18, 2.15);
    arena.add(floor, mat, bar, puck, glow);
    arena.userData.puck = puck;
    M.softSky(THREE, arena, "#c5dff6", "#f4f7fb", "#f6ead8");
    M.fillRoster(THREE, arena, M.sportLooks("gi"), -1.4);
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
      if (PE.chars) PE.chars.wearPrincess({ sport: "gi", gi: "#4f7fd6", belt: "#fff4c8" });
      if (shell.say) shell.say(M.clip("Bow with " + look.name), 900);
      M.paintLine("v-jiu-bar", "#2a6b8a", "Grip", "Bow", look.name, true);
    };
    game.update = function (state, dt, input, shell) {
      const M = window.PEMatch;
      const session = state.session || (state.session = freshSession("Lila"));
      const s = shell.P;
      shell.face(Math.PI, dt * 6);
      s.x = -0.7;
      s.z = 1.15;
      const press = input.hit.act || input.hit.up || input.hit.down || input.hit.left || input.hit.right;
      const arena = state.dyn && state.dyn.parent;
      const puck = arena && arena.userData.puck;
      const actor = state.actor;
      const princess = shell.princess;
      state.poseT = Math.max(0, (state.poseT || 0) - dt);
      const lean = state.poseT > 0 ? Math.sin((state.poseT / 0.45) * Math.PI) : 0;
      if (princess) princess.rotation.x = session.phase === "bow" ? 0.45 : (state.pose === "Pin" ? 0.25 * lean : 0.08 * lean);
      if (actor) {
        actor.rotation.x = session.phase === "bow" ? 0.4 : (state.pose === "Sweep" ? -0.2 * lean : 0.05 * lean);
        if (actor.userData.arm) actor.userData.arm.rotation.x = state.pose === "Grip" ? -1.1 * Math.max(lean, 0.2) : -0.4;
      }
      const arms = shell.rArm && shell.rArm();
      if (arms) arms.rotation.x = state.pose === "Grip" ? -1.2 : -0.35;
      const hud = document.getElementById("a35-hud");
      const on = hud && !hud.classList.contains("hidden");
      const move = MOVES[session.step % MOVES.length];
      if (session.phase === "bow") {
        state.bow -= dt;
        if (puck) puck.position.x = 0;
        if (state.bow <= 0) {
          session.phase = "meter";
          state.meter = 0;
          state.dir = 1;
          session.log.push("Friendly bow");
        }
      } else {
        state.meter += state.dir * dt / 0.95;
        if (state.meter >= 1) { state.meter = 1; state.dir = -1; }
        if (state.meter <= 0) { state.meter = 0; state.dir = 1; }
        if (puck) puck.position.x = -1.45 + state.meter * 2.9;
        if (press) {
          if (inWindow(state.meter)) {
            const label = move === "Pin" ? "Gentle pin" : "Soft " + move.toLowerCase();
            session.log.push(label);
            state.pose = move;
            state.poseT = 0.45;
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
            }
          } else if (shell.say) shell.say(M.clip("Wait for the green"), 500);
        }
      }
      M.paintLine("v-jiu-bar", "#2a6b8a", move, session.phase === "bow" ? "Bow" : "Soft", session.name, on);
    };
    game.cam = function (state, shell) {
      return window.PEMatch.followCam(shell && shell.P, state.actor && state.actor.position, 3.4, 4.2);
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
