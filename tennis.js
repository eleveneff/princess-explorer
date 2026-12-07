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
    c.width = 720;
    c.height = 1280;
    const g = c.getContext("2d");
    g.fillStyle = "#f3d7b0";
    g.fillRect(0, 0, 720, 1280);
    g.fillStyle = "#e7b89a";
    g.fillRect(70, 70, 580, 1140);
    const court = { x: 110, y: 120, w: 500, h: 1040 };
    g.fillStyle = "#e08972";
    g.fillRect(court.x, court.y, court.w, court.h);
    g.fillStyle = "#d97862";
    g.fillRect(court.x + 18, court.y + 18, court.w - 36, court.h - 36);
    g.strokeStyle = "#fffaf4";
    g.lineWidth = 8;
    g.lineJoin = "round";
    g.strokeRect(court.x, court.y, court.w, court.h);
    const alley = court.w * (4.5 / 36);
    g.strokeRect(court.x + alley, court.y, court.w - alley * 2, court.h);
    const mid = court.y + court.h / 2;
    g.beginPath();
    g.moveTo(court.x, mid);
    g.lineTo(court.x + court.w, mid);
    g.stroke();
    const service = court.h * (21 / 78);
    g.strokeRect(court.x + alley, mid - service, court.w - alley * 2, service * 2);
    g.beginPath();
    g.moveTo(court.x + court.w / 2, mid - service);
    g.lineTo(court.x + court.w / 2, mid + service);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(court.x + court.w / 2, court.y);
    g.lineTo(court.x + court.w / 2, court.y + 28);
    g.moveTo(court.x + court.w / 2, court.y + court.h);
    g.lineTo(court.x + court.w / 2, court.y + court.h - 28);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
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
    return new THREE.MeshLambertMaterial({ color: color, side: THREE.DoubleSide });
  }
  function add(THREE, parent, geo, color, x, y, z) {
    const mesh = new THREE.Mesh(geo, lambert(THREE, color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function sph(THREE, r) {
    return new THREE.SphereGeometry(r, 28, 20);
  }
  function lathe(THREE, pts, segs) {
    const geo = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), segs || 40);
    geo.computeVertexNormals();
    return geo;
  }
  function pleat(geo, amount) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const radius = Math.hypot(x, z);
      const next = radius * (1 + Math.cos(a * 14) * amount);
      pos.setX(i, Math.cos(a) * next);
      pos.setZ(i, Math.sin(a) * next);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  let stringMap = null;
  function stringTex(THREE) {
    if (stringMap) return stringMap;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 168;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 168);
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.lineWidth = 2;
    for (let x = 8; x < 128; x += 9) {
      g.beginPath();
      g.moveTo(x, 6);
      g.lineTo(x, 162);
      g.stroke();
    }
    for (let y = 8; y < 168; y += 9) {
      g.beginPath();
      g.moveTo(6, y);
      g.lineTo(122, y);
      g.stroke();
    }
    stringMap = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) stringMap.colorSpace = THREE.SRGBColorSpace;
    return stringMap;
  }
  function makeRacket(THREE, frameColor, gripColor) {
    const g = new THREE.Group();
    const frame = add(THREE, g, new THREE.TorusGeometry(0.15, 0.015, 12, 36), frameColor, 0, 0.46, 0);
    frame.scale.set(0.7, 1.18, 1);
    frame.rotation.y = Math.PI / 2;
    const strings = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.28), new THREE.MeshLambertMaterial({ map: stringTex(THREE), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    strings.position.set(0, 0.46, 0);
    g.add(strings);
    add(THREE, g, new THREE.CylinderGeometry(0.012, 0.02, 0.09, 14), frameColor, 0, 0.26, 0);
    add(THREE, g, new THREE.CylinderGeometry(0.018, 0.022, 0.24, 16), gripColor || "#f6f1e8", 0, 0.1, 0);
    [0.02, 0.1, 0.18].forEach((y) => {
      const band = add(THREE, g, new THREE.TorusGeometry(0.022, 0.005, 8, 16), "#ffffff", 0, y, 0);
      band.rotation.x = Math.PI / 2;
    });
    return g;
  }
  function holdRacket(THREE, hand, frameColor, gripColor) {
    const rk = makeRacket(THREE, frameColor, gripColor);
    rk.traverse((o) => { o.userData.tennisBit = 1; });
    rk.userData.tennisBit = 1;
    rk.rotation.z = -0.35;
    hand.add(rk);
    return rk;
  }
  function smileAt(THREE, parent, x, y, z, color) {
    const mesh = add(THREE, parent, new THREE.TorusGeometry(0.045, 0.008, 8, 18, Math.PI), color || "#c45a78", x, y, z);
    mesh.rotation.z = Math.PI;
    return mesh;
  }
  function ballTex(THREE) {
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
    return tex;
  }
  function bit(mesh) {
    mesh.userData.tennisBit = 1;
    return mesh;
  }
  function legsOf(THREE, g, skin, sock, shoe, stripe) {
    [-1, 1].forEach((s) => {
      bit(add(THREE, g, new THREE.CylinderGeometry(0.055, 0.048, 0.5, 18), skin, s * 0.09, 0.4, 0));
      bit(add(THREE, g, new THREE.CylinderGeometry(0.05, 0.046, 0.16, 16), sock, s * 0.09, 0.16, 0.02));
      const shoeM = bit(add(THREE, g, sph(THREE, 0.07), shoe, s * 0.09, 0.07, 0.05));
      shoeM.scale.set(1.05, 0.5, 1.55);
      const mark = bit(add(THREE, g, sph(THREE, 0.035), stripe, s * 0.09, 0.08, 0.12));
      mark.scale.set(1.1, 0.35, 0.6);
    });
  }
  function armsOf(THREE, g, skin, sleeve, band, frame) {
    const right = new THREE.Group();
    right.position.set(-0.22, 0.98, 0);
    right.rotation.x = -1.05;
    g.add(right);
    bit(add(THREE, right, sph(THREE, 0.07), sleeve, 0, -0.02, 0)).scale.set(1, 0.65, 1);
    bit(add(THREE, right, new THREE.CylinderGeometry(0.04, 0.034, 0.28, 16), skin, 0, -0.2, 0.02));
    const wrist = bit(add(THREE, right, new THREE.TorusGeometry(0.042, 0.012, 8, 16), band, 0, -0.32, 0.02));
    wrist.rotation.x = Math.PI / 2;
    const hand = new THREE.Group();
    hand.position.set(0, -0.38, 0.04);
    right.add(hand);
    bit(add(THREE, hand, sph(THREE, 0.045), skin, 0, 0, 0));
    const rk = holdRacket(THREE, hand, frame, "#f6f1e8");
    rk.scale.setScalar(1.2);
    rk.rotation.y = 0.5;
    const left = new THREE.Group();
    left.position.set(0.2, 0.98, 0);
    g.add(left);
    bit(add(THREE, left, sph(THREE, 0.07), sleeve, 0, -0.02, 0)).scale.set(1, 0.65, 1);
    bit(add(THREE, left, new THREE.CylinderGeometry(0.04, 0.034, 0.28, 16), skin, 0, -0.2, 0));
    const wristL = bit(add(THREE, left, new THREE.TorusGeometry(0.042, 0.012, 8, 16), band, 0, -0.32, 0));
    wristL.rotation.x = Math.PI / 2;
    g.userData.arm = right;
    g.userData.rk = rk;
  }
  function outfitOf(THREE, g, top, trim, skirt) {
    bit(add(THREE, g, lathe(THREE, [[0.14, 0], [0.18, 0.1], [0.16, 0.24], [0.12, 0.34]], 40), top, 0, 0.72, 0));
    const collar = bit(add(THREE, g, new THREE.TorusGeometry(0.1, 0.016, 10, 24), trim, 0, 1.06, 0.05));
    collar.rotation.x = Math.PI / 2.2;
    const skirtGeo = lathe(THREE, [[0.16, 0.02], [0.2, -0.1], [0.3, -0.26], [0.38, -0.4]], 48);
    pleat(skirtGeo, 0.02);
    bit(add(THREE, g, skirtGeo, skirt, 0, 0.82, 0));
  }
  function faceOn(THREE, head, y, z, fur) {
    [-1, 1].forEach((s) => {
      bit(add(THREE, head, sph(THREE, 0.035), "#fffdf8", s * 0.055, y + 0.03, z));
      bit(add(THREE, head, sph(THREE, 0.016), "#3a2a32", s * 0.055, y + 0.03, z + 0.02));
      const cheek = bit(add(THREE, head, sph(THREE, 0.028), "#ffb3c7", s * 0.08, y - 0.03, z - 0.01));
      cheek.scale.set(1, 0.7, 0.5);
    });
    bit(add(THREE, head, sph(THREE, 0.018), fur || "#e7a090", 0, y - 0.01, z + 0.01));
    smileAt(THREE, head, 0, y - 0.055, z, "#c45a78");
  }
  function makeBunny(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-pip";
    g.userData.arm = null;
    legsOf(THREE, g, look.fur, "#ffffff", "#f7f8fb", look.dress);
    outfitOf(THREE, g, "#fffdf8", look.dress, look.dress);
    armsOf(THREE, g, look.fur, "#fffdf8", look.band, look.dress);
    const head = new THREE.Group();
    head.position.set(0, 1.28, 0.02);
    g.add(head);
    bit(add(THREE, head, sph(THREE, 0.2), look.fur, 0, 0, 0));
    [-1, 1].forEach((s) => {
      const ear = bit(add(THREE, head, sph(THREE, 0.06), look.fur, s * 0.08, 0.36, 0));
      ear.scale.set(0.45, 2.8, 0.28);
      const inner = bit(add(THREE, head, sph(THREE, 0.04), look.inner, s * 0.08, 0.36, 0.025));
      inner.scale.set(0.22, 2.1, 0.12);
    });
    faceOn(THREE, head, 0.02, 0.17, "#f3a0b8");
    const band = bit(add(THREE, head, new THREE.TorusGeometry(0.15, 0.018, 8, 22), look.band, 0, 0.08, 0.02));
    band.rotation.x = Math.PI / 2.3;
    const puff = bit(add(THREE, g, sph(THREE, 0.07), look.fur, 0, 0.55, -0.2));
    puff.scale.set(0.8, 0.8, 1.1);
    return g;
  }
  function makeFox(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-fern";
    legsOf(THREE, g, look.fur, "#fff6ea", "#f7f8fb", look.band);
    outfitOf(THREE, g, "#fffdf8", look.dress, look.dress);
    armsOf(THREE, g, look.fur, "#fffdf8", look.trim, look.band);
    const head = new THREE.Group();
    head.position.set(0, 1.26, 0.04);
    g.add(head);
    bit(add(THREE, head, sph(THREE, 0.19), look.fur, 0, 0, 0));
    const muzzle = bit(add(THREE, head, sph(THREE, 0.08), look.inner, 0, -0.02, 0.14));
    muzzle.scale.set(1, 0.75, 1.1);
    [-1, 1].forEach((s) => {
      const ear = bit(add(THREE, head, new THREE.ConeGeometry(0.06, 0.18, 16), look.fur, s * 0.09, 0.2, 0));
      bit(add(THREE, head, new THREE.ConeGeometry(0.03, 0.1, 12), look.inner, s * 0.09, 0.18, 0.015));
    });
    faceOn(THREE, head, 0.03, 0.16, "#3a2a32");
    const visor = bit(add(THREE, head, new THREE.TorusGeometry(0.14, 0.016, 8, 20), look.band, 0, 0.07, 0.04));
    visor.rotation.x = Math.PI / 2.45;
    const brim = bit(add(THREE, head, sph(THREE, 0.05), look.band, 0, 0.05, 0.16));
    brim.scale.set(1.3, 0.2, 0.55);
    const tail = new THREE.Group();
    tail.position.set(0.16, 0.58, -0.18);
    tail.rotation.x = -0.6;
    g.add(tail);
    bit(add(THREE, tail, sph(THREE, 0.09), look.fur, 0, 0, 0)).scale.set(0.8, 0.8, 1.3);
    bit(add(THREE, tail, sph(THREE, 0.07), look.fur, 0, 0.02, -0.12)).scale.set(0.75, 0.75, 1.2);
    bit(add(THREE, tail, sph(THREE, 0.055), "#fffaf4", 0, 0.04, -0.22));
    return g;
  }
  function makeFriend(THREE, look) {
    const g = new THREE.Group();
    g.name = "opp-lila";
    const skin = "#ffd2b8";
    const hair = "#8a4b2a";
    legsOf(THREE, g, skin, "#ffffff", "#f7f8fb", look.band);
    outfitOf(THREE, g, look.dress, "#fffdf8", look.dress);
    armsOf(THREE, g, skin, look.dress, look.band, look.band);
    const head = new THREE.Group();
    head.position.set(0, 1.32, 0);
    g.add(head);
    bit(add(THREE, head, sph(THREE, 0.18), skin, 0, 0, 0));
    const hairCap = bit(add(THREE, head, sph(THREE, 0.19), hair, 0, 0.04, -0.06));
    hairCap.scale.set(1.02, 0.7, 0.82);
    const pony = new THREE.Group();
    pony.position.set(0.12, 0.02, -0.12);
    head.add(pony);
    bit(add(THREE, pony, sph(THREE, 0.06), hair, 0, 0, 0));
    const tail = bit(add(THREE, pony, new THREE.CylinderGeometry(0.035, 0.02, 0.28, 14), hair, 0, -0.16, -0.04));
    tail.rotation.x = 0.4;
    bit(add(THREE, pony, sph(THREE, 0.04), hair, 0, -0.3, -0.08));
    faceOn(THREE, head, 0.01, 0.2, "#e7a090");
    const band = bit(add(THREE, head, new THREE.TorusGeometry(0.14, 0.016, 8, 20), look.band, 0, 0.06, 0.02));
    band.rotation.x = Math.PI / 2.35;
    return g;
  }
  function wearPrincess(THREE) {
    const princess = window.PrincessExplorer && window.PrincessExplorer.princess;
    const ud = princess && princess.userData;
    if (!princess || !ud || !ud.mats || ud._tennisOn) return;
    const mats = ud.mats;
    const hide = new Set([mats.main, mats.trim, mats.cape, mats.belt, mats.boot, mats.cuff, mats.bow].filter(Boolean));
    const saved = [];
    const underHat = (o) => {
      let n = o;
      while (n) {
        if (n === ud.hat) return true;
        n = n.parent;
      }
      return false;
    };
    princess.traverse((o) => {
      if (!o.isMesh) return;
      const gown = hide.has(o.material) || (o.material === mats.gold && !underHat(o));
      if (gown) {
        saved.push(o);
        o.visible = false;
      }
    });
    const hatScale = ud.hat ? ud.hat.scale.clone() : null;
    if (ud.hat) ud.hat.scale.multiplyScalar(0.5);
    const kit = new THREE.Group();
    kit.name = "v-tennis-wear";
    bit(add(THREE, kit, lathe(THREE, [[0.16, 0], [0.19, 0.1], [0.17, 0.24], [0.12, 0.34]], 40), "#fffdf8", 0, 0.88, 0));
    const collar = bit(add(THREE, kit, new THREE.TorusGeometry(0.1, 0.016, 10, 24), "#ff5fa2", 0, 1.22, 0.06));
    collar.rotation.x = Math.PI / 2.15;
    const skirtGeo = lathe(THREE, [[0.18, 0.02], [0.26, -0.12], [0.38, -0.32], [0.46, -0.5]], 48);
    pleat(skirtGeo, 0.02);
    bit(add(THREE, kit, skirtGeo, "#fffdf8", 0, 1.02, 0));
    princess.add(kit);
    (ud.arms || []).forEach((arm) => {
      bit(add(THREE, arm, sph(THREE, 0.08), "#fffdf8", 0, -0.05, 0)).scale.set(1.1, 0.55, 1);
      const band = bit(add(THREE, arm, new THREE.TorusGeometry(0.048, 0.012, 8, 18), "#ff5fa2", 0, -0.3, 0));
      band.rotation.x = Math.PI / 2;
    });
    const shoes = [];
    princess.traverse((o) => {
      if (o.isMesh && o.material === mats.boot) shoes.push(o);
    });
    shoes.forEach((boot) => {
      const shoe = bit(add(THREE, boot.parent, sph(THREE, 0.09), "#f7f8fb", boot.position.x, boot.position.y + 0.03, boot.position.z + 0.03));
      shoe.scale.set(1.2, 0.55, 1.7);
      const stripe = bit(add(THREE, boot.parent, sph(THREE, 0.045), "#ff5fa2", boot.position.x, boot.position.y + 0.05, boot.position.z + 0.08));
      stripe.scale.set(1.05, 0.28, 0.5);
      const sock = bit(add(THREE, boot.parent, new THREE.CylinderGeometry(0.055, 0.05, 0.16, 16), "#ffffff", boot.position.x, boot.position.y + 0.16, boot.position.z));
      sock.userData.tennisBit = 1;
    });
    const head = ud.head;
    if (head) {
      const band = bit(add(THREE, head, new THREE.TorusGeometry(0.13, 0.018, 8, 22), "#ff5fa2", 0, 0.1, 0.08));
      band.rotation.x = Math.PI / 2.5;
      const brim = bit(add(THREE, head, sph(THREE, 0.06), "#ff5fa2", 0, 0.08, 0.2));
      brim.scale.set(1.35, 0.2, 0.6);
    }
    if (ud.handR) holdRacket(THREE, ud.handR, "#ff5fa2", "#f6f1e8");
    ud._tennisOn = { saved, hat: ud.hat, hatScale, kit };
  }
  function restorePrincess() {
    const princess = window.PrincessExplorer && window.PrincessExplorer.princess;
    const pack = princess && princess.userData && princess.userData._tennisOn;
    if (!pack) return;
    pack.saved.forEach((o) => { o.visible = true; });
    if (pack.hat && pack.hatScale) pack.hat.scale.copy(pack.hatScale);
    if (pack.kit && pack.kit.parent) pack.kit.parent.remove(pack.kit);
    const drop = [];
    princess.traverse((o) => { if (o.userData && o.userData.tennisBit) drop.push(o); });
    drop.forEach((o) => { if (o.parent) o.parent.remove(o); });
    princess.userData._tennisOn = null;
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
      if (!o.isMesh || !o.material || !o.material.color) return;
      const hex = o.material.color.getHexString();
      if (hex === "4f9e6b" || hex === "5fbf7f" || hex === "9be08a") o.visible = false;
      if (!o.geometry || !o.geometry.parameters || hex !== "ffffff") return;
      const p = o.geometry.parameters;
      if (p.height != null && p.height < 0.2) o.visible = false;
      if (p.height != null && p.height > 0.6 && p.height < 1.1 && p.depth != null && p.depth < 0.1) o.visible = false;
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), new THREE.MeshLambertMaterial({ map: paintCourt(THREE) }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.11;
    floor.name = "v-tennis-floor";
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(18, 48), new THREE.MeshLambertMaterial({ color: "#b7d48a" }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.07;
    lawn.name = "v-tennis-lawn";
    arena.add(lawn);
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
      const THREE = shell.THREE;
      wearPrincess(THREE);
      if (state.ball) {
        state.ball.name = "v-tennis-ball";
        state.ball.geometry = new THREE.SphereGeometry(0.18, 28, 20);
        state.ball.material = new THREE.MeshLambertMaterial({ map: ballTex(THREE) });
      }
      if (!state.trail || !state.trail.length) {
        state.trail = [];
        for (let i = 0; i < 5; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1 - i * 0.012, 16, 12), new THREE.MeshLambertMaterial({ color: "#e4ff7a", transparent: true, opacity: 0.45 - i * 0.07, depthWrite: false }));
          puff.position.y = -5;
          state.dyn.add(puff);
          state.trail.push(puff);
        }
      }
      state.hist = [];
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
        if (actor.userData.arm) {
          actor.userData.arm.rotation.x = state.bSwing > 0 ? -Math.sin((1 - state.bSwing / 0.3) * Math.PI) * 1.15 : -0.2;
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
      if (ball) {
        ball.position.set(x, y, z);
        state.hist = state.hist || [];
        state.hist.unshift([x, y, z]);
        if (state.hist.length > 12) state.hist.pop();
        (state.trail || []).forEach((puff, i) => {
          const sample = state.hist[(i + 1) * 2];
          if (sample) puff.position.set(sample[0], sample[1], sample[2]);
          else puff.position.y = -5;
        });
      }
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
      restorePrincess();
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
    game.cam = function (state, shell) {
      const ball = state.ball && state.ball.position;
      const player = shell && shell.P;
      const x = player ? player.x * 0.55 : (ball ? ball.x * 0.3 : 0);
      const z = player ? player.z + 3.4 : 11.5;
      const lookX = ball ? ball.x * 0.45 : 0;
      const lookZ = ball ? ball.z : 0;
      return [x, 3.5, z, lookX, 1.2, lookZ];
    };
    if (window.PESports && !window.PESports._tennisWrap) {
      const close = window.PESports.close;
      window.PESports.close = function () {
        restorePrincess();
        return close.apply(this, arguments);
      };
      window.PESports._tennisWrap = 1;
    }
  }
  window.PETennisRules = { freshMatch, scorePoint, pointText, statusLine, opponentReturns, clip, OPPONENTS };
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
