/* Princess Explorer — Shared Stylized WebGL2 Prop Kit (JOH-49).
 * Complements pe-colonial-props.js (createBatch/mergeBatch) with:
 * - cBox(w, h, d, bevel): analytical 45-degree chamfered box (44 tris, watertight, exact outward normals)
 * - PALETTE: warm, bright storybook vertex-colored low-poly colors
 * - addLiner(...): inward-facing 5-wall #2c2219 recessed backing liner for doorways/niches/troughs
 * - mergeStatic(...): static mesh merger into one vertex-colored flat-shaded MeshLambertMaterial (~+0 draws)
 * Strictly WebGL2 (NO WebGPU). Zero side effects on load; attaches to window.PrincessExplorer.propKit.
 */
(function () {
  "use strict";

  var PE = window.PrincessExplorer || (window.PrincessExplorer = {});

  var MIN_BEVEL = 0.025;

  var PALETTE = Object.freeze({
    wood: 0xb87b47,
    woodLight: 0xd6a168,
    woodDark: 0x7c4d2b,
    stone: 0xd8cfc2,
    stoneLight: 0xeee8dd,
    stoneWarm: 0xcabca8,
    trimCream: 0xfff5e4,
    trimRose: 0xd98fa6,
    iron: 0x3b3f47,
    brass: 0xc89b3c,
    brassBright: 0xf2c95c,
    liner: 0x2c2219,
    water: 0x62cbe8,
    waterDeep: 0x1f3644
  });

  var sharedLambert = null;

  function getTHREE() {
    return (PE && PE.gfx43 && PE.gfx43.THREE) || window.THREE || null;
  }

  function clampBevel(w, h, d, bevel) {
    var b = bevel == null ? MIN_BEVEL : Math.max(0, Number(bevel) || 0);
    if (b === 0) return 0;
    return Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  }

  /* Append a CCW outward-facing quad (a,b,c,d) as 2 non-indexed triangles with exact flat normal. */
  function pushTri(pos, norm, a, b, c) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    // Flip winding if normal points inward relative to origin-centered centroid
    var cx = (a[0] + b[0] + c[0]) / 3;
    var cy = (a[1] + b[1] + c[1]) / 3;
    var cz = (a[2] + b[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) {
      var tmp = b; b = c; c = tmp;
      nx = -nx; ny = -ny; nz = -nz;
    }
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }

  function pushQuad(pos, norm, a, b, c, d) {
    pushTri(pos, norm, a, b, c);
    pushTri(pos, norm, a, c, d);
  }

  /* Analytical 45-degree chamfered box centered at origin:
   * 6 main faces (12 tris) + 12 edge bevels (24 tris) + 8 corner tris (8 tris) = 44 tris total.
   * Watertight closed solid with exact bounding box [-w/2, w/2] x [-h/2, h/2] x [-d/2, d/2].
   */
  function cBox(w, h, d, bevel) {
    var THREE = getTHREE();
    if (!THREE) throw new Error("propKit.cBox: THREE is not available");
    var bw = Math.max(0.001, Number(w) || 0.1);
    var bh = Math.max(0.001, Number(h) || 0.1);
    var bd = Math.max(0.001, Number(d) || 0.1);
    var b = clampBevel(bw, bh, bd, bevel);
    if (b <= 0) {
      var plain = new THREE.BoxGeometry(bw, bh, bd);
      var nonIdx = plain.index ? plain.toNonIndexed() : plain;
      if (nonIdx !== plain) plain.dispose();
      return nonIdx;
    }

    var hx = bw * 0.5, hy = bh * 0.5, hz = bd * 0.5;
    var ix = hx - b, iy = hy - b, iz = hz - b;

    // 24 chamfered vertices (3 per corner octant: X-face, Y-face, Z-face)
    function vX(sx, sy, sz) { return [sx * hx, sy * iy, sz * iz]; }
    function vY(sx, sy, sz) { return [sx * ix, sy * hy, sz * iz]; }
    function vZ(sx, sy, sz) { return [sx * ix, sy * iy, sz * hz]; }

    var pos = [];
    var norm = [];

    // 6 main flat faces
    pushQuad(pos, norm, vX(1, -1, -1), vX(1, 1, -1), vX(1, 1, 1), vX(1, -1, 1));
    pushQuad(pos, norm, vX(-1, -1, 1), vX(-1, 1, 1), vX(-1, 1, -1), vX(-1, -1, -1));
    pushQuad(pos, norm, vY(-1, 1, 1), vY(1, 1, 1), vY(1, 1, -1), vY(-1, 1, -1));
    pushQuad(pos, norm, vY(-1, -1, -1), vY(1, -1, -1), vY(1, -1, 1), vY(-1, -1, 1));
    pushQuad(pos, norm, vZ(-1, -1, 1), vZ(1, -1, 1), vZ(1, 1, 1), vZ(-1, 1, 1));
    pushQuad(pos, norm, vZ(1, -1, -1), vZ(-1, -1, -1), vZ(-1, 1, -1), vZ(1, 1, -1));

    // 4 XY edge bevels (parallel to Z)
    for (var sx = -1; sx <= 1; sx += 2) {
      for (var sy = -1; sy <= 1; sy += 2) {
        pushQuad(pos, norm, vX(sx, sy, -1), vX(sx, sy, 1), vY(sx, sy, 1), vY(sx, sy, -1));
      }
    }
    // 4 XZ edge bevels (parallel to Y)
    for (var sx2 = -1; sx2 <= 1; sx2 += 2) {
      for (var sz = -1; sz <= 1; sz += 2) {
        pushQuad(pos, norm, vX(sx2, -1, sz), vX(sx2, 1, sz), vZ(sx2, 1, sz), vZ(sx2, -1, sz));
      }
    }
    // 4 YZ edge bevels (parallel to X)
    for (var sy2 = -1; sy2 <= 1; sy2 += 2) {
      for (var sz2 = -1; sz2 <= 1; sz2 += 2) {
        pushQuad(pos, norm, vY(-1, sy2, sz2), vY(1, sy2, sz2), vZ(1, sy2, sz2), vZ(-1, sy2, sz2));
      }
    }
    // 8 corner bevel triangles
    for (var cx = -1; cx <= 1; cx += 2) {
      for (var cy = -1; cy <= 1; cy += 2) {
        for (var cz = -1; cz <= 1; cz += 2) {
          pushTri(pos, norm, vX(cx, cy, cz), vY(cx, cy, cz), vZ(cx, cy, cz));
        }
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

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
      q.setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "XYZ"));
    }
    var sc = new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    m4.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, sc);
    var nMat = new THREE.Matrix3().getNormalMatrix(m4);

    var c = new THREE.Color(hex == null ? PALETTE.stone : hex);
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

  function addCBox(batch, w, h, d, bevel, x, y, z, hex, rx, ry, rz) {
    pushGeo(batch, cBox(w, h, d, bevel), hex, x, y, z, rx, ry, rz);
  }

  /* Add a 5-wall #2c2219 recessed backing liner so hollowed openings (doorways, niches,
   * cart troughs, wells) read reliably dark from every 3/4 gameplay angle.
   * openFace: "+z" | "-z" | "+x" | "-x" | "+y" | "-y" (default "+y" for open troughs/wells).
   */
  function addLiner(batch, w, h, d, x, y, z, openFace, wallThick, hex) {
    var THREE = getTHREE();
    var ox = x || 0, oy = y || 0, oz = z || 0;
    var open = openFace || "+y";
    var t = Math.max(0.01, wallThick == null ? 0.025 : wallThick);
    var col = hex == null ? PALETTE.liner : hex;
    var hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    if (open !== "+x") pushGeo(batch, new THREE.BoxGeometry(t, h, d), col, ox + hw - t * 0.5, oy, oz);
    if (open !== "-x") pushGeo(batch, new THREE.BoxGeometry(t, h, d), col, ox - hw + t * 0.5, oy, oz);
    if (open !== "+y") pushGeo(batch, new THREE.BoxGeometry(w, t, d), col, ox, oy + hh - t * 0.5, oz);
    if (open !== "-y") pushGeo(batch, new THREE.BoxGeometry(w, t, d), col, ox, oy - hh + t * 0.5, oz);
    if (open !== "+z") pushGeo(batch, new THREE.BoxGeometry(w, h, t), col, ox, oy, oz + hd - t * 0.5);
    if (open !== "-z") pushGeo(batch, new THREE.BoxGeometry(w, h, t), col, ox, oy, oz - hd + t * 0.5);
  }

  function lambertMaterial(opts) {
    var THREE = getTHREE();
    if (!opts && sharedLambert) return sharedLambert;
    var cfg = {
      vertexColors: true,
      flatShading: true
    };
    if (opts) {
      for (var k in opts) {
        if (Object.prototype.hasOwnProperty.call(opts, k)) cfg[k] = opts[k];
      }
    }
    var m = new THREE.MeshLambertMaterial(cfg);
    if (!opts) {
      m.userData = m.userData || {};
      m.userData.shared = true;
      sharedLambert = m;
    }
    return m;
  }

  function batchToMesh(batch, material, name, opts) {
    var THREE = getTHREE();
    if (!batch || !batch.pos.length) return null;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.norm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(batch.col, 3));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    var m = material || lambertMaterial();
    var mesh = new THREE.Mesh(geo, m);
    if (name) mesh.name = name;
    if (opts && opts.frustumCulled != null) mesh.frustumCulled = opts.frustumCulled;
    if (opts && opts.castShadow != null) mesh.castShadow = opts.castShadow;
    if (opts && opts.receiveShadow != null) mesh.receiveShadow = opts.receiveShadow;
    return mesh;
  }

  /* Merge an array of static THREE.Mesh instances into a single vertex-colored flat-shaded mesh.
   * Preserves each mesh's material.color and local/matrix transforms; skips null/non-geometry items.
   */
  function mergeStatic(meshes, name, opts) {
    var batch = createBatch();
    var list = Array.isArray(meshes) ? meshes : [];
    var disposeSources = !opts || opts.disposeSources !== false;
    var useWorld = !!(opts && opts.useWorldMatrix);
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item || !item.geometry) continue;
      var hex = (item.material && item.material.color && item.material.color.getHex)
        ? item.material.color.getHex()
        : PALETTE.stone;
      var srcGeo = item.geometry.clone();
      if (useWorld) {
        if (item.updateWorldMatrix) item.updateWorldMatrix(true, false);
        if (item.matrixWorld) srcGeo.applyMatrix4(item.matrixWorld);
        pushGeo(batch, srcGeo, hex, 0, 0, 0);
      } else {
        var p = item.position || { x: 0, y: 0, z: 0 };
        var r = item.rotation || { x: 0, y: 0, z: 0 };
        var s = item.scale || { x: 1, y: 1, z: 1 };
        pushGeo(batch, srcGeo, hex, p.x, p.y, p.z, r.x, r.y, r.z, s.x, s.y, s.z);
      }
      if (disposeSources && item.geometry && item.geometry.dispose) {
        item.geometry.dispose();
      }
    }
    return batchToMesh(batch, opts && opts.material, name, opts);
  }

  PE.propKit = {
    MIN_BEVEL: MIN_BEVEL,
    PALETTE: PALETTE,
    cBox: cBox,
    createBatch: createBatch,
    pushGeo: pushGeo,
    mergeBatch: mergeBatch,
    addCBox: addCBox,
    addLiner: addLiner,
    lambertMaterial: lambertMaterial,
    batchToMesh: batchToMesh,
    mergeStatic: mergeStatic
  };
})();
