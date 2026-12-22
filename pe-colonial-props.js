/* Neutral bright-soft colonial Virginia props, landmarks & ground builder for Princess Explorer.
 * Uses vertex-colored BufferGeometry merging so an entire Williamsburg-style colonial town
 * renders in just a handful of draw calls (~12-20 draws total for all static town geometry!),
 * staying far below the iPad 9th Gen 250-draw / 150k-triangle budget.
 */
(function () {
  "use strict";

  function getTHREE() {
    return (window.PrincessExplorer && window.PrincessExplorer.gfx43 && window.PrincessExplorer.gfx43.THREE) || window.THREE || null;
  }

  function mat(THREE, color, rough, extra) {
    var cfg = { color: color, roughness: rough == null ? 0.8 : rough, metalness: 0.04 };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) cfg[k] = extra[k];
      }
    }
    return new THREE.MeshStandardMaterial(cfg);
  }

  /* Simple vertex-colored geometry accumulator for low draw-call static batches. */
  function createBatch() {
    return { pos: [], norm: [], col: [] };
  }

  function pushGeo(batch, geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
    var THREE = getTHREE();
    var nonIdx = geo.index ? geo.toNonIndexed() : geo;
    var pAttr = nonIdx.getAttribute("position");
    var nAttr = nonIdx.getAttribute("normal");
    if (!nAttr) {
      nonIdx.computeVertexNormals();
      nAttr = nonIdx.getAttribute("normal");
    }

    var m4 = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    if (rx || ry || rz) {
      var euler = new THREE.Euler(rx || 0, ry || 0, rz || 0, "XYZ");
      q.setFromEuler(euler);
    }
    var sc = new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    m4.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, sc);
    var nMat = new THREE.Matrix3().getNormalMatrix(m4);

    var c = new THREE.Color(hex == null ? 0xffffff : hex);
    var v = new THREE.Vector3();
    var vn = new THREE.Vector3();

    for (var i = 0; i < pAttr.count; i++) {
      v.fromBufferAttribute(pAttr, i).applyMatrix4(m4);
      vn.fromBufferAttribute(nAttr, i).applyMatrix3(nMat).normalize();
      batch.pos.push(v.x, v.y, v.z);
      batch.norm.push(vn.x, vn.y, vn.z);
      batch.col.push(c.r, c.g, c.b);
    }
    if (nonIdx !== geo) nonIdx.dispose();
    geo.dispose();
  }

  /* Push a child batch with an outer transform (x, y, z, rotY). */
  function mergeBatch(dst, src, x, y, z, rotY) {
    var c = Math.cos(rotY || 0);
    var s = Math.sin(rotY || 0);
    var ox = x || 0, oy = y || 0, oz = z || 0;
    for (var i = 0; i < src.pos.length; i += 3) {
      var px = src.pos[i], py = src.pos[i + 1], pz = src.pos[i + 2];
      dst.pos.push(px * c + pz * s + ox, py + oy, -px * s + pz * c + oz);
      var nx = src.norm[i], ny = src.norm[i + 1], nz = src.norm[i + 2];
      dst.norm.push(nx * c + nz * s, ny, -nx * s + nz * c);
      dst.col.push(src.col[i], src.col[i + 1], src.col[i + 2]);
    }
  }

  function batchToMesh(batch, material, name) {
    var THREE = getTHREE();
    if (!batch || !batch.pos.length) return null;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.norm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(batch.col, 3));
    geo.computeBoundingSphere();
    var mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    if (name) mesh.name = name;
    return mesh;
  }

  function addBox(b, w, h, d, x, y, z, hex, rx, ry, rz) {
    var THREE = getTHREE();
    pushGeo(b, new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  }
  function addCyl(b, rt, rb, h, seg, x, y, z, hex, rx, ry, rz) {
    var THREE = getTHREE();
    pushGeo(b, new THREE.CylinderGeometry(rt, rb, h, seg || 10), hex, x, y, z, rx, ry, rz);
  }
  function addCone(b, r, h, seg, x, y, z, hex, rx, ry, rz) {
    var THREE = getTHREE();
    pushGeo(b, new THREE.ConeGeometry(r, h, seg || 8), hex, x, y, z, rx, ry, rz);
  }
  function addSphere(b, r, ws, hs, x, y, z, hex, sx, sy, sz) {
    var THREE = getTHREE();
    pushGeo(b, new THREE.SphereGeometry(r, ws || 10, hs || 8), hex, x, y, z, 0, 0, 0, sx, sy, sz);
  }

  function makeSignTexture(text, subtext, bg, fg) {
    var c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    var g = c.getContext("2d");
    g.fillStyle = bg || "#fff7e8";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#8a5b35";
    g.lineWidth = 10;
    g.strokeRect(8, 8, c.width - 16, c.height - 16);
    g.fillStyle = fg || "#273b59";
    g.textAlign = "center";
    g.font = "800 44px 'Trebuchet MS', system-ui, sans-serif";
    g.fillText(text, 256, subtext ? 74 : 96);
    if (subtext) {
      g.fillStyle = "#6d4829";
      g.font = "700 28px 'Trebuchet MS', system-ui, sans-serif";
      g.fillText(subtext, 256, 122);
    }
    var THREE = getTHREE();
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* Single painted Colonial Virginia town ground texture (streets, green, brick curbs, shore). */
  function buildTownGround() {
    var THREE = getTHREE();
    if (!THREE) return null;

    var c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1024;
    var g = c.getContext("2d");

    // World bounds mapped onto 1024x1024: x in [-42, 42], z in [-42, 42]
    function wx(x) { return ((x + 42) / 84) * 1024; }
    function wz(z) { return ((z + 42) / 84) * 1024; }
    function wr(r) { return (r / 84) * 1024; }

    // 1. Warm sunlit Virginia meadow grass
    g.fillStyle = "#84c068";
    g.fillRect(0, 0, 1024, 1024);

    // Subtle meadow tonal variation bands
    for (var i = 0; i < 160; i++) {
      var rx = (i * 197) % 1024;
      var ry = (i * 353) % 1024;
      g.fillStyle = i % 2 === 0 ? "rgba(155, 208, 108, 0.25)" : "rgba(104, 158, 76, 0.16)";
      g.beginPath();
      g.ellipse(rx, ry, 28 + (i % 24), 16 + (i % 14), (i % 7) * 0.4, 0, Math.PI * 2);
      g.fill();
    }

    // 2. Sandy shoreline bank along the eastern harbor edge (x ~ 18.5..24)
    g.fillStyle = "#d9c9a3";
    g.fillRect(wx(18.0), 0, wr(7), 1024);
    g.fillStyle = "#c9b68b";
    g.fillRect(wx(19.0), 0, wr(3), 1024);

    // 3. Packed-earth Main Street running north-south from Home Gate (0, 22) to Hall (0, -18)
    g.fillStyle = "#cbb796";
    g.fillRect(wx(-4.6), wz(-19), wr(9.2), wr(42));
    // Brick curb lines
    g.fillStyle = "#b07458";
    g.fillRect(wx(-4.9), wz(-19), wr(0.45), wr(42));
    g.fillRect(wx(4.45), wz(-19), wr(0.45), wr(42));

    // Cobblestone center strip on Main Street
    g.fillStyle = "#d8cab0";
    for (var sz = -17; sz <= 20; sz += 1.4) {
      for (var sx = -3.6; sx <= 3.6; sx += 1.5) {
        g.beginPath();
        g.roundRect(wx(sx + ((sz * 3) % 2) * 0.25), wz(sz), wr(1.15), wr(0.95), 3);
        g.fill();
      }
    }

    // 4. Cross Street east-west (Old North Church <-> Green <-> Wharf)
    g.fillStyle = "#cbb796";
    g.fillRect(wx(-22), wz(-11.5), wr(40.5), wr(6.0));
    g.fillRect(wx(-18), wz(4.0), wr(36.5), wr(4.8));
    // Brick path curves to Church (-20, -15) & Wharf (17.5, 10)
    g.fillStyle = "#d6c5a8";
    g.beginPath();
    g.moveTo(wx(-14), wz(-10));
    g.lineTo(wx(-22), wz(-10));
    g.lineTo(wx(-22), wz(-13.5));
    g.lineTo(wx(-12), wz(-13.5));
    g.closePath();
    g.fill();

    g.fillStyle = "#cbb796";
    g.fillRect(wx(10.5), wz(6.5), wr(9.0), wr(7.5));

    // 5. Williamsburg Circular Town Green Lawn in center (0, -2.5)
    g.fillStyle = "#d6c8ac"; // outer gravel walkway ring
    g.beginPath();
    g.arc(wx(0), wz(-2.5), wr(10.4), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b57a5e"; // subtle brick trim border
    g.beginPath();
    g.arc(wx(0), wz(-2.5), wr(8.2), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#76b862"; // lush green center lawn
    g.beginPath();
    g.arc(wx(0), wz(-2.5), wr(7.7), 0, Math.PI * 2);
    g.fill();

    // Cross walkway across the green to Martha & Hall
    g.fillStyle = "#e0d2b6";
    g.fillRect(wx(-1.8), wz(-12.5), wr(3.6), wr(20));
    g.fillRect(wx(-9.5), wz(-4.1), wr(19), wr(3.2));

    // 6. Liberty Bell stone court (11.5, -15.5)
    g.fillStyle = "#d9cfbe";
    g.beginPath();
    g.arc(wx(11.5), wz(-14.5), wr(4.8), 0, Math.PI * 2);
    g.fill();

    // Tiny colorful flowerbed speckles around the green
    var flowerCols = ["#f27b9b", "#ffd452", "#9bd0ff", "#fff6e5"];
    for (var f = 0; f < 40; f++) {
      var fa = (f / 40) * Math.PI * 2;
      var fr = 6.9 + (f % 3) * 0.25;
      g.fillStyle = flowerCols[f % flowerCols.length];
      g.beginPath();
      g.arc(wx(Math.cos(fa) * fr), wz(-2.5 + Math.sin(fa) * fr), 3.2, 0, Math.PI * 2);
      g.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    var plane = new THREE.Mesh(
      new THREE.PlaneGeometry(84, 84),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, metalness: 0.0 })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0;
    plane.name = "sunridge-ground";
    return plane;
  }

  /* Add a Williamsburg-style Georgian brick or clapboard house to static batches. */
  function appendHouse(batches, opts) {
    var THREE = getTHREE();
    opts = opts || {};
    var w = opts.w || 5.4;
    var h = opts.h || (opts.georgian ? 4.4 : 3.4);
    var d = opts.d || 4.0;
    var bx = createBatch(), gl = createBatch(), mt = createBatch();

    var wallCol = opts.color || (opts.georgian ? 0xb85e4b : 0xf4e6cb);
    var trimCol = 0xfff8eb;
    var roofCol = opts.roof || (opts.georgian ? 0x455365 : 0x6f5a4a);
    var shutterCol = opts.shutter || 0x3b5369;
    var doorCol = opts.door || 0x3f5e4d;
    var brickCol = 0xa95240;
    var stoneCol = 0xc9c0b0;
    var glassCol = 0x9ac6e4;

    // Foundation stoop
    addBox(bx, w + 0.16, 0.35, d + 0.16, 0, 0.175, 0, stoneCol);
    // Main walls
    addBox(bx, w, h, d, 0, h / 2 + 0.35, 0, wallCol);
    // White cornice + water table band
    addBox(bx, w + 0.24, 0.22, d + 0.24, 0, h + 0.28, 0, trimCol);
    // Corner quoins (simple white trim strips)
    [-w / 2, w / 2].forEach(function (qx) {
      [-d / 2, d / 2].forEach(function (qz) {
        addBox(bx, 0.18, h, 0.18, qx, h / 2 + 0.35, qz, trimCol);
      });
    });

    // Hipped/pitched colonial roof
    var roofH = opts.georgian ? 2.1 : 1.9;
    var roofGeo = new THREE.ConeGeometry(1, roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    pushGeo(bx, roofGeo, roofCol, 0, h + 0.35 + roofH / 2, 0, 0, 0, 0, (w + 0.45) * 0.72, 1, (d + 0.45) * 0.72);

    // End brick chimneys
    var chCount = opts.georgian ? 2 : 1;
    for (var ci = 0; ci < chCount; ci++) {
      var cx = ci === 0 ? -w * 0.42 : w * 0.42;
      if (chCount === 1) cx = w * 0.32;
      addBox(bx, 0.62, roofH + 1.1, 0.62, cx, h + 0.6 + (roofH + 0.3) / 2, -d * 0.12, brickCol);
      addBox(bx, 0.76, 0.16, 0.76, cx, h + 0.6 + roofH + 0.72, -d * 0.12, trimCol);
    }

    // Dormer windows on roof front
    if (opts.georgian) {
      [-w * 0.26, w * 0.26].forEach(function (dx) {
        addBox(bx, 0.85, 0.85, 0.9, dx, h + 1.05, d * 0.28, trimCol);
        addBox(gl, 0.56, 0.56, 0.08, dx, h + 1.05, d * 0.28 + 0.44, glassCol);
        addCone(bx, 0.62, 0.48, 4, dx, h + 1.72, d * 0.28, roofCol, 0, Math.PI / 4, 0);
      });
    }

    // Front central door with white pediment + stone steps
    var fz = d / 2 + 0.04;
    addBox(bx, 1.35, 0.28, 0.75, 0, 0.14, fz + 0.36, stoneCol);
    addBox(bx, 1.16, 2.08, 0.12, 0, 1.38, fz, trimCol);
    addBox(bx, 0.88, 1.88, 0.14, 0, 1.32, fz + 0.03, doorCol);
    addCone(bx, 0.84, 0.42, 3, 0, 2.58, fz + 0.08, trimCol, 0, 0, 0);

    // Symmetrical sash windows + white frames + shutters
    var rows = opts.georgian ? [1.55, 3.35] : [1.85];
    var cols = [-w * 0.32, w * 0.32];
    rows.forEach(function (wy) {
      cols.forEach(function (wx) {
        // White frame
        addBox(bx, 0.98, 1.16, 0.10, wx, wy, fz, trimCol);
        // Glass pane
        addBox(gl, 0.72, 0.92, 0.12, wx, wy, fz + 0.01, glassCol);
        // Mullion cross
        addBox(bx, 0.74, 0.06, 0.14, wx, wy, fz + 0.02, trimCol);
        addBox(bx, 0.06, 0.94, 0.14, wx, wy, fz + 0.02, trimCol);
        // Shutters
        addBox(bx, 0.24, 1.12, 0.08, wx - 0.62, wy, fz + 0.01, shutterCol);
        addBox(bx, 0.24, 1.12, 0.08, wx + 0.62, wy, fz + 0.01, shutterCol);
      });
    });

    // Subtle side windows so angled views never look blank
    [-w / 2 - 0.03, w / 2 + 0.03].forEach(function (sx) {
      addBox(bx, 0.1, 1.0, 0.9, sx, 1.9, 0, trimCol);
      addBox(gl, 0.12, 0.78, 0.68, sx, 1.9, 0, glassCol);
    });

    // Optional white picket fence in front of house
    if (opts.picket) {
      var fy = fz + 1.55;
      addBox(bx, w * 0.38, 0.08, 0.08, -w * 0.3, 0.36, fy, trimCol);
      addBox(bx, w * 0.38, 0.08, 0.08, -w * 0.3, 0.72, fy, trimCol);
      addBox(bx, w * 0.38, 0.08, 0.08, w * 0.3, 0.36, fy, trimCol);
      addBox(bx, w * 0.38, 0.08, 0.08, w * 0.3, 0.72, fy, trimCol);
      for (var px = -w * 0.48; px <= w * 0.48; px += 0.36) {
        if (Math.abs(px) < 0.75) continue;
        addBox(bx, 0.11, 0.88, 0.08, px, 0.44, fy, trimCol);
      }
      // Corner gate posts
      [-0.78, 0.78].forEach(function (gx) {
        addBox(bx, 0.18, 1.08, 0.18, gx, 0.54, fy, trimCol);
      });
    }

    var rot = opts.rot || 0;
    mergeBatch(batches.opaque, bx, opts.x, 0, opts.z, rot);
    mergeBatch(batches.glass, gl, opts.x, 0, opts.z, rot);
    mergeBatch(batches.metal, mt, opts.x, 0, opts.z, rot);
  }

  /* Independence Hall (Georgian Capitol style with clock tower & full visible cupola). */
  function appendIndependenceHall(batches, x, z) {
    var THREE = getTHREE();
    var b = createBatch(), gl = createBatch(), mt = createBatch();
    var brick = 0xb85844, cream = 0xfff6e8, slate = 0x3f5064, shutter = 0x2f4356, stone = 0xcac2b2, gold = 0xf2c24d, glass = 0x9ecae8;

    // Foundation & main brick hall
    addBox(b, 12.6, 0.55, 6.8, 0, 0.275, 0, stone);
    addBox(b, 12.0, 5.4, 6.2, 0, 3.25, 0, brick);
    addBox(b, 12.5, 0.38, 6.6, 0, 6.08, 0, cream);
    // Hipped slate roof
    var roofGeo = new THREE.ConeGeometry(1, 2.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    pushGeo(b, roofGeo, slate, 0, 7.3, 0, 0, 0, 0, 9.2, 1, 5.2);

    // Front portico steps + columns + pediment
    addBox(b, 4.4, 0.5, 1.8, 0, 0.25, 3.85, stone);
    addBox(b, 3.6, 3.2, 0.22, 0, 2.1, 3.15, cream);
    addBox(b, 1.9, 2.5, 0.26, 0, 1.75, 3.18, shutter);
    addCone(b, 2.2, 1.1, 3, 0, 4.25, 3.25, cream, 0, 0, 0);

    // Side wings + balustrades
    [-4.8, 4.8].forEach(function (wx) {
      addBox(b, 0.58, 1.9, 0.58, wx, 7.8, -1.8, brick);
      addBox(b, 0.72, 0.16, 0.72, wx, 8.8, -1.8, cream);
    });

    // Symmetrical sash windows
    [-4.4, -2.8, 2.8, 4.4].forEach(function (wx) {
      [2.05, 4.35].forEach(function (wy) {
        addBox(b, 1.02, 1.32, 0.12, wx, wy, 3.12, cream);
        addBox(gl, 0.74, 1.04, 0.14, wx, wy, 3.13, glass);
        addBox(b, 0.76, 0.06, 0.16, wx, wy, 3.14, cream);
        addBox(b, 0.06, 1.06, 0.16, wx, wy, 3.14, cream);
        addBox(b, 0.22, 1.24, 0.08, wx - 0.62, wy, 3.13, shutter);
        addBox(b, 0.22, 1.24, 0.08, wx + 0.62, wy, 3.13, shutter);
      });
    });

    // Clock tower sized so cupola + weathervane sit cleanly inside frame (top ~13.4m)
    addBox(b, 2.9, 3.4, 2.9, 0, 7.6, -0.2, brick);
    addBox(b, 3.25, 0.28, 3.25, 0, 9.35, -0.2, cream);
    // Visible white clock face
    addCyl(b, 0.68, 0.68, 0.12, 16, 0, 8.15, 1.26, cream, Math.PI / 2, 0, 0);
    addBox(mt, 0.06, 0.42, 0.06, 0, 8.32, 1.34, 0x24262e);
    addBox(mt, 0.30, 0.06, 0.06, 0.12, 8.15, 1.34, 0x24262e);

    // White octagonal cupola + spire + gold weathervane
    addCyl(b, 1.05, 1.18, 1.75, 8, 0, 10.35, -0.2, cream);
    addCyl(gl, 0.78, 0.85, 0.9, 8, 0, 10.35, -0.2, glass);
    addCone(b, 0.95, 2.0, 8, 0, 12.2, -0.2, cream);
    addSphere(mt, 0.20, 8, 8, 0, 13.35, -0.2, gold);

    mergeBatch(batches.opaque, b, x, 0, z, 0);
    mergeBatch(batches.glass, gl, x, 0, z, 0);
    mergeBatch(batches.metal, mt, x, 0, z, 0);
  }

  /* Old North Church with tall arched windows, white door, belfry & twin glowing lanterns. */
  function appendOldNorthChurch(batches, x, z, rotY) {
    var THREE = getTHREE();
    var b = createBatch(), gl = createBatch(), mt = createBatch(), gw = createBatch();
    var brick = 0xb95c48, cream = 0xfff8eb, slate = 0x415165, stone = 0xcac2b2, gold = 0xf2c24d, glass = 0x9ecae8, glow = 0xffe48d;

    // Stone base + brick nave
    addBox(b, 7.2, 0.45, 8.6, 0, 0.225, 0, stone);
    addBox(b, 6.8, 4.6, 8.2, 0, 2.75, 0, brick);
    addBox(b, 7.1, 0.25, 8.5, 0, 5.1, 0, cream);
    // Pitched slate roof
    var roofGeo = new THREE.ConeGeometry(1, 2.3, 4);
    roofGeo.rotateY(Math.PI / 4);
    pushGeo(b, roofGeo, slate, 0, 6.3, 0, 0, 0, 0, 5.2, 1, 6.2);

    // Front (+Z) white arched entrance door & pediment
    var fz = 4.12;
    addBox(b, 2.4, 0.35, 1.2, 0, 0.175, fz + 0.55, stone);
    addBox(b, 1.9, 2.8, 0.18, 0, 1.85, fz, cream);
    addBox(b, 1.4, 2.35, 0.22, 0, 1.65, fz + 0.02, 0x5c3e2b);
    addCone(b, 1.35, 0.65, 3, 0, 3.55, fz + 0.08, cream, 0, 0, 0);

    // Tall arched white-framed windows on FRONT facade (flanking door!)
    [-2.25, 2.25].forEach(function (wx) {
      addBox(b, 0.98, 2.15, 0.14, wx, 2.55, fz, cream);
      addCyl(b, 0.49, 0.49, 0.14, 12, wx, 3.62, fz, cream, Math.PI / 2, 0, 0);
      addBox(gl, 0.72, 1.85, 0.16, wx, 2.52, fz + 0.01, glass);
      addCyl(gl, 0.36, 0.36, 0.16, 12, wx, 3.45, fz + 0.01, glass, Math.PI / 2, 0, 0);
    });

    // Side arched windows so church reads cleanly from any angle
    [-3.42, 3.42].forEach(function (sx) {
      [-2.1, 0.2, 2.3].forEach(function (sz) {
        addBox(b, 0.14, 2.0, 0.92, sx, 2.6, sz, cream);
        addBox(gl, 0.16, 1.72, 0.68, sx, 2.6, sz, glass);
      });
    });

    // Brick tower rising cleanly above front facade
    addBox(b, 2.5, 3.6, 2.5, 0, 6.7, 2.65, brick);
    addBox(b, 2.8, 0.24, 2.8, 0, 8.55, 2.65, cream);
    // White arched window in brick tower
    addBox(b, 0.76, 1.35, 0.14, 0, 6.8, 3.92, cream);
    addBox(gl, 0.52, 1.1, 0.16, 0, 6.8, 3.94, glass);

    // White belfry & twin glowing lanterns ("two if by sea")
    addCyl(b, 0.95, 1.12, 1.95, 8, 0, 9.65, 2.65, cream);
    [-0.45, 0.45].forEach(function (lx) {
      addSphere(gw, 0.25, 10, 8, lx, 9.65, 3.68, glow);
      addBox(mt, 0.08, 0.38, 0.08, lx, 9.95, 3.68, 0x262933);
    });
    // Tapered white steeple spire + golden finial (top ~13.5m)
    addCone(b, 0.88, 2.8, 8, 0, 12.0, 2.65, cream);
    addSphere(mt, 0.17, 8, 8, 0, 13.5, 2.65, gold);

    mergeBatch(batches.opaque, b, x, 0, z, rotY || 0);
    mergeBatch(batches.glass, gl, x, 0, z, rotY || 0);
    mergeBatch(batches.metal, mt, x, 0, z, rotY || 0);
    mergeBatch(batches.glow, gw, x, 0, z, rotY || 0);
  }

  /* Liberty Bell Pavilion with sculpted LatheGeometry bronze bell & crack. */
  function appendLibertyBell(batches, x, z) {
    var b = createBatch(), mt = createBatch();
    var stone = 0xcac2b2, cream = 0xfff7ea, slate = 0x43566c, wood = 0x6f472c, bronze = 0xc49048, crack = 0x241d18;

    addCyl(b, 3.2, 3.45, 0.42, 8, 0, 0.21, 0, stone);
    addCyl(b, 2.85, 2.95, 0.22, 8, 0, 0.50, 0, 0xd8d0c0);
    for (var i = 0; i < 4; i++) {
      var a = i * (Math.PI / 2) + Math.PI / 4;
      addCyl(b, 0.20, 0.24, 3.6, 10, Math.cos(a) * 2.05, 2.35, Math.sin(a) * 2.05, cream);
      addBox(b, 0.52, 0.18, 0.52, Math.cos(a) * 2.05, 4.18, Math.sin(a) * 2.05, cream);
    }
    addCone(b, 3.3, 1.55, 8, 0, 4.98, 0, slate);
    addSphere(mt, 0.18, 8, 8, 0, 5.82, 0, bronze);

    // Timber yoke
    addBox(b, 2.2, 0.34, 0.46, 0, 2.85, 0, wood);
    addBox(b, 0.26, 0.9, 0.32, -0.95, 2.4, 0, wood);
    addBox(b, 0.26, 0.9, 0.32, 0.95, 2.4, 0, wood);

    // Sculpted bronze bell silhouette via LatheGeometry
    var THREE = getTHREE();
    var pts = [
      new THREE.Vector2(0.86, 0.0),
      new THREE.Vector2(0.95, 0.0),
      new THREE.Vector2(0.76, 0.18),
      new THREE.Vector2(0.56, 0.55),
      new THREE.Vector2(0.48, 0.95),
      new THREE.Vector2(0.38, 1.12),
      new THREE.Vector2(0.01, 1.15)
    ];
    pushGeo(mt, new THREE.LatheGeometry(pts, 18), bronze, 0, 1.48, 0);
    // Continuous jagged crack hugging the bell LatheGeometry curvature on +Z
    addBox(b, 0.06, 0.36, 0.08, 0.06, 2.08, 0.58, crack, -0.16, 0, 0.14);
    addBox(b, 0.065, 0.30, 0.08, 0.09, 1.82, 0.70, crack, -0.44, 0, -0.18);
    addBox(b, 0.07, 0.24, 0.08, 0.05, 1.60, 0.86, crack, -0.78, 0, 0.12);

    mergeBatch(batches.opaque, b, x, 0, z, 0);
    mergeBatch(batches.metal, mt, x, 0, z, 0);
  }

  /* Wooden wharf, cargo crane, barrels, crates, rowboat & colonial tea ship with furled sails. */
  function appendHarbor(batches) {
    var b = createBatch(), mt = createBatch();
    var plank = 0x9b724c, darkWood = 0x674429, trim = 0xdcb87e, sail = 0xfff5e2, crate = 0xb88d59, rope = 0xd9bf86, redFlag = 0xc93b3b;

    // Wharf deck at x: 15.8..20.4, z: 3.5..16.5
    addBox(b, 4.8, 0.42, 13.0, 18.1, 0.18, 10.0, plank);
    // Timber edge bumper & pilings
    addBox(b, 0.28, 0.24, 13.0, 20.38, 0.44, 10.0, darkWood);
    for (var pz = 4.2; pz <= 15.8; pz += 2.9) {
      addCyl(b, 0.22, 0.22, 1.6, 8, 20.35, 0.12, pz, darkWood);
      addCyl(b, 0.18, 0.18, 1.1, 8, 16.0, 0.0, pz, darkWood);
    }

    // Wharf cargo crane (south end)
    addCyl(b, 0.18, 0.22, 3.6, 8, 19.3, 2.0, 14.5, darkWood);
    addBox(b, 2.8, 0.22, 0.22, 20.5, 3.65, 14.5, darkWood, 0, 0, 0.28);
    addBox(b, 0.06, 1.6, 0.06, 21.6, 2.9, 14.5, rope);
    addBox(b, 0.72, 0.65, 0.72, 21.6, 2.0, 14.5, crate);

    // Barrels, tea crates, and rope coil on wharf edge
    [[18.9, 6.2], [19.4, 7.0], [18.7, 7.2]].forEach(function (bp) {
      addCyl(b, 0.28, 0.28, 0.78, 10, bp[0], 0.78, bp[1], 0x8a5b35);
      addCyl(mt, 0.295, 0.295, 0.08, 10, bp[0], 0.96, bp[1], 0x3b3d46);
      addCyl(mt, 0.295, 0.295, 0.08, 10, bp[0], 0.60, bp[1], 0x3b3d46);
    });
    addBox(b, 0.85, 0.72, 0.85, 19.2, 0.75, 12.2, crate);
    addBox(b, 0.72, 0.64, 0.72, 18.8, 0.71, 13.0, 0xa87d4b, 0, 0.35, 0);
    addCyl(b, 0.36, 0.38, 0.14, 10, 19.5, 0.45, 9.6, rope);

    // Tea ship moored right beside the wharf at (23.8, 0, 10.0) so it's unmistakable from the ring!
    var sb = createBatch();
    addBox(sb, 3.6, 1.8, 9.4, 0, 0.65, 0, darkWood);
    addCone(sb, 1.95, 2.8, 4, 0, 0.7, 5.9, darkWood, Math.PI / 2, Math.PI / 4, 0);
    addBox(sb, 3.4, 1.1, 2.4, 0, 1.85, -3.2, 0x7c502e); // stern cabin
    addBox(sb, 3.85, 0.24, 9.6, 0, 1.62, 0, trim);
    // Bowsprit
    addCyl(sb, 0.08, 0.14, 3.2, 8, 0, 2.1, 6.2, darkWood, -1.15, 0, 0);
    // Deck tea chests (0 extra draw calls — same ship batch)
    addBox(sb, 0.72, 0.56, 0.62, -0.85, 1.84, 0.45, crate);
    addBox(sb, 0.64, 0.52, 0.58, 0.78, 1.82, 0.15, 0xa87d4b, 0, 0.22, 0);
    addBox(sb, 0.58, 0.48, 0.54, -0.35, 1.80, 1.25, crate, 0, -0.18, 0);
    // Two tall masts + yards + furled cream sails
    [[-1.6, 7.6], [2.1, 6.5]].forEach(function (mp) {
      var mz = mp[0], mh = mp[1];
      addCyl(sb, 0.12, 0.18, mh, 8, 0, 1.5 + mh / 2, mz, darkWood);
      // Lower & upper yards with furled cream sails
      [mh * 0.56, mh * 0.84].forEach(function (yh, yi) {
        var yw = yi === 0 ? 4.4 : 3.2;
        addCyl(sb, 0.06, 0.06, yw, 6, 0, 1.5 + yh, mz + 0.18, darkWood, 0, 0, Math.PI / 2);
        addCyl(sb, 0.24, 0.24, yw * 0.88, 8, 0, 1.48 + yh, mz + 0.24, sail, 0, 0, Math.PI / 2);
      });
    });
    // Hanging cream square sails aligned squarely with lower yards + subtle vertical seam & fold shade + red pennant (0 extra draws)
    var sailShade = 0xe8dcc4;
    var sailSeam = 0xcbbba0;
    [
      { mz: -1.6, mh: 7.6, w: 3.6, h: 1.35 },
      { mz: 2.1, mh: 6.5, w: 3.0, h: 1.15 }
    ].forEach(function (sl) {
      var sy = 1.48 + sl.mh * 0.56 - sl.h * 0.5 - 0.06;
      var sz = sl.mz + 0.18;
      // Main flat cream sail aligned squarely on yard axis
      addBox(sb, sl.w, sl.h, 0.07, 0, sy, sz, sail);
      // Lower hem fold shade band (front & back)
      addBox(sb, sl.w * 0.98, 0.14, 0.09, 0, sy - sl.h * 0.42, sz, sailShade);
      // Three subtle vertical stitched cloth seams (both faces via thin protruding strips)
      [-sl.w * 0.25, 0, sl.w * 0.25].forEach(function (sx) {
        addBox(sb, 0.045, sl.h * 0.94, 0.092, sx, sy, sz, sailSeam);
      });
    });
    // Tapered-look mainmast red pennant (two stacked segments for clean silhouette at 1024x768)
    addBox(sb, 0.06, 0.30, 0.56, 0, 1.5 + 7.6 - 0.12, -1.6 - 0.30, redFlag);
    addBox(sb, 0.05, 0.16, 0.44, 0, 1.5 + 7.6 - 0.12, -1.6 - 0.78, redFlag);
    // Small red British merchant ensign at stern
    addCyl(sb, 0.05, 0.05, 2.2, 6, 0, 3.1, -4.3, darkWood);
    addBox(sb, 0.08, 0.72, 1.25, 0, 3.85, -4.92, redFlag);
    mergeBatch(b, sb, 23.8, -0.05, 9.8, 0.08);

    // Small wooden rowboat bobbing near the wharf
    var rb = createBatch();
    addBox(rb, 1.25, 0.42, 2.7, 0, 0.16, 0, 0x8d5e37);
    addBox(rb, 1.05, 0.08, 0.36, 0, 0.34, 0, trim);
    mergeBatch(b, rb, 22.8, -0.04, 3.8, -0.45);

    // Gentle white harbor gulls hovering overhead
    [
      [23.2, 7.6, 8.2],
      [25.6, 8.5, 11.4],
      [21.4, 7.1, 12.8]
    ].forEach(function (gp) {
      addBox(b, 0.7, 0.08, 0.22, gp[0] - 0.3, gp[1], gp[2], 0xffffff, 0, 0, 0.25);
      addBox(b, 0.7, 0.08, 0.22, gp[0] + 0.3, gp[1], gp[2], 0xffffff, 0, 0, -0.25);
    });

    mergeBatch(batches.opaque, b, 0, 0, 0, 0);
    mergeBatch(batches.metal, mt, 0, 0, 0, 0);
  }

  /* Colonial Virginia street life: well, market stalls, gardens, split-rail fences, forge, carts. */
  function appendStreetLife(batches) {
    var b = createBatch(), gw = createBatch(), mt = createBatch();
    var stone = 0xc9c0b0, wood = 0x7e5433, darkWood = 0x5c3c24, cream = 0xfff6e8, soil = 0x6f4d32, leaf = 0x4f9446;

    // 1. Town Well on the green (-4.6, 6.2)
    var wx = -4.6, wz = 6.2;
    addCyl(b, 1.05, 1.12, 0.95, 12, wx, 0.475, wz, stone);
    addCyl(b, 0.72, 0.72, 0.98, 10, wx, 0.48, wz, 0x3b6e8f); // dark water inside
    addBox(b, 0.16, 1.9, 0.16, wx - 0.92, 1.8, wz, wood);
    addBox(b, 0.16, 1.9, 0.16, wx + 0.92, 1.8, wz, wood);
    addCone(b, 1.55, 0.95, 4, wx, 3.05, wz, 0x6a4e3b, 0, Math.PI / 4, 0);
    addCyl(b, 0.06, 0.06, 1.9, 6, wx, 1.95, wz, darkWood, 0, 0, Math.PI / 2);
    addCyl(b, 0.22, 0.17, 0.34, 8, wx, 1.32, wz, wood); // bucket

    // 2. Three Market Stalls with striped cloth awnings
    [
      { x: -7.0, z: -1.4, rot: 1.45, awning: 0xc95f76 },
      { x: 6.4, z: 6.2, rot: -1.65, awning: 0x3f6f9f },
      { x: -5.4, z: 2.2, rot: 1.3, awning: 0x5c915e }
    ].forEach(function (st) {
      var sb = createBatch();
      addBox(sb, 2.8, 0.95, 1.2, 0, 0.475, 0, wood);
      addBox(sb, 2.95, 0.1, 1.32, 0, 0.98, 0, cream);
      [-1.3, 1.3].forEach(function (px) {
        addBox(sb, 0.12, 2.25, 0.12, px, 1.12, -0.45, darkWood);
        addBox(sb, 0.12, 1.95, 0.12, px, 0.97, 0.5, darkWood);
      });
      addBox(sb, 3.1, 0.12, 1.75, 0, 2.25, 0.05, st.awning, 0.22, 0, 0);
      addBox(sb, 3.12, 0.14, 0.45, 0, 2.22, 0.45, cream, 0.22, 0, 0);
      // Baskets of colorful produce
      addCyl(sb, 0.28, 0.22, 0.28, 8, -0.8, 1.16, 0.1, 0xc99c62);
      addSphere(sb, 0.22, 7, 6, -0.8, 1.32, 0.1, 0xd84c42); // apples
      addCyl(sb, 0.28, 0.22, 0.28, 8, 0.0, 1.16, 0.1, 0xc99c62);
      addSphere(sb, 0.24, 7, 6, 0.0, 1.32, 0.1, 0xe89038); // pumpkins
      addCyl(sb, 0.26, 0.20, 0.26, 8, 0.85, 1.15, 0.1, 0xd2b37c); // grain sack
      mergeBatch(b, sb, st.x, 0, st.z, st.rot);
    });

    // 3. Kitchen Gardens behind split-rail fences
    function addGarden(gx, gz) {
      for (var r = -1; r <= 1; r++) {
        addBox(b, 4.4, 0.16, 0.72, gx, 0.08, gz + r * 1.15, soil);
        for (var cx = -1.6; cx <= 1.6; cx += 0.8) {
          addSphere(b, 0.24, 7, 6, gx + cx, 0.26, gz + r * 1.15, (cx + r) % 2 === 0 ? leaf : 0x6db056, 1, 0.7, 1);
        }
      }
      // Split-rail perimeter fence
      [-2.4, 2.4].forEach(function (fx) {
        addBox(b, 0.14, 0.85, 0.14, gx + fx, 0.425, gz - 1.9, wood);
        addBox(b, 0.14, 0.85, 0.14, gx + fx, 0.425, gz + 1.9, wood);
        addBox(b, 0.08, 0.09, 3.85, gx + fx, 0.35, gz, wood);
        addBox(b, 0.08, 0.09, 3.85, gx + fx, 0.68, gz, wood);
      });
      addBox(b, 4.85, 0.09, 0.08, gx, 0.35, gz - 1.9, wood);
      addBox(b, 4.85, 0.09, 0.08, gx, 0.68, gz - 1.9, wood);
    }
    addGarden(-14.5, 9.2);
    addGarden(10.8, -8.2);

    // 4. Colonial Blacksmith Forge (brick hearth + glowing coals + anvil) near (-11.2, 4.6)
    var fx = -11.2, fz = 4.6;
    addBox(b, 2.0, 1.1, 1.3, fx, 0.55, fz, 0xa85644);
    addBox(b, 0.9, 2.4, 0.85, fx - 0.5, 1.85, fz - 0.2, 0x9b4d3c);
    addBox(gw, 0.65, 0.2, 0.55, fx + 0.3, 1.14, fz + 0.1, 0xff7b29);
    addBox(mt, 0.65, 0.38, 0.32, fx + 1.35, 0.62, fz + 0.35, 0x383c47); // anvil
    addBox(b, 0.58, 0.46, 0.42, fx + 1.35, 0.23, fz + 0.35, darkWood);

    // 5. Wooden Hand-Cart & Woodpile along Main Street
    addBox(b, 1.3, 0.16, 1.8, 6.2, 0.58, 12.2, wood, 0, -0.35, 0);
    addCyl(b, 0.42, 0.42, 0.12, 10, 5.45, 0.42, 12.2, darkWood, 0, -0.35, Math.PI / 2);
    addCyl(b, 0.42, 0.42, 0.12, 10, 6.95, 0.42, 12.2, darkWood, 0, -0.35, Math.PI / 2);
    // Split-rail edge fence along South Road
    [-6.2, 6.2].forEach(function (rx) {
      addBox(b, 0.14, 0.85, 0.14, rx, 0.425, 17.5, wood);
      addBox(b, 0.14, 0.85, 0.14, rx, 0.425, 20.5, wood);
      addBox(b, 0.08, 0.09, 3.1, rx, 0.35, 19.0, wood);
      addBox(b, 0.08, 0.09, 3.1, rx, 0.68, 19.0, wood);
    });

    mergeBatch(batches.opaque, b, 0, 0, 0, 0);
    mergeBatch(batches.glow, gw, 0, 0, 0, 0);
    mergeBatch(batches.metal, mt, 0, 0, 0, 0);
  }

  /* Merged East Gate arch (for Home Meadow & Sunridge Exit Gate) — only 2-3 draws! */
  function buildEastGate(opts) {
    var THREE = getTHREE();
    if (!THREE) return null;
    opts = opts || {};
    var g = new THREE.Group();
    g.name = opts.name || "sunridge-gate";

    var b = createBatch(), mt = createBatch();
    var brick = 0xb85f4b, cream = 0xfff4df, slate = 0x45566c, gold = 0xf2c24d;

    [-2.1, 2.1].forEach(function (sx) {
      addBox(b, 0.95, 3.8, 0.95, sx, 1.9, 0, brick);
      addBox(b, 1.18, 0.3, 1.18, sx, 3.9, 0, cream);
      addSphere(mt, 0.22, 10, 8, sx, 4.25, 0, gold);
    });
    addBox(b, 5.6, 0.55, 0.65, 0, 3.7, 0, cream);
    addBox(b, 6.1, 0.25, 1.1, 0, 4.1, 0, slate);

    var opaqueMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });
    var metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.48 });
    var m1 = batchToMesh(b, opaqueMat, "gate-body");
    var m2 = batchToMesh(mt, metalMat, "gate-gold");
    if (m1) g.add(m1);
    if (m2) g.add(m2);

    var tex = makeSignTexture(opts.title || "Sunridge", opts.sub || "Colonial Town · 40 coins", "#fff8ea", "#263b5a");
    var signMat = new THREE.MeshBasicMaterial({ map: tex });
    var sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 0.14), [
      mat(THREE, cream, 0.78), mat(THREE, cream, 0.78), mat(THREE, cream, 0.78), mat(THREE, cream, 0.78), signMat, signMat
    ]);
    sign.position.set(0, 4.8, 0);
    g.add(sign);

    var ringMat = new THREE.MeshBasicMaterial({ color: opts.unlocked ? 0x67d88d : 0xf4c44e, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.0, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.name = "sunridge-gate-ring";
    g.add(ring);

    return g;
  }

  /* Wooden stop signposts + 4-arm green fingerpost using a single shared CanvasTexture atlas (1 draw!). */
  function buildSignposts(stops) {
    var THREE = getTHREE();
    if (!THREE) return null;
    var g = new THREE.Group();
    g.name = "sunridge-signposts";

    var postBatch = createBatch();
    var c = document.createElement("canvas");
    c.width = 512;
    c.height = 768;
    var ctx = c.getContext("2d");

    // 8 cells (2 cols x 4 rows) for each reading stop sign (y: 0..512)
    var labels = [
      ["🇺🇸", "Colonies & Flag"],
      ["🕯️", "Daily Life"],
      ["🏮", "Old North Church"],
      ["🔔", "Liberty Bell"],
      ["🏛️", "Indep. Hall"],
      ["⭐", "G. Washington"],
      ["❄️", "Valley Forge"],
      ["⛵", "Tea Party Harbor"]
    ];
    for (var i = 0; i < 8; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var ox = col * 256, oy = row * 128;
      ctx.fillStyle = "#fff7e6";
      ctx.fillRect(ox + 6, oy + 6, 244, 116);
      ctx.strokeStyle = "#7a4e2b";
      ctx.lineWidth = 8;
      ctx.strokeRect(ox + 6, oy + 6, 244, 116);
      ctx.fillStyle = "#263b5a";
      ctx.textAlign = "center";
      ctx.font = "800 24px system-ui, sans-serif";
      ctx.fillText(labels[i][0] + " " + labels[i][1], ox + 128, oy + 76);
    }
    var atlas = new THREE.CanvasTexture(c);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.anisotropy = 4;
    var signMat = new THREE.MeshBasicMaterial({ map: atlas, side: THREE.DoubleSide });

    // Dedicated high-resolution 1024x512 atlas for the 4 fingerpost arms (1024x128 per row ≈ 8:1, matching arm geometry!)
    var fpCanvas = document.createElement("canvas");
    fpCanvas.width = 1024;
    fpCanvas.height = 512;
    var fctx = fpCanvas.getContext("2d");
    var fpLabels = [
      "← Church",
      "Harbor →",
      "↑ Hall",
      "↓ Home Gate"
    ];
    for (var f = 0; f < 4; f++) {
      var foy = f * 128;
      fctx.fillStyle = "#1f4f2d";
      fctx.fillRect(4, foy + 4, 1016, 120);
      fctx.strokeStyle = "#fff5e2";
      fctx.lineWidth = 8;
      fctx.strokeRect(4, foy + 4, 1016, 120);
      fctx.fillStyle = "#fffaf0";
      fctx.textAlign = "center";
      fctx.textBaseline = "middle";
      fctx.font = "900 72px system-ui, -apple-system, sans-serif";
      fctx.fillText(fpLabels[f], f === 2 ? 548 : 512, foy + 66);
    }
    var fpAtlas = new THREE.CanvasTexture(fpCanvas);
    fpAtlas.colorSpace = THREE.SRGBColorSpace;
    fpAtlas.minFilter = THREE.LinearFilter;
    fpAtlas.magFilter = THREE.LinearFilter;
    fpAtlas.anisotropy = 8;
    var fpMat = new THREE.MeshBasicMaterial({ map: fpAtlas, side: THREE.DoubleSide });

    // Merge reading-stop sign face quads into 1 UV-mapped mesh
    var fPos = [], fNorm = [], fUv = [];
    stops.forEach(function (st, idx) {
      var sx = st.x + (st.x < 0 ? 1.55 : -1.55);
      var sz = st.z + 1.05;
      addBox(postBatch, 0.14, 1.85, 0.14, sx, 0.925, sz, 0x6f472c);
      var u0 = (idx % 2) * 0.5, u1 = u0 + 0.5;
      var v1 = 1 - Math.floor(idx / 2) * (128 / 768), v0 = v1 - (128 / 768);
      var hw = 0.85, hh = 0.42, cy = 1.65;
      fPos.push(
        sx - hw, cy - hh, sz + 0.08,  sx + hw, cy - hh, sz + 0.08,  sx + hw, cy + hh, sz + 0.08,
        sx - hw, cy - hh, sz + 0.08,  sx + hw, cy + hh, sz + 0.08,  sx - hw, cy + hh, sz + 0.08
      );
      for (var n = 0; n < 6; n++) fNorm.push(0, 0, 1);
      fUv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    });

    // Dedicated fingerpost geometry with non-mirrored front/back UVs
    var fpPos = [], fpNorm = [], fpUv = [];
    function addFpQuadZ(cx, cy, cz, hw, hh, idx, nz) {
      var v1 = 1 - idx * 0.25, v0 = v1 - 0.25;
      if (nz >= 0) {
        fpPos.push(
          cx - hw, cy - hh, cz,  cx + hw, cy - hh, cz,  cx + hw, cy + hh, cz,
          cx - hw, cy - hh, cz,  cx + hw, cy + hh, cz,  cx - hw, cy + hh, cz
        );
      } else {
        fpPos.push(
          cx + hw, cy - hh, cz,  cx - hw, cy - hh, cz,  cx - hw, cy + hh, cz,
          cx + hw, cy - hh, cz,  cx - hw, cy + hh, cz,  cx + hw, cy + hh, cz
        );
      }
      for (var n = 0; n < 6; n++) fpNorm.push(0, 0, nz);
      fpUv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
    }
    function addFpArmAngled(px, py, pz, len, hh, thick, ry, idx) {
      // Board center extends along local +X by len/2, rotated by ry around Y at post (px, py, pz)
      var c = Math.cos(ry), sn = Math.sin(ry);
      var cx = px + c * (len * 0.5), cz = pz - sn * (len * 0.5);
      addBox(postBatch, len, hh * 2, thick, cx, py, cz, 0x1f4f2d, 0, ry, 0);
      var hw = len * 0.5 - 0.015;
      var hz = thick * 0.5 + 0.008;
      var v1 = 1 - idx * 0.25, v0 = v1 - 0.25;
      function pushFace(side) {
        var lx0 = side > 0 ? -hw : hw;
        var lx1 = side > 0 ? hw : -hw;
        var lz = side * hz;
        var x0 = cx + c * lx0 + sn * lz, z0 = cz - sn * lx0 + c * lz;
        var x1 = cx + c * lx1 + sn * lz, z1 = cz - sn * lx1 + c * lz;
        var nx = side * sn, nz = side * c;
        fpPos.push(
          x0, py - hh, z0,  x1, py - hh, z1,  x1, py + hh, z1,
          x0, py - hh, z0,  x1, py + hh, z1,  x0, py + hh, z0
        );
        for (var n = 0; n < 6; n++) fpNorm.push(nx, 0, nz);
        fpUv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
      }
      pushFace(1);
      pushFace(-1);
    }

    // Central fingerpost on the green (2.8, 7.6) pointing Church / Hall / Harbor / Home Gate
    addBox(postBatch, 0.22, 2.9, 0.22, 2.8, 1.45, 7.6, 0x5c3c24);
    addBox(postBatch, 1.95, 0.36, 0.09, 1.82, 2.6, 7.6, 0x1f4f2d); // west: Church
    addFpQuadZ(1.82, 2.6, 7.652, 0.96, 0.175, 0, 1);
    addFpQuadZ(1.82, 2.6, 7.548, 0.96, 0.175, 0, -1);
    addBox(postBatch, 1.95, 0.36, 0.09, 3.78, 2.18, 7.6, 0x1f4f2d); // east: Harbor
    addFpQuadZ(3.78, 2.18, 7.652, 0.96, 0.175, 1, 1);
    addFpQuadZ(3.78, 2.18, 7.548, 0.96, 0.175, 1, -1);
    // Angle Hall (north-west ~22 deg off -X) and Home Gate (south-east ~20 deg off +X) so all 4 labels face broadly toward the spawn path
    addFpArmAngled(2.8, 1.76, 7.6, 1.95, 0.175, 0.09, 2.75, 2); // north-west angled (readable from spawn): Hall
    addFpArmAngled(2.8, 1.44, 7.6, 1.85, 0.175, 0.09, -0.35, 3); // south-east angled (readable from spawn & west view): Home Gate

    var postsMesh = batchToMesh(postBatch, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), "sunridge-posts");
    if (postsMesh) g.add(postsMesh);

    var signGeo = new THREE.BufferGeometry();
    signGeo.setAttribute("position", new THREE.Float32BufferAttribute(fPos, 3));
    signGeo.setAttribute("normal", new THREE.Float32BufferAttribute(fNorm, 3));
    signGeo.setAttribute("uv", new THREE.Float32BufferAttribute(fUv, 2));
    signGeo.computeBoundingSphere();
    var signsMesh = new THREE.Mesh(signGeo, signMat);
    signsMesh.name = "sunridge-sign-faces";
    g.add(signsMesh);

    var fpGeo = new THREE.BufferGeometry();
    fpGeo.setAttribute("position", new THREE.Float32BufferAttribute(fpPos, 3));
    fpGeo.setAttribute("normal", new THREE.Float32BufferAttribute(fpNorm, 3));
    fpGeo.setAttribute("uv", new THREE.Float32BufferAttribute(fpUv, 2));
    fpGeo.computeBoundingSphere();
    var fpMesh = new THREE.Mesh(fpGeo, fpMat);
    fpMesh.name = "sunridge-fingerpost-faces";
    g.add(fpMesh);

    return g;
  }

  /* Gentle instanced colonial town trees (only 2 draw calls total!). */
  function buildTrees(positions) {
    var THREE = getTHREE();
    if (!THREE || !positions || !positions.length) return null;
    var g = new THREE.Group();
    g.name = "colonial-trees";
    var trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 7);
    var crownGeo = new THREE.SphereGeometry(1.6, 9, 8);
    var trunks = new THREE.InstancedMesh(trunkGeo, mat(THREE, 0x70482b, 0.9), positions.length);
    var crowns = new THREE.InstancedMesh(crownGeo, mat(THREE, 0x6da659, 0.85), positions.length);
    var dummy = new THREE.Object3D();
    var c = new THREE.Color();
    var greens = [0x6da659, 0x82b863, 0x5c944f, 0x99bd60];

    for (var i = 0; i < positions.length; i++) {
      var p = positions[i];
      var sc = p.scale || 1;
      dummy.position.set(p.x, 1.1 * sc, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 3.05 * sc, p.z);
      dummy.scale.set(sc * 1.1, sc * 0.95, sc * 1.1);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      c.setHex(greens[i % greens.length]);
      crowns.setColorAt(i, c);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    g.add(trunks, crowns);
    return g;
  }

  /* Build the entire static Colonial Virginia town in ONE merged draw-call batch (~6 draws total!). */
  function buildColonialTown(stops) {
    var THREE = getTHREE();
    if (!THREE) return null;
    var g = new THREE.Group();
    g.name = "colonial-town-static";

    // 1. Textured ground & streets (1 draw)
    var ground = buildTownGround();
    if (ground) g.add(ground);

    // 2. Sparkling blue harbor water (1 draw)
    var harbor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 76),
      new THREE.MeshStandardMaterial({ color: 0x3f9fd1, roughness: 0.2, metalness: 0.16 })
    );
    harbor.rotation.x = -Math.PI / 2;
    harbor.position.set(42.8, 0.02, 8);
    harbor.frustumCulled = false;
    harbor.name = "sunridge-harbor-water";
    g.add(harbor);

    // 3. Merge all buildings, landmarks, harbor, ship, fences, market, well, gardens & forge
    var batches = {
      opaque: createBatch(),
      glass: createBatch(),
      metal: createBatch(),
      glow: createBatch()
    };

    appendIndependenceHall(batches, 0, -19.5);
    appendLibertyBell(batches, 11.5, -15.5);
    appendOldNorthChurch(batches, -20.0, -15.0, 0.24);
    appendHarbor(batches);
    appendStreetLife(batches);

    // Williamsburg-style houses (Georgian brick + clapboard mix) framing the green & streets
    [
      { x: -11.5, z: 12.2, rot: 1.55, georgian: false, color: 0xf4e4c4, roof: 0x6c5848, shutter: 0x3b5369, picket: true },
      { x: -14.2, z: 2.2, rot: 1.55, georgian: true, color: 0xb75b49, roof: 0x425062, shutter: 0x2d4354, picket: true },
      { x: -14.2, z: -7.5, rot: 1.48, georgian: false, color: 0xf5e8bc, roof: 0x4b5868, shutter: 0x456352 },
      { x: 10.6, z: 13.8, rot: -1.62, georgian: true, color: 0xc26e5e, roof: 0x465466, shutter: 0x2d4354, picket: true },
      { x: 14.5, z: -4.2, rot: -1.55, georgian: false, color: 0xc9dbe8, roof: 0x564c4a, shutter: 0x33475b },
      { x: -10.8, z: -19.5, rot: 0.16, georgian: false, color: 0xd6e2c4, roof: 0x4a5568, shutter: 0x4c5f48 }
    ].forEach(function (h) { appendHouse(batches, h); });

    var opaqueMesh = batchToMesh(batches.opaque, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 }), "town-opaque");
    var glassMesh = batchToMesh(batches.glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.16, emissive: 0x3b5b78, emissiveIntensity: 0.18 }), "town-glass");
    var metalMesh = batchToMesh(batches.metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.56 }), "town-metal");
    var glowMesh = batchToMesh(batches.glow, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffc84a, emissiveIntensity: 0.95, roughness: 0.2 }), "town-glow");

    if (opaqueMesh) g.add(opaqueMesh);
    if (glassMesh) g.add(glassMesh);
    if (metalMesh) g.add(metalMesh);
    if (glowMesh) g.add(glowMesh);

    // 4. Signposts & fingerpost (2 draws)
    var signs = buildSignposts(stops || []);
    if (signs) g.add(signs);

    return g;
  }

  window.PEColonialProps = {
    createBatch: createBatch,
    addBox: addBox,
    addCyl: addCyl,
    addCone: addCone,
    addSphere: addSphere,
    batchToMesh: batchToMesh,
    makeSignTexture: makeSignTexture,
    buildEastGate: buildEastGate,
    buildColonialTown: buildColonialTown,
    buildTrees: buildTrees
  };
})();
