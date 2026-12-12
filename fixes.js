/* Walk pace, Sir Biscuit follow, and the map Back button. */
(function () {
  function boot() {
    const PE = window.PrincessExplorer;
    if (!PE || !PE.gate || !PE.gate.step || !PE.princess || !PE.scene) {
      setTimeout(boot, 40);
      return;
    }
    if (PE._fixes) return;
    PE._fixes = 1;
    const pace = () => (PE.CONFIG && PE.CONFIG.SPEED) || 16;
    const THREE = PE.gfx43 && PE.gfx43.THREE;
    const REACH = 6.5;
    function kingdom() {
      if (PE.v55 && PE.v55.world && PE.v55.world() === "frostmere") return "frostmere";
      if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return "cove";
      if (PE.v57 && PE.v57.world && PE.v57.world() === "blossomvale") return "blossomvale";
      return "";
    }
    function playSpots() {
      const name = kingdom();
      if (name === "frostmere" && PE.v55.spots) return PE.v55.spots();
      if (name === "cove" && PE.v56.spots) return PE.v56.spots();
      if (name === "blossomvale" && PE.v57.proofs) return PE.v57.proofs();
      return [];
    }
    PE.fixes = {
      kingdom,
      playSpots,
      reach: REACH,
      aimKingdom(i, s) {
        if (!kingdom() || !PE.camera || !PE.princess) return null;
        const castle = PE.v3 && PE.v3.castle;
        if (castle && castle.inCastle) return null;
        const p = PE.princess.position;
        let fx = p.x - PE.camera.position.x;
        let fz = p.z - PE.camera.position.z;
        const len = Math.hypot(fx, fz) || 1;
        fx /= len;
        fz /= len;
        const forward = -s;
        const right = i;
        return { i: fx * forward + fz * right, s: fz * forward - fx * right };
      }
    };
    let rings = null;
    function paintRings() {
      if (!THREE) return;
      const spots = playSpots();
      if (!spots.length && PE.fixes.hold) return;
      if (!rings) {
        rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.15, 0.08, 6, 20), new THREE.MeshBasicMaterial({ color: "#ffe56a" }), 12);
        rings.name = "fix-beacons";
        rings.frustumCulled = false;
        PE.scene.add(rings);
      }
      const dummy = new THREE.Object3D();
      for (let n = 0; n < 12; n++) {
        const spot = spots[n];
        if (!spot) dummy.scale.set(0, 0, 0);
        else {
          const y = PE.groundH ? PE.groundH(spot.x, spot.z) : 0;
          dummy.position.set(spot.x, y + 0.2, spot.z);
          dummy.rotation.set(Math.PI / 2, 0, 0);
          dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        rings.setMatrixAt(n, dummy.matrix);
      }
      rings.instanceMatrix.needsUpdate = true;
      rings.visible = spots.length > 0;
    }
    function showPlay() {
      const spots = playSpots();
      const p = PE.princess.position;
      let near = null;
      spots.forEach((spot) => {
        if (Math.hypot(p.x - spot.x, p.z - spot.z) < REACH) near = spot;
      });
      const bar = document.getElementById("prompt");
      const act = document.getElementById("act");
      const hint = document.getElementById("act-hint");
      if (!near) {
        if (PE.fixes.hold) return;
        if (bar) bar.dataset.play = "";
        return;
      }
      if (bar) {
        bar.dataset.play = "1";
        bar.classList.remove("hidden");
        const text = document.getElementById("prompt-text");
        if (text) text.innerHTML = "<b>E / Tap to play</b>";
      }
      if (hint) hint.textContent = "Tap to play";
      if (act) act.classList.add("ready");
    }

    const prev = PE.gate.step.bind(PE.gate);
    PE.gate.step = function (dt, elapsed, dt2) {
      const out = prev(dt, elapsed, dt2);
      const castle = PE.v3 && PE.v3.castle;
      const indoors = castle && castle.inCastle;
      const splash = PE.v45 && PE.v45.splash && PE.v45.splash();
      const dog = PE.scene.getObjectByName("v34-biscuit");
      if (dog && !indoors && splash !== "run" && splash !== "play" && splash !== "shake") {
        const p = PE.princess.position;
        const yaw = p && PE.princess.rotation ? PE.princess.rotation.y : 0;
        const tx = p.x + Math.cos(yaw) * 0.95;
        const tz = p.z - Math.sin(yaw) * 0.95;
        const dx = tx - dog.position.x;
        const dz = tz - dog.position.z;
        const dist = Math.hypot(dx, dz);
        const stepDt = typeof dt2 === "number" ? dt2 : (typeof dt === "number" ? dt : 0.016);
        const paceStep = Math.max(pace(), 14) * stepDt;
        if (dist > 8) dog.position.set(tx, dog.position.y, tz);
        else if (dist > 0.45) {
          const move = Math.min(dist, paceStep * 1.15);
          dog.position.x += (dx / dist) * move;
          dog.position.z += (dz / dist) * move;
          dog.rotation.y = Math.atan2(dx, dz);
        }
        if (PE.groundH) dog.position.y = PE.groundH(dog.position.x, dog.position.z);
        dog.visible = true;
      }
      paintRings();
      showPlay();
      return out;
    };

    const zoom = document.getElementById("zoom");
    if (!zoom || document.getElementById("map-back")) return;
    const back = document.createElement("button");
    back.id = "map-back";
    back.type = "button";
    back.textContent = "Back";
    back.setAttribute("aria-label", "Back to ground view");
    back.style.cssText = "position:fixed;left:16px;bottom:28px;z-index:30;display:none;min-width:168px;min-height:72px;padding:14px 28px;border-radius:18px;border:4px solid #ffb3e1;background:#fff;font:800 26px Trebuchet MS,sans-serif;color:#5a3a16;box-shadow:0 4px 0 rgba(0,0,0,.12)";
    document.body.appendChild(back);
    let zoomed = false;
    function sync() {
      back.style.display = zoomed ? "block" : "none";
    }
    zoom.addEventListener("click", () => { zoomed = !zoomed; sync(); }, true);
    back.addEventListener("click", () => {
      zoomed = false;
      if (PE.setZoom) PE.setZoom(false);
      zoom.textContent = "🗺️";
      sync();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
