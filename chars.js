/* Shared character kit. Games pass a look; they do not build faces or clothes themselves. */
(function () {
  function kit(THREE) {
    function lambert(THREE, color) {
      return new THREE.MeshLambertMaterial({ color: color, side: THREE.DoubleSide });
    }
    function add(THREE, parent, geo, color, x, y, z) {
      const mesh = new THREE.Mesh(geo, lambert(THREE, color));
      mesh.userData.kit = "chars";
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
      stringMap.userData = stringMap.userData || {};
      stringMap.userData.shared = true;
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
    function makeFoil(THREE) {
      const g = new THREE.Group();
      g.name = "chars-foil";
      bit(add(THREE, g, new THREE.CylinderGeometry(0.014, 0.018, 0.16, 12), "#f4efe6", 0, 0.08, 0));
      const bell = bit(add(THREE, g, sph(THREE, 0.055), "#f7f8fb", 0, 0.18, 0));
      bell.scale.set(1.15, 0.32, 1.15);
      bit(add(THREE, g, new THREE.CylinderGeometry(0.004, 0.004, 0.86, 8), "#e4e9f2", 0, 0.64, 0));
      const tip = bit(add(THREE, g, sph(THREE, 0.012), "#fff3c4", 0, 1.08, 0));
      tip.userData.part = "foil-tip";
      g.traverse((o) => { o.userData.outfitBit = 1; o.userData.kit = "chars"; });
      return g;
    }
    function holdFoil(THREE, parent) {
      const foil = makeFoil(THREE);
      foil.rotation.x = Math.PI / 2;
      foil.position.set(-0.34, 0.82, 0.05);
      parent.add(foil);
      return foil;
    }
    function addMask(THREE, head) {
      const mask = new THREE.Group();
      mask.name = "chars-mask";
      mask.position.set(0, 0.0, 0.0);
      mask.userData.outfitBit = 1;
      mask.userData.kit = "chars";
      head.add(mask);
      const bib = bit(add(THREE, mask, sph(THREE, 0.18), "#f4f7fb", 0, -0.01, 0.02));
      bib.scale.set(1.35, 1.25, 1.15);
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      g.fillStyle = "#f4f7fb";
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = "rgba(90,110,140,0.45)";
      g.lineWidth = 2;
      for (let i = 8; i < 128; i += 10) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, 128);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i);
        g.lineTo(128, i);
        g.stroke();
      }
      g.fillStyle = "#3d6faf";
      g.beginPath();
      g.ellipse(46, 58, 10, 12, 0, 0, 7);
      g.ellipse(82, 58, 10, 12, 0, 0, 7);
      g.fill();
      g.strokeStyle = "#e07a96";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(64, 78, 14, 0.2, Math.PI - 0.2);
      g.stroke();
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), new THREE.MeshLambertMaterial({ map: tex }));
      mesh.position.set(0, -0.01, 0.03);
      mesh.scale.set(1.3, 1.2, 1.1);
      mesh.renderOrder = 2;
      mesh.userData.outfitBit = 1;
      mesh.userData.kit = "chars";
      mask.add(mesh);
      return mask;
    }
    function holdRacket(THREE, hand, frameColor, gripColor) {
      const rk = makeRacket(THREE, frameColor, gripColor);
      rk.traverse((o) => { o.userData.outfitBit = 1; });
      rk.userData.outfitBit = 1;
      rk.rotation.z = -0.35;
      hand.add(rk);
      return rk;
    }
    function smileAt(THREE, parent, x, y, z, color) {
      const mesh = add(THREE, parent, new THREE.TorusGeometry(0.045, 0.008, 8, 18, Math.PI), color || "#c45a78", x, y, z);
      mesh.rotation.z = Math.PI;
      return mesh;
    }
    let ballCache = null;
    function ballTex(THREE) {
      if (ballCache) return ballCache;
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
      ballCache = tex;
      return tex;
    }
    function bit(mesh) {
      mesh.userData.outfitBit = 1;
      mesh.userData.kit = "chars";
      return mesh;
    }
    function legsOf(THREE, g, skin, sock, shoe, stripe) {
      g.userData.legGroups = [];
      [-1, 1].forEach((s) => {
        const leg = new THREE.Group();
        leg.position.set(s * 0.09, 0, 0);
        g.add(leg);
        bit(add(THREE, leg, new THREE.CylinderGeometry(0.055, 0.048, 0.5, 18), skin, 0, 0.4, 0));
        bit(add(THREE, leg, new THREE.CylinderGeometry(0.05, 0.046, 0.16, 16), sock, 0, 0.16, 0.02));
        const shoeM = bit(add(THREE, leg, sph(THREE, 0.07), shoe, 0, 0.07, 0.05));
        shoeM.scale.set(1.05, 0.5, 1.55);
        const mark = bit(add(THREE, leg, sph(THREE, 0.035), stripe, 0, 0.08, 0.12));
        mark.scale.set(1.1, 0.35, 0.6);
        g.userData.legGroups.push(leg);
      });
    }
    function armsOf(THREE, g, skin, sleeve, band, frame, pose) {
      const right = new THREE.Group();
      right.position.set(-0.22, 0.98 + ((pose && pose.lift) || 0), 0);
      right.rotation.x = (pose && pose.rx) || -0.9;
      right.rotation.z = (pose && pose.rz) || 0;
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
      g.userData.armL = left;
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
    function cuteEyes(THREE, head, y, z, spread) {
      [-1, 1].forEach((s) => {
      const white = bit(add(THREE, head, sph(THREE, 0.052), "#fffdf8", s * spread, y, z));
      white.userData.part = "eye";
      white.scale.set(1, 1.18, 0.62);
        bit(add(THREE, head, sph(THREE, 0.028), "#3d6faf", s * spread, y - 0.004, z + 0.028));
        bit(add(THREE, head, sph(THREE, 0.014), "#241c28", s * spread, y - 0.006, z + 0.04));
        bit(add(THREE, head, sph(THREE, 0.009), "#ffffff", s * spread + 0.014, y + 0.016, z + 0.048));
        const cheek = bit(add(THREE, head, sph(THREE, 0.038), "#ffb0c4", s * (spread + 0.045), y - 0.055, z - 0.01));
      cheek.userData.part = "blush";
        cheek.scale.set(1.15, 0.62, 0.4);
      });
    }
    function softSmile(THREE, head, y, z) {
      const smile = bit(add(THREE, head, new THREE.TorusGeometry(0.058, 0.006, 8, 22, Math.PI * 0.9), "#d46a86", 0, y, z));
    smile.userData.part = "smile";
    smile.rotation.z = Math.PI;
    smile.rotation.x = 0.15;
      return smile;
    }
    function makeBunny(THREE, look) {
      const g = new THREE.Group();
      g.name = "opp-pip";
      legsOf(THREE, g, look.fur, "#ffffff", "#f7f8fb", look.dress);
      bit(add(THREE, g, lathe(THREE, [[0.14, 0], [0.17, 0.12], [0.15, 0.24], [0.12, 0.3]], 40), look.dress, 0, 0.74, 0));
      const dressSkirt = lathe(THREE, [[0.16, 0.02], [0.24, -0.1], [0.34, -0.24], [0.36, -0.3]], 48);
      pleat(dressSkirt, 0.018);
      bit(add(THREE, g, dressSkirt, look.dress, 0, 0.8, 0));
      const neck = bit(add(THREE, g, new THREE.TorusGeometry(0.07, 0.012, 8, 20), "#fffdf8", 0, 1.05, 0.04));
      neck.rotation.x = Math.PI / 2.2;
      armsOf(THREE, g, look.fur, look.dress, "#ffffff", look.dress, { rx: -1.25, rz: 0.15, lift: 0.04 });
      if (g.userData.legGroups[0]) g.userData.legGroups[0].position.y += 0.16;
      const head = new THREE.Group();
      head.position.set(0, 1.3, 0.02);
      g.add(head);
      g.userData.head = head;
      bit(add(THREE, head, sph(THREE, 0.2), look.fur, 0, 0, 0));
      const muzzle = bit(add(THREE, head, sph(THREE, 0.07), "#fffaf6", 0, -0.04, 0.14));
    muzzle.userData.part = "muzzle";
      muzzle.scale.set(1.15, 0.75, 1.05);
      const nose = bit(add(THREE, head, sph(THREE, 0.022), "#f3a0b8", 0, -0.02, 0.2));
    nose.userData.part = "nose";
      [-1, 1].forEach((s) => {
        [0.08, 0, -0.08].forEach((dy, i) => {
          const whisker = bit(add(THREE, head, new THREE.CylinderGeometry(0.004, 0.004, 0.11, 8), "#f7e7ea", s * 0.1, -0.03 + dy, 0.18));
          whisker.rotation.z = s * (0.3 - i * 0.3);
          whisker.rotation.y = s * 0.6;
        });
        const ear = bit(add(THREE, head, sph(THREE, 0.055), look.fur, s * 0.07, 0.38, -0.02));
        ear.scale.set(0.42, 3.1, 0.26);
        const inner = bit(add(THREE, head, sph(THREE, 0.032), look.inner, s * 0.07, 0.38, 0.012));
        inner.scale.set(0.2, 2.2, 0.1);
      });
      cuteEyes(THREE, head, 0.02, 0.16, 0.055);
      softSmile(THREE, head, -0.07, 0.16);
      const band = bit(add(THREE, head, new THREE.TorusGeometry(0.16, 0.016, 8, 24), look.band, 0, 0.1, 0));
      band.rotation.x = Math.PI / 2.15;
      g.userData.shot = { cam: [0.35, 1.35, 1.7], look: [0, 1.15, 0.05] };
      return g;
    }
    function makeFox(THREE, look) {
      const g = new THREE.Group();
      g.name = "opp-fern";
      legsOf(THREE, g, look.fur, "#fff6ea", "#f7f8fb", look.band);
      bit(add(THREE, g, lathe(THREE, [[0.15, 0], [0.18, 0.12], [0.16, 0.26], [0.12, 0.34]], 40), "#fffdf8", 0, 0.7, 0));
      const collar = bit(add(THREE, g, new THREE.TorusGeometry(0.09, 0.014, 8, 22), look.dress, 0, 1.04, 0.04));
      collar.rotation.x = Math.PI / 2.15;
      bit(add(THREE, g, lathe(THREE, [[0.15, 0.02], [0.2, -0.02], [0.18, -0.1]], 32), look.dress, 0, 0.7, 0));
      armsOf(THREE, g, look.fur, "#fffdf8", look.trim, look.band, { rx: -0.75, rz: -0.35, lift: -0.02 });
      const head = new THREE.Group();
      head.position.set(0, 1.28, 0.03);
      g.add(head);
      g.userData.head = head;
      bit(add(THREE, head, sph(THREE, 0.19), look.fur, 0, 0, 0));
      const face = new THREE.Group();
      face.position.set(0, 0, 0.04);
      head.add(face);
      const muzzle = bit(add(THREE, face, sph(THREE, 0.075), look.inner, 0, -0.03, 0.1));
      muzzle.userData.part = "muzzle";
      muzzle.scale.set(1.05, 0.72, 0.9);
      [-1, 1].forEach((s) => {
        const patch = bit(add(THREE, face, sph(THREE, 0.04), "#fffaf4", s * 0.055, -0.02, 0.12));
        patch.scale.set(0.85, 0.65, 0.45);
      });
      const nose = bit(add(THREE, face, sph(THREE, 0.02), "#3a2a32", 0, -0.015, 0.16));
      nose.userData.part = "nose";
      cuteEyes(THREE, face, 0.02, 0.14, 0.05);
      softSmile(THREE, face, -0.06, 0.13);
      [-1, 1].forEach((s) => {
        const ear = bit(add(THREE, head, new THREE.ConeGeometry(0.055, 0.2, 18), look.fur, s * 0.08, 0.2, -0.02));
        bit(add(THREE, head, new THREE.ConeGeometry(0.028, 0.11, 14), "#fffaf4", s * 0.08, 0.18, 0));
      });
      const visor = bit(add(THREE, head, new THREE.TorusGeometry(0.15, 0.016, 12, 28), look.band, 0, 0.08, 0.02));
      visor.rotation.x = Math.PI / 2.4;
      const brim = bit(add(THREE, head, sph(THREE, 0.055), look.band, 0, 0.05, 0.16));
      brim.scale.set(1.45, 0.18, 0.55);
      const tail = new THREE.Group();
      tail.position.set(0.04, 0.58, -0.12);
      tail.rotation.x = 0.65;
      tail.rotation.z = -0.7;
      g.add(tail);
      const tailGeo = lathe(THREE, [[0.03, 0], [0.1, 0.1], [0.16, 0.24], [0.13, 0.38], [0.07, 0.5]], 28);
      bit(add(THREE, tail, tailGeo, look.fur, 0, 0, 0));
      const tip = bit(add(THREE, tail, sph(THREE, 0.07), "#fffaf4", 0, 0.52, 0));
      tip.scale.set(1, 0.85, 0.9);
      tip.userData.part = "tail";
      g.userData.shot = { cam: [0.72, 1.15, 1.85], look: [0, 1.12, 0.02] };
      return g;
    }
    function makeFriend(THREE, look) {
      const g = new THREE.Group();
      g.name = "opp-lila";
      const skin = "#ffd2b8";
      const hair = "#8a4b2a";
      legsOf(THREE, g, skin, "#ffffff", "#f7f8fb", look.band);
      bit(add(THREE, g, lathe(THREE, [[0.13, 0.08], [0.16, 0.2], [0.14, 0.32], [0.1, 0.38]], 36), look.dress, 0, 0.7, 0));
      [-1, 1].forEach((s) => {
        const strap = bit(add(THREE, g, new THREE.CylinderGeometry(0.015, 0.015, 0.16, 10), look.dress, s * 0.08, 1.12, 0.02));
        strap.rotation.z = s * -0.5;
      });
      const skirtGeo = lathe(THREE, [[0.15, 0.02], [0.22, -0.08], [0.32, -0.2], [0.34, -0.26]], 48);
      pleat(skirtGeo, 0.02);
      bit(add(THREE, g, skirtGeo, "#fff7fb", 0, 0.78, 0));
      armsOf(THREE, g, skin, skin, look.band, look.band, { rx: -0.35, rz: 0.55, lift: 0.06 });
      const head = new THREE.Group();
      head.position.set(0, 1.32, 0);
      g.add(head);
      g.userData.head = head;
      bit(add(THREE, head, sph(THREE, 0.18), skin, 0, 0, 0));
      const cap = bit(add(THREE, head, sph(THREE, 0.195), hair, 0, 0.05, -0.02));
      cap.scale.set(1.05, 0.92, 1.02);
      const bangs = bit(add(THREE, head, sph(THREE, 0.11), hair, 0, 0.08, 0.1));
      bangs.scale.set(1.55, 0.38, 0.42);
      [-1, 1].forEach((s) => {
        const lock = bit(add(THREE, head, sph(THREE, 0.06), hair, s * 0.14, -0.02, 0.02));
        lock.scale.set(0.7, 1.3, 0.7);
      });
      const pony = new THREE.Group();
      pony.position.set(0.02, 0.02, -0.14);
      head.add(pony);
      bit(add(THREE, pony, sph(THREE, 0.055), hair, 0, 0, 0));
      const fall = bit(add(THREE, pony, new THREE.CylinderGeometry(0.04, 0.025, 0.32, 14), hair, 0.04, -0.18, -0.02));
      fall.rotation.x = 0.35;
      fall.rotation.z = -0.2;
      bit(add(THREE, pony, sph(THREE, 0.04), hair, 0.08, -0.34, -0.06));
      cuteEyes(THREE, head, 0.0, 0.15, 0.048);
      const nose = bit(add(THREE, head, sph(THREE, 0.014), "#e7a090", 0, -0.045, 0.17));
    nose.userData.part = "nose";
      softSmile(THREE, head, -0.085, 0.15);
      const band = bit(add(THREE, head, new THREE.TorusGeometry(0.155, 0.016, 8, 24), look.band, 0, 0.11, 0.02));
      band.rotation.x = Math.PI / 2.2;
      g.rotation.z = -0.05;
      g.userData.shot = { cam: [-1.25, 1.05, 1.85], look: [0, 1.1, 0] };
      return g;
    }
    function sculptHair(THREE, head, hex) {
      if (!head || head.getObjectByName("chars-hair")) return null;
      const color = hex || "#f4c95a";
      const g = new THREE.Group();
      g.name = "chars-hair";
      g.userData.outfitBit = 1;
      g.userData.kit = "chars";
      head.add(g);
      const bun = bit(add(THREE, g, sph(THREE, 0.08), color, 0, 0.04, -0.26));
      bun.scale.set(1.1, 0.9, 0.85);
      const pony = bit(add(THREE, g, new THREE.CylinderGeometry(0.034, 0.02, 0.26, 16), color, 0, -0.14, -0.24));
      pony.rotation.x = 0.12;
      bit(add(THREE, g, sph(THREE, 0.028), color, 0, -0.28, -0.25));
      [[-0.045, 0.02, -0.2, 0.5, 1.35, 0.42], [0.045, 0.0, -0.2, 0.5, 1.3, 0.42], [0, -0.06, -0.22, 0.45, 1.15, 0.4]].forEach((strand) => {
        const lock = bit(add(THREE, g, sph(THREE, 0.05), color, strand[0], strand[1], strand[2]));
        lock.scale.set(strand[3], strand[4], strand[5]);
      });
      const shine = new THREE.Mesh(sph(THREE, 0.04), new THREE.MeshPhongMaterial({ color: "#fff6d2", emissive: "#ffe9a8", emissiveIntensity: 0.35, shininess: 80, specular: "#ffffff" }));
      shine.scale.set(0.45, 1.2, 0.28);
      shine.position.set(0.03, 0.08, -0.2);
      shine.rotation.z = -0.2;
      shine.userData.outfitBit = 1;
      shine.userData.kit = "chars";
      g.add(shine);
      return g;
    }
    function dressHair(THREE, princess) {
      const ud = princess.userData;
      const head = ud && ud.head;
      if (!head) return [];
      const hex = ud.mats && ud.mats.hair && ud.mats.hair.color ? "#" + ud.mats.hair.color.getHexString() : "#f4c95a";
      sculptHair(THREE, head, hex);
      const tamed = [];
      const hair = ud.hairG;
      if (hair) {
        hair.children.forEach((o) => {
          if (!o.isMesh || Math.abs(o.position.x) < 0.12) return;
          tamed.push([o, o.scale.x, o.scale.y, o.scale.z]);
          o.scale.x *= 0.75;
          o.scale.y *= 0.42;
        });
      }
      return tamed;
    }
    function wearPrincess(THREE, look) {
      const princess = window.PrincessExplorer && window.PrincessExplorer.princess;
      const ud = princess && princess.userData;
      if (!princess || !ud || !ud.mats || ud._outfitOn) return;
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
      const sport = (look && look.sport) || "tennis";
      const kit = new THREE.Group();
      kit.name = sport === "tennis" ? "v-tennis-wear" : "v-sport-wear";
      kit.userData.kit = "chars";
      if (sport === "fencing") {
        bit(add(THREE, kit, lathe(THREE, [[0.17, 0], [0.2, 0.18], [0.17, 0.36], [0.14, 0.5]], 36), "#f7f8fb", 0, 0.58, 0));
        const knickers = bit(add(THREE, kit, lathe(THREE, [[0.16, 0.08], [0.18, -0.02], [0.15, -0.16]], 32), "#f7f8fb", 0, 0.7, 0));
        knickers.userData.part = "jacket";
      } else if (sport === "gi") {
        dressGi(THREE, kit, (look && look.gi) || "#3d7dff", (look && look.belt) || "#fff4c8", ud.arms, ud.legs);
      } else {
        bit(add(THREE, kit, lathe(THREE, [[0.16, 0], [0.19, 0.1], [0.17, 0.24], [0.12, 0.34]], 40), "#fffdf8", 0, 0.88, 0));
        const collar = bit(add(THREE, kit, new THREE.TorusGeometry(0.072, 0.014, 10, 22), "#ff5fa2", 0, 1.2, 0.05));
        collar.rotation.x = Math.PI / 2.05;
        const skirtGeo = lathe(THREE, [[0.17, 0.02], [0.24, -0.06], [0.32, -0.14], [0.34, -0.2]], 48);
        pleat(skirtGeo, 0.025);
        bit(add(THREE, kit, skirtGeo, "#fffdf8", 0, 0.98, 0));
      }
      princess.add(kit);
      const sleeve = "#fffdf8";
      const cuff = sport === "tennis" ? "#ff5fa2" : (sport === "gi" ? ((look && look.belt) || "#fff4c8") : "#e7ebf2");
      if (sport !== "gi") {
        (ud.arms || []).forEach((arm) => {
          bit(add(THREE, arm, sph(THREE, 0.08), sleeve, 0, -0.05, 0)).scale.set(1.1, 0.55, 1);
          const band = bit(add(THREE, arm, new THREE.TorusGeometry(0.048, 0.012, 8, 18), cuff, 0, -0.3, 0));
          band.rotation.x = Math.PI / 2;
        });
      }
      const shoes = [];
      princess.traverse((o) => {
        if (o.isMesh && o.material === mats.boot) shoes.push(o);
      });
      shoes.forEach((boot) => {
      const shoe = bit(add(THREE, boot.parent, sph(THREE, 0.09), "#f7f8fb", boot.position.x, boot.position.y + 0.03, boot.position.z + 0.02));
      shoe.scale.set(1.2, 0.55, 1.7);
      const sock = bit(add(THREE, boot.parent, new THREE.CylinderGeometry(0.055, 0.05, 0.16, 16), "#ffffff", boot.position.x, boot.position.y + 0.16, boot.position.z));
        sock.userData.outfitBit = 1;
      });
      const head = ud.head;
      if (head && sport === "fencing") addMask(THREE, head);
      else if (head && sport === "gi") {
        const band = bit(add(THREE, head, new THREE.TorusGeometry(0.13, 0.016, 8, 20), (look && look.belt) || "#fff4c8", 0, 0.08, 0.04));
        band.rotation.x = Math.PI / 2.2;
      } else if (head) {
        const band = bit(add(THREE, head, new THREE.TorusGeometry(0.13, 0.018, 8, 22), "#ff5fa2", 0, 0.1, 0.08));
        band.rotation.x = Math.PI / 2.5;
        const brim = bit(add(THREE, head, sph(THREE, 0.06), "#ff5fa2", 0, 0.08, 0.2));
        brim.scale.set(1.35, 0.2, 0.6);
      }
      if (ud.handR) {
      ud.handR.children.slice().forEach((c) => { if (!c.userData.outfitBit) c.visible = false; });
      if (sport === "fencing") holdFoil(THREE, princess);
      else if (sport !== "gi") holdRacket(THREE, ud.handR, (look && look.frame) || "#ff5fa2", "#f6f1e8");
    }
    princess.traverse((o) => {
      if (!o.isMesh || (o.userData && o.userData.outfitBit)) return;
      const p = o.geometry && o.geometry.parameters;
      const hex = o.material && o.material.color && o.material.color.getHexString();
      if (p && p.radius > 0.15 && p.tube && (hex === "ff4fa0" || hex === "ff5fa2")) o.visible = false;
    });
      const braidWas = ud.braid ? ud.braid.visible : false;
      if (ud.braid) ud.braid.visible = false;
      const hairTame = dressHair(THREE, princess);
      ud._outfitOn = { saved, hat: ud.hat, hatScale, kit, braid: ud.braid, braidWas, hairTame };
    }
    function disposeTree(root, seenGeo, seenMat, seenTex) {
      if (!root) return;
      root.traverse((o) => {
        if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && !seenGeo.has(o.geometry) && o.geometry.dispose) {
          seenGeo.add(o.geometry);
          o.geometry.dispose();
        }
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        mats.forEach((m) => {
          if (!m || seenMat.has(m)) return;
          seenMat.add(m);
          ["map", "alphaMap", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap"].forEach((k) => {
            const t = m[k];
            if (t && t.isCanvasTexture && !(t.userData && t.userData.shared) && !seenTex.has(t) && t.dispose) {
              seenTex.add(t);
              t.dispose();
            }
          });
          if (m.dispose) m.dispose();
        });
      });
    }
    function restorePrincess() {
      const princess = window.PrincessExplorer && window.PrincessExplorer.princess;
      if (princess && princess.scale) princess.scale.set(1, 1, 1);
      const pack = princess && princess.userData && princess.userData._outfitOn;
      if (!pack) return;
      const seenGeo = new Set();
      const seenMat = new Set();
      const seenTex = new Set();
      pack.saved.forEach((o) => { o.visible = true; });
      if (pack.hat && pack.hatScale) pack.hat.scale.copy(pack.hatScale);
      if (pack.kit) {
        if (pack.kit.parent) pack.kit.parent.remove(pack.kit);
        disposeTree(pack.kit, seenGeo, seenMat, seenTex);
      }
      if (pack.braid) pack.braid.visible = pack.braidWas !== false;
      (pack.hairTame || []).forEach((row) => { row[0].scale.set(row[1], row[2], row[3]); });
      const drop = [];
      princess.traverse((o) => { if (o.userData && o.userData.outfitBit) drop.push(o); });
      drop.forEach((o) => {
        if (o.parent) o.parent.remove(o);
        disposeTree(o, seenGeo, seenMat, seenTex);
      });
      princess.userData._outfitOn = null;
    }

    function meshCount(group) {
      let n = 0;
      if (group) group.traverse((o) => { if (o.isMesh) n += 1; });
      return n;
    }
    function parts(group) {
      const found = [];
      if (group) group.traverse((o) => { if (o.userData && o.userData.part) found.push(o.userData.part); });
      return found;
    }
    function dressGi(THREE, root, cloth, beltColor, arms, legs) {
      const g = new THREE.Group();
      g.name = "chars-gi";
      root.add(g);
      bit(add(THREE, g, lathe(THREE, [[0.18, 0], [0.2, 0.14], [0.19, 0.32], [0.16, 0.48]], 32), cloth, 0, 0.62, 0));
      const lapA = bit(add(THREE, g, new THREE.BoxGeometry(0.11, 0.4, 0.03), "#fffdf8", -0.02, 0.96, 0.15));
      lapA.rotation.z = 0.62;
      const lapB = bit(add(THREE, g, new THREE.BoxGeometry(0.11, 0.4, 0.03), cloth, 0.03, 0.96, 0.17));
      lapB.rotation.z = -0.62;
      (arms || []).forEach((arm) => {
        bit(add(THREE, arm, new THREE.CylinderGeometry(0.07, 0.05, 0.46, 12), cloth, 0, -0.22, 0.02));
      });
      const legsHere = legs && legs.length ? legs : null;
      if (legsHere) {
        legsHere.forEach((leg) => {
          const low = leg.position.y > 0.4;
          bit(add(THREE, leg, new THREE.CylinderGeometry(low ? 0.09 : 0.08, 0.055, low ? 0.95 : 0.58, 12), cloth, 0, low ? -0.2 : 0.36, 0.02));
        });
      } else {
        [-1, 1].forEach((s) => {
          bit(add(THREE, g, new THREE.CylinderGeometry(0.078, 0.055, 0.52, 12), cloth, s * 0.09, 0.32, 0.02));
        });
      }
      const sash = bit(add(THREE, g, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18), beltColor, 0, 0.7, 0));
      sash.userData.part = "belt";
      bit(add(THREE, g, new THREE.BoxGeometry(0.1, 0.08, 0.06), beltColor, 0, 0.7, 0.16));
      bit(add(THREE, g, new THREE.BoxGeometry(0.045, 0.24, 0.02), beltColor, -0.03, 0.54, 0.16));
      bit(add(THREE, g, new THREE.BoxGeometry(0.045, 0.2, 0.02), beltColor, 0.04, 0.52, 0.17));
      return g;
    }
    function applySport(THREE, mesh, look) {
      if (!look || !look.sport) return;
      if (mesh.userData.rk) mesh.userData.rk.visible = false;
      const g = new THREE.Group();
      g.name = "chars-sport";
      mesh.add(g);
      const dressHex = (look.dress || "").replace("#", "").toLowerCase();
      mesh.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const hex = o.material && o.material.color && o.material.color.getHexString();
        const thin = o.geometry.parameters && o.geometry.parameters.radiusTop != null && o.geometry.parameters.radiusTop < 0.03;
        if (hex === dressHex || o.geometry.type === "LatheGeometry" || hex === "fff7fb" || thin) o.visible = false;
      });
      if (look.sport === "fencing") {
        bit(add(THREE, g, lathe(THREE, [[0.15, 0], [0.18, 0.14], [0.16, 0.28], [0.14, 0.38]], 32), "#f7f8fb", 0, 0.7, 0));
        bit(add(THREE, g, lathe(THREE, [[0.16, 0.06], [0.17, -0.04], [0.14, -0.16]], 28), "#f7f8fb", 0, 0.78, 0));
        if (mesh.userData.head) addMask(THREE, mesh.userData.head);
        holdFoil(THREE, mesh);
      } else if (look.sport === "gi") {
        dressGi(THREE, g, look.gi || "#ff4d88", look.belt || "#fffdf8", [mesh.userData.arm, mesh.userData.armL].filter(Boolean), mesh.userData.legGroups);
      }
    }
    function fillCorgi(g) {
      while (g.children.length) g.remove(g.children[0]);
      const fur = "#e98e35";
      const cream = "#fff8ef";
      const pink = "#ff8fa8";
      const dark = "#1d1410";
      // Earlier od() corgi, about 18% larger, still spheres so he stays round and N64-simple.
      const k = 1.18;
      function ball(parent, rx, ry, rz, color, x, y, z) {
        const base = Math.max(rx, ry, rz);
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(base * k, 12, 10), new THREE.MeshLambertMaterial({ color }));
        mesh.scale.set(rx / base, ry / base, rz / base);
        mesh.position.set(x * k, y * k, z * k);
        parent.add(mesh);
        return mesh;
      }
      const body = new THREE.Group();
      body.position.set(0, 0.3 * k, 0);
      g.add(body);
      ball(body, 0.2, 0.175, 0.34, fur, 0, 0, 0);
      ball(body, 0.15, 0.12, 0.3, cream, 0, -0.07, 0.03);
      ball(body, 0.16, 0.18, 0.15, cream, 0, 0.03, 0.22);
      ball(body, 0.18, 0.16, 0.13, fur, 0, 0.02, -0.28);
      ball(body, 0.12, 0.1, 0.08, cream, 0, 0.02, -0.34);
      const legs = [];
      [[-0.12, 0.16], [0.12, 0.16], [-0.12, -0.16], [0.12, -0.16]].forEach((p) => {
        legs.push(ball(g, 0.07, 0.055, 0.075, fur, p[0], 0.11, p[1]));
        ball(g, 0.055, 0.04, 0.07, cream, p[0], 0.045, p[1]);
      });
      const tail = ball(g, 0.07, 0.065, 0.09, fur, 0, 0.36, -0.32);
      ball(g, 0.045, 0.045, 0.05, cream, 0, 0.38, -0.4);
      const head = new THREE.Group();
      head.position.set(0, 0.56 * k, 0.3 * k);
      head.scale.setScalar(1.12);
      g.add(head);
      ball(head, 0.15, 0.145, 0.145, fur, 0, 0, 0);
      [-1, 1].forEach((s) => ball(head, 0.075, 0.08, 0.08, cream, s * 0.07, -0.04, 0.06));
      const muzzle = ball(head, 0.08, 0.065, 0.11, cream, 0, -0.04, 0.12);
      muzzle.userData.part = "muzzle";
      ball(head, 0.028, 0.022, 0.026, dark, 0, -0.02, 0.21);
      [-1, 1].forEach((s) => {
        ball(head, 0.055, 0.16, 0.04, fur, s * 0.09, 0.12, -0.02);
        ball(head, 0.03, 0.1, 0.02, pink, s * 0.09, 0.11, 0.005);
        ball(head, 0.018, 0.02, 0.016, dark, s * 0.055, 0.03, 0.12);
      });
      let tick = 0;
      g.userData.animate = function (dt, moving) {
        tick += Math.min(dt || 0.016, 0.05);
        const bob = Math.sin(tick * 12) * (moving ? 0.035 : 0);
        const stand = 0.11 * k;
        legs.forEach((leg, i) => { leg.position.y = stand + (i % 2 ? bob : -bob); });
        const breath = Math.sin(tick * 1.7) * (moving ? 0.012 : 0.028);
        body.scale.y = 1 + breath;
        head.rotation.z = Math.sin(tick * 1.4) * (moving ? 0.03 : 0.06);
        tail.rotation.z = Math.sin(tick * (moving ? 8 : 2.4)) * (moving ? 0.35 : 0.22);
      };
      g.userData.head = head;
      g.userData.fxCorgi = 1;
      return g;
    }
    function makeCorgi() {
      const g = new THREE.Group();
      g.name = "sir-biscuit";
      return fillCorgi(g);
    }
    function character(look) {
      const kind = (look && (look.species || look.kind)) || "friend";
      const mesh = kind === "corgi" ? makeCorgi() : kind === "bunny" ? makeBunny(THREE, look) : kind === "fox" ? makeFox(THREE, look) : makeFriend(THREE, look);
      if (look && look.id) mesh.name = "opp-" + look.id;
      mesh.userData.look = look;
      applySport(THREE, mesh, look);
      mesh.traverse((o) => { o.userData.kit = "chars"; });
      return mesh;
    }
    return {
      character: character,
      friend: function (look) { return character(Object.assign({ kind: "friend" }, look)); },
      bunny: function (look) { return character(Object.assign({ kind: "bunny" }, look)); },
      fox: function (look) { return character(Object.assign({ kind: "fox" }, look)); },
      corgi: function () { return makeCorgi(); },
      fillCorgi: fillCorgi,
      wearPrincess: function (look) { return wearPrincess(THREE, look); },
      sculptHair: function (head, hex) { return sculptHair(THREE, head, hex); },
      restorePrincess: restorePrincess,
      racket: function (hand, frame, grip) { return holdRacket(THREE, hand, frame, grip); },
      foil: function (hand) { return holdFoil(THREE, hand); },
      meshCount: meshCount,
      parts: parts
    };
  }
  function attach() {
    const PE = window.PrincessExplorer;
    const THREE = PE && ((PE.gfx43 && PE.gfx43.THREE) || (PE.gfx && PE.gfx.THREE));
    if (!PE || !THREE) return;
    if (!PE.chars) PE.chars = kit(THREE);
    ["v34-biscuit", "v35-biscuit", "v54-biscuit"].forEach((name) => {
      const dog = PE.scene && PE.scene.getObjectByName(name);
      if (!dog || dog.userData.fxCorgi || !PE.chars.fillCorgi) return;
      const yaw = dog.rotation.y;
      const pos = dog.position.clone();
      const scale = dog.scale.clone();
      PE.chars.fillCorgi(dog);
      dog.position.copy(pos);
      dog.rotation.y = yaw;
      dog.scale.copy(scale);
      dog.name = name;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
  else attach();
  window.addEventListener("load", attach);
})();
