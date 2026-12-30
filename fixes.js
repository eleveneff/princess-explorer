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
    window.__GAME_VERSION__ = "v6.2";
    try { PE.version = "v6.2"; } catch (e) { /* getter */ }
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
      if (PE.sunridge && PE.sunridge.world && PE.sunridge.world() === "sunridge") return "sunridge";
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
      if (key === ringKey && rings) {
        if (rings.material) rings.material.opacity = 0.72 + Math.sin(performance.now() / 420) * 0.18;
        return;
      }
      ringKey = key;
      if (!rings) {
        rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.15, 0.08, 6, 20), new THREE.MeshBasicMaterial({ color: "#ffe56a", transparent: true, opacity: 0.9 }), 12);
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
      const swanOn = PE.v63 && PE.v63.swan && ((PE.v63.swan.homeParked && PE.v63.swan.homeParked()) || (PE.v63.swan.active && PE.v63.swan.active()));
      if (dog && !indoors && !gag && !swanOn && p) {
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
        let node = dog.parent;
        while (node) {
          node.visible = true;
          node = node.parent;
        }
        if (dog.scale.x < 0.25 || dog.scale.y < 0.25 || dog.scale.z < 0.25) dog.scale.setScalar(0.9);
        const cam = PE.camera ? PE.camera.position : null;
        let fx = Math.sin(PE.princess.rotation ? PE.princess.rotation.y : 0);
        let fz = Math.cos(PE.princess.rotation ? PE.princess.rotation.y : 0);
        if (cam) {
          fx = p.x - cam.x;
          fz = p.z - cam.z;
          const fl = Math.hypot(fx, fz) || 1;
          fx /= fl;
          fz /= fl;
        }
        const tx = p.x + fx * 0.45 - fz * 1.05;
        const tz = p.z + fz * 0.45 + fx * 1.05;
        const stepDt = typeof dt2 === "number" ? dt2 : (typeof dt === "number" ? dt : 0.016);
        const paceStep = Math.max(pace(), 14) * stepDt;
        const riding = PE.v54 && PE.v54.riding && PE.v54.riding();
        const goalX = riding ? p.x - fz * 0.85 - fx * 0.95 : tx;
        const goalZ = riding ? p.z + fx * 0.85 - fz * 0.95 : tz;
        const gx = goalX - dog.position.x;
        const gz = goalZ - dog.position.z;
        const gd = Math.hypot(gx, gz);
        if (riding) {
          dog.position.set(goalX, 0.95, goalZ);
          const camP = PE.camera.position;
          dog.rotation.y = Math.atan2(camP.x - goalX, camP.z - goalZ);
        } else if (gd > 8) dog.position.set(goalX, dog.position.y, goalZ);
        else if (gd > 0.45) {
          const move = Math.min(gd, paceStep * 1.35);
          dog.position.x += (gx / gd) * move;
          dog.position.z += (gz / gd) * move;
          dog.rotation.y = Math.atan2(gx, gz);
        }
        if (!riding && gd < 1.2) dog.rotation.y = PE.princess.rotation.y;
        dog.rotation.x = 0;
        dog.rotation.z = 0;
        if (!riding && PE.groundH) dog.position.y = PE.groundH(dog.position.x, dog.position.z);
        if (dog.userData.animate) dog.userData.animate(stepDt, !riding && gd > 0.5);
      }
      homeCull();
      hushHomeExit();
      hushPills();
      paintRings();
      showPlay();
      if (window.GameKit && GameKit.wind) {
        const paused = ["v55-lesson", "v57-lesson", "learn-layer", "v56-card"].some((id) => {
          const el = document.getElementById(id);
          return el && (el.classList.contains("show") || el.classList.contains("open"));
        });
        GameKit.wind.tick(typeof dt === "number" ? dt : 0.016, paused);
      }
      tintGround();
      syncMap();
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
      if (PE.scene && homeFog == null) homeFog = PE.scene.fog ? (PE.scene.fog.clone ? PE.scene.fog.clone() : PE.scene.fog) : false;
      const k = kingdom();
      if (hemiLight && homeGround) {
        const hex = k === "frostmere" ? "#b9d6f2" : k === "cove" ? "#f0dba8" : k === "blossomvale" ? "#f6c9d8" : "";
        if (hex) hemiLight.groundColor.set(hex);
        else hemiLight.groundColor.copy(homeGround);
      }
      if (PE.scene && homeFog != null) {
        const hex = k === "frostmere" ? "#c5e4fb" : k === "cove" ? "#d5f6ff" : k === "blossomvale" ? "#ffe9f2" : "";
        if (hex) {
          const curNear = PE.scene.fog && PE.scene.fog.near != null ? PE.scene.fog.near : 36;
          const curFar = PE.scene.fog && PE.scene.fog.far != null ? PE.scene.fog.far : 110;
          if (!PE.scene.fog || !PE.scene.fog.color || PE.scene.fog.color.getHexString() !== hex.slice(1).toLowerCase()) {
            if (PE.scene.fog && typeof PE.scene.fog.clone === "function") {
              const nextFog = PE.scene.fog.clone();
              if (nextFog.color && typeof nextFog.color.set === "function") nextFog.color.set(hex);
              PE.scene.fog = nextFog;
            } else {
              PE.scene.fog = new THREE.Fog(hex, curNear, curFar);
            }
          }
        } else if (homeFog) {
          PE.scene.fog = homeFog.clone ? homeFog.clone() : homeFog;
        }
      }
    }
    const mapCache = {};
    let riverPts = null;
    const LANDS = {
      home: { minX: -62, maxX: 62, minZ: -62, maxZ: 70, tint: [126, 184, 98], hMax: 4 },
      frostmere: { minX: -52, maxX: 52, minZ: -52, maxZ: 52, tint: [198, 214, 228], hMax: 3.2 },
      cove: { minX: -48, maxX: 48, minZ: -16, maxZ: 56, tint: [232, 206, 156], hMax: 1.2 },
      blossomvale: { minX: -46, maxX: 46, minZ: -46, maxZ: 46, tint: [154, 196, 112], hMax: 2.2 },
      sunridge: { minX: -28, maxX: 28, minZ: -24, maxZ: 24, tint: [198, 210, 152], hMax: 1.8 }
    };
    function mapCurrent() {
      return kingdom() || "home";
    }
    function mapProject(id, x, z) {
      const b = LANDS[id];
      return [
        18 + ((x - b.minX) / (b.maxX - b.minX)) * 324,
        18 + ((z - b.minZ) / (b.maxZ - b.minZ)) * 204
      ];
    }
    function riverNear(x, z) {
      if (!riverPts && PE.v54 && PE.v54.samples) riverPts = PE.v54.samples();
      if (!riverPts || !riverPts.length) return 99;
      let best = 99;
      for (let i = 0; i < riverPts.length; i += 2) {
        const d = Math.hypot(riverPts[i].x - x, riverPts[i].z - z);
        if (d < best) best = d;
      }
      return best;
    }
    function mapHeight(id, x, z) {
      if (id === "frostmere" && PE.v55 && PE.v55.height) return PE.v55.height(x, z);
      if (id === "cove") {
        const d = Math.hypot(x, z - 12);
        if (d < 16 || d > 34) return 0;
        return 0.4 + Math.sin(x * 0.21) * Math.cos(z * 0.16) * 0.28;
      }
      if (id === "blossomvale") return Math.max(0, Math.sin(x * 0.05) * Math.cos(z * 0.045) * 1.5);
      return PE.groundH ? +PE.groundH(x, z) || 0 : 0;
    }
    function mapWater(id, x, z) {
      if (id === "home") {
        const moat = Math.hypot(x, z + 1);
        if (moat > 7.4 && moat < 12.4 && Math.abs(x) > 2.2) return true;
        return riverNear(x, z) < 3.25;
      }
      if (id === "frostmere") {
        if (Math.abs(x) < 2.5 && z < -32 && z > -47) return true;
        return [[-6, -18, 6.2], [14, 6, 5], [-22, 10, 4.4], [-8, -28, 5]].some((p) => Math.hypot(x - p[0], z - p[1]) < p[2]);
      }
      if (id === "cove") {
        const d = Math.hypot(x, z - 12);
        return d < 15.6 || d > 33;
      }
      return Math.hypot(x + 8, z + 4) < 4.1;
    }
    function mapPath(id, x, z) {
      if (id === "home") return Math.abs(x) < 1.6 && z > -6 && z < 20;
      if (id === "frostmere") return Math.abs(x - 10) < 1.2 && z > -20 && z < -4;
      if (id === "cove") {
        const d = Math.hypot(x, z - 12);
        return d > 16.2 && d < 19.5;
      }
      return Math.abs(x) < 1.5 && z > -32 && z < 10;
    }
    function mapMarks(id) {
      if (id === "frostmere") return [["Aurora Gate", 0, -46, "dot"], ["White Channel", 0, -36, "dot"], ["Weather Watch", 18, -8, "quiz"]];
      if (id === "cove") return [["Lagoon", 0, 12, "dot", -34, -6], ["Tide pools", 12, 10, "quiz", 12, 14], ["Map house", 0, 26, "quiz", 0, -12]];
      if (id === "blossomvale") return [["Pond", -8, -4, "dot"], ["Treehouse", 14, -6, "quiz"], ["Flower bed", 2, 7, "dot"], ["Arch", 0, -30, "dot"]];
      return [["Castle", 0, 8, "castle", 0, -18], ["Swan dock", 0, 16, "dot", 14, 12], ["Aurora Gate", -46, -52, "dot"], ["Cove Lock", 8, 46, "dot"]];
    }
    function mapTrees(id) {
      const out = [];
      function take(name) {
        const mesh = PE.scene.getObjectByName(name);
        if (!mesh || !mesh.isInstancedMesh || !THREE) return;
        const m = new THREE.Matrix4();
        const p = new THREE.Vector3();
        const step = Math.max(1, Math.floor(mesh.count / 70));
        for (let i = 0; i < mesh.count; i += step) {
          mesh.getMatrixAt(i, m);
          p.setFromMatrixPosition(m);
          if (p.y > -20) out.push([p.x, p.z]);
        }
      }
      if (id === "home") take("v54-trunks");
      if (id === "frostmere") {
        take("v55-pines");
        if (!out.length) [[14, -36], [-15, -33], [17, -42], [11, -28], [-13, -40], [28, 14]].forEach((p) => out.push(p));
      }
      if (id === "cove") {
        take("v56-palms");
        if (!out.length) [[-18, 8], [-22, 18], [-10, 30], [16, 6], [20, 18], [11, 31], [-4, 34], [22, 28], [-16, 26]].forEach((p) => out.push(p));
      }
      if (id === "blossomvale") {
        take("v57-blossoms");
        if (!out.length) [[-10, -14], [9, -16], [-16, -4], [14, -2], [-18, 10], [8, 20], [-10, 20], [16, -12]].forEach((c) => {
          for (let k = 0; k < 4; k++) out.push([c[0] + Math.cos(k * 1.7) * 2.4, c[1] + Math.sin(k * 1.7) * 2.4]);
        });
      }
      return out;
    }
    function mapBake(id, noLabels) {
      const cacheKey = noLabels ? id + ":plain" : id;
      if (mapCache[cacheKey]) return mapCache[cacheKey];
      const land = LANDS[id];
      const W = 360;
      const H = 240;
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d");
      const img = g.createImageData(W, H);
      const px = img.data;
      for (let y = 0; y < H; y++) {
        const wz = land.minZ + ((y - 18) / 204) * (land.maxZ - land.minZ);
        for (let x = 0; x < W; x++) {
          const wx = land.minX + ((x - 18) / 324) * (land.maxX - land.minX);
          const i = (y * W + x) * 4;
          if (x < 18 || y < 18 || x > 342 || y > 222) {
            px[i] = 244;
            px[i + 1] = 226;
            px[i + 2] = 188;
            px[i + 3] = 255;
            continue;
          }
          let r;
          let gc;
          let b;
          if (mapWater(id, wx, wz)) {
            r = 110; gc = 186; b = 224;
          } else if (mapPath(id, wx, wz)) {
            r = 214; gc = 176; b = 112;
          } else {
            const t = Math.min(1, Math.max(0, mapHeight(id, wx, wz)) / land.hMax);
            const band = Math.floor(t * 4) / 4;
            const shade = 0.76 + band * 0.3;
            r = land.tint[0] * shade;
            gc = land.tint[1] * shade;
            b = land.tint[2] * shade;
          }
          px[i] = r;
          px[i + 1] = gc;
          px[i + 2] = b;
          px[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      g.fillStyle = id === "frostmere" ? "rgba(214,226,234,0.95)" : "rgba(40,110,48,0.9)";
      mapTrees(id).forEach((p) => {
        const at = mapProject(id, p[0], p[1]);
        g.beginPath();
        g.arc(at[0], at[1], 3.2, 0, 7);
        g.fill();
      });
      if (!noLabels) mapMarks(id).forEach((m) => {
        const at = mapProject(id, m[1], m[2]);
        if (m[3] === "castle") {
          g.fillStyle = "#8d5a34";
          g.fillRect(at[0] - 5, at[1] - 3, 10, 8);
          g.beginPath();
          g.moveTo(at[0] - 7, at[1] - 3);
          g.lineTo(at[0], at[1] - 11);
          g.lineTo(at[0] + 7, at[1] - 3);
          g.fill();
        } else if (m[3] === "quiz") {
          g.fillStyle = "#fff8ea";
          g.strokeStyle = "#1d6ea8";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(at[0], at[1], 6, 0, 7);
          g.fill();
          g.stroke();
        } else {
          g.fillStyle = "#1d6ea8";
          g.beginPath();
          g.arc(at[0], at[1], 4, 0, 7);
          g.fill();
        }
        g.fillStyle = "#3a2a22";
        g.font = "700 12px Trebuchet MS, sans-serif";
        const lx = m[4] || 0;
        g.textAlign = lx > 0 ? "left" : "center";
        g.fillText(m[0], at[0] + lx, at[1] + (m[5] == null ? -10 : m[5]));
      });
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 6;
      g.strokeRect(8, 8, W - 16, H - 16);
      mapCache[cacheKey] = c;
      return c;
    }
    function mapPlate(id) {
      const base = mapBake(id);
      const c = document.createElement("canvas");
      c.width = base.width;
      c.height = base.height;
      const g = c.getContext("2d");
      g.drawImage(base, 0, 0);
      if (mapCurrent() !== id || !PE.princess) return c;
      const you = mapProject(id, PE.princess.position.x, PE.princess.position.z);
      g.fillStyle = "#e23b3b";
      g.beginPath();
      g.moveTo(you[0], you[1] - 9);
      g.lineTo(you[0] + 6, you[1] + 6);
      g.lineTo(you[0] - 6, you[1] + 6);
      g.fill();
      const dog = pet();
      if (dog && THREE) {
        const w = new THREE.Vector3();
        dog.updateWorldMatrix(true, false);
        dog.getWorldPosition(w);
        const at = mapProject(id, w.x, w.z);
        g.fillStyle = "#e98e35";
        g.beginPath();
        g.arc(at[0] + 8, at[1] + 4, 4, 0, 7);
        g.fill();
      }
      return c;
    }
    function mapBlue(id) {
      const c = mapBake(id);
      const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      let blue = 0;
      for (let i = 0; i < data.length; i += 16) {
        n += 1;
        if (data[i + 2] > data[i] + 20 && data[i + 2] > data[i + 1]) blue += 1;
      }
      return blue / n;
    }
    function hushHomeExit() {
      const exit = document.getElementById("castle-exit-btn");
      if (!exit) return;
      const sheet = document.getElementById("v55-map");
      const mapOpen = sheet && sheet.classList.contains("show");
      if (mapOpen) {
        exit.classList.remove("show");
        return;
      }
      if (kingdom()) return;
      const castle = PE.v3 && PE.v3.castle;
      const indoors = castle && castle.inCastle;
      if (!indoors) exit.classList.remove("show");
    }
    function hushPills() {
      const world = kingdom();
      const sport = document.body.classList.contains("a35");
      const quests = { "v55-quest": "frostmere", "v57-quest": "blossomvale" };
      Object.keys(quests).forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (sport || world !== quests[id]) el.style.display = "none";
      });
      if (sport) {
        const exit = document.getElementById("castle-exit-btn");
        if (exit) exit.classList.remove("show");
        const court = PE.scene.getObjectByName("v35-arenas");
        if (court) court.visible = true;
      }
    }
    function softenParticles(root) {
      const dot = softDot();
      if (!dot || !root || !root.traverse) return;
      root.traverse((o) => {
        if (!o.isPoints || !o.material || o.material.map) return;
        o.material.map = dot;
        o.material.transparent = true;
        o.material.depthWrite = false;
        o.material.alphaTest = 0.05;
        o.material.needsUpdate = true;
      });
    }
    function bootOutdoors() {
      const castle = PE.v3 && PE.v3.castle;
      const p = PE.princess && PE.princess.position;
      const indoors = castle && castle.inCastle;
      if (p && (indoors || p.x > 200 || (Math.abs(p.x) < 3 && p.z > 11.5 && p.z < 13.3))) {
        if (castle && castle.exitCastle) castle.exitCastle();
        if (castle) castle.inCastle = false;
        p.set(0, 0, 16);
        if (PE.groundH) p.y = PE.groundH(0, 16) || 0;
      }
      const exit = document.getElementById("castle-exit-btn");
      if (exit && !(castle && castle.inCastle)) exit.classList.remove("show");
      if (PE.scene && THREE && THREE.Color && (!PE.scene.background || PE.scene.background.isColor || PE.scene.background instanceof THREE.Color)) PE.scene.background = new THREE.Color("#5eb2f2");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5eb2f2");
    }
    function softDot() {
      if (softDot.tex || !PE.gfx43) return softDot.tex;
      const THREE = PE.gfx43.THREE;
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const g = c.getContext("2d");
      const grd = g.createRadialGradient(32, 32, 1, 32, 32, 30);
      grd.addColorStop(0, "rgba(255,255,255,0.95)");
      grd.addColorStop(0.5, "rgba(255,244,230,0.4)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      softDot.tex = tex;
      return tex;
    }
    const homeHidden = [];
    const homeTmp = PE.gfx43 ? new PE.gfx43.THREE.Vector3() : null;
    function cacheHome() {
      if (homeCull.targets || !PE.scene) return;
      const meshes = [];
      const points = [];
      const sparks = [];
      PE.scene.traverse((o) => {
        if (o === PE.princess) return;
        let an = "";
        for (let p = o; p && p !== PE.scene; p = p.parent) an += " " + (p.name || "");
        an = an.toLowerCase();
        if (/sky|water|lawn|mountain|biscuit|bridge|shore|foam|wake|gate|castle|v35-|v46-skirt|v57-sign|pe-phase1c-/.test(an)) return;
        if (/moat|v46-stream/.test(an) && o.userData) o.userData.v54homeOnly = 1;
        if (o.isMesh && !o.isInstancedMesh) meshes.push(o);
        else if (o.isPoints && o.name !== "v54-foam-trail") points.push(o);
        else if (o.userData && o.userData.ph != null && !/v34-moat/.test(an)) sparks.push(o);
      });
      homeCull.targets = { meshes, points, sparks };
    }
    function homeCull() {
      if (!PE.princess || !PE.scene || !homeTmp) return;
      const riding = PE.v54 && PE.v54.riding && PE.v54.riding();
      const swanOn = PE.v63 && PE.v63.swan && ((PE.v63.swan.homeParked && PE.v63.swan.homeParked()) || (PE.v63.swan.active && PE.v63.swan.active()));
      const castle = PE.v3 && PE.v3.castle;
      if (swanOn) {
        homeCull.force = true;
        homeCull.px = null;
        homeCull.pz = null;
        return;
      }
      const swanDock = PE.scene.getObjectByName("care-swans");
      if (swanDock && !swanDock.userData.peJoh112SwanBatch && window.PECastleUpgrade && typeof window.PECastleUpgrade.syncHomeBatch === "function") {
        window.PECastleUpgrade.syncHomeBatch(PE.scene, PE.gfx43 && PE.gfx43.THREE);
      }
      if (riding || kingdom() || (castle && castle.inCastle)) {
        homeHidden.forEach((o) => { if (o && !(o.userData && o.userData.v54culled)) o.visible = true; });
        homeHidden.length = 0;
        homeCull.force = true;
        homeCull.px = null;
        homeCull.pz = null;
        return;
      }
      cacheHome();
      const px = PE.princess.position.x;
      const pz = PE.princess.position.z;
      if (!homeCull.force && homeCull.px != null && (px - homeCull.px) * (px - homeCull.px) + (pz - homeCull.pz) * (pz - homeCull.pz) < 16) return;
      homeCull.force = false;
      homeCull.px = px;
      homeCull.pz = pz;
      homeHidden.forEach((o) => { if (o && !(o.userData && o.userData.v54culled)) o.visible = true; });
      homeHidden.length = 0;
      const bag = homeCull.targets;
      if (!bag) return;
      const nearHome = px * px + pz * pz < 20 * 20;
      bag.meshes.forEach((o) => {
        if (!o.visible || (o.userData && o.userData.v54culled) || (nearHome && o.userData && (o.userData.v54shell || o.userData.v54homeOnly))) return;
        o.getWorldPosition(homeTmp);
        const dx = homeTmp.x - px;
        const dz = homeTmp.z - pz;
        if (dx * dx + dz * dz > 12 * 12) {
          o.visible = false;
          homeHidden.push(o);
        }
      });
      bag.points.forEach((o) => {
        if (!o.visible) return;
        o.visible = false;
        homeHidden.push(o);
      });
      bag.sparks.forEach((o) => {
        if (!o.visible) return;
        o.visible = false;
        homeHidden.push(o);
      });
    }
    function puffSigns() {
      if (!PE.scene || puffSigns.done) return;
      puffSigns.done = 1;
      const THREE = PE.gfx43 && PE.gfx43.THREE;
      if (THREE && window.GameKit && GameKit.installMat && !PE.mat) {
        const host = { gfxKit: { Lambert: THREE.MeshLambertMaterial } };
        GameKit.installMat(host);
        PE.mat = host.mat;
      }
      const maxA = PE.renderer && PE.renderer.capabilities ? PE.renderer.capabilities.getMaxAnisotropy() : 4;
      PE.scene.traverse((o) => {
        if (!o.isMesh || !o.material || Array.isArray(o.material) || !THREE) return;
        const m = o.material;
        if (m.uniforms && m.uniforms.top) { o.castShadow = false; o.receiveShadow = false; }
        if (!m.vertexColors || !m.isMeshLambertMaterial) return;
        const glow = m.emissiveIntensity || 0;
        if (glow < 0.4 || glow > 0.5) return;
        o.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
        o.castShadow = false;
        o.receiveShadow = false;
        o.visible = false;
      });
      const dot = softDot();
      PE.scene.traverse((o) => {
        if (o.name === "v42-motes" && o.material) {
          o.material.size = 0.08;
          o.material.opacity = 0.4;
        }
        if (o.isPoints && o.material && !o.material.map && dot) {
          o.material.map = dot;
          o.material.transparent = true;
          o.material.depthWrite = false;
          o.material.alphaTest = 0.05;
          o.material.needsUpdate = true;
        }
        if (o.isSprite && o.scale.x > 2) {
          o.scale.set(1.15, 0.4, 1);
          if (o.material) {
            o.material.depthTest = true;
            o.material.depthWrite = false;
            o.material.transparent = true;
          }
        }
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          ["map", "normalMap", "alphaMap"].forEach((k) => {
            if (m[k] && m[k].anisotropy != null) m[k].anisotropy = Math.min(8, maxA || 4);
          });
          if (!window.GameKit || !GameKit.wind || m.userData.v8wind) return;
          if (o.isSprite || o.isPoints || m.transparent) return;
          const n = ((o.name || "") + " " + (o.parent && o.parent.name || "")).toLowerCase();
          if (/sky|cloud|dome|sprite|fog|hemi/.test(n)) return;
          const col = m.color;
          const leafy = /leaf|flower|blossom|pine|petal|frond|bloom|bush/.test(n);
          const green = col && col.g > col.r + 0.05 && col.g > 0.22 && col.b < col.g;
          if (!leafy && !green) return;
          if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const rad = o.geometry && o.geometry.boundingSphere && o.geometry.boundingSphere.radius;
          if (rad && rad > 6) return;
          GameKit.wind.attach(m);
        });
        const tag = ((o.name || "") + " " + (o.parent && o.parent.name || "")).toLowerCase();
        if (!o.isInstancedMesh && o !== PE.princess) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const rad = o.geometry.boundingSphere && o.geometry.boundingSphere.radius;
          if (rad && rad < 5 && !/castle|tower|bridge|gate/.test(tag)) o.castShadow = false;
        }
        if (/water|sky|lawn|swan|boat|biscuit|princess|foam|wake|bridge|gate|door|cloud|dome/.test(tag)) return;
        const still = /fence|wall|rock|lamp|trunk|leaf|mound|peak|post|rail|hedge|tree|pine|bush|flower|pebble|stone/.test(tag);
        if (!still) return;
        o.castShadow = false;
        o.matrixAutoUpdate = false;
        o.updateMatrix();
      });
    }
    puffSigns();
    bootOutdoors();
    PE.fixes.softenParticles = softenParticles;
    let compiled = false;
    requestAnimationFrame(function compileOnce() {
      if (compiled || !PE.renderer || !PE.renderer.compile || !PE.scene || !PE.camera) return;
      compiled = true;
      try { PE.renderer.compile(PE.scene, PE.camera); } catch (err) { /* the first frame still draws */ }
    });
    let mapWorld = "";
    function syncMap() {
      const world = mapCurrent();
      const sheet = document.getElementById("v55-map");
      if (sheet && sheet.classList.contains("show") && mapWorld && mapWorld !== world && PE.v55 && PE.v55.map) {
        const tab = world === "frostmere" ? "frost" : world === "cove" ? "cove" : world === "blossomvale" ? "vale" : world === "sunridge" ? "sunridge" : "home";
        PE.v55.map(tab);
      }
      mapWorld = world;
    }
    PE.fixes.prepHome = () => {
      if (window.PECastleUpgrade && typeof window.PECastleUpgrade.syncHomeBatch === "function") {
        window.PECastleUpgrade.syncHomeBatch(PE.scene, PE.gfx43 && PE.gfx43.THREE);
      }
      homeCull.force = true;
      homeCull();
    };
    PE.maps = {
      bake: mapBake,
      plate: mapPlate,
      marks: mapMarks,
      current: mapCurrent,
      project: mapProject,
      waterShare: mapBlue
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
