/* Princess Explorer — Shared Stylized WebGL2 Prop Kit (JOH-49, hardened in JOH-67).
 * Complements pe-colonial-props.js (createBatch/mergeBatch) with:
 * - cBox(w, h, d, bevel, opts): analytical 45-degree chamfered box (44 tris, watertight, exact outward normals)
 *   - Default bevel scales with thickness: Math.min(MIN_BEVEL, 0.15 * minDim)
 *   - Rejects/clamps non-positive or non-finite dimensions with console.warn (zero NaN normals)
 *   - Clears geometry groups on the bevel=0 fallback
 * - PALETTE: deep-frozen warm, bright storybook vertex-colored low-poly colors
 * - boxProjectUV(geo, scale): optional dominant-axis box-projected UV helper for textured materials
 * - addLiner(...): inward-facing 5-wall #2c2219 recessed backing liner with openFace validation + inset
 * - mergeStatic(meshes, name, opts): defaults to useWorldMatrix: true; skips InstancedMesh,
 *   flips winding on negative-determinant transforms, multiplies existing vertex colors,
 *   handles material arrays, preserves/emits UVs for mapped materials, records userData.sources,
 *   never disposes shared geometries, and safely warns/no-ops on empty input.
 * - dispose(): disposes cached shared Lambert material and resets the reference.
 * Strictly WebGL2 (NO WebGPU). Zero side effects on load; deep-frozen window.PrincessExplorer.propKit.
 */
