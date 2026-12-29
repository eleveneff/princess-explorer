/* Princess Explorer JOH-114 — chamfered Pony Stable, rounded pony, and toy Corgi Castle.
 * Static pieces merge through PE.propKit so home draw calls stay flat.
 * The pony stays a named Group (`care-stable-pony`) so the stable ride can move it.
 * Treats stay named `care-treat-0..2` so the corgi treat game can hide them.
 * Does not change coins, saves, or locked v54.js cameras.
 */
(function () {
  "use strict";

  var PE = window.PrincessExplorer || (window.PrincessExplorer = {});

  var COL = {
    barn: 0xd4653a,
    barnDark: 0x8a3d22,
    barnDeep: 0x5c2a18,
    trim: 0xf3ddb8,
    cream: 0xfff4e4,
    roof: 0xc44536,
    roofDark: 0x9a3228,
    hay: 0xe8b84a,
    hayDark: 0xc4922e,
    wood: 0xc98b4a,
    woodDark: 0x7a4a28,
    stone: 0xe7d7c8,
    gold: 0xe6b422,
    glow: 0xfff1b8,
    water: 0x7ed4ee,
    pony: 0xe8b56a,
    ponyLight: 0xfff1d6,
    ponyMane: 0x6b3a22,
    hoof: 0x3a2418,
    eye: 0x1d1410,
    blush: 0xff9aaa,
    castle: 0xf0dcc4,
    castleWarm: 0xe8c8a4,
    corgi: 0xe98e35,
    corgiDeep: 0xc46e22,
    banner: 0xff8a3a,
    door: 0x3a2418,
    iron: 0x4a4038
  };

  function three() {
    return (PE.gfx43 && PE.gfx43.THREE) || window.THREE || null;
  }

  function kit() {
    return PE.propKit || (window.PrincessExplorer && window.PrincessExplorer.propKit) || null;
  }

  function finishMesh(mesh, name) {
    if (!mesh) return null;
    if (name) mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData = mesh.userData || {};
    mesh.userData.joh114 = 1;
    return mesh;
  }

  function bake(batch, name) {
    var K = kit();
    if (!K || !batch || !batch.pos.length) return null;
    var mat = K.lambertMaterial();
    return finishMesh(K.batchToMesh(batch, mat, name), name);
  }

  function addBox(batch, w, h, d, bevel, x, y, z, hex, rx, ry, rz) {
    kit().addCBox(batch, w, h, d, bevel, x, y, z, hex, rx || 0, ry || 0, rz || 0);
  }

  function addGeo(batch, geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
    kit().pushGeo(batch, geo, hex, x, y, z, rx || 0, ry || 0, rz || 0, sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
  }

  function ponyMesh() {
    var THREE = three();
    var pony = new THREE.Group();
    pony.name = "care-stable-pony";
    var batch = kit().createBatch();
    var sph = function (r, ws, hs) { return new THREE.SphereGeometry(r, ws || 10, hs || 8); };
    var cyl = function (rt, rb, h, seg) { return new THREE.CylinderGeometry(rt, rb, h, seg || 10); };

    addGeo(batch, sph(0.3, 12, 10), COL.pony, 0, 1.08, 0, 0, 0, 0, 1.62, 0.92, 0.72);
    addGeo(batch, sph(0.18, 10, 8), COL.ponyLight, 0.04, 0.92, 0.02, 0, 0, 0, 1.3, 0.62, 0.64);
    addGeo(batch, cyl(0.11, 0.15, 0.5, 10), COL.pony, 0.48, 1.28, 0, 0, 0, 0.78);
    addGeo(batch, sph(0.19, 12, 10), COL.pony, 0.7, 1.5, 0, 0, 0, 0, 1.1, 1.0, 0.84);
    addGeo(batch, sph(0.11, 10, 8), COL.ponyLight, 0.88, 1.38, 0, 0, 0, 0, 1.22, 0.82, 0.9);
    addGeo(batch, sph(0.04, 8, 6), COL.eye, 0.8, 1.56, 0.13);
    addGeo(batch, sph(0.04, 8, 6), COL.eye, 0.8, 1.56, -0.13);
    addGeo(batch, sph(0.016, 6, 6), COL.cream, 0.825, 1.575, 0.145);
    addGeo(batch, sph(0.016, 6, 6), COL.cream, 0.825, 1.575, -0.115);
    addGeo(batch, sph(0.03, 8, 6), COL.blush, 0.82, 1.44, 0.15);
    addGeo(batch, sph(0.03, 8, 6), COL.blush, 0.82, 1.44, -0.15);
    addGeo(batch, sph(0.028, 8, 6), COL.hoof, 0.98, 1.36, 0.045);
    addGeo(batch, sph(0.028, 8, 6), COL.hoof, 0.98, 1.36, -0.045);
    addGeo(batch, new THREE.ConeGeometry(0.055, 0.18, 8), COL.pony, 0.62, 1.72, 0.1, 0.1, 0, 0.2);
    addGeo(batch, new THREE.ConeGeometry(0.055, 0.18, 8), COL.pony, 0.62, 1.72, -0.1, -0.1, 0, 0.2);
    addGeo(batch, new THREE.ConeGeometry(0.03, 0.11, 8), COL.blush, 0.61, 1.58, 0.1, 0.1, 0, 0.2);
    addGeo(batch, new THREE.ConeGeometry(0.03, 0.11, 8), COL.blush, 0.61, 1.58, -0.1, -0.1, 0, 0.2);

    addGeo(batch, sph(0.09, 8, 6), COL.ponyMane, 0.38, 1.38, 0, 0, 0, 0, 0.8, 1.2, 0.38);
    addGeo(batch, sph(0.1, 8, 6), COL.ponyMane, 0.2, 1.32, 0, 0, 0, 0, 0.85, 1.25, 0.36);
    addGeo(batch, sph(0.09, 8, 6), COL.ponyMane, 0.02, 1.24, 0, 0, 0, 0, 0.85, 1.15, 0.34);
    addGeo(batch, sph(0.08, 8, 6), COL.ponyMane, 0.52, 1.5, 0, 0, 0, 0, 0.7, 1.0, 0.32);

    addGeo(batch, sph(0.09, 8, 6), COL.ponyMane, -0.54, 0.92, 0, 0, 0, 0.7, 0.65, 1.35, 0.38);
    addGeo(batch, sph(0.08, 8, 6), COL.ponyMane, -0.68, 0.68, 0, 0, 0, 0.35, 0.58, 1.25, 0.34);
    addGeo(batch, sph(0.06, 8, 6), COL.ponyLight, -0.76, 0.48, 0, 0, 0, 0, 0.65, 0.9, 0.36);

    [[-0.26, 0.14], [0.24, 0.14], [-0.26, -0.14], [0.24, -0.14]].forEach(function (p) {
      addGeo(batch, cyl(0.075, 0.09, 0.78, 8), COL.ponyMane, p[0], 0.5, p[1]);
      addGeo(batch, cyl(0.095, 0.1, 0.14, 8), COL.hoof, p[0], 0.08, p[1]);
    });

    var body = bake(batch, "care-stable-pony-mesh");
    if (body) pony.add(body);
    return pony;
  }

  function fillStable(f) {
    var THREE = three();
    var batch = kit().createBatch();

    addBox(batch, 6.7, 0.22, 4.15, 0.04, 0, 0.11, 0, COL.stone);
    addBox(batch, 6.35, 2.35, 3.7, 0.07, 0, 1.38, 0, COL.barn);
    addBox(batch, 6.42, 0.1, 3.78, 0.02, 0, 2.56, 0, COL.barnDark);

    for (var i = -6; i <= 6; i++) {
      addBox(batch, 0.07, 2.15, 0.06, 0.012, i * 0.46, 1.38, 1.88, COL.barnDark);
    }
    addBox(batch, 6.2, 0.1, 0.08, 0.015, 0, 0.72, 1.88, COL.trim);
    addBox(batch, 6.2, 0.1, 0.08, 0.015, 0, 2.05, 1.88, COL.trim);

    addBox(batch, 4.35, 0.34, 5.05, 0.04, -1.42, 3.22, 0, COL.roof, 0, 0, 0.56);
    addBox(batch, 4.35, 0.34, 5.05, 0.04, 1.42, 3.22, 0, COL.roof, 0, 0, -0.56);
    addBox(batch, 0.4, 0.24, 5.2, 0.04, 0, 4.18, 0, COL.roofDark);
    addBox(batch, 1.55, 1.2, 0.14, 0.03, 0, 3.18, 1.95, COL.trim);
    addBox(batch, 1.55, 1.2, 0.14, 0.03, 0, 3.18, -1.95, COL.trim);

    addBox(batch, 1.15, 0.85, 0.12, 0.03, 0, 3.22, 1.86, COL.barnDeep);
    addBox(batch, 1.28, 0.12, 0.16, 0.02, 0, 3.68, 1.9, COL.trim);
    addBox(batch, 0.12, 0.95, 0.16, 0.02, -0.64, 3.22, 1.9, COL.trim);
    addBox(batch, 0.12, 0.95, 0.16, 0.02, 0.64, 3.22, 1.9, COL.trim);
    addBox(batch, 0.7, 0.28, 0.35, 0.04, 0, 3.18, 2.05, COL.hay);

    addBox(batch, 1.55, 1.85, 0.1, 0.025, 0.05, 1.12, 1.9, COL.door);
    addBox(batch, 1.72, 0.12, 0.14, 0.02, 0.05, 2.08, 1.94, COL.trim);
    addBox(batch, 0.12, 1.9, 0.14, 0.02, -0.78, 1.12, 1.94, COL.trim);
    addBox(batch, 0.12, 1.9, 0.14, 0.02, 0.88, 1.12, 1.94, COL.trim);
    addBox(batch, 1.45, 0.1, 0.08, 0.015, 0.05, 1.12, 1.98, COL.wood, 0, 0, 0.72);
    addBox(batch, 1.45, 0.1, 0.08, 0.015, 0.05, 1.12, 1.98, COL.wood, 0, 0, -0.72);
    addBox(batch, 0.85, 1.7, 0.1, 0.025, 1.28, 1.08, 2.28, COL.barnDark, 0, 0.72, 0);
    addBox(batch, 0.7, 0.08, 0.08, 0.015, 1.22, 1.08, 2.42, COL.wood, 0, 0.72, 0.7);

    addBox(batch, 0.95, 0.42, 0.62, 0.06, -2.15, 0.32, 2.55, COL.hay);
    addBox(batch, 0.72, 0.34, 0.5, 0.05, -1.95, 0.68, 2.48, COL.hayDark);
    addBox(batch, 0.85, 0.38, 0.55, 0.05, 2.2, 0.3, 2.58, COL.hay);

    [[-2.85, 3.15], [-1.55, 3.55], [1.7, 3.5], [2.95, 3.05]].forEach(function (p) {
      addBox(batch, 0.14, 0.95, 0.14, 0.025, p[0], 0.48, p[1], COL.woodDark);
      addBox(batch, 0.18, 0.1, 0.18, 0.02, p[0], 0.98, p[1], COL.trim);
    });
    addBox(batch, 1.4, 0.08, 0.08, 0.015, -2.2, 0.78, 3.35, COL.wood);
    addBox(batch, 1.35, 0.08, 0.08, 0.015, 2.32, 0.76, 3.28, COL.wood);
    addBox(batch, 1.4, 0.08, 0.08, 0.015, -2.2, 0.48, 3.35, COL.woodDark);
    addBox(batch, 1.35, 0.08, 0.08, 0.015, 2.32, 0.46, 3.28, COL.woodDark);

    addBox(batch, 1.15, 0.28, 0.48, 0.04, -0.15, 0.22, 3.15, COL.wood);
    addBox(batch, 0.95, 0.08, 0.32, 0.02, -0.15, 0.34, 3.15, COL.water);
    addBox(batch, 1.22, 0.08, 0.54, 0.02, -0.15, 0.38, 3.15, COL.trim);

    addGeo(batch, new THREE.CylinderGeometry(0.05, 0.06, 0.7, 8), COL.gold, -2.55, 1.15, 2.35);
    addGeo(batch, new THREE.SphereGeometry(0.12, 10, 8), COL.glow, -2.55, 1.58, 2.35);

    var barn = bake(batch, "care-stable-mesh");
    if (barn) f.add(barn);

    var pony = ponyMesh();
    pony.position.set(2.05, 0, 3.7);
    pony.rotation.y = 0.15;
    pony.scale.set(1.35, 1.35, 1.35);
    pony.userData.home = { x: 2.05, y: 0, z: 3.7 };
    f.add(pony);
  }

  function fillCorgi(f) {
    var THREE = three();
    var batch = kit().createBatch();

    addBox(batch, 2.55, 0.18, 2.15, 0.04, 0, 0.09, 0, COL.castleWarm);
    addBox(batch, 2.15, 1.35, 1.7, 0.06, 0, 0.84, 0, COL.castle);
    addBox(batch, 2.28, 0.12, 1.82, 0.03, 0, 1.54, 0, COL.corgi);
    addBox(batch, 2.05, 0.55, 1.6, 0.05, 0, 1.86, 0, COL.castleWarm);

    [[-1.22, -0.78], [1.22, -0.78], [-1.22, 0.78], [1.22, 0.78]].forEach(function (p) {
      addGeo(batch, new THREE.CylinderGeometry(0.34, 0.48, 2.35, 10), COL.castle, p[0], 1.26, p[1]);
      addGeo(batch, new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10), COL.trim, p[0], 2.46, p[1]);
      addGeo(batch, new THREE.ConeGeometry(0.56, 1.05, 10), COL.corgi, p[0], 3.02, p[1]);
      addGeo(batch, new THREE.SphereGeometry(0.08, 8, 6), COL.gold, p[0], 3.58, p[1]);
      for (var k = 0; k < 6; k++) {
        var a = (k / 6) * Math.PI * 2;
        addBox(batch, 0.16, 0.22, 0.16, 0.025, p[0] + Math.cos(a) * 0.36, 2.62, p[1] + Math.sin(a) * 0.36, COL.cream);
      }
    });

    addBox(batch, 0.22, 0.28, 0.22, 0.03, -0.7, 2.22, 0.78, COL.cream);
    addBox(batch, 0.22, 0.28, 0.22, 0.03, 0, 2.22, 0.78, COL.cream);
    addBox(batch, 0.22, 0.28, 0.22, 0.03, 0.7, 2.22, 0.78, COL.cream);
    addBox(batch, 0.22, 0.28, 0.22, 0.03, -0.7, 2.22, -0.78, COL.cream);
    addBox(batch, 0.22, 0.28, 0.22, 0.03, 0.7, 2.22, -0.78, COL.cream);

    addBox(batch, 0.82, 1.15, 0.12, 0.03, -0.42, 0.72, 0.9, COL.door);
    addGeo(batch, new THREE.TorusGeometry(0.46, 0.09, 8, 16, Math.PI), COL.corgi, -0.42, 1.28, 0.96, Math.PI / 2, 0, 0);
    addBox(batch, 1.05, 0.12, 0.16, 0.02, -0.42, 1.34, 0.98, COL.cream);
    addBox(batch, 0.2, 0.2, 0.08, 0.02, -0.42, 0.72, 0.98, COL.gold);

    addGeo(batch, new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), COL.woodDark, 1.22, 2.85, 0.78);
    addBox(batch, 0.55, 0.32, 0.05, 0.015, 1.52, 3.22, 0.78, COL.banner);
    addBox(batch, 0.18, 0.32, 0.05, 0.01, 1.86, 3.22, 0.78, COL.cream);

    addGeo(batch, new THREE.CylinderGeometry(0.28, 0.3, 0.12, 10), COL.cream, 0.95, 0.12, 1.55);
    addGeo(batch, new THREE.CylinderGeometry(0.18, 0.18, 0.06, 10), COL.water, 0.95, 0.2, 1.55);

    addGeo(batch, new THREE.CylinderGeometry(0.05, 0.06, 0.7, 8), COL.gold, -1.7, 0.95, 1.6);
    addGeo(batch, new THREE.SphereGeometry(0.12, 10, 8), COL.glow, -1.7, 1.38, 1.6);

    addBox(batch, 0.55, 0.08, 0.7, 0.02, 0, 0.12, 1.35, COL.corgiDeep);

    var castle = bake(batch, "care-corgi-mesh");
    if (castle) f.add(castle);

    [[-1.3, 2.0], [1.4, 2.1], [0.1, 2.4]].forEach(function (p, i) {
      var t = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshLambertMaterial({ color: COL.gold, emissive: 0xc8960a, emissiveIntensity: 0.28 })
      );
      t.name = "care-treat-" + i;
      t.position.set(p[0], 0.18, p[1]);
      t.castShadow = false;
      t.receiveShadow = true;
      f.add(t);
    });
  }

  function meshCount(root) {
    var n = 0;
    if (!root || !root.traverse) return 0;
    root.traverse(function (o) { if (o.isMesh) n += 1; });
    return n;
  }

  PE.careHeroes = {
    ponyMesh: ponyMesh,
    fillStable: fillStable,
    fillCorgi: fillCorgi,
    meshCount: meshCount,
    colors: COL
  };
})();
