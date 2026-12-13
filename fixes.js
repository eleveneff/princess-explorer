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
    window.__GAME_VERSION__ = "v6.0";
    try { PE.version = "v6.0"; } catch (e) { /* getter */ }
    const pace = () => (PE.CONFIG && PE.CONFIG.SPEED) || 16;
    let dogRef = null;
    function pet() {
      if (dogRef && dogRef.name === "v34-biscuit") return dogRef;
      dogRef = PE.scene.getObjectByName("v34-biscuit");
      return dogRef;
    }
    dogRef = PE.scene.getObjectByName("v34-biscuit");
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
        PE.fixes.face = Math.atan2(fx, fz);
        const forward = -s;
        const right = i;
        return { i: fx * forward - fz * right, s: fz * forward + fx * right };
      }
    };
    let rings = null;
    let ringDummy = null;
    let ringKey = "";
    function paintRings() {
      if (!THREE) return;
      const spots = playSpots();
      if (!spots.length && PE.fixes.hold) return;
      const key = kingdom() + "|" + spots.map((s) => (s.id || "") + ":" + s.x + "," + s.z).join(";");
      if (key === ringKey && rings) return;
      ringKey = key;
      if (!rings) {
        rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.15, 0.08, 6, 20), new THREE.MeshBasicMaterial({ color: "#ffe56a" }), 12);
        rings.name = "fix-beacons";
        rings.frustumCulled = false;
        PE.scene.add(rings);
      }
      if (!ringDummy) ringDummy = new THREE.Object3D();
      for (let n = 0; n < 12; n++) {
        const spot = spots[n];
        if (!spot) {
          ringDummy.position.set(0, -100, 0);
          ringDummy.rotation.set(0, 0, 0);
          ringDummy.scale.set(1, 1, 1);
        } else {
          const y = PE.groundH ? PE.groundH(spot.x, spot.z) : 0;
          ringDummy.position.set(spot.x, y + 0.2, spot.z);
          ringDummy.rotation.set(Math.PI / 2, 0, 0);
          ringDummy.scale.set(1, 1, 1);
        }
        ringDummy.updateMatrix();
        rings.setMatrixAt(n, ringDummy.matrix);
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
      const splash = PE.stream && PE.stream.splash && PE.stream.splash();
      const spot = PE.stream && PE.stream.splashAt;
      const p = PE.princess.position;
      const nearSplash = !!(spot && p && Math.hypot(p.x - spot.x, p.z - spot.z) < 7);
      const gag = nearSplash && (splash === "run" || splash === "play" || splash === "shake");
      const dog = pet();
      if (dog && !indoors && !gag && p) {
        if (dog.parent !== PE.scene) {
          const held = THREE ? new THREE.Vector3() : null;
          if (held) {
            dog.updateWorldMatrix(true, false);
            dog.getWorldPosition(held);
            PE.scene.add(dog);
            dog.position.copy(held);
          } else PE.scene.add(dog);
        }
        dog.visible = true;
        const yaw = PE.princess.rotation ? PE.princess.rotation.y : 0;
        const tx = p.x + Math.sin(yaw) * 0.95;
        const tz = p.z + Math.cos(yaw) * 0.95;
        const dx = tx - dog.position.x;
        const dz = tz - dog.position.z;
        const dist = Math.hypot(dx, dz);
        const stepDt = typeof dt2 === "number" ? dt2 : (typeof dt === "number" ? dt : 0.016);
        const paceStep = Math.max(pace(), 14) * stepDt;
        if (dist > 8) dog.position.set(tx, dog.position.y, tz);
        else if (dist > 0.45) {
          const move = Math.min(dist, paceStep * 1.35);
          dog.position.x += (dx / dist) * move;
          dog.position.z += (dz / dist) * move;
          dog.rotation.y = Math.atan2(dx, dz);
        }
        if (PE.groundH) dog.position.y = PE.groundH(dog.position.x, dog.position.z);
      }
      paintRings();
      showPlay();
      tintGround();
      return out;
    };
    let hemiLight = null;
    let homeGround = null;
    let homeFog = null;
    function tintGround() {
      if (!hemiLight && PE.scene) {
        PE.scene.traverse((o) => { if (!hemiLight && o.isHemisphereLight) hemiLight = o; });
        if (hemiLight) homeGround = hemiLight.groundColor.clone();
      }
      if (PE.scene && homeFog == null) homeFog = PE.scene.fog && PE.scene.fog.color ? PE.scene.fog.color.clone() : false;
      const k = kingdom();
      if (hemiLight && homeGround) {
        const hex = k === "frostmere" ? "#b9d6f2" : k === "cove" ? "#f0dba8" : k === "blossomvale" ? "#f6c9d8" : "";
        if (hex) hemiLight.groundColor.set(hex);
        else hemiLight.groundColor.copy(homeGround);
      }
      if (PE.scene && homeFog != null) {
        const hex = k === "frostmere" ? "#b7dcff" : k === "cove" ? "#d5f6ff" : k === "blossomvale" ? "#ffe9f2" : "";
        if (hex) {
          if (!PE.scene.fog) PE.scene.fog = new THREE.Fog(hex, 36, 110);
          else PE.scene.fog.color.set(hex);
        } else if (homeFog) PE.scene.fog.color.copy(homeFog);
      }
    }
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
