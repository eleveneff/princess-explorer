/* Princess Explorer 5.4 — a wider lawn and a swan-boat river.
   Prices, payouts, and old purchases stay. v54 on the save is optional. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.care) return;
  const THREE = PE.gfx43.THREE;
  const EDGE = 64;
  const HALF = 3.4;
  const MOAT = { x: 0, z: -1, mid: 9.94 };
  const BASIN = { x: 2, z: 56, r: 7.4 };
  const CRUISE = 11.25;

  function saveBag() {
    const s = PE.state();
    if (!s.v54 || typeof s.v54 !== "object") s.v54 = { plan: 1, frost: 0, cove: 0, found: 0 };
    const v = s.v54;
    v.plan = 1;
    if (v.frost == null) v.frost = 0;
    if (v.cove == null) v.cove = 0;
    if (v.found == null) v.found = 0;
    return v;
  }

  const SPREAD = {
    observatory: [-30, -18],
    stable: [32, 18],
    maze: [-6, 40],
    training: [34, 42],
    corgi: [22, -4]
  };

  function retarget() {
    const samples = PE.stream && PE.stream.samples ? PE.stream.samples() : [];
    Object.keys(SPREAD).forEach((id) => {
      const d = PE.care.DEFS.find((item) => item.id === id);
      if (!d) return;
      for (let n = 0; n < 10; n++) {
        const x = SPREAD[id][0], z = SPREAD[id][1];
        let ang = Math.atan2(z, x) * 180 / Math.PI;
        if (ang < 0) ang += 360;
        d.ang = ang;
        d.rad = Math.hypot(x, z);
        const spot = PE.care.spot(id);
        let near = null, best = 1e9;
        samples.forEach((s) => {
          const dd = Math.hypot(s.x - spot.x, s.z - spot.z);
          if (dd < best) { best = dd; near = s; }
        });
        if (!near || best > 3.8) break;
        const dx = x - near.x, dz = z - near.z;
        const len = Math.hypot(dx, dz) || 1;
        SPREAD[id][0] += dx / len * 2.2;
        SPREAD[id][1] += dz / len * 2.2;
      }
      const x = SPREAD[id][0], z = SPREAD[id][1];
      let ang = Math.atan2(z, x) * 180 / Math.PI;
      if (ang < 0) ang += 360;
      d.ang = ang;
      d.rad = Math.hypot(x, z);
      const g = PE.scene.getObjectByName("care-" + id);
      if (g) {
        g.position.set(x, 0, z);
        g.rotation.y = Math.PI / 2 - ang * Math.PI / 180;
      }
    });
  }

  function angDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function centerline() {
    const up = [[-46, -52], [-38, -44], [-30, -36], [-23, -29], [-19.5, -20], [-14, -13], [-8.7, -9.7]];
    const inletA = Math.atan2(-9.7 - MOAT.z, -8.7 - MOAT.x);
    const outletA = Math.atan2(6 - MOAT.z, 10 - MOAT.x);
    const arc = [];
    let a = inletA;
    for (let i = 0; i < 48; i++) {
      arc.push([MOAT.x + Math.cos(a) * MOAT.mid, MOAT.z + Math.sin(a) * MOAT.mid]);
      if (i > 6 && Math.abs(angDiff(a, outletA)) < 0.22) break;
      a -= 0.2;
    }
    const down = [[10, 6], [14, 8], [18, 14], [21, 22], [17, 31], [12, 38], [8, 46], [4, 56], [2, 62]];
    const raw = up.concat(arc, down);
    const pts = [raw[0]];
    raw.forEach((p) => { if (Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 1.2) pts.push(p); });
    let walked = 0;
    const samples = pts.map((p, i) => {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len; tz /= len;
      if (i) walked += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      return { x: p[0], z: p[1], tx, tz, nx: -tz, nz: tx, dist: walked };
    });
    const total = samples[samples.length - 1].dist || 1;
    samples.forEach((s) => { s.u = s.dist / total; });
    return samples;
  }

  const samples = centerline();
  const totalDist = samples[samples.length - 1].dist || 1;

  function nearest(x, z) {
    let best = samples[0], d = 1e9, iBest = 0;
    samples.forEach((s, i) => {
      const dd = Math.hypot(s.x - x, s.z - z);
      if (dd < d) { d = dd; best = s; iBest = i; }
    });
    return { s: best, d, i: iBest };
  }

  function sampleAt(u) {
    const dist = Math.max(0, Math.min(1, u)) * totalDist;
    let i = 0;
    while (i < samples.length - 2 && samples[i + 1].dist < dist) i++;
    const a = samples[i], b = samples[i + 1];
    const span = (b.dist - a.dist) || 1;
    const t = Math.max(0, Math.min(1, (dist - a.dist) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      tx: a.tx + (b.tx - a.tx) * t,
      tz: a.tz + (b.tz - a.tz) * t,
      nx: a.nx + (b.nx - a.nx) * t,
      nz: a.nz + (b.nz - a.nz) * t,
      i
    };
  }

  function ribbon(list, half, y, color, name) {
    const n = list.length;
    const pos = new Float32Array(n * 6);
    const uv = new Float32Array(n * 4);
    const idx = [];
    list.forEach((s, i) => {
      const a = i * 2;
      const v = i / Math.max(1, n - 1);
      pos[a * 3] = s.x + s.nx * half;
      pos[a * 3 + 1] = y;
      pos[a * 3 + 2] = s.z + s.nz * half;
      pos[a * 3 + 3] = s.x - s.nx * half;
      pos[a * 3 + 4] = y;
      pos[a * 3 + 5] = s.z - s.nz * half;
      uv[a * 2] = 0;
      uv[a * 2 + 1] = v * 5;
      uv[a * 2 + 2] = 1;
      uv[a * 2 + 3] = v * 5;
      if (i < n - 1) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (geo.computeTangents) geo.computeTangents();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
  function slopeBanks(list) {
    const bands = [-0.25, 0.7, 1.8, 3.4, 5.2, 6.8];
    const lift = [0.18, 0.46, 0.9, 1.2, 0.58, 0.18];
    const green = [[0.28, 0.55, 0.28], [0.34, 0.66, 0.28], [0.42, 0.74, 0.3], [0.48, 0.78, 0.32], [0.36, 0.68, 0.28], [0.3, 0.58, 0.26]];
    const n = list.length;
    const rows = bands.length;
    const pos = [];
    const col = [];
    const idx = [];
    function pushSide(sign) {
      const base = pos.length / 3;
      list.forEach((s, i) => {
        bands.forEach((d, b) => {
          pos.push(s.x + s.nx * sign * (HALF + d), lift[b], s.z + s.nz * sign * (HALF + d));
          const g = green[b];
          const wobble = 0.04 * Math.sin(i * 1.7 + b);
          col.push(g[0] + wobble, g[1] + wobble, g[2]);
        });
        if (i === n - 1) return;
        for (let b = 0; b < rows - 1; b++) {
          const a = base + i * rows + b;
          idx.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
        }
      });
    }
    pushSide(1);
    pushSide(-1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = "v54-slope";
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  function rideMap(url, rx, ry) {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rx || 1, ry || 1);
    return t;
  }
  const waterNormal = new THREE.TextureLoader().load("assets/vendor/three/waternormals.jpg");
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(4, 8);
  // NoColorSpace is "" in this three.js, so a truthy check never assigns it and the normal stays sRGB.
  waterNormal.colorSpace = THREE.LinearSRGBColorSpace || THREE.NoColorSpace || "";
  waterNormal.needsUpdate = true;
  function waterMat(color) {
    const mat = new THREE.MeshLambertMaterial({
      color,
      normalMap: waterNormal,
      side: THREE.DoubleSide
    });
    if (mat.normalScale) mat.normalScale.set(0.18, 0.18);
    return mat;
  }
  function waterSheet() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#7fd4ee";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = i % 2 ? "rgba(150,214,196,0.35)" : "rgba(4,28,38,0.55)";
      g.lineWidth = i % 3 === 0 ? 3 : 1.5;
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = 12 + i * 17 + Math.sin(x * 0.05 + i) * 3;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,0.22)";
    [[40, 48], [120, 90], [200, 36], [70, 160], [180, 200]].forEach(([x, y]) => {
      g.beginPath();
      g.ellipse(x, y, 7, 2.2, 0.4, 0, 7);
      g.fill();
    });
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(2, 5);
    return t;
  }
  function grassTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d");
    g.fillStyle = "#8fce7a";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 420; i++) {
      const x = (Math.sin(i * 12.1) * 0.5 + 0.5) * 1024;
      const y = (Math.cos(i * 7.3) * 0.5 + 0.5) * 1024;
      g.fillStyle = i % 3 ? "rgba(120,176,90,0.45)" : "rgba(186,214,120,0.4)";
      g.beginPath();
      g.ellipse(x, y, 18 + (i % 5) * 8, 12 + (i % 4) * 6, i, 0, 7);
      g.fill();
    }
    function stroke(points, color, width) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = "round";
      g.beginPath();
      points.forEach((p, i) => {
        const x = (p[0] + EDGE) / (EDGE * 2) * 1024;
        const y = (p[1] + EDGE) / (EDGE * 2) * 1024;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.stroke();
    }
    Object.keys(SPREAD).forEach((id) => {
      const p = SPREAD[id];
      const r = Math.hypot(p[0], p[1]) || 1;
      stroke([[p[0] * 18 / r, p[1] * 18 / r], p], "rgba(214,186,130,0.95)", 14);
    });
    stroke([[-30, -18], [32, 18], [-6, 40], [34, 42]], "rgba(214,186,130,0.9)", 12);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = ["#f2a3c4", "#f6d56a", "#f7f3ea", "#e07ab0"][i % 4];
      const x = (Math.sin(i * 4.7) * 0.5 + 0.5) * 900 + 40;
      const y = (Math.cos(i * 3.1) * 0.5 + 0.5) * 900 + 40;
      g.beginPath();
      g.arc(x, y, 3 + (i % 3), 0, 7);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const root = new THREE.Group();
  root.name = "v54-world";

  function buildWorld() {
    if (PE.scene.getObjectByName("v54-world")) return;
    retarget();
    PE.scene.traverse((o) => {
      if (o.name === "stream-bridge" || o.name === "stream-water") o.visible = false;
    });
    const lawn = new THREE.Mesh(new THREE.RingGeometry(12.5, EDGE, 64, 14), new THREE.MeshLambertMaterial({ map: grassTexture(), color: "#ffffff" }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.03;
    lawn.name = "v54-lawn";
    lawn.receiveShadow = true;
    shapeHills(lawn);
    root.add(lawn);
    root.add(slopeBanks(samples));
    root.add(ribbon(samples, HALF * 0.55, 0.04, "#1f6f4a", "v54-bed"));
    const water = ribbon(samples, HALF, 0.3, "#ffffff", "v54-water");
    water.material.dispose();
    const tone = (window.CAKit && CAKit.look && CAKit.look.waterColor) ? CAKit.look.waterColor(1, false) : [0.42, 0.7, 0.62];
    water.material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
    water.material.color.setRGB(0.08 + tone[0] * 0.1, 0.45 + tone[1] * 0.15, 0.78 + tone[2] * 0.1);
    root.userData.waterMat = water.material;
    root.add(water);
    dressBanks();

    const frost = nearest(-23, -29);
    const cove = nearest(8, 46);
    frost.s.lock = "frost";
    cove.s.lock = "cove";

    const archWood = new THREE.MeshLambertMaterial({ color: "#ffffff", map: rideMap("assets/frost/wood.jpg", 2, 1), side: THREE.DoubleSide });
    const archStone = new THREE.MeshLambertMaterial({ color: "#ffffff", map: rideMap("assets/frost/rock.jpg", 2, 1) });
    const woodPos = [];
    const woodIdx = [];
    const stonePos = [];
    const stoneIdx = [];
    const pushInto = (buf) => (x, y, z) => { buf.push(x, y, z); return buf.length / 3 - 1; };
    const quadInto = (idx) => (a, b, c, d) => idx.push(a, c, b, b, c, d);
    const woodPush = pushInto(woodPos);
    const stonePush = pushInto(stonePos);
    const woodQuad = quadInto(woodIdx);
    const stoneQuad = quadInto(stoneIdx);
    [0.18, 0.5, 0.76].forEach((u) => {
      const s = sampleAt(u);
      const span = 7.4;
      const across = span / 2;
      const rise = span / 6;
      const thick = 0.3;
      const under = 2.86;
      const centerTop = under + thick;
      const endTop = centerTop - rise;
      const half = 1.28;
      const steps = 16;
      let prev = null;
      let railL = null;
      let railR = null;
      const at = (lx, along, y) => woodPush(s.x + s.nx * lx + s.tx * along, y, s.z + s.nz * lx + s.tz * along);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const lx = -across + t * span;
        const top = centerTop;
        const soffit = (under - rise) + Math.sin(t * Math.PI) * rise;
        const ring = [at(lx, -half, top), at(lx, half, top), at(lx, half, soffit), at(lx, -half, soffit)];
        if (prev) {
          woodQuad(prev[0], prev[1], ring[0], ring[1]);
          woodQuad(prev[1], prev[2], ring[1], ring[2]);
          woodQuad(prev[2], prev[3], ring[2], ring[3]);
          woodQuad(prev[3], prev[0], ring[3], ring[0]);
        }
        prev = ring;
        const rail = 0.4;
        const lip = 0.07;
        const nextL = [at(lx, -half, top + rail), at(lx, -half - lip, top + rail), at(lx, -half - lip, top + 0.08), at(lx, -half, top + 0.08)];
        const nextR = [at(lx, half, top + rail), at(lx, half + lip, top + rail), at(lx, half + lip, top + 0.08), at(lx, half, top + 0.08)];
        if (railL) {
          woodQuad(railL[0], railL[1], nextL[0], nextL[1]);
          woodQuad(railL[1], railL[2], nextL[1], nextL[2]);
          woodQuad(railR[0], railR[1], nextR[0], nextR[1]);
          woodQuad(railR[1], railR[2], nextR[1], nextR[2]);
        }
        railL = nextL;
        railR = nextR;
        if (i === 0 || i === steps) {
          const sign = i === 0 ? -1 : 1;
          const foot = lx + sign * 0.05;
          const outer = lx + sign * 2.6;
          const y0 = 0.02;
          const y1 = top + 0.02;
          const box = [
            stonePush(s.x + s.nx * foot + s.tx * -(half + 0.35), y0, s.z + s.nz * foot + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * (half + 0.35), y0, s.z + s.nz * foot + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * (half + 0.35), y0, s.z + s.nz * outer + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * -(half + 0.35), y0, s.z + s.nz * outer + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * -(half + 0.35), y1, s.z + s.nz * foot + s.tz * -(half + 0.35)),
            stonePush(s.x + s.nx * foot + s.tx * (half + 0.35), y1, s.z + s.nz * foot + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * (half + 0.35), y1, s.z + s.nz * outer + s.tz * (half + 0.35)),
            stonePush(s.x + s.nx * outer + s.tx * -(half + 0.35), y1, s.z + s.nz * outer + s.tz * -(half + 0.35))
          ];
          stoneQuad(box[4], box[5], box[7], box[6]);
          stoneQuad(box[0], box[3], box[1], box[2]);
          stoneQuad(box[0], box[1], box[4], box[5]);
          stoneQuad(box[1], box[2], box[5], box[6]);
          stoneQuad(box[2], box[3], box[6], box[7]);
          stoneQuad(box[3], box[0], box[7], box[4]);
        }
      }
    });
    const archGeo = new THREE.BufferGeometry();
    archGeo.setAttribute("position", new THREE.Float32BufferAttribute(woodPos, 3));
    archGeo.setIndex(woodIdx);
    archGeo.computeVertexNormals();
    const deck = new THREE.Mesh(archGeo, archWood);
    deck.name = "v54-bridge-garden";
    deck.userData.under = 2.86;
    root.add(deck);
    const stoneGeo = new THREE.BufferGeometry();
    stoneGeo.setAttribute("position", new THREE.Float32BufferAttribute(stonePos, 3));
    stoneGeo.setIndex(stoneIdx);
    stoneGeo.computeVertexNormals();
    const abut = new THREE.Mesh(stoneGeo, archStone);
    abut.name = "v54-bridge-abut";
    root.add(abut);

    ["frost", "cove"].forEach((id) => {
      const hit = id === "frost" ? frost : cove;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2.1, 0.35, 0.28), new THREE.MeshLambertMaterial({ color: "#e2b23a" }));
      bar.position.set(hit.s.x, 0.7, hit.s.z);
      bar.rotation.y = Math.atan2(hit.s.tx, hit.s.tz);
      bar.name = "v54-lock-" + id;
      root.add(bar);
      const sign = signBoard(id === "frost" ? "Frost Lock\n20 coins" : "Cove Lock\n20 coins");
      sign.position.set(hit.s.x + hit.s.nx * (HALF + 1.4), 1.5, hit.s.z + hit.s.nz * (HALF + 1.4));
      root.add(sign);
    });

    const edgeMat = new THREE.MeshLambertMaterial({ color: "#d7e7f2" });
    const frostMere = new THREE.Mesh(new THREE.CircleGeometry(8, 24), edgeMat);
    frostMere.rotation.x = -Math.PI / 2;
    frostMere.position.set(-46, 0.22, -52);
    frostMere.name = "v54-frostmere";
    root.add(frostMere);
    const coveSand = new THREE.Mesh(new THREE.RingGeometry(BASIN.r + 0.35, 12.2, 64), new THREE.MeshBasicMaterial({ color: "#e4c07a", side: THREE.DoubleSide }));
    coveSand.rotation.x = -Math.PI / 2;
    coveSand.position.set(BASIN.x, 0.16, BASIN.z);
    coveSand.name = "v54-cove";
    root.add(coveSand);
    const tideDummy = new THREE.Object3D();
    const tideSpots = [[4.6, 2.4, 1.15], [-3.8, 3.6, 0.95], [1.8, -5.1, 0.8]];
    const tides = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: "#1f8eab", side: THREE.DoubleSide }), tideSpots.length);
    tideSpots.forEach((p, i) => {
      tideDummy.position.set(BASIN.x + p[0], 0.19, BASIN.z + p[1]);
      tideDummy.rotation.set(-Math.PI / 2, 0, 0);
      tideDummy.scale.set(p[2], p[2], 1);
      tideDummy.updateMatrix();
      tides.setMatrixAt(i, tideDummy.matrix);
    });
    tides.name = "v54-tides";
    root.add(tides);
    const coralColors = ["#f4a3b5", "#f0b06a", "#ffe3c4"];
    const coralSpots = [[5.4, 0.8, 0.9], [4.5, 1.7, 0.55], [-3.2, 0.4, 0.85], [-1.2, -1.6, 0.7], [1.4, -2.2, 0.75], [2.4, -4.6, 0.6], [-4.4, 2.4, 0.5]];
    const corals = new THREE.Group();
    corals.name = "v54-coral";
    coralSpots.forEach((p, i) => {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshLambertMaterial({ color: coralColors[i % coralColors.length] }));
      head.position.set(BASIN.x + p[0], 0.7, BASIN.z + p[1]);
      head.scale.set(p[2] * 2.6, p[2] * 1.6, p[2] * 2.3);
      corals.add(head);
    });
    root.add(corals);
    const shallowsGeo = new THREE.CircleGeometry(9.2, 64);
    if (shallowsGeo.computeTangents) shallowsGeo.computeTangents();
    const shallows = new THREE.Mesh(shallowsGeo, new THREE.MeshBasicMaterial({ color: "#8ee0d4", side: THREE.DoubleSide }));
    shallows.rotation.x = -Math.PI / 2;
    shallows.position.set(BASIN.x, 0.2, BASIN.z);
    shallows.name = "v54-shallows";
    root.add(shallows);
    const basinGeo = new THREE.CircleGeometry(BASIN.r, 64);
    if (basinGeo.computeTangents) basinGeo.computeTangents();
    const basinWater = new THREE.Mesh(basinGeo, new THREE.MeshBasicMaterial({ color: "#3cb8c8", side: THREE.DoubleSide }));
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.set(BASIN.x, 0.24, BASIN.z);
    basinWater.name = "v54-basin";
    root.add(basinWater);
    const palmDummy = new THREE.Object3D();
    const palms = [[BASIN.x + 11, BASIN.z + 1.2], [BASIN.x - 11, BASIN.z + 2.4], [BASIN.x + 8.5, BASIN.z + 7]];
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 8), new THREE.MeshLambertMaterial({ color: "#8a5a32" }), palms.length);
    const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshLambertMaterial({ color: "#2f8a45" }), palms.length);
    palms.forEach((p, i) => {
      palmDummy.position.set(p[0], 1.2, p[1]);
      palmDummy.rotation.set(0.1, i, 0);
      palmDummy.scale.set(1, 1, 1);
      palmDummy.updateMatrix();
      trunks.setMatrixAt(i, palmDummy.matrix);
      palmDummy.position.set(p[0], 2.5, p[1]);
      palmDummy.scale.set(1.3, 0.7, 1.3);
      palmDummy.updateMatrix();
      crowns.setMatrixAt(i, palmDummy.matrix);
    });
    trunks.name = "v54-palms";
    crowns.name = "v54-palm-tops";
    root.add(trunks, crowns);
    const dockMat = new THREE.MeshLambertMaterial({ map: rideMap("assets/frost/wood.jpg", 1, 2), color: "#e7d2b0" });
    const coveDock = new THREE.Group();
    coveDock.name = "v54-cove-dock";
    coveDock.position.set(BASIN.x + 11.4, 0, BASIN.z);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.7), dockMat);
    pier.position.set(0, 0.22, 0);
    coveDock.add(pier);
    [[-1.05, 0], [1.05, 0]].forEach((p) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 8), dockMat);
      post.position.set(p[0], 0.08, p[1]);
      coveDock.add(post);
    });
    root.add(coveDock);
    const frostSign = signBoard("Aurora Gate\nFrostmere");
    frostSign.position.set(-32, 1.5, -42);
    root.add(frostSign);
    const coveSign = signBoard("Coral Cove\nCircle the basin");
    coveSign.position.set(BASIN.x + 8.4, 1.6, BASIN.z + 1.2);
    coveSign.name = "v54-cove-sign";
    root.add(coveSign);

    plantLawn();
    splash();
    pickups();
    rocks();
    linkPaths();
    const names = { observatory: "Observatory", stable: "Stable", maze: "Maze", training: "Training", corgi: "Sir Biscuit" };
    Object.keys(names).forEach((id) => {
      const p = SPREAD[id];
      const flat = signBoard(names[id]);
      flat.position.set(p[0], 0.2, p[1] + 2.4);
      flat.rotation.x = -Math.PI / 2;
      flat.scale.set(2.4, 2.4, 1);
      root.add(flat);
      const post = signBoard(names[id]);
      post.position.set(p[0], 2.4, p[1] - 2.2);
      root.add(post);
    });
    buildRideSwan();
    paintSky();
    cullFar();
    root.traverse((o) => { if (o.raycast) o.raycast = function () {}; });
    PE.scene.add(root);
    roundActors();
    nudgeSave();
  }

  function signBoard(text) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#fff8ea";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#6a4a22";
    g.lineWidth = 16;
    g.strokeRect(10, 10, 492, 236);
    g.fillStyle = "#3a2a16";
    g.font = "bold 64px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    text.split("\n").forEach((line, i) => g.fillText(line, 256, 100 + i * 72));
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshLambertMaterial({ map: tex }));
    board.position.y = 1.4;
    return board;
  }

  function hash(i) {
    const x = Math.sin(i * 127.1 + 19.2) * 43758.5453;
    return x - Math.floor(x);
  }

  function blocked(x, z) {
    if (Math.hypot(x, z) < 22 || Math.hypot(x, z) > EDGE - 3) return true;
    if (nearest(x, z).d < HALF + 2.2) return true;
    if (Object.keys(SPREAD).some((id) => Math.hypot(SPREAD[id][0] - x, SPREAD[id][1] - z) < 7)) return true;
    return false;
  }

  function plantLawn() {
    const spots = [];
    const groves = [[-36, -8], [-18, 28], [28, -24], [40, 22], [-42, 18], [8, -36], [22, 36], [-8, -28], [-12, 4], [-4, -6], [6, 8], [-16, 14], [12, -4], [-8, 16], [-22, 10], [14, 6], [4, -16], [-6, 20]];
    groves.forEach((g, gi) => {
      const n = 6 + (gi % 3);
      for (let k = 0; k < n; k++) {
        const a = hash(gi * 20 + k) * Math.PI * 2;
        const rad = 1.2 + hash(gi * 20 + k + 5) * (3.5 + (gi % 2));
        const x = g[0] + Math.cos(a) * rad;
        const z = g[1] + Math.sin(a) * rad;
        if (blocked(x, z) || nearest(x, z).d < 4) continue;
        const kind = gi % 3;
        const scale = (kind === 2 ? 1.3 : 0.75) + hash(gi + k + 9) * 0.7;
        spots.push([x, z, scale, kind]);
      }
    });
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 1, 7), new THREE.MeshLambertMaterial({ color: "#8d5a32" }), spots.length);
    const leafG = new THREE.SphereGeometry(1, 10, 8);
    const greens = ["#3f8f45", "#67a84a", "#2f7a55"].map((c) => new THREE.MeshLambertMaterial({ color: c }));
    const leaves = greens.map((m) => new THREE.InstancedMesh(leafG, m, spots.length));
    const dummy = new THREE.Object3D();
    spots.forEach((p, i) => {
      dummy.position.set(p[0], 0.55 * p[2], p[2] ? p[1] : p[1]);
      dummy.position.y = 0.5 * p[2];
      dummy.scale.set(1, p[2], 1);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);
      dummy.position.y = p[2] + 0.7;
      const spread = 0.85 + (p[3] === 2 ? 0.45 : 0);
      dummy.scale.set(spread, 0.55 + p[3] * 0.18, spread);
      dummy.updateMatrix();
      const slot = p[3] % 3;
      leaves[slot].setMatrixAt(i, dummy.matrix);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      leaves[(slot + 1) % 3].setMatrixAt(i, dummy.matrix);
      leaves[(slot + 2) % 3].setMatrixAt(i, dummy.matrix);
    });
    trunk.name = "v54-trunks";
    root.add(trunk);
    leaves.forEach((m, i) => { m.name = "v54-leaves-" + i; root.add(m); });

    const blooms = [];
    [[-10, 6], [-4, 2], [2, -1], [8, -6], [-14, 10], [6, 4], [-2, 8], [12, 0], [-8, 0], [0, 5]].forEach((m, mi) => {
      for (let k = 0; k < 7; k++) {
        const a = hash(mi * 9 + k + 3) * Math.PI * 2;
        const rad = 0.5 + hash(mi * 3 + k) * 2.4;
        const x = m[0] + Math.cos(a) * rad;
        const z = m[1] + Math.sin(a) * rad;
        if (!blocked(x, z)) blooms.push([x, z]);
      }
    });
    for (let i = 0; i < 160 && blooms.length < 90; i++) {
      const a = hash(i + 40) * Math.PI * 2;
      const r = 24 + hash(i + 50) * 34;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!blocked(x, z)) blooms.push([x, z]);
    }
    const petal = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: "#f27aaa" }), blooms.length * 5);
    const soil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.8, 0.16, 8), new THREE.MeshLambertMaterial({ color: "#7a4e32" }), blooms.length);
    blooms.forEach((p, i) => {
      dummy.position.set(p[0], 0.1, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      soil.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 5; k++) {
        const aa = k / 5 * Math.PI * 2;
        dummy.position.set(p[0] + Math.cos(aa) * 0.35, 0.28, p[1] + Math.sin(aa) * 0.35);
        dummy.scale.set(1, 0.7, 1);
        dummy.updateMatrix();
        petal.setMatrixAt(i * 5 + k, dummy.matrix);
      }
    });
    soil.name = "v54-beds";
    petal.name = "v54-blooms";
    root.add(soil, petal);

    [[26, -22], [-18, 22], [42, 28], [-40, 8]].forEach((p, i) => {
      if (blocked(p[0], p[1]) && Math.hypot(p[0], p[1]) < 22) return;
      const g = new THREE.Group();
      g.name = "v54-picnic-" + i;
      g.position.set(p[0], 0, p[1]);
      const cloth = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), new THREE.MeshLambertMaterial({ color: i % 2 ? "#f7c1d8" : "#f6e7a8" }));
      cloth.rotation.x = -Math.PI / 2;
      cloth.position.y = 0.08;
      g.add(cloth);
      const basket = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: "#a86b3c" }));
      basket.scale.y = 0.7;
      basket.position.set(0.35, 0.28, 0.1);
      g.add(basket);
      root.add(g);
    });

    [[40, -12], [-42, 12], [6, 52]].forEach((p, i) => {
      const ditch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 4.2), new THREE.MeshLambertMaterial({ color: "#8ec8e0" }));
      ditch.position.set(p[0], 0.1, p[1]);
      ditch.rotation.y = i * 0.6;
      root.add(ditch);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 2.2), new THREE.MeshLambertMaterial({ color: "#c48a52" }));
      deck.position.set(p[0], 0.45, p[1]);
      deck.rotation.y = i * 0.6;
      deck.name = "v54-footbridge-" + i;
      const near = nearest(p[0], p[1]);
      if (near.d < 8) {
        ditch.position.x += near.s.nx * 6;
        ditch.position.z += near.s.nz * 6;
        deck.position.x += near.s.nx * 6;
        deck.position.z += near.s.nz * 6;
      }
      root.add(deck);
    });
  }

  function splash() {
    const g = new THREE.Group();
    g.name = "v54-splash";
    g.position.set(16, 0, 2);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), new THREE.MeshLambertMaterial({ color: "#9adcf0" }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.12;
    g.add(pool);
    const sand = new THREE.Mesh(new THREE.RingGeometry(2.15, 3.1, 20), new THREE.MeshLambertMaterial({ color: "#f0d7a4" }));
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = 0.1;
    g.add(sand);
    const dog = (PE.chars && PE.chars.character)
      ? PE.chars.character({ kind: "corgi", id: "biscuit", fur: "#e2a84a" })
      : new THREE.Group();
    dog.name = "v54-biscuit";
    dog.position.set(1.7, 0, 1.5);
    g.add(dog);
    [[-0.4, 0.2, 0.2], [0.6, 0.18, -0.3], [0.1, 0.16, 0.8]].forEach((p, i) => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: ["#f25d8e", "#6eb6f2", "#f6d34a"][i] }));
      ball.position.set(p[0], p[1], p[2]);
      g.add(ball);
    });
    root.add(g);
  }

  const goods = [];
  function lilyFlower() {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), new THREE.MeshBasicMaterial({ color: "#9ef25a", side: THREE.DoubleSide }));
    pad.rotation.x = -Math.PI / 2;
    pad.name = "v54-lily-pad";
    g.add(pad);
    const notch = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), new THREE.MeshLambertMaterial({ color: "#0d4e1c" }));
    notch.rotation.x = -Math.PI / 2;
    notch.position.set(1.35, 0.02, 0.2);
    g.add(notch);
    const petal = new THREE.MeshBasicMaterial({ color: "#fffdf8" });
    const blush = new THREE.MeshBasicMaterial({ color: "#ff8eb8" });
    const gold = new THREE.MeshBasicMaterial({ color: "#ffe08a" });
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), i % 2 ? blush : petal);
      const a = i / 8 * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.9, 0.16, Math.sin(a) * 0.9);
      p.scale.set(1.05, 0.32, 1.9);
      p.rotation.y = -a;
      g.add(p);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), gold);
    center.scale.y = 0.45;
    center.position.y = 0.08;
    g.add(center);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: "#fff6c2" }));
    spark.position.y = 0.85;
    spark.visible = false;
    spark.name = "v54-spark";
    g.add(spark);
    return g;
  }
  function floatFind(name, kind, color, x, z, side) {
    const mesh = kind === "lily" ? lilyFlower() : new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshLambertMaterial({ color }));
    if (kind !== "lily") mesh.scale.set(1.4, 1.4, 1.4);
    let px, pz;
    if (Math.hypot(x - BASIN.x, z - BASIN.z) < BASIN.r) { px = x; pz = z; }
    else {
      const hit = nearest(x, z);
      px = hit.s.x + hit.s.nx * side;
      pz = hit.s.z + hit.s.nz * side;
    }
    mesh.position.set(px, kind === "lily" ? 0.72 : 0.55, pz);
    mesh.name = name;
    mesh.userData.kind = kind;
    const found = saveBag().finds;
    if (found && found[name]) mesh.visible = false;
    root.add(mesh);
    goods.push(mesh);
  }
  function pickups() {
    floatFind("v54-pickup-0", "lily", "#f4b4d0", -16, -16, -1.5);
    floatFind("v54-pickup-1", "ribbon", "#f7b7d8", 15, 20, 1.45);
    floatFind("v54-pickup-2", "letter", "#d7ecff", 10, 44, -1.45);
    floatFind("v54-lily-1", "lily", "#ffe27a", -34, -42, 1.5);
    floatFind("v54-lily-2", "lily", "#f4b4d0", 16, 28, -1.5);
    floatFind("v54-lily-3", "lily", "#fff6c8", BASIN.x + 3.1, BASIN.z + 0.4, 0);
  }

  const hazards = [];
  function rocks() {
    const spots = [[-26, -34, -1.2, "rock"], [19, 18, 1.2, "rock"], [13, 34, -1.25, "log"], [6, 52, 1.15, "log"]];
    const rockList = [];
    const logList = [];
    spots.forEach((p) => {
      const hit = nearest(p[0], p[1]);
      hazards.push({ u: hit.s.u, side: p[2], kind: p[3] });
      const item = { x: hit.s.x + hit.s.nx * p[2], z: hit.s.z + hit.s.nz * p[2], yaw: Math.atan2(hit.s.tx, hit.s.tz) };
      (p[3] === "log" ? logList : rockList).push(item);
    });
    const dummy = new THREE.Object3D();
    function pile(list, geo, mat, name, rock) {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((item, i) => {
        dummy.position.set(item.x, rock ? 0.32 : 0.28, item.z);
        dummy.rotation.set(rock ? 0.2 : Math.PI / 2, item.yaw, rock ? 0 : 0);
        dummy.scale.set(rock ? 1.45 : 1, rock ? 1.05 : 1, rock ? 1.35 : 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.name = name;
      root.add(mesh);
    }
    function kitGeo(builder) {
      const src = window.CAKit && CAKit.look && CAKit.look[builder] && CAKit.look[builder]();
      if (!src) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(src.pos, 3));
      if (src.col) geo.setAttribute("color", new THREE.Float32BufferAttribute(src.col, 3));
      geo.setIndex(src.idx);
      geo.computeVertexNormals();
      return geo;
    }
    const rockGeo = new THREE.SphereGeometry(0.62, 16, 12);
    pile(rockList, rockGeo, new THREE.MeshLambertMaterial({ color: "#9a907f" }), "v54-rocks", true);
    const rockMesh = root.getObjectByName("v54-rocks");
    if (rockMesh) {
      rockMesh.frustumCulled = false;
      rockMesh.userData.spots = rockList.map((item) => ({ x: item.x, z: item.z }));
    }
    if (rockList.length) {
      const foam = new THREE.InstancedMesh(new THREE.TorusGeometry(1.28, 0.24, 10, 28), new THREE.MeshBasicMaterial({ color: "#ffffff" }), rockList.length);
      foam.name = "v54-foam";
      foam.frustumCulled = false;
      rockList.forEach((item, i) => {
        dummy.position.set(item.x, 0.4, item.z);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(1.25, 1.25, 1.25);
        dummy.updateMatrix();
        foam.setMatrixAt(i, dummy.matrix);
      });
      root.add(foam);
    }
    if (samples && samples.length) {
      const banks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshLambertMaterial({ color: "#67a84a" }), 8);
      banks.name = "v54-bank";
      for (let i = 0; i < 8; i++) {
        const s = samples[Math.floor((i + 0.5) / 8 * (samples.length - 1))];
        const side = i % 2 ? 1 : -1;
        dummy.position.set(s.x + s.nx * side * 3.4, 0.25, s.z + s.nz * side * 3.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.6, 0.45, 1.2);
        dummy.updateMatrix();
        banks.setMatrixAt(i, dummy.matrix);
      }
      root.add(banks);
    }
    pile(logList, new THREE.CylinderGeometry(0.2, 0.22, 1.5, 10), new THREE.MeshLambertMaterial({ map: rideMap("assets/frost/wood.jpg", 1, 1), color: "#ffffff" }), "v54-logs", false);
  }

    function linkPaths() {
    const pts = [];
    Object.keys(SPREAD).forEach((id) => {
      const p = SPREAD[id];
      const r = Math.hypot(p[0], p[1]) || 1;
      const a = [p[0] * 18 / r, p[1] * 18 / r];
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        pts.push([a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t]);
      }
    });
    const pos = [];
    const idx = [];
    const push = (x, z, nx, nz) => { pos.push(x + nx * 0.55, 0.08, z + nz * 0.55); return pos.length / 3 - 1; };
    for (let i = 0; i < pts.length - 1; i++) {
      if (i % 8 === 7) continue;
      const a = pts[i], b = pts[i + 1];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const nx = -dz, nz = dx;
      const aL = push(a[0], a[1], nx, nz), aR = push(a[0], a[1], -nx, -nz);
      const bL = push(b[0], b[1], nx, nz), bR = push(b[0], b[1], -nx, -nz);
      idx.push(aL, bL, aR, aR, bL, bR);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: "#e4c99a" }));
    mesh.name = "v54-paths";
    root.add(mesh);
  }

  function roundActors() {
    function soften(rootNode) {
      if (!rootNode) return;
      rootNode.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const t = o.geometry.type;
        if (t !== "BoxGeometry" && t !== "CylinderGeometry" && t !== "ConeGeometry") return;
        o.geometry = new THREE.SphereGeometry(0.5, 12, 9);
      });
    }
    PE.scene.traverse((o) => {
      if (!o.name || o === PE.princess || o.name.indexOf("v54") === 0 || o.name.indexOf("care-") === 0) return;
      if (/pet|biscuit/i.test(o.name)) soften(o);
    });
  }

  function nudgeSave() {
    const s = PE.state();
    if (!s.pos) return;
    const x = +s.pos.x, z = +s.pos.z;
    if (!isFinite(x) || Math.hypot(x, z) < 12) return;
    const hit = nearest(x, z);
    if (hit.d > HALF - 0.2) return;
    const n = hit.s;
    const sign = ((x - n.x) * n.nx + (z - n.z) * n.nz) >= 0 ? 1 : -1;
    s.pos.x = +(n.x + n.nx * sign * (HALF + 0.9)).toFixed(2);
    s.pos.z = +(n.z + n.nz * sign * (HALF + 0.9)).toFixed(2);
    if (PE.princess && Math.hypot(PE.princess.position.x - x, PE.princess.position.z - z) < 1.5) {
      PE.princess.position.x = s.pos.x;
      PE.princess.position.z = s.pos.z;
    }
  }

  const keys = {};
  window.addEventListener("keydown", (ev) => { keys[ev.code] = true; });
  window.addEventListener("keyup", (ev) => { keys[ev.code] = false; });
  if (window.PEInput) PEInput.onReset(() => { for (const k in keys) keys[k] = false; });

  function axes() {
    let fwd = 0, side = 0;
    if (keys.KeyW || keys.ArrowUp) fwd += 1;
    if (keys.KeyZ || keys.ArrowDown) fwd -= 1;
    if (keys.KeyA || keys.ArrowLeft) side -= 1;
    if (keys.KeyS || keys.ArrowRight) side += 1;
    const knob = document.getElementById("joy-knob");
    if (knob && knob.style.transform) {
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(knob.style.transform);
      if (m) {
        let x = +m[1], y = +m[2];
        const h = Math.hypot(x, y) || 1;
        if (h > 8) { fwd += -y / h; side += x / h; }
      }
    }
    return { fwd: Math.max(-1, Math.min(1, fwd)), side: Math.max(-1, Math.min(1, side)) };
  }

  let river = null;
  let shot = null;
  let rideSwan = null;

  function poseOf(u, side) {
    const s = sampleAt(u);
    const nx = s.nx, nz = s.nz;
    const nlen = Math.hypot(nx, nz) || 1;
    return {
      x: s.x + nx / nlen * side,
      z: s.z + nz / nlen * side,
      yaw: Math.atan2(s.tx, s.tz),
      i: s.i,
      u
    };
  }

  function lockIndex(id) {
    return samples.findIndex((s) => s.lock === id);
  }

  function swell(x, z, t) {
    return Math.sin(x * 0.23 + t * 1.15) * 0.04 + Math.cos(z * 0.19 - t * 0.8) * 0.028;
  }
  function swellLean(x, z, t) {
    const e = 0.45;
    return {
      roll: (swell(x + e, z, t) - swell(x - e, z, t)) / (2 * e),
      pitch: (swell(x, z + e, t) - swell(x, z - e, t)) / (2 * e)
    };
  }
  function applyPose(pose) {
    if (!PE.princess || !pose) return;
    const t = performance.now() / 1000;
    const h = swell(pose.x, pose.z, t);
    const lean = swellLean(pose.x, pose.z, t);
    PE.princess.position.set(pose.x, 0.28 + h, pose.z);
    PE.princess.rotation.y = pose.yaw;
    const boat = PE.scene.getObjectByName("care-swan-boat");
    if (boat) boat.visible = false;
    if (rideSwan) {
      rideSwan.visible = true;
      rideSwan.position.set(pose.x, 0.12 + h, pose.z);
      rideSwan.rotation.set(lean.pitch * 0.65, pose.yaw, -lean.roll * 0.85);
    }
    const onSouth = Math.hypot(pose.x - MOAT.x, pose.z - MOAT.z) < 13 && pose.z > 5 && Math.abs(pose.x) < 3.2;
    window.__swanRaise = !!onSouth;
  }

  function blockedU(u, dir) {
    const v = saveBag();
    for (const id of ["frost", "cove"]) {
      if (v[id]) continue;
      const idx = lockIndex(id);
      if (idx < 0) continue;
      const lu = samples[idx].u;
      if (dir > 0 && river.u <= lu && u > lu) return lu;
      if (dir < 0 && river.u >= lu && u < lu) return lu;
    }
    return null;
  }

  let lastSteer = 0;
  function ease(current, target, dt) {
    const cap = 28 * dt;
    const d = target - current;
    if (Math.abs(d) <= cap) return target;
    return current + Math.sign(d) * cap;
  }
  const edges = { bump: false, lock: false };
  const pending = [];
  function windowOpen() {
    if (PE.learn && PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) return false;
    const layer = document.getElementById("learn-layer");
    if (layer && layer.classList.contains("show")) return false;
    return true;
  }
  function holdUntilWindow(fn) {
    if (windowOpen()) fn();
    else pending.push(fn);
  }
  function flushHeld() {
    if (!windowOpen() || !pending.length) return;
    pending.shift()();
  }
  function soundOff() {
    const state = PE.state && PE.state();
    if (state && state.sound === false) return true;
    const btn = document.getElementById("sound");
    if (btn && /off/i.test(btn.textContent || "")) return true;
    if (PE.learn && PE.learn.quiet && PE.learn.quiet()) return true;
    return false;
  }
  let audioCtx = null;
  function ping(freq) {
    if (soundOff()) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      const ctx = audioCtx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const now = ctx.currentTime;
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.16);
    } catch (err) { /* no audio */ }
  }
  function edgeOnce(key, on, fn) {
    if (on && !edges[key]) holdUntilWindow(fn);
    edges[key] = !!on;
  }
  function holdLock(stop) {
    if (river.held) return;
    river.held = true;
    holdUntilWindow(() => ping(220));
    const frostU = samples[lockIndex("frost")].u;
    const coveU = samples[lockIndex("cove")].u;
    const id = Math.abs(frostU - stop) <= Math.abs(coveU - stop) ? "frost" : "cove";
    if (coins() < 20) prompt("The lock is 20 coins.");
    else if (PE.learn && PE.learn.lock && !(PE.learn.ui.open && PE.learn.ui.open())) PE.learn.lock.open(id);
  }
  function steer(dt) {
    if (!river || !PE.care.boat.on()) return;
    if (PE.learn && PE.learn.ui && PE.learn.ui.open && PE.learn.ui.open()) return;
    lastSteer = performance.now();
    const a = axes();
    if (river.basin) steerBasin(a, dt);
    else steerRibbon(a, dt);
    const pose = boatPose();
    applyPose(pose);
    scoop(pose);
    if (!shot) presentChase();
  }
  function steerRibbon(a, dt) {
    river.yawOff = Math.max(-1.05, Math.min(1.05, (river.yawOff || 0) + a.side * 1.35 * dt));
    river.cruise = ease(river.cruise || 0, a.fwd * CRUISE * (river.pace || 1), dt);
    const along = sampleAt(river.u);
    let u = river.u + Math.cos(river.yawOff) * (river.cruise * dt) / totalDist;
    const stop = blockedU(u, river.cruise >= 0 ? 1 : -1);
    if (stop != null) {
      u = stop;
      river.cruise = 0;
      holdLock(stop);
    } else river.held = false;
    let side = river.side || 0;
    side += Math.sin(river.yawOff) * river.cruise * dt * 0.55;
    river.warn = null;
    hazards.forEach((h) => {
      const ahead = (h.u - u) * (river.cruise >= 0 ? 1 : -1);
      if (ahead > 0 && ahead < 0.035 && Math.abs(h.side - side) < 1.4) river.warn = h;
    });
    side = Math.max(-2.1, Math.min(2.1, side));
    if (Math.abs(side) > 2.02) river.yawOff *= 0.4;
    if (u > 0.992 && river.cruise > 0.8 && saveBag().cove) {
      const mouth = samples[samples.length - 1];
      river.basin = true;
      river.x = mouth.x;
      river.z = Math.min(BASIN.z, mouth.z + 1.2);
      river.yaw = Math.atan2(mouth.tx, mouth.tz);
      river.u = 1;
      river.side = 0;
      return;
    }
    river.u = Math.max(0, Math.min(1, u));
    river.side = side;
    river.yaw = Math.atan2(along.tx, along.tz) + river.yawOff;
  }
  function steerBasin(a, dt) {
    river.yaw = (river.yaw || 0) + a.side * 1.55 * dt;
    river.cruise = ease(river.cruise || 0, a.fwd * CRUISE * (river.pace || 1), dt);
    river.x += Math.sin(river.yaw) * river.cruise * dt;
    river.z += Math.cos(river.yaw) * river.cruise * dt;
    const dx = river.x - BASIN.x;
    const dz = river.z - BASIN.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    if (dist > BASIN.r) {
      river.x = BASIN.x + (dx / dist) * BASIN.r;
      river.z = BASIN.z + (dz / dist) * BASIN.r;
      river.cruise *= 0.9;
    }
    const mouth = samples[samples.length - 1];
    if (Math.hypot(river.x - mouth.x, river.z - mouth.z) < 2.5 && river.cruise < -0.7) {
      river.basin = false;
      river.u = mouth.u;
      river.side = 0;
      river.yawOff = 0;
      river.cruise = -2;
    }
  }
  function boatPose() {
    if (river.basin) return { x: river.x, z: river.z, yaw: river.yaw || 0, u: 1 };
    const pose = poseOf(river.u, river.side || 0);
    pose.yaw = river.yaw || pose.yaw;
    return pose;
  }

  function lagCam(pose, speed, dt) {
    if (!PE.camera || !pose) return;
    const kit = window.CAKit && CAKit.feel && CAKit.feel.chasePose;
    const chase = kit ? CAKit.feel.chasePose({
      speed: speed, top: CRUISE, x: 0, y: 0,
      behind: 7.6, height: 3.4, look: 10, lookY: 1.15,
      fov0: 52, fovKick: 4
    }) : null;
    const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
    const rx = tz, rz = -tx;
    const back = 8.2;
    const lift = 3.5;
    const ahead = 9;
    const side = 2.1;
    const want = { x: pose.x - tx * back + rx * side, y: lift, z: pose.z - tz * back + rz * side };
    const look = { x: pose.x + tx * ahead + rx * 0.2, y: 0.2, z: pose.z + tz * ahead + rz * 0.2 };
    const cam = PE.camera.userData;
    if (!cam.v54lag) cam.v54lag = { x: want.x, y: want.y, z: want.z };
    const k = 1 - Math.exp(-4.2 * (dt || 0.016));
    cam.v54lag.x += (want.x - cam.v54lag.x) * k;
    cam.v54lag.y += (want.y - cam.v54lag.y) * k;
    cam.v54lag.z += (want.z - cam.v54lag.z) * k;
    PE.camera.position.set(cam.v54lag.x, cam.v54lag.y, cam.v54lag.z);
    PE.camera.lookAt(look.x, look.y, look.z);
    const roll = Math.max(-0.1, Math.min(0.1, -((river && river.yawOff) || 0) * 0.12));
    PE.camera.rotateZ(roll);
    if (!cam.v54fov) cam.v54fov = PE.camera.fov;
    const fov = (chase ? chase.fov : cam.v54fov);
    if (Math.abs(PE.camera.fov - fov) > 0.25) {
      PE.camera.fov = fov;
      PE.camera.updateProjectionMatrix();
    }
    cam.v54chase = 1;
    nudgeLens(pose);
  }
  const lensBox = new THREE.Box3();
  const lensSize = new THREE.Vector3();
  let lensTick = 0;
  let lensBest = 1e9;
  function lensGap() {
    lensTick++;
    if (lensTick % 12 !== 1) return lensBest;
    const cam = PE.camera.position;
    let best = 1e9;
    PE.scene.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      let p = o;
      while (p) {
        if (p === PE.princess || p.name === "v54-ride-swan" || p.name === "v54-water" || p.name === "v54-lawn" || p.name === "v54-bed" || p.name === "v54-bank" || p.name === "v54-basin") return;
        p = p.parent;
      }
      lensBox.setFromObject(o);
      if (lensBox.isEmpty()) return;
      lensBox.getSize(lensSize);
      if (Math.max(lensSize.x, lensSize.y, lensSize.z) > 24) return;
      const gap = lensBox.distanceToPoint(cam);
      if (gap < best) best = gap;
    });
    lensBest = best;
    return best;
  }
  function nudgeLens(pose) {
    const aim = new THREE.Vector3(pose.x, PE.camera.position.y, pose.z);
    for (let n = 0; n < 3; n++) {
      if (lensGap() >= 0.7) break;
      if (PE.camera.position.distanceTo(aim) < 4.6) break;
      const y = PE.camera.position.y;
      PE.camera.position.lerp(aim, 0.18);
      PE.camera.position.y = y;
    }
    const lag = PE.camera.userData.v54lag;
    if (lag) {
      lag.x = PE.camera.position.x;
      lag.y = PE.camera.position.y;
      lag.z = PE.camera.position.z;
    }
  }
  function presentChase() {
    if (!PE.camera) return;
    const hold = PE.camera.userData.v54holdCam;
    if (hold) {
      if (river) applyPose(boatPose());
      if (rideSwan) rideSwan.visible = true;
      PE.camera.position.set(hold.x, hold.y, hold.z);
      THREE.Object3D.prototype.lookAt.call(PE.camera, hold.lx, hold.ly, hold.lz);
      return;
    }
    if (shot) return;
    if (PE.v55 && PE.v55.world && PE.v55.world() === "frostmere") return;
    if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return;
    if (PE.v57 && PE.v57.world && PE.v57.world() === "blossomvale") return;
    const on = PE.care.boat.on && PE.care.boat.on();
    const castle = PE.v3 && PE.v3.castle;
    if (on && castle && castle.inCastle && castle.exitCastle) castle.exitCastle();
    if (!on && castle && castle.inCastle) return;
    if (on && river) {
      const pose = boatPose();
      applyPose(pose);
      lagCam(pose, Math.abs(river.cruise || 0), 0.016);
      dropTowers();
      if (rideSwan) rideSwan.traverse((o) => { o.visible = true; });
      return;
    }
    if (on && PE.princess) {
      lagCam({ x: PE.princess.position.x, z: PE.princess.position.z, yaw: PE.princess.rotation.y || 0 }, 4, 0.016);
      return;
    }
    if (PE.camera.userData.v54chase) walkCam();
  }
  function walkCam() {
    if (!PE.camera) return;
    const cam = PE.camera.userData;
    cam.v54chase = 0;
    cam.v54lag = null;
    if (cam.v54fov && PE.camera.fov !== cam.v54fov) {
      PE.camera.fov = cam.v54fov;
      PE.camera.updateProjectionMatrix();
    }
    if (PE.setCam) PE.setCam(0, 8, 11.5);
    if (PE.snapCamera) PE.snapCamera();
  }

  function scoop(pose) {
    if (!pose) return saveBag().found || 0;
    goods.forEach((item) => {
      if (item.userData.pop) return;
      const v0 = saveBag();
      if (v0.finds && v0.finds[item.name]) return;
      if (Math.hypot(item.position.x - pose.x, item.position.z - pose.z) < 1.45) {
        item.userData.pop = 0.28;
        holdUntilWindow(() => ping(item.userData.kind === "lily" ? 640 : 480));
        const v = saveBag();
        if (!v.finds || typeof v.finds !== "object") v.finds = {};
        if (!v.finds[item.name]) {
          v.finds[item.name] = item.userData.kind || "find";
          v.found = (v.found || 0) + 1;
          const lilies = goods.filter((g) => g.userData.kind === "lily");
          if (lilies.length && lilies.every((g) => v.finds[g.name])) {
            v.finds.line = 1;
            holdUntilWindow(() => prompt("A lily line in the Kingdom Passport."));
          }
          if (PE.save) PE.save();
        }
      }
    });
    return saveBag().found || 0;
  }
  function coins() { return Math.max(0, Math.floor(+PE.state().score || 0)); }

  function prompt(text) {
    let el = document.getElementById("v54-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v54-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:30;background:#fffaf2;border:4px solid #e7b15a;border-radius:16px;padding:8px 14px;font:700 18px Trebuchet MS,sans-serif;color:#5a3a16;display:none";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }

  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (!PE.care.boat.on()) return;
    if (!river) {
      const p = PE.princess.position;
      const out = nearest(10, 6);
      if (Math.hypot(p.x - out.s.x, p.z - out.s.z) < 4) startRiver(out.s.u);
      return;
    }
    const pose = poseOf(river.u, river.side);
    ["frost", "cove"].forEach((id) => {
      const idx = lockIndex(id);
      if (idx < 0 || saveBag()[id]) return;
      const s = samples[idx];
      if (Math.hypot(pose.x - s.x, pose.z - s.z) < 4 && PE.learn && PE.learn.lock) {
        if (coins() < 20) prompt("The lock is 20 coins.");
        else { prompt(""); PE.learn.lock.open(id); }
      }
    });
  });

  function startRiver(u) {
    if (!PE.care.boat.on()) return { ok: false, reason: "dock" };
    const uu = u == null ? nearest(10, 6).s.u : u;
    const pose = poseOf(uu, 0);
    river = { u: uu, side: 0, yaw: pose.yaw, yawOff: 0, cruise: 0, basin: false, x: pose.x, z: pose.z, held: false, pace: 1 };
    applyPose(pose);
    seatBiscuit(true);
    return { ok: true, u: river.u };
  }
  function seatBiscuit(on) {
    let dog = PE.scene.getObjectByName("v54-biscuit");
    if (on && rideSwan && PE.chars && (!dog || !dog.children.length)) {
      const made = PE.chars.character({ kind: "corgi", id: "biscuit", fur: "#e2a84a" });
      made.name = "v54-biscuit";
      if (dog && dog.parent) dog.parent.remove(dog);
      dog = made;
    }
    if (!dog) return;
    if (on && rideSwan) {
      if (!dog.userData.home) dog.userData.home = { parent: dog.parent, x: dog.position.x, y: dog.position.y, z: dog.position.z };
      rideSwan.add(dog);
      dog.position.set(0.62, 0.92, 0.15);
      dog.rotation.y = 0;
      dog.scale.setScalar(0.72);
      dog.visible = true;
    } else if (dog.userData.home && dog.userData.home.parent) {
      dog.userData.home.parent.add(dog);
      dog.position.set(dog.userData.home.x, dog.userData.home.y, dog.userData.home.z);
      dog.scale.setScalar(1);
    }
  }

  function stopRiver() {
    const was = !!river;
    river = null;
    prompt("");
    seatBiscuit(false);
    if (rideSwan) rideSwan.visible = false;
    const boat = PE.scene.getObjectByName("care-swan-boat");
    if (boat) boat.visible = true;
    if (was && !(PE.care.boat.on && PE.care.boat.on())) walkCam();
  }

  if (PE.gate && PE.gate.step && !PE.gate._v54) {
    const prev = PE.gate.step.bind(PE.gate);
    PE.gate.step = function (dt) {
      const out = prev.apply(this, arguments);
      if (river) steer(typeof dt === "number" ? dt : 0.016);
      return out;
    };
    PE.gate._v54 = 1;
  }

  function placeWake(pose) {
    let wake = root.getObjectByName("v54-wake");
    const count = 12;
    if (!wake) {
      wake = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, depthWrite: false }), count);
      wake.name = "v54-wake";
      wake.frustumCulled = false;
      root.add(wake);
    }
    if (!pose || !(window.CAKit && CAKit.look && CAKit.look.wakePuff)) { wake.visible = false; return; }
    const dummy = new THREE.Object3D();
    const time = performance.now() / 1000;
    const tx = Math.sin(pose.yaw), tz = Math.cos(pose.yaw);
    wake.visible = true;
    for (let i = 0; i < count; i++) {
      const puff = CAKit.look.wakePuff(i, time);
      dummy.position.set(pose.x + tx * puff.z + tz * puff.x, 0.28 + puff.y, pose.z + tz * puff.z - tx * puff.x);
      dummy.scale.setScalar(puff.s);
      dummy.updateMatrix();
      wake.setMatrixAt(i, dummy.matrix);
    }
    wake.instanceMatrix.needsUpdate = true;
  }
  function placeGlints(pose) {
    let bits = root.getObjectByName("v54-glints");
    const count = 8;
    if (!bits) {
      bits = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshBasicMaterial({ color: "#fff6c8" }), count);
      bits.name = "v54-glints";
      bits.frustumCulled = false;
      root.add(bits);
    }
    if (!pose || !(window.CAKit && CAKit.look && CAKit.look.glint)) { bits.visible = false; return; }
    const dummy = new THREE.Object3D();
    const s = sampleAt(Math.min(0.98, (pose.u || 0) + 0.02));
    bits.visible = true;
    for (let i = 0; i < count; i++) {
      const g = CAKit.look.glint(i, performance.now() / 1000);
      dummy.position.set(s.x + s.nx * g.side * 0.15, 0.3, s.z + s.nz * g.side * 0.15 + s.tx * (g.along % 6));
      dummy.scale.setScalar(g.s);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  }
  function placeWarn() {
    let ring = root.getObjectByName("v54-warn");
    if (!ring) {
      ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 6, 18), new THREE.MeshBasicMaterial({ color: "#ffe08a", transparent: true, opacity: 0.55, depthWrite: false }));
      ring.name = "v54-warn";
      ring.rotation.x = Math.PI / 2;
      root.add(ring);
    }
    if (!river || !river.warn) { ring.visible = false; return; }
    const h = river.warn;
    const s = sampleAt(h.u);
    ring.visible = true;
    ring.position.set(s.x + s.nx * h.side, 0.26, s.z + s.nz * h.side);
    ring.material.opacity = 0.35 + 0.2 * Math.sin(performance.now() / 420);
  }
  function tierBar() {
    let el = document.getElementById("v54-tiers");
    if (!el) {
      el = document.createElement("div");
      el.id = "v54-tiers";
      el.style.cssText = "position:fixed;left:16px;top:132px;z-index:18;display:none;gap:6px";
      [["Gentle", 0.72], ["Cruise", 1], ["Swift", 1.25]].forEach((row) => {
        const b = document.createElement("button");
        b.textContent = row[0];
        b.style.cssText = "font:800 16px Trebuchet MS,sans-serif;background:#fffaf2;border:3px solid #e7b15a;border-radius:12px;padding:6px 10px;color:#5a3a16";
        b.onclick = () => { if (river) river.pace = row[1]; };
        el.appendChild(b);
      });
      document.body.appendChild(el);
    }
    el.style.display = river ? "flex" : "none";
  }
  function dressWave(mesh) {
    if (!mesh || !mesh.geometry) return;
    const attr = mesh.geometry.attributes.position;
    if (!mesh.userData.base) mesh.userData.base = new Float32Array(attr.array);
    const base = mesh.userData.base;
    const t = performance.now() / 1000;
    for (let i = 0; i < attr.count; i++) {
      attr.setY(i, base[i * 3 + 1] + swell(base[i * 3], base[i * 3 + 2], t));
    }
    attr.needsUpdate = true;
  }
  function bobDisc(mesh) {
    if (!mesh) return;
    if (mesh.userData.baseY == null) mesh.userData.baseY = mesh.position.y;
    const t = performance.now() / 1000;
    mesh.position.y = mesh.userData.baseY + swell(mesh.position.x, mesh.position.z, t);
  }
  function loop() {
    if (river && performance.now() - lastSteer > 50 && !shot) steer(0.016);
    flushHeld();
    const mat = root.userData.waterMat;
    const scroll = (performance.now() / 1600) % 1;
    if (mat && mat.map) mat.map.offset.y = scroll;
    if (waterNormal) waterNormal.offset.y = scroll;
    dressWave(root.getObjectByName("v54-water"));
    bobDisc(root.getObjectByName("v54-shallows"));
    bobDisc(root.getObjectByName("v54-basin"));
    placeWake(river ? boatPose() : null);
    placeGlints(river ? boatPose() : null);
    placeWarn();
    tierBar();
    const waveT = performance.now() / 1000;
    goods.forEach((item) => {
      const got = saveBag().finds && saveBag().finds[item.name];
      if (got) {
        const spark = item.getObjectByName && item.getObjectByName("v54-spark");
        if (item.userData.holdPop && item.userData.pop) {
          item.visible = true;
          item.scale.setScalar(1 + item.userData.pop * 1.6);
          if (spark) {
            spark.visible = true;
            spark.scale.setScalar(1.15);
          }
          return;
        }
        if (item.userData.pop && !item.userData.holdPop) {
          item.userData.pop -= 0.016;
          const s = 1 + Math.max(0, item.userData.pop) * 1.4;
          item.scale.setScalar(s);
          item.position.y += 0.03;
          if (spark) {
            spark.visible = true;
            spark.scale.setScalar(1 + (0.28 - Math.max(0, item.userData.pop)) * 6);
          }
        }
        if (!item.userData.pop || item.userData.pop <= 0) item.visible = false;
        return;
      }
      item.visible = true;
      item.rotation.y += item.userData.kind === "lily" ? 0.04 : 0.02;
      if (item.userData.holdY == null) item.position.y = swell(item.position.x, item.position.z, waveT) + (item.userData.kind === "lily" ? 0.95 : 0.55);
    });
    lilyChip();
    if (shot) placeShot(shot);
    if (PE.care.boat.on() && !river) {
      const p = PE.princess.position;
      const out = nearest(10, 6);
      prompt(Math.hypot(p.x - out.s.x, p.z - out.s.z) < 4 ? "Press E to ride the river" : "");
    }
    ["frost", "cove"].forEach((id) => {
      const bar = root.getObjectByName("v54-lock-" + id);
      if (bar) bar.visible = !saveBag()[id];
    });
    requestAnimationFrame(loop);
  }

  function shapeHills(lawn) {
    const attr = lawn.geometry.attributes.position;
    const color = new Float32Array(attr.count * 3);
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i);
      const wz = -attr.getY(i);
      const r = Math.hypot(x, wz);
      const away = nearest(x, wz).d;
      let h = 0;
      if (r > 16 && away > 5.5) {
        const edge = Math.min(1, (r - 16) / 7) * Math.min(1, (away - 5.5) / 2.5);
        const n = Math.sin(x * 0.11 + 0.4) * Math.cos(wz * 0.09) * 1.7 + Math.sin(x * 0.05 - wz * 0.04) * 0.9;
        h = Math.max(0, n) * edge;
      }
      attr.setZ(i, h);
      const meadow = Math.sin(x * 0.1 + wz * 0.04) > 0.25;
      const shade = 0.82 + 0.18 * Math.sin(x * 0.17 + wz * 0.11);
      color[i * 3] = (meadow ? 0.62 : 0.38) * shade;
      color[i * 3 + 1] = (meadow ? 0.74 : 0.66) * shade;
      color[i * 3 + 2] = (meadow ? 0.28 : 0.32) * shade;
    }
    attr.needsUpdate = true;
    lawn.geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    lawn.material.vertexColors = true;
    lawn.material.map = null;
    lawn.geometry.computeVertexNormals();
  }
  function dressBanks() {
    const dummy = new THREE.Object3D();
    const reedsAt = [];
    const padsAt = [];
    const pebbles = [];
    samples.forEach((s, i) => {
      if (Math.hypot(s.x, s.z) < 15) return;
      if (i % 4 === 0) {
        reedsAt.push([s.x + s.nx * (HALF + 0.9), s.z + s.nz * (HALF + 0.9)]);
        reedsAt.push([s.x - s.nx * (HALF + 0.7), s.z - s.nz * (HALF + 0.7)]);
      }
      if (i % 6 === 2) padsAt.push([s.x + s.nx * 1.3, s.z + s.nz * 1.3]);
      if (i % 5 === 1) pebbles.push([s.x + s.nx * (HALF + 0.2), s.z + s.nz * (HALF + 0.2)]);
    });
    const reeds = new THREE.InstancedMesh(new THREE.ConeGeometry(0.14, 0.85, 5), new THREE.MeshLambertMaterial({ color: "#2f7a3e" }), Math.max(1, reedsAt.length));
    reedsAt.forEach((p, i) => {
      dummy.position.set(p[0], 0.4, p[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 0.7 + (i % 4) * 0.2, 1);
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    });
    reeds.name = "v54-reeds";
    reeds.frustumCulled = false;
    root.add(reeds);
    const bloomAt = [];
    samples.forEach((s, i) => {
      if (i % 8 !== 3 || Math.hypot(s.x, s.z) < 15) return;
      bloomAt.push([s.x + s.nx * (HALF + 0.55), s.z + s.nz * (HALF + 0.55), i]);
      bloomAt.push([s.x - s.nx * (HALF + 0.45), s.z - s.nz * (HALF + 0.45), i + 1]);
    });
    const blooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 7, 5), new THREE.MeshLambertMaterial({ color: "#f4a3c4" }), Math.max(1, bloomAt.length));
    bloomAt.forEach((p, i) => {
      dummy.position.set(p[0], 0.58, p[1]);
      dummy.rotation.set(0, p[2], 0);
      dummy.scale.set(1, 0.72, 1);
      dummy.updateMatrix();
      blooms.setMatrixAt(i, dummy.matrix);
    });
    blooms.name = "v54-bank-flowers";
    blooms.frustumCulled = false;
    root.add(blooms);
    const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 7), new THREE.MeshLambertMaterial({ color: "#3d9a55" }), Math.max(1, padsAt.length));
    padsAt.forEach((p, i) => {
      dummy.position.set(p[0], 0.23, p[1]);
      dummy.rotation.set(-Math.PI / 2, 0, i);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);
    });
    pads.name = "v54-lilies";
    root.add(pads);
    const stonesI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshLambertMaterial({ color: "#b7b1a6" }), Math.max(1, pebbles.length));
    pebbles.forEach((p, i) => {
      dummy.position.set(p[0], 0.16, p[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 0.6, 1.2);
      dummy.updateMatrix();
      stonesI.setMatrixAt(i, dummy.matrix);
    });
    stonesI.name = "v54-pebbles";
    root.add(stonesI);
    const rock = new THREE.MeshLambertMaterial({ color: "#9aa3b0" });
    const snow = new THREE.MeshLambertMaterial({ color: "#f7fbff" });
    [[-78, -84, 8], [-58, -92, 8], [-88, -64, 7], [-42, -90, 7]].forEach((p) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(p[2] * 0.72, p[2], 6), rock);
      peak.position.set(p[0], p[2] * 0.32, p[1]);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(p[2] * 0.26, p[2] * 0.32, 5), snow);
      cap.position.set(p[0], p[2] * 0.7, p[1]);
      root.add(peak, cap);
    });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(18, 24), new THREE.MeshLambertMaterial({ color: "#3aa0c4" }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(8, 0.17, 70);
    const beach = new THREE.Mesh(new THREE.RingGeometry(12, 20, 24), new THREE.MeshLambertMaterial({ color: "#f2d7ae" }));
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(8, 0.15, 68);
    root.add(sea, beach);
    const wallSpots = [];
    Object.keys(SPREAD).forEach((id) => {
      const p = SPREAD[id];
      const r = Math.hypot(p[0], p[1]) || 1;
      const ax = p[0] * 16 / r, az = p[1] * 16 / r;
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const x = ax + (p[0] - ax) * t;
        const z = az + (p[1] - az) * t;
        const yaw = Math.atan2(p[0] - ax, p[1] - az);
        wallSpots.push([x + Math.cos(yaw) * 1.6, z - Math.sin(yaw) * 1.6, yaw]);
      }
    });
    const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.55, 0.32), new THREE.MeshLambertMaterial({ color: "#c4b49a" }), Math.max(1, wallSpots.length));
    wallSpots.forEach((p, i) => {
      dummy.position.set(p[0], 0.32, p[1]);
      dummy.rotation.set(0, p[2], 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wall.setMatrixAt(i, dummy.matrix);
    });
    const moundAt = [[-14, 6, 1.5], [-7, -1, 1.9], [3, 7, 1.4], [7, -7, 1.7], [-22, 14, 2.1], [18, 8, 1.6], [14, -16, 1.8], [-28, 4, 1.7], [26, -10, 1.5], [-12, 20, 1.6], [6, 18, 1.3], [-20, -14, 1.8]];
    const mounds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshLambertMaterial({ color: "#6fa34a" }), moundAt.length);
    moundAt.forEach((p, i) => {
      dummy.position.set(p[0], p[2] * 0.28, p[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p[2], p[2] * 0.55, p[2] * 0.85);
      dummy.updateMatrix();
      mounds.setMatrixAt(i, dummy.matrix);
    });
    mounds.name = "v54-mounds";
    root.add(mounds);
    wall.name = "v54-walls";
    root.add(wall);
  }
  function cullFar() {
    if (!PE.scene || PE.scene.userData.v54cull) return;
    const tmp = new THREE.Vector3();
    PE.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let p = o, keep = false;
      while (p) {
        if (p.name === "v54-world" || p.name === "v53-inside" || p === PE.princess) { keep = true; break; }
        p = p.parent;
      }
      if (keep) return;
      o.getWorldPosition(tmp);
      const far = Math.hypot(tmp.x, tmp.z);
      if (far > 22) o.visible = false;
    });
    PE.scene.userData.v54cull = 1;
  }
  function tintSky() {
    if (!PE.scene) return;
    PE.scene.traverse((o) => {
      const m = o.material;
      if (!m || !m.uniforms || !m.uniforms.top || !m.uniforms.mid || !m.uniforms.bot) return;
      m.uniforms.top.value.set("#2f78dc");
      m.uniforms.mid.value.set("#6eb4f6");
      m.uniforms.bot.value.set("#b7dcff");
      o.visible = true;
    });
  }
  function paintSky() {
    if (!PE.scene || PE.scene.userData.v54sky) {
      const dome = PE.scene && PE.scene.userData.v54sky;
      if (dome && dome.position && PE.camera) dome.position.copy(PE.camera.position);
      if (PE.scene) PE.scene.background = PE.scene.userData.v54bg || (PE.scene.userData.v54bg = new THREE.Color("#5aa6ea"));
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#5aa6ea");
      tintSky();
      return;
    }
    const c = document.createElement("canvas");
    c.width = 512; c.height = 512;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#3d86e0");
    sky.addColorStop(0.38, "#7eb6f2");
    sky.addColorStop(0.7, "#b7dbfb");
    sky.addColorStop(1, "#9ec8f5");
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(255,255,255,0.9)";
    [[90, 70, 34], [180, 48, 26], [280, 90, 40], [390, 60, 28], [140, 130, 22], [330, 120, 24]].forEach(([x, y, r]) => {
      g.beginPath();
      g.ellipse(x, y, r, r * 0.5, 0, 0, 7);
      g.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    PE.scene.background = new THREE.Color("#7eb6f2");
    PE.scene.fog = new THREE.Fog("#9ec8f5", 90, 210);
    const skyMat = new THREE.MeshBasicMaterial({ map: tex, color: "#ffffff", side: THREE.BackSide, depthWrite: false, fog: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 64, 48), skyMat);
    dome.name = "v54-sky";
    dome.frustumCulled = false;
    PE.scene.add(dome);
    PE.scene.userData.v54sky = dome;
    const puff = document.createElement("canvas");
    puff.width = 128; puff.height = 64;
    const pg = puff.getContext("2d");
    pg.fillStyle = "rgba(255,255,255,0.92)";
    [[30, 32, 22], [58, 28, 26], [84, 34, 20], [48, 36, 16]].forEach(([x, y, r]) => {
      pg.beginPath();
      pg.ellipse(x, y, r, r * 0.62, 0, 0, 7);
      pg.fill();
    });
    const puffTex = new THREE.CanvasTexture(puff);
    const puffMat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, fog: false });
    [[-24, 22, 8], [8, 26, -12], [30, 20, 16], [-6, 28, 28], [18, 24, -28]].forEach((p) => {
      const cloud = new THREE.Sprite(puffMat);
      cloud.position.set(p[0], p[1], p[2]);
      cloud.scale.set(16, 7, 1);
      cloud.name = "v54-cloud";
      PE.scene.add(cloud);
    });
    tintSky();
  }
  function makeSwan() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: "#f7fbff", roughness: 0.62, metalness: 0, emissive: "#e7f1f8", emissiveIntensity: 0.42 });
    const hullMat = new THREE.MeshStandardMaterial({ color: "#f4f8fc", roughness: 0.68, metalness: 0, emissive: "#e4eef6", emissiveIntensity: 0.5, side: THREE.DoubleSide });
    const trim = new THREE.MeshStandardMaterial({ color: "#e7a23a", roughness: 0.46, metalness: 0.04, emissive: "#c9842a", emissiveIntensity: 0.18 });
    const pink = new THREE.MeshStandardMaterial({ color: "#f7c3d2", roughness: 0.62, metalness: 0, emissive: "#f0b0c4", emissiveIntensity: 0.2 });
    const profile = [
      [0.16, 0.02], [0.82, 0.1], [1.2, 0.3], [1.26, 0.48], [1.08, 0.64], [0.96, 0.74]
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const hull = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), hullMat);
    hull.scale.set(1.05, 0.9, 1.85);
    hull.position.set(0, 0.05, -0.05);
    hull.name = "v54-swan-hull";
    g.add(hull);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 12, 32), trim);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.72, -0.02);
    band.scale.set(1.02, 1.72, 1);
    band.name = "v54-swan-rim";
    g.add(band);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.045, 8, 28), white);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(0, 0.64, -0.02);
    lip.scale.set(1.0, 1.58, 1);
    g.add(lip);
    const seat = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), pink);
    seat.scale.set(1.25, 0.2, 1.0);
    seat.position.set(0, 0.44, -0.1);
    seat.name = "v54-swan-seat";
    g.add(seat);
    function wing(side) {
      const w = new THREE.Group();
      const feather = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), white);
      feather.scale.set(0.42, 0.9, 1.15);
      feather.rotation.z = side * -0.7;
      feather.rotation.x = 0.35;
      const edge = feather.clone();
      edge.material = trim;
      edge.scale.multiplyScalar(1.08);
      w.add(edge, feather);
      w.position.set(side * 0.85, 0.95, -0.05);
      return w;
    }
    g.add(wing(-1), wing(1));
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.7, 0.55),
      new THREE.Vector3(0, 1.05, 1.25),
      new THREE.Vector3(0, 1.7, 1.65),
      new THREE.Vector3(0, 2.35, 1.15),
      new THREE.Vector3(0, 2.55, 1.55)
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 32, 0.16, 8, false), white);
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), white);
    head.position.set(0, 2.62, 1.62);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 8), trim);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 2.52, 1.98);
    g.add(beak);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: "#1a1a1a" }));
    eye.position.set(0.12, 2.7, 1.74);
    const eyeL = eye.clone();
    eyeL.position.x = -0.12;
    g.add(eye, eyeL);
    g.scale.set(1.15, 1.15, 1.15);
    g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    return g;
  }
  function buildRideSwan() {
    const g = makeSwan();
    g.name = "v54-ride-swan";
    g.renderOrder = 8;
    g.visible = false;
    rideSwan = g;
    root.add(g);
  }
  function lilyChip() {
    let el = document.getElementById("v54-lilies");
    if (!el) {
      el = document.createElement("div");
      el.id = "v54-lilies";
      el.style.cssText = "position:fixed;left:16px;top:86px;z-index:18;background:#fffaf2;border:4px solid #e7b15a;border-radius:14px;padding:6px 12px;font:800 18px Trebuchet MS,sans-serif;color:#5a3a16;display:none";
      document.body.appendChild(el);
    }
    const lilies = goods.filter((g) => g.userData.kind === "lily");
    const finds = saveBag().finds || {};
    const have = lilies.filter((g) => finds[g.name]).length;
    el.textContent = "Lilies " + have + "/" + lilies.length;
    el.style.display = (river || have) ? "block" : "none";
  }
  let towerTick = 0;
  function dropTowers() {
    towerTick++;
    if (towerTick % 12 !== 0 && dropTowers.hidden) return;
    const prev = dropTowers.hidden || [];
    prev.forEach((o) => { if (o) o.visible = true; });
    dropTowers.hidden = [];
    if (!river || !PE.camera || !PE.princess) return;
    const pose = boatPose();
    const ray = new THREE.Raycaster();
    const meshes = [];
    PE.scene.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
    [1.1, 2.2].forEach((y) => {
      const aim = new THREE.Vector3(pose.x, y, pose.z);
      const dir = aim.clone().sub(PE.camera.position);
      const dist = dir.length();
      if (dist < 1) return;
      dir.multiplyScalar(1 / dist);
      ray.set(PE.camera.position, dir);
      ray.near = 0.2;
      ray.far = dist - 0.5;
      ray.intersectObjects(meshes, false).forEach((h) => {
        let p = h.object;
        let skip = false;
        while (p) {
          if (p === PE.princess || p.name === "v54-ride-swan" || p.name === "v54-water" || p.name === "v54-lawn" || p.name === "v54-bed" || p.name === "v54-bank" || p.name === "v54-basin" || p.name === "v54-shallows" || p.name === "v54-cove") skip = true;
          p = p.parent;
        }
        if (skip || h.object.isInstancedMesh || dropTowers.hidden.indexOf(h.object) >= 0) return;
        const box = lensBox.setFromObject(h.object);
        if (!box.isEmpty()) {
          lensBox.getSize(lensSize);
          if (lensSize.y < 0.8 && lensSize.x > 30) return;
        }
        h.object.visible = false;
        dropTowers.hidden.push(h.object);
      });
    });
    for (let i = 0; i < 4; i++) {
      const deck = root.getObjectByName("v54-footbridge-" + i);
      if (!deck || !deck.visible) continue;
      if (deck.position.distanceTo(PE.camera.position) < 6) {
        deck.visible = false;
        dropTowers.hidden.push(deck);
      }
    }
  }
  let shell = null;
  function meshBig(o) {
    const g = o.geometry;
    if (!g) return false;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox;
    if (!bb) return false;
    const sx = (bb.max.x - bb.min.x) * Math.abs(o.scale.x || 1);
    const sy = (bb.max.y - bb.min.y) * Math.abs(o.scale.y || 1);
    const sz = (bb.max.z - bb.min.z) * Math.abs(o.scale.z || 1);
    return Math.max(sx, sy, sz) > 2.6;
  }
  function showShell() {
    if (!shell) {
      shell = [];
      const tmp = new THREE.Vector3();
      const groups = new Set();
      PE.scene.traverse((o) => {
        if (!o.isMesh || !meshBig(o)) return;
        let p = o, skip = false;
        while (p) {
          if (p.name === "v53-inside" || p.name === "v54-world" || p.name === "v53-panorama") skip = true;
          p = p.parent;
        }
        if (skip) return;
        o.getWorldPosition(tmp);
        if (Math.hypot(tmp.x, tmp.z) > 16) return;
        shell.push(o);
        let top = o;
        while (top.parent && top.parent !== PE.scene) top = top.parent;
        if (top !== PE.scene) groups.add(top);
      });
      groups.forEach((g) => {
        if (g.name === "v54-world" || g.name === "v55-world" || g.name === "v56-world") return;
        g.visible = true;
        g.traverse((c) => {
          if (!c.isMesh || shell.indexOf(c) >= 0) return;
          let p = c, ride = false;
          while (p) {
            if (p.name === "v54-world" || p.name === "v55-world" || p.name === "v56-world") ride = true;
            p = p.parent;
          }
          if (!ride) c.visible = false;
        });
      });
    }
    shell.forEach((o) => {
      o.visible = true;
      let p = o.parent;
      while (p && p !== PE.scene) { p.visible = true; p = p.parent; }
    });
  }
  let sprites = null;
  function tameLabels() {
    if (!PE.camera) return;
    if (!sprites) {
      sprites = [];
      PE.scene.traverse((o) => { if (o.isSprite) sprites.push(o); });
    }
    const cam = PE.camera.position;
    const high = cam.y > 16;
    const tmp = new THREE.Vector3();
    sprites.forEach((o) => {
      if (!o.userData.v54drop && o.position.y > 5) {
        o.position.y = 3.3;
        o.userData.v54drop = 1;
      }
      o.getWorldPosition(tmp);
      const d = Math.hypot(tmp.x - cam.x, tmp.z - cam.z);
      o.visible = !high && d > 0.4 && d < 20;
    });
  }
  function tintStream() {
    const stream = PE.scene.getObjectByName("v46-stream");
    if (!stream || stream.userData.v54tinted) return;
    stream.userData.v54tinted = 1;
    stream.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.name || "";
      if (name === "stream-spark" || name === "stream-bridge") return;
      o.material = waterMat("#0e7f96", waterSheet());
      o.material.side = THREE.DoubleSide;
    });
  }
  function showOutdoors() {
    const world = PE.scene && PE.scene.getObjectByName("v54-world");
    if (world) {
      world.visible = true;
      world.traverse((o) => { o.visible = true; });
    }
  }
  function placeShot(name) {
    const cam = PE.camera;
    if (!cam) return;
    if (cam.userData.v54fov && cam.fov !== cam.userData.v54fov) {
      cam.fov = cam.userData.v54fov;
      cam.updateProjectionMatrix();
    }
    showOutdoors();
    if (rideSwan && name !== "bridge") rideSwan.visible = false;
    paintSky();
    const btn = document.getElementById("care-prompt");
    if (btn) btn.style.setProperty("display", "none", "important");
    cam.far = name === "aerial" ? 110 : 160;
    cam.near = 0.3;
    cam.updateProjectionMatrix();
    if (name === "aerial" || name === "castle") showShell();
    if (name === "aerial") {
      cam.position.set(6, 46, 34);
      cam.lookAt(2, 0, 4);
    } else if (name === "bridge" && river) {
      const pose = poseOf(0.33, 0);
      applyPose(pose);
      const s = sampleAt(0.33);
      cam.position.set(pose.x + s.nx * 8, 2.4, pose.z + s.nz * 8);
      cam.lookAt(pose.x, 1.05, pose.z);
    } else if (name === "span") {
      const s = sampleAt(0.5);
      cam.position.set(s.x + s.tx * 9, 1.6, s.z + s.tz * 9);
      cam.lookAt(s.x, 1.5, s.z);
    } else if (name === "station") {
      const p = SPREAD.stable;
      cam.position.set(p[0] + 6, 3.2, p[1] + 6);
      cam.lookAt(p[0], 1.8, p[1]);
    } else if (name === "castle") {
      cam.position.set(4, 5.5, 12);
      cam.lookAt(0, 4.5, 0);
    } else if (name === "gate") {
      cam.position.set(-38, 2.5, -44);
      cam.lookAt(-46, 1.8, -52);
    } else if (name === "landscape") {
      cam.position.set(-16, 2.15, 9);
      cam.lookAt(8, 1.7, -4);
    }
  }
  function look(name) {
    shot = name;
    const intro = document.getElementById("intro");
    if (intro) intro.classList.add("hidden");
    document.querySelectorAll("div").forEach((el) => {
      if ((el.textContent || "").trim() === "Yes! Sir Biscuit wags!") el.style.display = "none";
    });
    const layer = document.getElementById("learn-layer");
    if (layer && name !== "lock") layer.classList.remove("show");
    ["care-prompt", "swan-exit", "prompt"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
    if (!document.getElementById("v54-hide-prompts")) {
      const css = document.createElement("style");
      css.id = "v54-hide-prompts";
      css.textContent = "#care-prompt,#swan-exit{display:none !important}";
      document.head.appendChild(css);
    }
    if (name === "bridge") {
      if (!PE.care.boat.on() && PE.care.own && PE.care.own("swans")) PE.care.act("swans");
      river = { u: 0.5, side: 0.2, yaw: 0 };
    } else if (name === "station") {
      const p = SPREAD.stable;
      if (PE.princess && !PE.care.boat.on()) {
        PE.princess.position.set(p[0] + 3.4, 0, p[1] + 2.2);
        PE.princess.rotation.y = Math.atan2(-3.4, -2.2);
      }
    } else if (name === "castle") {
      showShell();
      stopRiver();
      if (PE.care.boat.on()) {
        const spot = PE.care.spot("swans");
        PE.care.boat.setAngle(Math.atan2(spot.z + 1, spot.x));
        PE.care.act("swans");
      }
      if (PE.princess) {
        PE.princess.position.set(1.2, 0, 12);
        PE.princess.rotation.y = Math.PI;
      }
    }
    placeShot(name);
    hookRender();
    if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
    return name;
  }

  const rideNames = ["v54-lawn", "v54-trunks", "v54-leaves-0", "v54-leaves-1", "v54-leaves-2", "v54-palms", "v54-palm-tops", "v54-beds", "v54-blooms", "v54-paths", "v54-mounds", "v54-walls", "v54-coral", "v54-picnic-0", "v54-picnic-1", "v54-picnic-2", "v54-picnic-3"];
  function rideCull(on) {
    if (!PE.scene) return;
    PE.scene.children.forEach((child) => {
      if (child.isLight || child === PE.princess || child === root) return;
      const name = child.name || "";
      const sky = name.indexOf("sky") >= 0 || name === "stream-mountain" || name === "stream-snowcap" || name === "v55-sky";
      if (on) {
        if (child.userData._rideWas == null) child.userData._rideWas = child.visible;
        if (!sky) child.visible = false;
      } else if (child.userData._rideWas != null) {
        child.visible = child.userData._rideWas;
        child.userData._rideWas = null;
      }
    });
    ["v54-water", "v54-slope", "v54-reeds", "v54-bank-flowers", "v54-ride-swan", "v54-rocks", "v54-foam", "v54-warn"].forEach((name) => {
      const mesh = root.getObjectByName(name);
      if (!mesh || !on) return;
      mesh.visible = true;
      mesh.frustumCulled = false;
    });
    rideNames.forEach((name) => {
      const mesh = root.getObjectByName(name);
      if (!mesh) return;
      if (on) {
        if (mesh.userData._rideWas == null) mesh.userData._rideWas = mesh.visible;
        mesh.visible = false;
      } else if (mesh.userData._rideWas != null) {
        mesh.visible = mesh.userData._rideWas;
        mesh.userData._rideWas = null;
      }
    });
  }
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v54) return;
    const render = renderer.render.bind(renderer);
    renderer._v54raw = render;
    let painting = false;
    renderer.render = function (scene, camera) {
      if (painting) return render(scene, camera);
      if (PE.v56 && PE.v56.world && PE.v56.world() === "cove") return render(scene, camera);
      if (PE.v57 && PE.v57.world && PE.v57.world() === "blossomvale") return render(scene, camera);
      presentChase();
      tameLabels();
      const indoors = PE.v3 && PE.v3.castle && PE.v3.castle.inCastle;
      if (!indoors) {
        if (!river) showShell();
        const frost = PE.v55 && PE.v55.world && PE.v55.world() === "frostmere";
        if (PE.scene.fog && PE.camera) {
          const high = PE.camera.position.y > 18;
          if (frost) {
            PE.scene.fog.color.set("#8eafc8");
            PE.scene.fog.near = 36;
            PE.scene.fog.far = 110;
          } else {
            PE.scene.fog.color.set("#c5e6fc");
            PE.scene.fog.near = high ? 95 : 72;
            PE.scene.fog.far = high ? 200 : 175;
          }
        }
        const dome = PE.scene.userData.v54sky;
        if (river) rideCull(true);
        else rideCull(false);
        const sport = document.body.classList.contains("a35");
        if (dome && dome.position && PE.camera) {
          dome.position.copy(PE.camera.position);
          dome.visible = !frost && !sport && !river;
        }
        const peak = PE.scene.getObjectByName("stream-mountain");
        const cap = PE.scene.getObjectByName("stream-snowcap");
        if (peak) peak.visible = !sport;
        if (cap) cap.visible = !sport;
        tintSky();
        if (river && dome) {
          PE.scene.traverse((o) => {
            const m = o.material;
            if (o !== dome && m && m.uniforms && m.uniforms.top) o.visible = false;
          });
        }
        const skyHex = river ? "#b7def8" : "#5aa6ea";
        PE.scene.background = PE.scene.userData.v54bg || (PE.scene.userData.v54bg = new THREE.Color(skyHex));
        PE.scene.userData.v54bg.set(skyHex);
        if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor(skyHex);
      }
      const pocket = PE.scene.getObjectByName("v53-inside");
      if (pocket && !indoors && PE.camera && PE.camera.position.x < 180) pocket.visible = false;
      const out = render(scene, camera);
      if (shot) {
        painting = true;
        placeShot(shot);
        render(PE.scene, PE.camera);
        painting = false;
      }
      return out;
    };
    renderer._v54 = 1;
  }
  function bindJoy() {
    const joy = document.getElementById("joy");
    const knob = document.getElementById("joy-knob");
    if (!joy || !knob || joy._v54) return;
    joy._v54 = 1;
    joy.style.touchAction = "none";
    let id = null;
    function set(clientX, clientY) {
      const r = joy.getBoundingClientRect();
      let x = clientX - (r.left + r.width / 2);
      let y = clientY - (r.top + r.height / 2);
      const h = Math.hypot(x, y) || 1;
      const max = 46;
      if (h > max) { x *= max / h; y *= max / h; }
      knob.style.transform = "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    }
    function clear() { id = null; knob.style.transform = ""; }
    joy.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      try { joy.setPointerCapture(e.pointerId); } catch (err) { /* already captured */ }
      set(e.clientX, e.clientY);
    });
    joy.addEventListener("pointermove", (e) => { if (e.pointerId === id) set(e.clientX, e.clientY); });
    joy.addEventListener("pointerup", clear);
    joy.addEventListener("pointercancel", clear);
    joy.addEventListener("lostpointercapture", clear);
    joy.addEventListener("touchcancel", clear);
  }
  document.querySelectorAll("canvas").forEach((c) => { c.style.touchAction = "none"; });
  bindJoy();
  buildWorld();
  hookRender();
  requestAnimationFrame(loop);

  PE.v54 = {
    edge: () => EDGE,
    spread: () => Object.assign({}, SPREAD),
    samples: () => samples.map((s) => ({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), u: +s.u.toFixed(3), lock: s.lock || "" })),
    nearest,
    start: startRiver,
    stop: stopRiver,
    riding: () => !!river,
    pose: () => (river ? Object.assign(boatPose(), { side: river.side || 0, basin: !!river.basin, cruise: river.cruise || 0 }) : null),
    axes,
    press: (code, down) => { keys[code] = !!down; },
    steer,
    found: () => saveBag().found || 0,
    passport: () => !!(saveBag().finds && saveBag().finds.line),
    chase: () => !!(PE.camera && PE.camera.userData.v54chase),
    makeSwan,
    grab: () => scoop(river ? boatPose() : null),
    bag: saveBag,
    look,
    release: () => { shot = null; },
    bridgeUnder: () => {
      const b = root.getObjectByName("v54-bridge-garden");
      return b ? b.userData.under : 0;
    },
    swell: (x, z, t) => swell(x, z, t == null ? performance.now() / 1000 : t),
    swellLean: (x, z, t) => swellLean(x, z, t == null ? performance.now() / 1000 : t)
  };
})();