(function () {
  "use strict";

  var PE = window.PrincessExplorer || (window.PrincessExplorer = {});

  var MIN_BEVEL = 0.025;
  var DEFAULT_LINER_INSET = 0.002;
  var LINER_FACES = ["+x", "-x", "+y", "-y", "+z", "-z"];

  function deepFreeze(obj) {
    if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return obj;
    if (Object.isFrozen(obj)) return obj;
    Object.freeze(obj);
    var keys = Object.getOwnPropertyNames(obj);
    for (var i = 0; i < keys.length; i++) {
      var val = obj[keys[i]];
      if (val && (typeof val === "object" || typeof val === "function")) {
        deepFreeze(val);
      }
    }
    return obj;
  }

  /* Warm storybook WebGL2 palette (deep-frozen):
   * - wood (#b87b47), woodLight (#d6a168), woodDark (#7c4d2b): beams, posts, decks, docks, benches
   * - stone (#d8cfc2), stoneLight (#eee8dd), stoneWarm (#cabca8): walls, steps, curbs, fountain rims
   * - trimCream (#fff5e4), trimRose (#d98fa6): window casings, cornices, castle trim
   * - iron (#3b3f47), brass (#c89b3c), brassBright (#f2c95c): hinges, lanterns, chains, finials
   * - liner (#2c2219): recessed 5-wall interior backing (addLiner default)
   * - water (#62cbe8), waterDeep (#1f3644): stylized pools, brooks, fountains, deep horizon water
   * Shared materials carry userData.shared = true; mergeStatic defaults to disposeSources: false.
   */
  var PALETTE = deepFreeze({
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
  var sharedLiner = null;

  function getTHREE() {
    return (PE && PE.gfx43 && PE.gfx43.THREE) || window.THREE || null;
  }

  function warn(msg) {
    if (typeof console !== "undefined" && console && typeof console.warn === "function") {
      console.warn(msg);
    }
  }

  function sanitizeDim(val, label, caller) {
    var n = Number(val);
    if (!Number.isFinite(n) || n <= 0) {
      warn((caller || "propKit.cBox") + ": non-positive or non-finite " + label + " (" + val + "), clamped to 0.001");
      return 0.001;
    }
    return Math.max(0.001, n);
  }

  function clampBevel(w, h, d, bevel) {
    var minDim = Math.min(w, h, d);
    if (bevel == null) {
      return Math.min(MIN_BEVEL, 0.15 * minDim);
    }
    var n = Number(bevel);
    if (!Number.isFinite(n) || n < 0) {
      warn("propKit.cBox: negative or non-finite bevel (" + bevel + "), falling back to 0");
      return 0;
    }
    if (n === 0) return 0;
    return Math.min(n, w * 0.45, h * 0.45, d * 0.45);
  }

  function isValidOpenFace(face) {
    return LINER_FACES.indexOf(face) !== -1;
  }

  /* Append a CCW outward-facing triangle (a,b,c) with exact flat normal.
   * Silently skips zero-area degenerate triangles to avoid NaN normals.
   */
  function pushTri(pos, norm, a, b, c) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-12) return;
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

  /* Dominant-axis box-projected UVs from vertex positions and normals.
   * Mutates/sets the geometry's "uv" attribute and returns geo.
   */
  function boxProjectUV(geo, scale) {
    var THREE = getTHREE();
    if (!THREE) throw new Error("propKit.boxProjectUV: THREE is not available");
    if (!geo || !geo.getAttribute) return geo;
    var pAttr = geo.getAttribute("position");
    if (!pAttr || pAttr.count === 0) return geo;
    var nAttr = geo.getAttribute("normal");
    if (!nAttr) {
      if (typeof geo.computeVertexNormals === "function") geo.computeVertexNormals();
      nAttr = geo.getAttribute("normal");
    }
    var s = Number(scale);
    if (!Number.isFinite(s) || s === 0) s = 1;
    var uvs = new Float32Array(pAttr.count * 2);
    for (var i = 0; i < pAttr.count; i++) {
      var px = pAttr.getX(i), py = pAttr.getY(i), pz = pAttr.getZ(i);
      var nx = nAttr ? Math.abs(nAttr.getX(i)) : 0;
      var ny = nAttr ? Math.abs(nAttr.getY(i)) : 0;
      var nz = nAttr ? Math.abs(nAttr.getZ(i)) : 1;
      var u, v;
      if (ny >= nx && ny >= nz) {
        u = px * s; v = pz * s;
      } else if (nx >= ny && nx >= nz) {
        u = pz * s; v = py * s;
      } else {
        u = px * s; v = py * s;
      }
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = v;
    }
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  function clearGeoGroups(geo) {
    if (!geo) return;
    if (typeof geo.clearGroups === "function") {
      geo.clearGroups();
    } else if (Array.isArray(geo.groups)) {
      geo.groups.length = 0;
    }
  }

  /* Analytical 45-degree chamfered box centered at origin:
   * 6 main faces (12 tris) + 12 edge bevels (24 tris) + 8 corner tris (8 tris) = 44 tris total.
   * Watertight closed solid with exact bounding box [-w/2, w/2] x [-h/2, h/2] x [-d/2, d/2].
   * opts: { boxUV?: boolean, uv?: boolean, uvScale?: number }
   */
  function cBox(w, h, d, bevel, opts) {
    var THREE = getTHREE();
    if (!THREE) throw new Error("propKit.cBox: THREE is not available");
    var bw = sanitizeDim(w, "width");
    var bh = sanitizeDim(h, "height");
    var bd = sanitizeDim(d, "depth");
    var b = clampBevel(bw, bh, bd, bevel);
    var wantUV = !!(opts && (opts.boxUV || opts.uv));
    var uvScale = (opts && opts.uvScale != null) ? opts.uvScale : 1;

    if (b <= 0) {
      var plain = new THREE.BoxGeometry(bw, bh, bd);
      var nonIdx = plain.index ? plain.toNonIndexed() : plain;
      if (nonIdx !== plain) plain.dispose();
      clearGeoGroups(nonIdx);
      if (wantUV && (!nonIdx.getAttribute("uv") || (opts && opts.boxUV))) {
        boxProjectUV(nonIdx, uvScale);
      }
      if (typeof nonIdx.computeBoundingBox === "function") nonIdx.computeBoundingBox();
      if (typeof nonIdx.computeBoundingSphere === "function") nonIdx.computeBoundingSphere();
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
    if (wantUV) boxProjectUV(geo, uvScale);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  function createBatch(opts) {
    var batch = { pos: [], norm: [], col: [] };
    if (opts && (opts.uv || opts.boxUV)) batch.uv = [];
    return batch;
  }

  function buildVertexColorTable(geo, material, defaultHex) {
    var THREE = getTHREE();
    var pCount = geo.getAttribute("position").count;
    var hasGroups = Array.isArray(material) && Array.isArray(geo.groups) && geo.groups.length > 0;
    if (!hasGroups) {
      var hex = (material && !Array.isArray(material) && material.color && material.color.getHex)
        ? material.color.getHex()
        : (defaultHex == null ? PALETTE.stone : defaultHex);
      return { single: new THREE.Color(hex), byVertex: null };
    }
    var byVertex = new Array(pCount);
    var fallback = new THREE.Color(defaultHex == null ? PALETTE.stone : defaultHex);
    for (var v = 0; v < pCount; v++) byVertex[v] = fallback;
    for (var g = 0; g < geo.groups.length; g++) {
      var grp = geo.groups[g];
      var mat = material[grp.materialIndex];
      var gColor = (mat && mat.color && mat.color.getHex)
        ? new THREE.Color(mat.color.getHex())
        : fallback;
      var end = Math.min(pCount, grp.start + grp.count);
      for (var i = Math.max(0, grp.start); i < end; i++) {
        byVertex[i] = gColor;
      }
    }
    return { single: fallback, byVertex: byVertex };
  }

  function pushGeoMatrix(batch, geo, hex, m4, opts) {
    var THREE = getTHREE();
    if (!geo || !geo.getAttribute) return 0;
    var rawPos = geo.getAttribute("position");
    if (!rawPos || rawPos.count === 0) return 0;

    var disposeInput = !opts || opts.disposeInput !== false;
    var nonIdx = geo.index ? geo.toNonIndexed() : geo;
    var pAttr = nonIdx.getAttribute("position");
    var nAttr = nonIdx.getAttribute("normal");
    if (!nAttr) {
      if (typeof nonIdx.computeVertexNormals === "function") nonIdx.computeVertexNormals();
      nAttr = nonIdx.getAttribute("normal");
    }
    var cAttr = nonIdx.getAttribute("color");
    var wantUV = !!(opts && (opts.uv || opts.boxUV)) || !!batch.uv;
    var uvScale = (opts && opts.uvScale != null) ? opts.uvScale : 1;
    var uvAttr = nonIdx.getAttribute("uv");
    var needsProjectedUV = wantUV && ((opts && opts.boxUV) || !uvAttr);
    var tempUvGeo = null;
    if (needsProjectedUV) {
      // Compute box-projected UVs on a scratch object so we don't mutate caller-owned shared geometry
      var srcForUv = (nonIdx === geo && !disposeInput) ? nonIdx.clone() : nonIdx;
      boxProjectUV(srcForUv, uvScale);
      uvAttr = srcForUv.getAttribute("uv");
      if (srcForUv !== nonIdx) tempUvGeo = srcForUv;
    }

    if (wantUV && !batch.uv) {
      // Backfill earlier vertices with (0, 0) if this batch just became UV-enabled
      var existingVerts = batch.pos.length / 3;
      batch.uv = [];
      for (var z = 0; z < existingVerts; z++) batch.uv.push(0, 0);
    }

    var matOrArr = opts && opts.material;
    var colorLookup = buildVertexColorTable(nonIdx, matOrArr, hex);
    var singleColor = colorLookup.single;
    var byVertex = colorLookup.byVertex;

    var det = (m4 && typeof m4.determinant === "function") ? m4.determinant() : 1;
    var flipWinding = det < 0;
    var nMat = new THREE.Matrix3().getNormalMatrix(m4);

    var v = new THREE.Vector3();
    var vn = new THREE.Vector3();
    var triVerts = [0, 0, 0];
    var pushedVerts = 0;

    for (var i = 0; i + 2 < pAttr.count; i += 3) {
      triVerts[0] = i;
      triVerts[1] = flipWinding ? i + 2 : i + 1;
      triVerts[2] = flipWinding ? i + 1 : i + 2;
      for (var k = 0; k < 3; k++) {
        var idx = triVerts[k];
        v.fromBufferAttribute(pAttr, idx).applyMatrix4(m4);
        if (nAttr) {
          vn.fromBufferAttribute(nAttr, idx).applyMatrix3(nMat);
          var nLen = vn.length();
          if (Number.isFinite(nLen) && nLen > 1e-12) vn.divideScalar(nLen);
          else vn.set(0, 1, 0);
        } else {
          vn.set(0, 1, 0);
        }
        batch.pos.push(v.x, v.y, v.z);
        batch.norm.push(vn.x, vn.y, vn.z);

        var baseC = byVertex ? byVertex[idx] : singleColor;
        if (cAttr) {
          batch.col.push(
            cAttr.getX(idx) * baseC.r,
            cAttr.getY(idx) * baseC.g,
            cAttr.getZ(idx) * baseC.b
          );
        } else {
          batch.col.push(baseC.r, baseC.g, baseC.b);
        }
        if (batch.uv) {
          if (uvAttr) batch.uv.push(uvAttr.getX(idx), uvAttr.getY(idx));
          else batch.uv.push(0, 0);
        }
        pushedVerts++;
      }
    }

    if (tempUvGeo) tempUvGeo.dispose();
    if (nonIdx !== geo && typeof nonIdx.dispose === "function") nonIdx.dispose();
    if (disposeInput && typeof geo.dispose === "function") geo.dispose();
    return pushedVerts / 3;
  }

  function pushGeo(batch, geo, hex, x, y, z, rx, ry, rz, sx, sy, sz, opts) {
    var THREE = getTHREE();
    var m4 = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    if (rx || ry || rz) {
      q.setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "XYZ"));
    }
    var sc = new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    m4.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, sc);
    return pushGeoMatrix(batch, geo, hex, m4, opts);
  }

  function mergeBatch(dst, src, x, y, z, rotY) {
    var c = Math.cos(rotY || 0);
    var s = Math.sin(rotY || 0);
    var ox = x || 0, oy = y || 0, oz = z || 0;
    var hasSrcUV = !!(src.uv && src.uv.length === (src.pos.length / 3) * 2);
    if (hasSrcUV && !dst.uv) {
      var dstVerts = dst.pos.length / 3;
      dst.uv = [];
      for (var z0 = 0; z0 < dstVerts; z0++) dst.uv.push(0, 0);
    }
    for (var i = 0; i < src.pos.length; i += 3) {
      var px = src.pos[i], py = src.pos[i + 1], pz = src.pos[i + 2];
      dst.pos.push(px * c + pz * s + ox, py + oy, -px * s + pz * c + oz);
      var nx = src.norm[i], ny = src.norm[i + 1], nz = src.norm[i + 2];
      dst.norm.push(nx * c + nz * s, ny, -nx * s + nz * c);
      dst.col.push(src.col[i], src.col[i + 1], src.col[i + 2]);
      if (dst.uv) {
        var uvIdx = (i / 3) * 2;
        if (hasSrcUV) dst.uv.push(src.uv[uvIdx], src.uv[uvIdx + 1]);
        else dst.uv.push(0, 0);
      }
    }
  }

  function addCBox(batch, w, h, d, bevel, x, y, z, hex, rx, ry, rz, opts) {
    var col = hex;
    if (typeof col === "string" && !/^#[0-9a-f]{3,8}$/i.test(col)) {
      if (Object.prototype.hasOwnProperty.call(PALETTE, col)) {
        col = PALETTE[col];
      } else {
        warn('propKit.addCBox: unknown color/palette key "' + col + '", falling back to PALETTE.stone');
        col = PALETTE.stone;
      }
    }
    var geo = cBox(w, h, d, bevel, opts);
    return pushGeo(batch, geo, col, x, y, z, rx, ry, rz, 1, 1, 1, opts);
  }

  /* Add a 5-wall #2c2219 recessed backing liner so hollowed openings (doorways, niches,
   * cart troughs, wells) read reliably dark from every 3/4 gameplay angle.
   * openFace: "+z" | "-z" | "+x" | "-x" | "+y" | "-y" (default "+y" for open troughs/wells).
   * inset: slight inward shrink (default 0.002) to prevent z-fighting with surrounding frames.
   */
  function addLiner(batch, w, h, d, x, y, z, openFace, wallThick, hex, inset) {
    var THREE = getTHREE();
    var ox = x || 0, oy = y || 0, oz = z || 0;
    var open;
    if (openFace == null || openFace === "") {
      open = "+y";
    } else if (isValidOpenFace(openFace)) {
      open = openFace;
    } else {
      warn('propKit.addLiner: unknown openFace "' + openFace + '", defaulting to "+y"');
      open = "+y";
    }
    var lw = sanitizeDim(w, "liner width", "propKit.addLiner");
    var lh = sanitizeDim(h, "liner height", "propKit.addLiner");
    var ld = sanitizeDim(d, "liner depth", "propKit.addLiner");
    var ins = inset == null ? DEFAULT_LINER_INSET : Math.max(0, Number(inset) || 0);
    // Inset slightly on closed axes so liner faces never sit coplanar with outer frames
    var maxInsX = Math.max(0, (lw - 0.002) * 0.5);
    var maxInsY = Math.max(0, (lh - 0.002) * 0.5);
    var maxInsZ = Math.max(0, (ld - 0.002) * 0.5);
    var ix = Math.min(ins, maxInsX);
    var iy = Math.min(ins, maxInsY);
    var iz = Math.min(ins, maxInsZ);

    var iw = lw - (open === "+x" || open === "-x" ? ix : ix * 2);
    var ih = lh - (open === "+y" || open === "-y" ? iy : iy * 2);
    var id = ld - (open === "+z" || open === "-z" ? iz : iz * 2);
    var rawT = wallThick == null ? 0.025 : Number(wallThick);
    if (!Number.isFinite(rawT) || rawT <= 0) {
      warn("propKit.addLiner: non-positive or non-finite wallThick (" + wallThick + "), defaulting to 0.025");
      rawT = 0.025;
    }
    var t = Math.max(0.01, rawT);
    var col = hex == null ? PALETTE.liner : hex;
    var hw = iw * 0.5, hh = ih * 0.5, hd = id * 0.5;
    if (open !== "+x") pushGeo(batch, new THREE.BoxGeometry(Math.min(t, iw), ih, id), col, ox + hw - Math.min(t, iw) * 0.5, oy, oz);
    if (open !== "-x") pushGeo(batch, new THREE.BoxGeometry(Math.min(t, iw), ih, id), col, ox - hw + Math.min(t, iw) * 0.5, oy, oz);
    if (open !== "+y") pushGeo(batch, new THREE.BoxGeometry(iw, Math.min(t, ih), id), col, ox, oy + hh - Math.min(t, ih) * 0.5, oz);
    if (open !== "-y") pushGeo(batch, new THREE.BoxGeometry(iw, Math.min(t, ih), id), col, ox, oy - hh + Math.min(t, ih) * 0.5, oz);
    if (open !== "+z") pushGeo(batch, new THREE.BoxGeometry(iw, ih, Math.min(t, id)), col, ox, oy, oz + hd - Math.min(t, id) * 0.5);
    if (open !== "-z") pushGeo(batch, new THREE.BoxGeometry(iw, ih, Math.min(t, id)), col, ox, oy, oz - hd + Math.min(t, id) * 0.5);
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

  function getLinerMaterial() {
    var THREE = getTHREE();
    if (!sharedLiner && THREE && THREE.MeshLambertMaterial) {
      sharedLiner = new THREE.MeshLambertMaterial({
        color: PALETTE.liner,
        flatShading: true
      });
      if (sharedLiner.userData) sharedLiner.userData.pkSharedLiner = true;
    }
    return sharedLiner;
  }

  function scaledBevel(w, h, d, maxBevel) {
    var sw = sanitizeDim(w, "w", "propKit.scaledBevel");
    var sh = sanitizeDim(h, "h", "propKit.scaledBevel");
    var sd = sanitizeDim(d, "d", "propKit.scaledBevel");
    var cap = maxBevel == null ? MIN_BEVEL : Number(maxBevel);
    if (!Number.isFinite(cap) || cap < 0) cap = MIN_BEVEL;
    return Math.min(cap, 0.15 * Math.min(sw, sh, sd));
  }

  function addRailOrBracket(batch, w, h, d, x, y, z, colorHex, opts) {
    var maxB = opts && opts.maxBevel != null ? opts.maxBevel : MIN_BEVEL;
    var bev = scaledBevel(w, h, d, maxB);
    var rx = (opts && opts.rx != null) ? opts.rx : 0;
    var ry = (opts && opts.ry != null) ? opts.ry : 0;
    var rz = (opts && opts.rz != null) ? opts.rz : 0;
    var boxOpts = {
      boxUV: opts && opts.boxUV != null ? !!opts.boxUV : true,
      uvScale: opts && opts.uvScale != null ? opts.uvScale : 1
    };
    if (opts && opts.uv != null) boxOpts.uv = opts.uv;
    return addCBox(batch, w, h, d, bev, x, y, z, colorHex == null ? PALETTE.woodDark : colorHex, rx, ry, rz, boxOpts);
  }

  /* Zero-extra-draw WebGL2 arch-lantern reflection shader hook (onBeforeCompile).
   * Adds a warm golden specular sheen band near bridge arch lanterns along world Z
   * without introducing any extra meshes, lights, or draw calls.
   */
  function addLanternReflectionHook(mat, opts) {
    if (!mat || typeof mat !== "object" || mat.isMaterial === false) {
      warn("propKit.addLanternReflectionHook: expected a THREE.Material");
      return mat;
    }
    if (mat.userData && mat.userData.pkLanternHook) return mat;
    var THREE = getTHREE();
    var colorHex = (opts && opts.color) || "#ffcf73";
    var strength = (opts && opts.strength != null && Number.isFinite(opts.strength)) ? opts.strength : 0.28;
    var z1 = (opts && opts.z1 != null && Number.isFinite(opts.z1)) ? opts.z1 : -14.0;
    var z2 = (opts && opts.z2 != null && Number.isFinite(opts.z2)) ? opts.z2 : 14.0;
    var radius = (opts && opts.radius != null && opts.radius > 0 && Number.isFinite(opts.radius)) ? opts.radius : 6.0;
    var key = "pk-arch-lantern-" + colorHex + "-" + strength.toFixed(2) + "-" + radius.toFixed(1);
    var prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      if (typeof prevCompile === "function") prevCompile.call(this, shader, renderer);
      shader.uniforms.uPkLanternCol = { value: THREE && THREE.Color ? new THREE.Color(colorHex) : { r: 1, g: 0.81, b: 0.45 } };
      shader.uniforms.uPkLanternStr = { value: strength };
      shader.uniforms.uPkLanternZ1 = { value: z1 };
      shader.uniforms.uPkLanternZ2 = { value: z2 };
      shader.uniforms.uPkLanternRad = { value: radius };
      if (shader.vertexShader && shader.vertexShader.indexOf("vPkWorldZ") === -1) {
        shader.vertexShader = "varying float vPkWorldZ;\n" + shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\n  vPkWorldZ = (modelMatrix * vec4(transformed, 1.0)).z;"
        );
      }
      if (shader.fragmentShader && shader.fragmentShader.indexOf("uPkLanternCol") === -1) {
        shader.fragmentShader =
          "uniform vec3 uPkLanternCol;\nuniform float uPkLanternStr;\nuniform float uPkLanternZ1;\nuniform float uPkLanternZ2;\nuniform float uPkLanternRad;\nvarying float vPkWorldZ;\n" +
          shader.fragmentShader.replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\n  float pkD1 = abs(vPkWorldZ - uPkLanternZ1);\n  float pkD2 = abs(vPkWorldZ - uPkLanternZ2);\n  float pkGlow = max(exp(-(pkD1 * pkD1) / (uPkLanternRad * uPkLanternRad)), exp(-(pkD2 * pkD2) / (uPkLanternRad * uPkLanternRad)));\n  totalEmissiveRadiance += uPkLanternCol * (pkGlow * uPkLanternStr);"
          );
      }
    };
    var prevCacheKey = typeof mat.customProgramCacheKey === "function" ? mat.customProgramCacheKey : null;
    mat.customProgramCacheKey = function () { return prevCacheKey ? prevCacheKey.call(this) + ":" + key : key; };
    if (!mat.userData) mat.userData = {};
    mat.userData.pkLanternHook = true;
    mat.needsUpdate = true;
    return mat;
  }

  function dispose() {
    if (sharedLambert && typeof sharedLambert.dispose === "function") {
      sharedLambert.dispose();
    }
    sharedLambert = null;
    if (sharedLiner && typeof sharedLiner.dispose === "function") {
      sharedLiner.dispose();
    }
    sharedLiner = null;
  }

  function batchToMesh(batch, material, name, opts) {
    var THREE = getTHREE();
    if (!batch || !batch.pos.length) return null;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.norm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(batch.col, 3));
    if (batch.uv && batch.uv.length === (batch.pos.length / 3) * 2) {
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(batch.uv, 2));
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    var m;
    if (material == null) {
      m = lambertMaterial();
    } else if (
      typeof material === "object" &&
      ((THREE.Material && (material instanceof THREE.Material || material.isMaterial === true)) ||
        (!THREE.Material && material.isMaterial === true))
    ) {
      m = material;
    } else {
      warn("propKit.batchToMesh: invalid material (expected THREE.Material), falling back to lambertMaterial()");
      m = lambertMaterial();
    }
    var mesh = new THREE.Mesh(geo, m);
    if (name) mesh.name = name;
    if (opts && opts.frustumCulled != null) mesh.frustumCulled = opts.frustumCulled;
    if (opts && opts.castShadow != null) mesh.castShadow = opts.castShadow;
    if (opts && opts.receiveShadow != null) mesh.receiveShadow = opts.receiveShadow;
    if (opts && Array.isArray(opts.sources)) {
      mesh.userData = mesh.userData || {};
      mesh.userData.sources = opts.sources;
    }
    return mesh;
  }

  function hasTexturedMaterial(mat) {
    if (!mat) return false;
    if (Array.isArray(mat)) {
      for (var i = 0; i < mat.length; i++) {
        if (mat[i] && mat[i].map) return true;
      }
      return false;
    }
    return !!mat.map;
  }

  function isSharedGeometry(geo, refCounts) {
    if (!geo) return true;
    if (geo.userData && geo.userData.shared) return true;
    for (var i = 0; i < refCounts.length; i++) {
      if (refCounts[i].geo === geo && refCounts[i].count > 1) return true;
    }
    return false;
  }

  /* Merge an array of static THREE.Mesh instances into a single vertex-colored flat-shaded mesh.
   * Defaults to useWorldMatrix: true so child meshes inside Groups preserve parent transforms.
   * Eligibility: skips null, InstancedMesh, and meshes lacking BufferGeometry position attributes.
   * Multiplies existing vertex colors, handles material arrays, flips winding on negative
   * determinant transforms, emits/preserves UVs for mapped materials, records userData.sources,
   * never disposes shared geometries, and warns/no-ops on empty input.
   */
  function mergeStatic(meshes, name, opts) {
    var THREE = getTHREE();
    var list = Array.isArray(meshes) ? meshes : [];
    if (list.length === 0) {
      warn("propKit.mergeStatic: empty input array" + (name ? " (" + name + ")" : "") + ", returning null");
      return null;
    }

    var disposeSources = !opts || opts.disposeSources !== false;
    var useWorld = !opts || opts.useWorldMatrix !== false;
    var wantBoxUV = !!(opts && opts.boxUV);
    var wantUV = wantBoxUV || !!(opts && opts.uv) || hasTexturedMaterial(opts && opts.material);

    // Filter eligible meshes and count geometry references so shared geometries are never disposed
    var eligible = [];
    var refCounts = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item || item.isInstancedMesh || !item.geometry || !item.geometry.getAttribute) continue;
      var posAttr = item.geometry.getAttribute("position");
      if (!posAttr || posAttr.count === 0) continue;
      eligible.push(item);
      if (hasTexturedMaterial(item.material)) wantUV = true;
      var found = false;
      for (var r = 0; r < refCounts.length; r++) {
        if (refCounts[r].geo === item.geometry) {
          refCounts[r].count++;
          found = true;
          break;
        }
      }
      if (!found) refCounts.push({ geo: item.geometry, count: 1 });
    }

    if (eligible.length === 0) {
      warn("propKit.mergeStatic: no eligible static meshes" + (name ? " (" + name + ")" : "") + ", returning null");
      return null;
    }

    var batch = createBatch({ uv: wantUV });
    var sources = [];
    var m4 = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    var disposedSet = [];

    for (var j = 0; j < eligible.length; j++) {
      var m = eligible[j];
      if (useWorld) {
        if (m.matrixAutoUpdate === false && typeof m.updateMatrixWorld === "function") {
          m.updateMatrixWorld(true);
        } else if (typeof m.updateWorldMatrix === "function") {
          m.updateWorldMatrix(true, false);
        }
        if (m.matrixWorld) {
          m4.copy(m.matrixWorld);
        } else {
          var wp = m.position || { x: 0, y: 0, z: 0 };
          var wr = m.rotation || { x: 0, y: 0, z: 0 };
          var ws = m.scale || { x: 1, y: 1, z: 1 };
          q.setFromEuler(new THREE.Euler(wr.x || 0, wr.y || 0, wr.z || 0, "XYZ"));
          m4.compose(new THREE.Vector3(wp.x || 0, wp.y || 0, wp.z || 0), q, new THREE.Vector3(ws.x == null ? 1 : ws.x, ws.y == null ? 1 : ws.y, ws.z == null ? 1 : ws.z));
        }
      } else {
        var lp = m.position || { x: 0, y: 0, z: 0 };
        var lr = m.rotation || { x: 0, y: 0, z: 0 };
        var ls = m.scale || { x: 1, y: 1, z: 1 };
        q.setFromEuler(new THREE.Euler(lr.x || 0, lr.y || 0, lr.z || 0, "XYZ"));
        m4.compose(new THREE.Vector3(lp.x || 0, lp.y || 0, lp.z || 0), q, new THREE.Vector3(ls.x == null ? 1 : ls.x, ls.y == null ? 1 : ls.y, ls.z == null ? 1 : ls.z));
      }

      var tris = pushGeoMatrix(batch, m.geometry, PALETTE.stone, m4, {
        material: m.material,
        disposeInput: false,
        uv: wantUV,
        boxUV: wantBoxUV,
        uvScale: opts && opts.uvScale
      });
      sources.push({
        name: m.name || "",
        uuid: m.uuid || "",
        triangles: tris
      });

      if (disposeSources && typeof m.geometry.dispose === "function" && !isSharedGeometry(m.geometry, refCounts)) {
        if (disposedSet.indexOf(m.geometry) === -1) {
          m.geometry.dispose();
          disposedSet.push(m.geometry);
        }
      }
    }

    var meshOpts = { sources: sources };
    if (opts) {
      if (opts.frustumCulled != null) meshOpts.frustumCulled = opts.frustumCulled;
      if (opts.castShadow != null) meshOpts.castShadow = opts.castShadow;
      if (opts.receiveShadow != null) meshOpts.receiveShadow = opts.receiveShadow;
    }
    return batchToMesh(batch, opts && opts.material, name, meshOpts);
  }

  PE.propKit = deepFreeze({
    MIN_BEVEL: MIN_BEVEL,
    LINER_FACES: LINER_FACES,
    PALETTE: PALETTE,
    cBox: cBox,
    boxProjectUV: boxProjectUV,
    createBatch: createBatch,
    pushGeo: pushGeo,
    mergeBatch: mergeBatch,
    addCBox: addCBox,
    addLiner: addLiner,
    lambertMaterial: lambertMaterial,
    getLinerMaterial: getLinerMaterial,
    scaledBevel: scaledBevel,
    addRailOrBracket: addRailOrBracket,
    addLanternReflectionHook: addLanternReflectionHook,
    dispose: dispose,
    batchToMesh: batchToMesh,
    mergeStatic: mergeStatic
  });
})();
