/* Neutral colonial character builder for Princess Explorer.
 * Named characters (Princess Martha Washington, George Washington) use the
 * rounded Princess style with colonial clothing merged by material (2 draws each!).
 * Background townspeople replace peg figures with genuine colonial-dressed women
 * and men (gowns, aprons, mob caps, coats, waistcoats, tricorns, faces & arms)
 * rendered via vertex-colored BufferGeometry + InstancedMesh (2 draws total!).
 */
(function () {
  "use strict";

  function getTHREE() {
    return (window.PrincessExplorer && window.PrincessExplorer.gfx43 && window.PrincessExplorer.gfx43.THREE) || window.THREE || null;
  }

  function buildWomanBatch(opts) {
    var P = window.PEColonialProps;
    if (!P) return null;
    opts = opts || {};
    var b = P.createBatch();
    var skin = opts.skin || 0xf7d8c4;
    var gown = opts.gown || 0xd46a88;
    var cream = opts.cream || 0xfff7ea;
    var hair = opts.hair || 0xe7dfd3;
    var eye = 0x262133;
    var cheek = 0xf2a7b8;

    // Bell skirt + apron panel
    P.addCyl(b, 0.30, 0.66, 0.92, 14, 0, 0.46, 0, gown);
    P.addBox(b, 0.48, 0.78, 0.24, 0, 0.44, 0.34, cream);
    // Bodice + ruffled fichu shawl
    P.addCyl(b, 0.24, 0.30, 0.46, 12, 0, 1.08, 0, gown);
    P.addSphere(b, 0.30, 10, 7, 0, 1.24, 0.02, cream, 1.06, 0.52, 0.88);
    // Arms & hands
    [-0.31, 0.31].forEach(function (sx) {
      P.addCyl(b, 0.068, 0.08, 0.38, 8, sx, 1.07, 0.04, gown, -0.25, 0, sx > 0 ? -0.32 : 0.32);
      P.addSphere(b, 0.062, 7, 7, sx * 1.18, 0.89, 0.14, skin);
    });
    // Rounded Princess head, hair curls & ruffled white mob cap
    P.addSphere(b, 0.27, 14, 12, 0, 1.56, 0, skin);
    P.addSphere(b, 0.28, 12, 9, 0, 1.60, -0.05, hair, 1.02, 0.88, 0.96);
    P.addSphere(b, 0.31, 12, 9, 0, 1.78, -0.02, cream, 1.08, 0.60, 1.02);
    // Eyes, rosy cheeks & soft smile
    [-0.09, 0.09].forEach(function (sx) {
      P.addSphere(b, 0.032, 7, 7, sx, 1.58, 0.24, eye);
      P.addSphere(b, 0.036, 6, 5, sx * 1.48, 1.51, 0.22, cheek, 1.2, 0.65, 0.45);
    });
    P.addBox(b, 0.08, 0.02, 0.03, 0, 1.46, 0.25, 0xb8586a);
    return b;
  }

  function buildManBatch(opts) {
    var P = window.PEColonialProps;
    if (!P) return null;
    opts = opts || {};
    var b = P.createBatch();
    var skin = opts.skin || 0xf3cfb6;
    var coat = opts.coat || 0x26436e;
    var vest = opts.vest || 0xf0dfbe;
    var boot = 0x3b2a22;
    var hat = 0x252836;
    var hair = opts.hair || 0xe9e4dc;
    var eye = 0x262133;

    // Legs & boots
    [-0.12, 0.12].forEach(function (sx) {
      P.addCyl(b, 0.085, 0.075, 0.56, 8, sx, 0.40, 0, vest);
      P.addCyl(b, 0.08, 0.085, 0.24, 8, sx, 0.12, 0.02, boot);
    });
    // Tail coat + waistcoat (+ optional apron for blacksmith/craftsman)
    P.addCyl(b, 0.27, 0.36, 0.66, 12, 0, 0.96, 0, coat);
    P.addBox(b, 0.26, 0.52, 0.22, 0, 1.00, 0.14, vest);
    if (opts.apron) {
      P.addBox(b, 0.38, 0.68, 0.10, 0, 0.72, 0.28, opts.apron);
    }
    // Arms & hands
    [-0.31, 0.31].forEach(function (sx) {
      P.addCyl(b, 0.072, 0.082, 0.44, 8, sx, 1.04, 0.03, coat, 0, 0, sx > 0 ? -0.22 : 0.22);
      P.addSphere(b, 0.06, 7, 7, sx * 1.12, 0.80, 0.06, skin);
    });
    // Rounded head & hair
    P.addSphere(b, 0.26, 12, 10, 0, 1.54, 0, skin);
    P.addSphere(b, 0.27, 10, 8, 0, 1.58, -0.05, hair, 1.0, 0.85, 0.95);
    // Tricorn hat
    P.addCyl(b, 0.18, 0.22, 0.18, 10, 0, 1.77, 0, hat);
    P.addCyl(b, 0.38, 0.38, 0.045, 3, 0, 1.72, 0.02, hat, 0, Math.PI / 6, 0);
    // Eyes
    [-0.085, 0.085].forEach(function (sx) {
      P.addSphere(b, 0.03, 7, 7, sx, 1.56, 0.23, eye);
    });
    return b;
  }

  /* Princess-rounded colonial woman (e.g., Princess Martha Washington) — 2 draws max! */
  function buildColonialWoman(opts) {
    var THREE = getTHREE();
    var P = window.PEColonialProps;
    if (!THREE || !P) return null;
    opts = opts || {};
    var g = new THREE.Group();
    g.name = opts.name || "colonial-woman";

    var b = buildWomanBatch(opts);
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.04 });
    var body = P.batchToMesh(b, mat, g.name + "-body");
    if (body) g.add(body);

    if (opts.tiara) {
      var goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.32, metalness: 0.55 });
      var mt = P.createBatch();
      P.addCyl(mt, 0.21, 0.21, 0.05, 14, 0, 1.94, 0.05, 0xf4c44e);
      P.addCone(mt, 0.055, 0.14, 4, 0, 2.02, 0.22, 0xf4c44e);
      var tiara = P.batchToMesh(mt, goldMat, g.name + "-tiara");
      if (tiara) g.add(tiara);
    }
    return g;
  }

  /* Princess-rounded colonial gentleman (e.g., George Washington) — 2 draws max! */
  function buildColonialMan(opts) {
    var THREE = getTHREE();
    var P = window.PEColonialProps;
    if (!THREE || !P) return null;
    opts = opts || {};
    var g = new THREE.Group();
    g.name = opts.name || "colonial-man";

    var b = buildManBatch(opts);
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.04 });
    var body = P.batchToMesh(b, mat, g.name + "-body");
    if (body) g.add(body);

    if (opts.officer) {
      var goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.35, metalness: 0.5 });
      var mt = P.createBatch();
      [-0.29, 0.29].forEach(function (sx) {
        P.addSphere(mt, 0.085, 8, 6, sx, 1.24, 0.02, 0xf4c44e, 1.2, 0.55, 0.9);
      });
      var ep = P.batchToMesh(mt, goldMat, g.name + "-epaulettes");
      if (ep) g.add(ep);
    }
    return g;
  }

  /* Genuine colonial-dressed townsfolk via InstancedMesh (only 2 draw calls total!). */
  function buildTownCrowd(entries) {
    var THREE = getTHREE();
    var P = window.PEColonialProps;
    if (!THREE || !P || !entries || !entries.length) return null;
    var g = new THREE.Group();
    g.name = "colonial-crowd";

    var women = entries.filter(function (e) { return e.role === "woman"; });
    var men = entries.filter(function (e) { return e.role !== "woman"; });
    var dummy = new THREE.Object3D();
    var tint = new THREE.Color();

    function makeGeo(batch) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.norm, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(batch.col, 3));
      geo.computeBoundingSphere();
      return geo;
    }

    function addGroup(list, batchOpts, matRough) {
      if (!list.length) return;
      var geo = makeGeo(batchOpts.woman ? buildWomanBatch(batchOpts) : buildManBatch(batchOpts));
      var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: matRough, metalness: 0.02 });
      var inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.frustumCulled = false;
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        dummy.position.set(p.x, p.y || 0, p.z);
        dummy.rotation.set(0, p.rot || 0, 0);
        var sc = p.scale || (batchOpts.woman ? 0.94 : 0.96);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      g.add(inst);
    }
    var wEven = women.filter(function (_, idx) { return idx % 2 === 0; });
    var wOdd = women.filter(function (_, idx) { return idx % 2 === 1; });
    addGroup(wEven, { woman: true, gown: 0x4f7ba8, cream: 0xfff8eb }, 0.72);
    addGroup(wOdd, { woman: true, gown: 0xc97088, cream: 0xfff8eb }, 0.72);

    var mEven = men.filter(function (_, idx) { return idx % 2 === 0; });
    var mOdd = men.filter(function (_, idx) { return idx % 2 === 1; });
    addGroup(mEven, { woman: false, coat: 0x385848, vest: 0xf0dfbe, apron: 0x6b4b32 }, 0.75);
    addGroup(mOdd, { woman: false, coat: 0x6d5040, vest: 0xf0dfbe }, 0.75);

    return g;
  }

  window.PEColonialChars = {
    buildColonialWoman: buildColonialWoman,
    buildColonialMan: buildColonialMan,
    buildTownCrowd: buildTownCrowd
  };
})();
