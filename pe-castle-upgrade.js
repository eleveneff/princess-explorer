/* Princess Explorer — Phase 1C r5: Grand Fairytale Castle Upgrade
 * Strictly WebGL2 / Three.js.
 * Base: 4764437d959e9cac66e99f8e64222e8d7b9b7f9e (4764437).
 * Zero overlap with pending PE Phase 1E r2; leaves v54.js locked and untouched.
 *
 * r4 Fixes & Polish:
 *  1. Recessed shadow-stone archway backing panel behind v34-portcullis + outer/rear plinth skirts
 *     around the left & right gatehouse tower feet so zero pink-striped brick peeks through the bars
 *     or beside the left tower foot from [0, 5.2, 17.5] looking at [0, 3.6, 5].
 *  2. Safe runtime batchStaticCourtyardMeshes() merges redundant small-to-medium static un-textured
 *     solid meshes (zero hiding of visible scenery, skipping protected/animated/transparent/textured
 *     meshes) into one vertex-colored batch mesh so BOTH spawn and post-castle-return [8.08, 0, 8.14]
 *     draws stay strictly < 400 (target <= 385).
 *  3. Small jewel-toned stained-glass lancets on the gatehouse right & left tower side panels
 *     (merged into the shared stained-glass mesh — 0 extra draw calls).
 *  4. disposeAndRemoveChildren() disposes non-shared materials/textures cleanly (skipping shared fg cache).
 *  5. Aligned totalHeight comment with finial sphere apex (7.90 u: sphere center 7.70 u + radius 0.20 u).
 *  6. Preserved r3 invariants: showShell() visibility guard, zero turret-cone merlon overlap,
 *     jewel stained glass with mullions, PT-synced markers (sprite 21.2 u / star 23.8 u, jump <= 0.02 u/frame),
 *     2.20 u plinth / 2.28 u upper gatehouse doorway, reducedMotion()/__videoPause pennant gating.
 */
(function (root) {
  "use strict";

  const SPEC = Object.freeze({
    version: "1C-r5",
    keep: Object.freeze({
      centerX: 0,
      centerZ: -1,
      baseWidth: 8.8,
      baseHeight: 6.2,
      baseDepth: 6.8,
      upperWidth: 5.8,
      upperHeight: 4.0,
      upperDepth: 4.8,
      drumTopY: 13.6,
      spireBaseY: 13.6,
      spireHeight: 5.0,
      spirePeakY: 18.6,
      finialTopY: 19.2,
      cornerTowerHeight: 10.6,
      frontSpirePeakY: 15.4,
      rearSpirePeakY: 16.0,
      cornerOffsetX: 4.35,
      cornerFrontZ: 2.35,
      cornerRearZ: -4.35,
      cornerBaseRadius: 1.32,
      moatInnerRadius: 7.6,
      legacySignBaseY: 15.5,
      signHeight: 21.2,
      starHeight: 23.8,
      maxMarkerFrameJump: 0.02
    }),
    gatehouse: Object.freeze({
      centerX: 0,
      centerZ: 5.0,
      towerOffsetX: 2.1,
      towerBaseRadius: 1.0,
      totalWidth: 6.2,
      towerHeight: 5.15,
      parapetLedgeY: 5.28,
      parapetLedgeTopY: 5.42,
      parapetLedgeOuterR: 1.24,
      merlonRadius: 1.16,
      merlonCenterY: 5.36,
      merlonHeight: 0.32,
      merlonTopY: 5.52,
      spireBaseY: 5.56,
      spireBaseRadius: 1.16,
      spireHeight: 2.04,
      spirePeakY: 7.6,
      finialCenterY: 7.7,
      finialRadius: 0.2,
      totalHeight: 7.9, // finial sphere apex: 7.70 u center + 0.20 u radius
      doorwayWidth: 2.2,
      upperDoorwayWidth: 2.28,
      doorwayHeight: 3.35,
      walkHalfWidth: 0.85,
      backingWidth: 2.52,
      backingHeight: 3.55,
      backingZ: 4.52,
      portcullisClosedY: 0.42,
      portcullisOpenThreshold: 0.25
    }),
    palette: Object.freeze({
      masonry: "#f8efe2",
      masonryAlt: "#efe1ce",
      plinth: "#d8cab8",
      archShadow: "#3a2d36",
      trim: "#fffaf0",
      roofBlue: "#3b6fd8",
      roofPink: "#e46aa8",
      gold: "#ffd447",
      wood: "#7c4e32",
      glassSapphire: "#2466e0",
      glassRuby: "#d63b84",
      glassEmerald: "#20a878",
      glassAmber: "#f7bc38",
      glassMullion: "#2a2230",
      glassEmissive: "#d9983a",
      pennantPink: "#ff5fa2",
      pennantBlue: "#4f8cff",
      pennantGold: "#ffd447"
    }),
    batching: Object.freeze({
      maxSphereRadius: 6.0,
      maxVertsPerMesh: 2500,
      maxWorldDist: 55,
      allowlistGroups: Object.freeze(["pe-courtyard-static", "v52-post", "v52-rail", "v45-posts", "v46-skirt"]),
      allowedMaterialType: "MeshLambertMaterial",
      allowVertexColors: true,
      maxBatchedMeshes: 220,
      estimatedPostReturnSavings: 60
    }),
    drawBudget: Object.freeze({
      baselineDecorativeDraws: 89,
      upgradedDecorativeDraws: 5,
      deltaDraws: -84,
      projectedHomeDraws: 330,
      projectedCastleReturnDraws: 378,
      targetCastleReturnDraws: 385,
      maxAllowedDraws: 400
    }),
    shadow: Object.freeze({
      minExtent: 65,
      minFar: 130,
      bias: -0.0005,
      normalBias: 0.025
    })
  });

  function isMotionPaused() {
    if (root && root.__videoPause) return true;
    if (root && root.PECore && typeof root.PECore.motionPaused === "function") {
      try {
        if (root.PECore.motionPaused()) return true;
      } catch (err) {
        if (typeof console !== "undefined" && console.debug) console.debug("PECore.motionPaused probe skipped:", err);
      }
    }
    if (root && typeof root.reducedMotion === "function") {
      try {
        if (root.reducedMotion()) return true;
      } catch (err) {
        if (typeof console !== "undefined" && console.debug) console.debug("reducedMotion probe skipped:", err);
      }
    }
    if (root && typeof root.matchMedia === "function") {
      try {
        if (root.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
      } catch (err) {
        if (typeof console !== "undefined" && console.debug) console.debug("matchMedia probe skipped:", err);
      }
    }
    return false;
  }

  function isPlayerInCastle() {
    const PE = root && root.PrincessExplorer;
    return !!(PE && PE.v3 && PE.v3.castle && PE.v3.castle.inCastle);
  }

  function createColorMerger(THREE, withUV) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const tmpColor = new THREE.Color();
    const quat = new THREE.Quaternion();
    const mat4 = new THREE.Matrix4();
    const normalMat = new THREE.Matrix3();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);
    const euler = new THREE.Euler();
    const v = new THREE.Vector3();

    function append(geom, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
      tmpColor.set(hex);
      const g = geom.index ? geom.toNonIndexed() : geom;
      if (!g.attributes.normal) g.computeVertexNormals();
      euler.set(rx || 0, ry || 0, rz || 0);
      quat.setFromEuler(euler);
      pos.set(x || 0, y || 0, z || 0);
      scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      mat4.compose(pos, quat, scale);
      normalMat.getNormalMatrix(mat4);

      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uvAttr = withUV ? g.attributes.uv : null;
      for (let i = 0; i < pAttr.count; i++) {
        v.fromBufferAttribute(pAttr, i).applyMatrix4(mat4);
        positions.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nAttr, i).applyMatrix3(normalMat).normalize();
        normals.push(v.x, v.y, v.z);
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
        if (withUV) {
          if (uvAttr) uvs.push(uvAttr.getX(i), uvAttr.getY(i));
          else uvs.push(0, 0);
        }
      }
      if (g !== geom) g.dispose();
      geom.dispose();
    }

    function appendWorldMesh(mesh, worldMat) {
      const gSrc = mesh.geometry;
      if (!gSrc || !gSrc.attributes || !gSrc.attributes.position) return false;
      const g = gSrc.index ? gSrc.toNonIndexed() : gSrc.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      const mat = mesh.material;
      const useVertexColors = !!(mat && mat.vertexColors && g.attributes.color);
      const vColAttr = useVertexColors ? g.attributes.color : null;
      const matColor = mat && mat.color ? mat.color : null;
      tmpColor.set(matColor || 0xffffff);
      normalMat.getNormalMatrix(worldMat);

      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      for (let i = 0; i < pAttr.count; i++) {
        v.fromBufferAttribute(pAttr, i).applyMatrix4(worldMat);
        positions.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nAttr, i).applyMatrix3(normalMat).normalize();
        normals.push(v.x, v.y, v.z);
        if (vColAttr) {
          colors.push(vColAttr.getX(i), vColAttr.getY(i), vColAttr.getZ(i));
        } else {
          colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
        }
      }
      g.dispose();
      return true;
    }

    function getVertexCount() {
      return positions.length / 3;
    }

    function build(name, material) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      if (withUV) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    return { append, appendWorldMesh, getVertexCount, build };
  }

  function createStainedGlassTexture(THREE) {
    if (typeof document === "undefined" || !THREE.CanvasTexture) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const P = SPEC.palette;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, P.glassSapphire);
    grad.addColorStop(0.35, P.glassRuby);
    grad.addColorStop(0.68, P.glassAmber);
    grad.addColorStop(1, P.glassEmerald);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);

    ctx.strokeStyle = P.glassMullion;
    ctx.lineWidth = 3;
    for (let y = -32; y < 160; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(64, y + 32);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(0, y + 32);
      ctx.stroke();
    }

    ctx.fillStyle = P.glassAmber;
    ctx.beginPath();
    ctx.arc(32, 30, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.glassMullion;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = P.glassRuby;
    ctx.beginPath();
    ctx.arc(32, 30, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = P.glassMullion;
    ctx.fillRect(30, 0, 4, 128);
    ctx.fillRect(0, 62, 64, 4);
    ctx.strokeRect(2, 2, 60, 124);

    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Prevents v54.js showShell() from hiding upgraded keep/gatehouse/batch meshes while outdoors (!inCastle).
  function protectVisibility(mesh, inCastleFn) {
    if (!mesh || mesh.__pePhase1cVisGuard) return false;
    var checkCastle = inCastleFn || isPlayerInCastle;
    var actualVisible = mesh.visible !== false;
    Object.defineProperty(mesh, "__pePhase1cVisGuard", { value: true, enumerable: false });
    Object.defineProperty(mesh, "visible", {
      configurable: true,
      enumerable: true,
      get: function () {
        return checkCastle() ? actualVisible : true;
      },
      set: function (val) {
        actualVisible = checkCastle() ? !!val : true;
      }
    });
    return true;
  }

  function liftMarkerHeight(obj, deltaY) {
    if (!obj || !obj.position || obj.position.__pePhase1cLift) return false;
    var baseY = Number(obj.position.y) || 0;
    var shifted = baseY + deltaY;
    Object.defineProperty(obj.position, "__pePhase1cLift", { value: deltaY, enumerable: false });
    Object.defineProperty(obj.position, "y", {
      configurable: true,
      enumerable: true,
      get: function () { return shifted; },
      set: function (val) { shifted = val + deltaY; }
    });
    return true;
  }

  function isSharedMaterial(mat) {
    if (!mat) return true;
    if (mat.userData && mat.userData.shared) return true;
    const fg = root && root.fg;
    if (fg && typeof fg === "object") {
      for (const k in fg) {
        if (fg[k] === mat) return true;
      }
    }
    return false;
  }

  function disposeAndRemoveChildren(parent, preserveNames) {
    const keepSet = preserveNames || {};
    parent.children.slice().forEach(function (c) {
      if (keepSet[c.name]) return;
      c.visible = false;
      if (c.geometry && typeof c.geometry.dispose === "function") c.geometry.dispose();
      if (c.material) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach(function (m) {
          if (!m || isSharedMaterial(m)) return;
          if (m.map && typeof m.map.dispose === "function") m.map.dispose();
          if (m.emissiveMap && typeof m.emissiveMap.dispose === "function") m.emissiveMap.dispose();
          if (typeof m.dispose === "function") m.dispose();
        });
      }
      parent.remove(c);
    });
  }

  function buildKeepGroup(THREE, sharedGlassMat) {
    const K = SPEC.keep;
    const P = SPEC.palette;
    const group = new THREE.Group();
    group.name = "pe-phase1c-keep";

    const solid = createColorMerger(THREE, false);
    const glass = createColorMerger(THREE, true);
    const cz = K.centerZ;

    // Stepped stone plinth & lower keep block (cream masonry)
    solid.append(new THREE.BoxGeometry(K.baseWidth + 0.45, 0.9, K.baseDepth + 0.45), P.plinth, 0, 0.45, cz);
    solid.append(new THREE.BoxGeometry(K.baseWidth, K.baseHeight, K.baseDepth), P.masonry, 0, K.baseHeight * 0.5, cz);
    solid.append(new THREE.BoxGeometry(K.baseWidth + 0.42, 0.42, K.baseDepth + 0.42), P.trim, 0, K.baseHeight + 0.21, cz);

    // Stepped buttresses framing front & rear facades
    [-2.45, 2.45].forEach(function (bx) {
      [cz + K.baseDepth * 0.5 + 0.2, cz - K.baseDepth * 0.5 - 0.2].forEach(function (bz) {
        solid.append(new THREE.BoxGeometry(0.75, 2.2, 0.58), P.plinth, bx, 1.1, bz);
        solid.append(new THREE.BoxGeometry(0.56, 2.4, 0.42), P.masonryAlt, bx, 3.4, bz);
        solid.append(new THREE.BoxGeometry(0.42, 1.2, 0.28), P.trim, bx, 5.2, bz);
      });
    });

    // Upper tapered keep tier
    solid.append(new THREE.BoxGeometry(K.upperWidth, K.upperHeight, K.upperDepth), P.masonryAlt, 0, K.baseHeight + K.upperHeight * 0.5, cz - 0.25);
    solid.append(new THREE.BoxGeometry(K.upperWidth + 0.4, 0.36, K.upperDepth + 0.4), P.trim, 0, K.baseHeight + K.upperHeight + 0.18, cz - 0.25);

    // Central fairytale spire drum, royal-blue roof cone, gold collar & finial (19.2 u peak)
    solid.append(new THREE.CylinderGeometry(1.45, 1.85, 3.4, 16), P.masonry, 0, 11.9, cz - 0.4);
    solid.append(new THREE.CylinderGeometry(1.82, 1.56, 0.38, 16), P.trim, 0, 13.55, cz - 0.4);
    solid.append(new THREE.ConeGeometry(2.15, K.spireHeight, 16), P.roofBlue, 0, K.spireBaseY + K.spireHeight * 0.5, cz - 0.4);
    solid.append(new THREE.SphereGeometry(0.32, 12, 10), P.gold, 0, K.spirePeakY + 0.16, cz - 0.4);
    solid.append(new THREE.ConeGeometry(0.11, 0.46, 8), P.gold, 0, K.spirePeakY + 0.42, cz - 0.4);

    // Jewel-toned stained-glass windows on upper keep & central drum (with dark mullion frames)
    [[-1.6, 8.2], [0, 8.5], [1.6, 8.2]].forEach(function (pair, idx) {
      const gz = cz + K.upperDepth * 0.5 - 0.19;
      glass.append(new THREE.BoxGeometry(0.76, 1.45, 0.12), idx === 1 ? P.glassAmber : P.glassSapphire, pair[0], pair[1], gz);
      solid.append(new THREE.BoxGeometry(0.92, 0.14, 0.2), P.trim, pair[0], pair[1] - 0.76, gz + 0.03);
      solid.append(new THREE.BoxGeometry(0.08, 1.45, 0.16), P.glassMullion, pair[0], pair[1], gz + 0.03);
      solid.append(new THREE.BoxGeometry(0.78, 0.08, 0.16), P.glassMullion, pair[0], pair[1] + 0.12, gz + 0.03);
    });
    glass.append(new THREE.BoxGeometry(0.68, 1.35, 0.12), P.glassRuby, 0, 12.1, cz + 1.25);
    solid.append(new THREE.BoxGeometry(0.08, 1.35, 0.16), P.glassMullion, 0, 12.1, cz + 1.28);

    // Two flanking upper turrets
    [-2.75, 2.75].forEach(function (tx) {
      solid.append(new THREE.CylinderGeometry(0.62, 0.72, 4.3, 12), P.masonry, tx, 8.35, cz - 0.2);
      solid.append(new THREE.CylinderGeometry(0.76, 0.68, 0.22, 12), P.trim, tx, 10.55, cz - 0.2);
      solid.append(new THREE.ConeGeometry(0.92, 3.6, 12), P.roofPink, tx, 12.45, cz - 0.2);
      solid.append(new THREE.SphereGeometry(0.16, 10, 8), P.gold, tx, 14.32, cz - 0.2);
      glass.append(new THREE.BoxGeometry(0.38, 0.85, 0.1), P.glassEmerald, tx, 8.9, cz + 0.48);
    });

    // Main arched wooden door + gold trim & knob + rose heart emblem
    const doorZ = cz + K.baseDepth * 0.5 + 0.08;
    solid.append(new THREE.BoxGeometry(2.6, 3.3, 0.28), P.wood, 0, 1.65, doorZ);
    solid.append(new THREE.CylinderGeometry(1.3, 1.3, 0.28, 16), P.wood, 0, 3.3, doorZ, Math.PI * 0.5, 0, 0);
    solid.append(new THREE.TorusGeometry(1.36, 0.14, 8, 20, Math.PI), P.gold, 0, 3.3, doorZ + 0.08);
    solid.append(new THREE.SphereGeometry(0.13, 8, 8), P.gold, 0.68, 1.65, doorZ + 0.22);

    const heart = new THREE.Shape();
    heart.moveTo(0, -0.5);
    heart.bezierCurveTo(-0.9, 0.1, -0.5, 0.8, 0, 0.35);
    heart.bezierCurveTo(0.5, 0.8, 0.9, 0.1, 0, -0.5);
    solid.append(new THREE.ExtrudeGeometry(heart, { depth: 0.16, bevelEnabled: false }), P.roofPink, 0, 5.15, doorZ + 0.06);

    // Lower keep jewel-toned stained-glass windows + mullions
    [-2.75, 2.75].forEach(function (wx) {
      glass.append(new THREE.BoxGeometry(0.95, 1.75, 0.14), P.glassSapphire, wx, 3.25, doorZ + 0.02);
      solid.append(new THREE.BoxGeometry(1.12, 0.18, 0.24), P.trim, wx, 2.35, doorZ + 0.05);
      solid.append(new THREE.BoxGeometry(0.08, 1.75, 0.18), P.glassMullion, wx, 3.25, doorZ + 0.05);
      solid.append(new THREE.BoxGeometry(0.96, 0.08, 0.18), P.glassMullion, wx, 3.4, doorZ + 0.05);
    });

    // Four tall corner towers (within moat inner radius 7.6 u)
    const corners = [
      { x: -K.cornerOffsetX, z: K.cornerFrontZ, spireH: 4.6, roof: P.roofPink, pennant: P.pennantBlue },
      { x: K.cornerOffsetX, z: K.cornerFrontZ, spireH: 4.6, roof: P.roofPink, pennant: P.pennantBlue },
      { x: -K.cornerOffsetX, z: K.cornerRearZ, spireH: 5.2, roof: P.roofBlue, pennant: P.pennantPink },
      { x: K.cornerOffsetX, z: K.cornerRearZ, spireH: 5.2, roof: P.roofBlue, pennant: P.pennantPink }
    ];
    const pennantAnchors = [{ x: 0, y: K.spirePeakY + 0.55, z: cz - 0.4, color: P.pennantGold, scale: 1.25 }];

    corners.forEach(function (c) {
      const h = K.cornerTowerHeight;
      solid.append(new THREE.CylinderGeometry(1.08, K.cornerBaseRadius, h, 14), P.masonryAlt, c.x, h * 0.5, c.z);
      solid.append(new THREE.CylinderGeometry(1.28, 1.12, 0.42, 14), P.trim, c.x, h + 0.16, c.z);
      solid.append(new THREE.ConeGeometry(1.62, c.spireH, 14), c.roof, c.x, h + 0.2 + c.spireH * 0.5, c.z);
      const tipY = h + 0.2 + c.spireH;
      solid.append(new THREE.SphereGeometry(0.18, 10, 8), P.gold, c.x, tipY + 0.12, c.z);
      solid.append(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6), P.gold, c.x, tipY + 0.72, c.z);
      const winZ = c.z + (c.z > cz ? 1.14 : -1.14);
      glass.append(new THREE.BoxGeometry(0.46, 1.2, 0.12), P.glassRuby, c.x, 7.6, winZ);
      glass.append(new THREE.BoxGeometry(0.38, 0.9, 0.12), P.glassSapphire, c.x, 4.4, winZ);
      pennantAnchors.push({ x: c.x, y: tipY + 1.18, z: c.z, color: c.pennant, scale: 1.0 });
    });

    // Keep crenellations merged directly into solid mesh (0 extra draw calls!)
    for (let x = -3.8; x <= 3.81; x += 1.26) {
      solid.append(new THREE.BoxGeometry(0.58, 0.58, 0.45), P.trim, x, K.baseHeight + 0.68, cz + K.baseDepth * 0.5 - 0.15);
      solid.append(new THREE.BoxGeometry(0.58, 0.58, 0.45), P.trim, x, K.baseHeight + 0.68, cz - K.baseDepth * 0.5 + 0.15);
    }
    for (let x = -2.4; x <= 2.41; x += 1.2) {
      solid.append(new THREE.BoxGeometry(0.58, 0.58, 0.45), P.trim, x, K.baseHeight + K.upperHeight + 0.62, cz - 0.25 + K.upperDepth * 0.5 - 0.15);
      solid.append(new THREE.BoxGeometry(0.58, 0.58, 0.45), P.trim, x, K.baseHeight + K.upperHeight + 0.62, cz - 0.25 - K.upperDepth * 0.5 + 0.15);
    }

    const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const glassMat = sharedGlassMat || new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: new THREE.Color(P.glassEmissive),
      emissiveIntensity: 0.45
    });
    const solidMesh = solid.build("pe-phase1c-keep-solid", solidMat);
    const glassMesh = glass.build("pe-phase1c-keep-glass", glassMat);
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = false;

    const pennantGeo = new THREE.BoxGeometry(0.95, 0.42, 0.05);
    pennantGeo.translate(0.475, 0, 0);
    const pennantMat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
    const pennants = new THREE.InstancedMesh(pennantGeo, pennantMat, pennantAnchors.length);
    pennants.name = "pe-phase1c-keep-pennants";
    pennants.userData.fxJitter = 1;
    pennants.castShadow = false;
    pennants.receiveShadow = false;
    pennants.userData.anchors = pennantAnchors;
    const dummy = new THREE.Object3D();
    const pc = new THREE.Color();
    for (let i = 0; i < pennantAnchors.length; i++) {
      const a = pennantAnchors[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.scale.setScalar(a.scale);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pennants.setMatrixAt(i, dummy.matrix);
      pc.set(a.color);
      pennants.setColorAt(i, pc);
    }
    pennants.instanceMatrix.needsUpdate = true;
    if (pennants.instanceColor) pennants.instanceColor.needsUpdate = true;

    protectVisibility(solidMesh);
    protectVisibility(glassMesh);
    protectVisibility(pennants);

    group.add(solidMesh, glassMesh, pennants);
    group.userData.pennants = pennants;
    return group;
  }

  function buildGatehouseDecor(THREE, sharedGlassMat) {
    const G = SPEC.gatehouse;
    const P = SPEC.palette;
    const group = new THREE.Group();
    group.name = "pe-phase1c-gatehouse-decor";

    const solid = createColorMerger(THREE, false);
    const glass = createColorMerger(THREE, true);
    const cz = G.centerZ;

    [-1, 1].forEach(function (side) {
      const tx = side * G.towerOffsetX;
      // Stepped tower plinth + tapered shaft (outer width = 2 * (2.10 + 1.00) = 6.20 u)
      solid.append(new THREE.CylinderGeometry(G.towerBaseRadius, G.towerBaseRadius, 0.85, 16), P.plinth, tx, 0.425, cz);
      solid.append(new THREE.CylinderGeometry(0.86, 0.96, G.towerHeight - 0.6, 16), P.masonry, tx, 0.85 + (G.towerHeight - 0.6) * 0.5, cz);
      // Stepped parapet gallery ledge supporting merlons cleanly below spire cone base (5.56 u)
      solid.append(new THREE.CylinderGeometry(G.parapetLedgeOuterR, 0.98, 0.28, 16), P.gold, tx, G.parapetLedgeY, cz);
      // Seated merlons: top=5.52 u strictly below spireBaseY=5.56 u (zero cone overlap!)
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        solid.append(
          new THREE.BoxGeometry(0.28, G.merlonHeight, 0.24),
          P.trim,
          tx + Math.cos(ang) * G.merlonRadius,
          G.merlonCenterY,
          cz + Math.sin(ang) * G.merlonRadius,
          0,
          -ang,
          0
        );
      }
      // Tall fairytale spire cone starting at y=5.56 u + gold finial sphere apex at 7.90 u
      solid.append(new THREE.ConeGeometry(G.spireBaseRadius, G.spireHeight, 16), side < 0 ? P.roofBlue : P.roofPink, tx, G.spireBaseY + G.spireHeight * 0.5, cz);
      solid.append(new THREE.SphereGeometry(G.finialRadius, 10, 8), P.gold, tx, G.finialCenterY, cz);

      // Front jewel-toned stained-glass lancet windows facing drawbridge
      glass.append(new THREE.BoxGeometry(0.38, 1.05, 0.12), side < 0 ? P.glassSapphire : P.glassRuby, tx, 3.45, cz + 0.92);
      solid.append(new THREE.BoxGeometry(0.48, 0.12, 0.18), P.trim, tx, 2.9, cz + 0.94);
      solid.append(new THREE.BoxGeometry(0.06, 1.05, 0.15), P.glassMullion, tx, 3.45, cz + 0.94);

      // Small side-panel jewel-toned stained-glass lancets (right & left outer flanks, 0 extra draw calls)
      const sideX = tx + side * 0.93;
      glass.append(new THREE.BoxGeometry(0.12, 0.88, 0.34), side < 0 ? P.glassEmerald : P.glassAmber, sideX, 3.25, cz);
      solid.append(new THREE.BoxGeometry(0.18, 0.12, 0.44), P.trim, sideX + side * 0.02, 2.78, cz);
      solid.append(new THREE.BoxGeometry(0.15, 0.88, 0.06), P.glassMullion, sideX + side * 0.02, 3.25, cz);

      // Outer/rear plinth skirt around tower foot to block striped brick peek beside left tower foot
      // Raised to 3.22 u so the cream skirt covers v54-bridge-abut (top 3.18 u) beside both tower feet.
      solid.append(new THREE.BoxGeometry(1.25, 3.22, 2.35), P.plinth, tx + side * 1.12, 1.61, cz - 0.55);
    });

    // Stepped center arch bridge above inner 2.20 u plinth-to-plinth x 3.35 u clear doorway
    solid.append(new THREE.BoxGeometry(G.doorwayWidth + 0.75, 1.15, 1.45), P.masonryAlt, 0, G.doorwayHeight + 0.72, cz);
    solid.append(new THREE.BoxGeometry(G.doorwayWidth + 0.45, 0.38, 1.2), P.trim, 0, G.doorwayHeight + 1.45, cz);
    solid.append(new THREE.TorusGeometry(G.doorwayWidth * 0.5, 0.15, 8, 22, Math.PI), P.gold, 0, G.doorwayHeight - 0.15, cz + 0.72);

    // Inner arch reveal piers outside ±1.10 u (preserves clear 2.20 u plinth doorway)
    [-1.24, 1.24].forEach(function (rx) {
      solid.append(new THREE.BoxGeometry(0.28, G.doorwayHeight + 0.15, 1.55), P.masonryAlt, rx, (G.doorwayHeight + 0.15) * 0.5, cz + 0.2);
    });


    const heart = new THREE.Shape();
    heart.moveTo(0, -0.35);
    heart.bezierCurveTo(-0.55, 0.05, -0.35, 0.5, 0, 0.25);
    heart.bezierCurveTo(0.35, 0.5, 0.55, 0.05, 0, -0.35);
    solid.append(new THREE.ExtrudeGeometry(heart, { depth: 0.12, bevelEnabled: false }), P.roofPink, 0, G.doorwayHeight + 0.85, cz + 0.76);

    // Bridge merlons merged directly into solid mesh (0 extra draw calls!)
    for (let x = -1.05; x <= 1.06; x += 0.525) {
      solid.append(new THREE.BoxGeometry(0.32, 0.32, 0.26), P.trim, x, G.doorwayHeight + 1.8, cz + 0.42);
    }

    const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const glassMat = sharedGlassMat || new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: new THREE.Color(P.glassEmissive),
      emissiveIntensity: 0.45
    });
    const solidMesh = solid.build("pe-phase1c-gatehouse-solid", solidMat);
    const glassMesh = glass.build("pe-phase1c-gatehouse-glass", glassMat);
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = false;

    protectVisibility(solidMesh);
    protectVisibility(glassMesh);

    group.add(solidMesh, glassMesh);
    return group;
  }

  function buildPortcullisBacking(THREE) {
    const G = SPEC.gatehouse;
    const geo = new THREE.BoxGeometry(G.backingWidth, G.backingHeight, 0.24);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const mat = new THREE.MeshLambertMaterial({ color: SPEC.palette.archShadow });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = "pe-phase1c-portcullis-backing";
    mesh.position.set(0, G.backingHeight * 0.5, G.backingZ);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = true;
    // v54-bridge-abut pink brick crosses the left opening in front of the rear backing (abutment z≈5.35, backing z=4.52).
    // A child shield just behind the portcullis (z≈5.46) and in front of that abutment hides when the backing hides.
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(2.84, G.backingHeight, 0.08),
      new THREE.MeshLambertMaterial({ color: SPEC.palette.archShadow })
    );
    shield.name = "pe-phase1c-portcullis-shield";
    shield.position.set(0, 0, 5.46 - G.backingZ);
    shield.castShadow = false;
    shield.receiveShadow = true;
    mesh.add(shield);
    return mesh;
  }

  // Synchronizes retractable shadow-stone backing panel with v34-portcullis open/closed state.
  function syncPortcullisBacking(backingMesh, portcullisObj) {
    if (!backingMesh) return false;
    if (!portcullisObj) {
      backingMesh.visible = true;
      return true;
    }
    const G = SPEC.gatehouse;
    const py = portcullisObj.position ? Number(portcullisObj.position.y) : G.portcullisClosedY;
    const isClosed = portcullisObj.visible !== false && py <= (G.portcullisClosedY + G.portcullisOpenThreshold);
    backingMesh.visible = isClosed;
    return isClosed;
  }

  function isBatchExcludedNode(obj, princess) {
    let p = obj;
    while (p) {
      if (p === princess) return true;
      const n = String(p.name || "").toLowerCase();
      if (
        n === "v34-biscuit" || n === "v34-moat" || n === "v34-portcullis" || n === "v34-drawbridge" ||
        n === "v54-world" || n === "v53-inside" || n === "v53-panorama" ||
        n === "v55-world" || n === "v56-world" || n === "v57-world" ||
        n === "sunridge-world" || n === "stream-drops" || n === "pe-contact" ||
        n === "pe-phase1c-portcullis-shield" || n === "pe-phase1c-portcullis-backing" ||
        n === "v52-sign-pivot" ||
        n.indexOf("pe-phase1c-") === 0 || n.indexOf("v4-") === 0 || n.indexOf("plot") >= 0 ||
        n.indexOf("swan") >= 0 || n.indexOf("duck") >= 0 || n.indexOf("fish") >= 0 ||
        n.indexOf("water") >= 0 || n.indexOf("ripple") >= 0 || n.indexOf("spout") >= 0 || n.indexOf("drop") >= 0 ||
        n.indexOf("chain") >= 0 || n.indexOf("build") >= 0
      ) {
        return true;
      }
      if (p.userData && (p.userData.flag || p.userData.ph != null || p.userData.bob || p.userData.anim || p.userData.fxJitter || p.userData.v54shell || p.userData.v52yaw)) {
        return true;
      }
      p = p.parent;
    }
    return false;
  }

  function isBatchEligibleMesh(o, princess, B, tmpPos) {
    if (!o || !o.isMesh || !o.visible) return false;
    if (o.isInstancedMesh || o.isSkinnedMesh || o.isSprite || o.isLine || o.isPoints) return false;
    if (isBatchExcludedNode(o, princess)) return false;

    const mat = o.material;
    if (!mat || Array.isArray(mat)) return false;
    // Strict material matching: MeshLambertMaterial ONLY (never convert Basic, Phong, Shader, or Standard/PBR).
    if (mat.type !== B.allowedMaterialType) return false;
    if (mat.map || mat.emissiveMap || mat.transparent || mat.alphaTest || mat.uniforms) return false;
    if (mat.vertexColors && !B.allowVertexColors) return false;
    if (mat.side === 2) return false;
    if (mat.emissive && ((mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.05)) return false;

    const g = o.geometry;
    if (!g || !g.attributes || !g.attributes.position) return false;
    if (mat.vertexColors && !g.attributes.color) return false;
    const vCount = g.index ? g.index.count : g.attributes.position.count;
    if (vCount <= 0 || vCount > B.maxVertsPerMesh) return false;

    if (typeof g.computeBoundingSphere === "function" && !g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingSphere || g.boundingSphere.radius > B.maxSphereRadius) return false;

    if (tmpPos && typeof o.getWorldPosition === "function") {
      o.getWorldPosition(tmpPos);
      if (Math.hypot(tmpPos.x, tmpPos.z) > B.maxWorldDist) return false;
    }
    return true;
  }

  // Safely identifies & names unnamed static courtyard <Group> containers in scene.children
  // without touching locked v54.js or animated/player groups.
  function tagCourtyardStaticGroup(scene, princess) {
    const tagged = [];
    if (!scene || !Array.isArray(scene.children)) return tagged;
    const B = SPEC.batching;
    for (let i = 0; i < scene.children.length; i++) {
      const ch = scene.children[i];
      if (!ch || !ch.isGroup || ch.name || ch === princess) continue;
      if (isBatchExcludedNode(ch, princess)) continue;
      if (typeof ch.traverse !== "function") continue;
      let hasForbidden = false;
      let eligibleCount = 0;
      ch.traverse(function (o) {
        if (!o || o === ch) return;
        if (o === princess || o.name === "pe-contact") { hasForbidden = true; return; }
        if (isBatchEligibleMesh(o, princess, B, null)) eligibleCount++;
      });
      if (!hasForbidden && eligibleCount >= 4) {
        ch.name = "pe-courtyard-static";
        tagged.push(ch);
      }
    }
    return tagged;
  }

  function disposeMeshResources(m, stats, disposedMatSet) {
    if (!m) return;
    if (m.geometry && typeof m.geometry.dispose === "function") {
      m.geometry.dispose();
      if (stats) stats.disposedGeometries++;
    }
    if (m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (let mi = 0; mi < mats.length; mi++) {
        const mat = mats[mi];
        if (!mat) continue;
        if (isSharedMaterial(mat)) {
          if (stats) stats.skippedSharedMaterials++;
          continue;
        }
        if (disposedMatSet) {
          if (disposedMatSet.has(mat)) continue;
          disposedMatSet.add(mat);
        }
        if (mat.map && typeof mat.map.dispose === "function") mat.map.dispose();
        if (mat.emissiveMap && typeof mat.emissiveMap.dispose === "function") mat.emissiveMap.dispose();
        if (typeof mat.dispose === "function") {
          mat.dispose();
          if (stats) stats.disposedMaterials++;
        }
      }
    }
  }

  function isStaticLambertMaterial(mat, g, B) {
    if (!mat || Array.isArray(mat)) return false;
    if (mat.type !== B.allowedMaterialType) return false;
    if (mat.map || mat.emissiveMap || mat.transparent || mat.alphaTest || mat.uniforms) return false;
    if (mat.vertexColors && !B.allowVertexColors) return false;
    if (mat.side === 2) return false;
    if (mat.emissive && ((mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.05)) return false;
    if (!g || !g.attributes || !g.attributes.position) return false;
    if (mat.vertexColors && !g.attributes.color) return false;
    return true;
  }

  // Strictly matches ONLY direct static MeshLambertMaterial mesh children of v34-moat
  // (never traverses nested Groups such as animated swans, fish, lilypads, lotus, key, gatehouse, or biscuit).
  function isMoatDirectStaticMesh(o, moatGrp, princess, B, tmpPos) {
    if (!o || !moatGrp || o.parent !== moatGrp || !o.isMesh || !o.visible || o === princess) return false;
    if (o.isInstancedMesh || o.isSkinnedMesh || o.isSprite || o.isLine || o.isPoints) return false;
    const n = String(o.name || "").toLowerCase();
    if (
      n === "v34-portcullis" || n === "v34-drawbridge" || n === "v52-sign-pivot" || n === "pe-contact" ||
      n.indexOf("pe-phase1c-") === 0 || n.indexOf("v4-") === 0 || n.indexOf("plot") >= 0 ||
      n.indexOf("swan") >= 0 || n.indexOf("duck") >= 0 || n.indexOf("fish") >= 0 ||
      n.indexOf("water") >= 0 || n.indexOf("ripple") >= 0 || n.indexOf("spout") >= 0 || n.indexOf("drop") >= 0 ||
      n.indexOf("chain") >= 0 || n.indexOf("build") >= 0
    ) {
      return false;
    }
    if (o.userData && (o.userData.flag || o.userData.ph != null || o.userData.bob || o.userData.anim || o.userData.fxJitter || o.userData.v54shell || o.userData.v52yaw)) {
      return false;
    }
    const g = o.geometry;
    if (!isStaticLambertMaterial(o.material, g, B)) return false;
    const vCount = g.index ? g.index.count : g.attributes.position.count;
    if (vCount <= 0 || vCount > B.maxVertsPerMesh) return false;
    if (typeof g.computeBoundingSphere === "function" && !g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingSphere || g.boundingSphere.radius > 15.0) return false;
    if (tmpPos && typeof o.getWorldPosition === "function") {
      o.getWorldPosition(tmpPos);
      if (Math.hypot(tmpPos.x, tmpPos.z) > B.maxWorldDist) return false;
    }
    return true;
  }

  // Safely merges static untextured MeshLambertMaterial sibling meshes inside v34-biscuit's
  // rigid animated subgroups (e.g. body & head from chars.js fillCorgi) in local space,
  // preserving group transforms/animations (body.scale.y, head.rotation.z, legs, tail).
  function batchCorgiRigidParts(THREE, scene, disposeStats, disposedMatSet) {
    const result = { mergedCount: 0, batchMeshes: 0, vertexCount: 0 };
    if (!scene || typeof scene.getObjectByName !== "function") return result;
    const biscuit = scene.getObjectByName("v34-biscuit");
    if (!biscuit || !Array.isArray(biscuit.children)) return result;
    const B = SPEC.batching;
    for (let i = 0; i < biscuit.children.length; i++) {
      const grp = biscuit.children[i];
      if (!grp || !grp.isGroup || !Array.isArray(grp.children)) continue;
      if (grp.userData && (grp.userData.v52yaw || grp.userData.ph != null || grp.userData.bob || grp.userData.anim || grp.userData.fxJitter)) continue;
      const gn = String(grp.name || "").toLowerCase();
      if (gn.indexOf("pe-phase1c-") === 0 || gn === "pe-contact") continue;
      const eligible = [];
      for (let j = 0; j < grp.children.length; j++) {
        const m = grp.children[j];
        if (!m || !m.isMesh || !m.visible) continue;
        if (m.isInstancedMesh || m.isSkinnedMesh || m.isSprite || m.isLine || m.isPoints) continue;
        if (m.userData && (m.userData.part || m.userData.flag || m.userData.ph != null || m.userData.bob || m.userData.anim || m.userData.fxJitter || m.userData.v52yaw)) continue;
        const mn = String(m.name || "").toLowerCase();
        if (mn.indexOf("pe-phase1c-") === 0 || mn === "pe-contact") continue;
        if (!isStaticLambertMaterial(m.material, m.geometry, B)) continue;
        if (!m.matrix) continue;
        eligible.push(m);
      }
      if (eligible.length < 2) continue;
      const merger = createColorMerger(THREE, false);
      const merged = [];
      for (let j = 0; j < eligible.length; j++) {
        const m = eligible[j];
        if (typeof m.updateMatrix === "function") m.updateMatrix();
        if (merger.appendWorldMesh(m, m.matrix)) merged.push(m);
      }
      if (merged.length < 2 || merger.getVertexCount() === 0) continue;
      const batchMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const batchName = "pe-phase1c-biscuit-batch-" + result.batchMeshes;
      const batchMesh = merger.build(batchName, batchMat);
      batchMesh.castShadow = false;
      batchMesh.receiveShadow = true;
      batchMesh.userData.mergedCount = merged.length;
      if (typeof grp.add === "function") grp.add(batchMesh);
      else grp.children.push(batchMesh);
      for (let j = 0; j < merged.length; j++) {
        const m = merged[j];
        m.visible = false;
        if (typeof grp.remove === "function") grp.remove(m);
        disposeMeshResources(m, disposeStats, disposedMatSet);
      }
      result.mergedCount += merged.length;
      result.batchMeshes++;
      result.vertexCount += merger.getVertexCount();
    }
    return result;
  }

  // Strictly allowlisted batching: merges static MeshLambertMaterial meshes from real live allowlisted
  // groups, top-level v52-post / v52-rail meshes, and direct static v34-moat children into
  // pe-phase1c-static-batch, plus local-space rigid subgroups inside v34-biscuit.
  function batchStaticCourtyardMeshes(THREE, scene) {
    if (!scene || scene.getObjectByName("pe-phase1c-static-batch")) return 0;
    const PE = root && root.PrincessExplorer;
    const princess = PE ? PE.princess : null;
    const B = SPEC.batching;
    if (typeof scene.updateMatrixWorld === "function") scene.updateMatrixWorld(true);
    tagCourtyardStaticGroup(scene, princess);

    const allowSet = {};
    for (let gi = 0; gi < B.allowlistGroups.length; gi++) {
      allowSet[B.allowlistGroups[gi]] = true;
    }
    const tmpPos = THREE.Vector3 ? new THREE.Vector3() : null;
    const candidates = [];
    const seen = new Set();
    const visitNode = function (o) {
      if (candidates.length >= B.maxBatchedMeshes) return;
      if (seen.has(o)) return;
      if (!isBatchEligibleMesh(o, princess, B, tmpPos)) return;
      seen.add(o);
      candidates.push(o);
    };

    const roots = [];
    if (Array.isArray(scene.children)) {
      for (let i = 0; i < scene.children.length; i++) {
        const ch = scene.children[i];
        if (ch && allowSet[ch.name]) roots.push(ch);
      }
    } else if (typeof scene.getObjectByName === "function") {
      for (let gi = 0; gi < B.allowlistGroups.length; gi++) {
        const grp = scene.getObjectByName(B.allowlistGroups[gi]);
        if (grp) roots.push(grp);
      }
    }

    for (let ri = 0; ri < roots.length; ri++) {
      const node = roots[ri];
      if (!node) continue;
      if (node.isMesh) {
        visitNode(node);
      } else if (typeof node.traverse === "function") {
        node.traverse(visitNode);
      }
    }

    // Direct static mesh children of v34-moat only (never animated child Groups).
    const moatGrp = typeof scene.getObjectByName === "function" ? scene.getObjectByName("v34-moat") : null;
    if (moatGrp && Array.isArray(moatGrp.children)) {
      for (let mi = 0; mi < moatGrp.children.length; mi++) {
        if (candidates.length >= B.maxBatchedMeshes) break;
        const mc = moatGrp.children[mi];
        if (seen.has(mc)) continue;
        if (isMoatDirectStaticMesh(mc, moatGrp, princess, B, tmpPos)) {
          seen.add(mc);
          candidates.push(mc);
        }
      }
    }

    const disposeStats = { disposedGeometries: 0, disposedMaterials: 0, skippedSharedMaterials: 0 };
    const disposedMatSet = new Set();
    const corgiRes = batchCorgiRigidParts(THREE, scene, disposeStats, disposedMatSet);

    if (candidates.length < 4 && corgiRes.mergedCount === 0) return 0;

    const merged = [];
    const groupCounts = {};
    let moatMergedCount = 0;
    let merger = null;
    if (candidates.length >= 4) {
      merger = createColorMerger(THREE, false);
      for (let i = 0; i < candidates.length; i++) {
        const m = candidates[i];
        if (merger.appendWorldMesh(m, m.matrixWorld)) {
          merged.push(m);
          const isMoatDirect = moatGrp && m.parent === moatGrp;
          if (isMoatDirect) moatMergedCount++;
          const key = m.name || (m.parent && m.parent.name) || "pe-courtyard-static";
          groupCounts[key] = (groupCounts[key] || 0) + 1;
        }
      }
    }
    if (merged.length < 4 && corgiRes.mergedCount === 0) return 0;

    if (merged.length >= 4 && merger && merger.getVertexCount() > 0) {
      const batchMat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const batchMesh = merger.build("pe-phase1c-static-batch", batchMat);
      protectVisibility(batchMesh);
      scene.add(batchMesh);
      for (let i = 0; i < merged.length; i++) {
        const m = merged[i];
        m.visible = false;
        if (m.parent && typeof m.parent.remove === "function") m.parent.remove(m);
        disposeMeshResources(m, disposeStats, disposedMatSet);
      }
      if (corgiRes.mergedCount > 0) groupCounts["v34-biscuit-rigid"] = corgiRes.mergedCount;
      const worldDrawDelta = -(merged.length - 1);
      const biscuitDrawDelta = -Math.max(0, corgiRes.mergedCount - corgiRes.batchMeshes);
      const stats = {
        mergedCount: merged.length,
        moatMergedCount: moatMergedCount,
        biscuitMergedCount: corgiRes.mergedCount,
        biscuitBatchCount: corgiRes.batchMeshes,
        totalMergedCount: merged.length + corgiRes.mergedCount,
        worldDrawDelta: worldDrawDelta,
        biscuitDrawDelta: biscuitDrawDelta,
        drawDelta: worldDrawDelta + biscuitDrawDelta,
        vertexCount: merger.getVertexCount() + corgiRes.vertexCount,
        disposedGeometries: disposeStats.disposedGeometries,
        disposedMaterials: disposeStats.disposedMaterials,
        skippedSharedMaterials: disposeStats.skippedSharedMaterials,
        groups: groupCounts
      };
      batchMesh.userData.mergedCount = stats.mergedCount;
      batchMesh.userData.batchStats = stats;
      api.lastBatchStats = stats;
      if (root) root.__pePr2BatchStats = stats;
      return merged.length + corgiRes.mergedCount;
    }

    if (corgiRes.mergedCount > 0) {
      groupCounts["v34-biscuit-rigid"] = corgiRes.mergedCount;
      const biscuitDrawDelta = -Math.max(0, corgiRes.mergedCount - corgiRes.batchMeshes);
      const stats = {
        mergedCount: 0,
        moatMergedCount: 0,
        biscuitMergedCount: corgiRes.mergedCount,
        biscuitBatchCount: corgiRes.batchMeshes,
        totalMergedCount: corgiRes.mergedCount,
        worldDrawDelta: 0,
        biscuitDrawDelta: biscuitDrawDelta,
        drawDelta: biscuitDrawDelta,
        vertexCount: corgiRes.vertexCount,
        disposedGeometries: disposeStats.disposedGeometries,
        disposedMaterials: disposeStats.disposedMaterials,
        skippedSharedMaterials: disposeStats.skippedSharedMaterials,
        groups: groupCounts
      };
      api.lastBatchStats = stats;
      if (root) root.__pePr2BatchStats = stats;
      return corgiRes.mergedCount;
    }
    return 0;
  }

  // JOH-112 self-fix: the Moat Swan Boats dock (care-swans) is built from ~47 small
  // unbatched meshes and only exists once swans are owned, so the swan-exit landing
  // (right beside the dock) sat at ~453 draws. Merge the static dock meshes into one
  // vertex-coloured mesh on care-swans, and the parked boat's rigid Lambert / Phong
  // parts into one mesh each on care-swan-boat (the boat group keeps its bob/sway).
  // Wake, ripple, mapped/transparent/DoubleSide meshes and meshes with children stay.
  function batchSwanDock(THREE, scene) {
    if (!THREE || !scene || typeof scene.getObjectByName !== "function") return 0;
    const g = scene.getObjectByName("care-swans");
    if (!g || g.userData.peJoh112SwanBatch) return 0;
    const boat = typeof g.getObjectByName === "function" ? g.getObjectByName("care-swan-boat") : null;
    function chainVisible(o) { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; }
    function eligible(m, allowPhong) {
      if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !chainVisible(m)) return false;
      if (m.children && m.children.length) return false;
      const mat = m.material;
      if (!mat || Array.isArray(mat)) return false;
      if (!(mat.type === "MeshLambertMaterial" || (allowPhong && mat.type === "MeshPhongMaterial"))) return false;
      if (mat.map || mat.transparent || mat.alphaTest || mat.side === 2 || !mat.color) return false;
      const n = String(m.name || "");
      if (n === "care-swan-wake" || n === "care-swan-ripple") return false;
      return !!(m.geometry && m.geometry.attributes && m.geometry.attributes.position);
    }
    function mergeInto(parent, meshes, name, MaterialCtor) {
      if (!parent || meshes.length < 2) return 0;
      parent.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
      const pos = [], nor = [], col = [];
      const c = new THREE.Color();
      const nm = new THREE.Matrix3();
      const v = new THREE.Vector3();
      for (let k = 0; k < meshes.length; k++) {
        const m = meshes[k];
        const local = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
        nm.getNormalMatrix(local);
        const gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        if (!gg.attributes.normal) gg.computeVertexNormals();
        c.copy(m.material.color);
        for (let i = 0; i < gg.attributes.position.count; i++) {
          v.fromBufferAttribute(gg.attributes.position, i).applyMatrix4(local);
          pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(gg.attributes.normal, i).applyMatrix3(nm).normalize();
          nor.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
        gg.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, new MaterialCtor({ vertexColors: true }));
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData.mergedCount = meshes.length;
      parent.add(mesh);
      for (let k = 0; k < meshes.length; k++) meshes[k].visible = false;
      return meshes.length;
    }
    const dock = [], boatL = [], boatP = [];
    g.traverse(function (o) {
      if (!o.isMesh) return;
      let inBoat = false;
      for (let q = o; q && q !== g; q = q.parent) { if (q === boat) inBoat = true; }
      if (inBoat) {
        if (eligible(o, true)) (o.material.type === "MeshPhongMaterial" ? boatP : boatL).push(o);
      } else if (o.parent === g || (o.parent && o.parent.parent === g)) {
        if (eligible(o, false)) dock.push(o);
      }
    });
    let merged = 0;
    merged += mergeInto(g, dock, "pe-joh112-swandock-batch", THREE.MeshLambertMaterial);
    if (boat) {
      merged += mergeInto(boat, boatL, "pe-joh112-swanboat-batch", THREE.MeshLambertMaterial);
      merged += mergeInto(boat, boatP, "pe-joh112-swanboat-phong-batch", THREE.MeshPhongMaterial);
    }
    g.userData.peJoh112SwanBatch = 1;
    return merged;
  }

  function syncHomeBatch(scene, THREE) {
    if (!scene) return null;
    const indoors = isPlayerInCastle();
    let batch = typeof scene.getObjectByName === "function" ? scene.getObjectByName("pe-phase1c-static-batch") : null;
    if (!batch && !indoors && THREE) {
      batchStaticCourtyardMeshes(THREE, scene);
      batch = typeof scene.getObjectByName === "function" ? scene.getObjectByName("pe-phase1c-static-batch") : null;
    }
    if (batch) batch.visible = !indoors;
    if (!indoors) batchSwanDock(THREE || (typeof PrincessExplorer !== "undefined" && PrincessExplorer.gfx43 && PrincessExplorer.gfx43.THREE), scene);
    return batch;
  }

  function expandShadowFrustum(scene) {
    let adjusted = false;
    const S = SPEC.shadow;
    scene.traverse(function (obj) {
      if (!obj || !obj.isDirectionalLight || !obj.castShadow || !obj.shadow || !obj.shadow.camera) return;
      const cam = obj.shadow.camera;
      if (cam.right < S.minExtent || cam.left > -S.minExtent || cam.top < S.minExtent || cam.bottom > -S.minExtent || cam.far < S.minFar) {
        cam.left = Math.min(cam.left, -S.minExtent);
        cam.right = Math.max(cam.right, S.minExtent);
        cam.top = Math.max(cam.top, S.minExtent);
        cam.bottom = Math.min(cam.bottom, -S.minExtent);
        cam.far = Math.max(cam.far, S.minFar);
        obj.shadow.bias = S.bias;
        obj.shadow.normalBias = S.normalBias;
        cam.updateProjectionMatrix();
        adjusted = true;
      }
    });
    return adjusted;
  }

  function upgradeRuntime() {
    const PE = root && root.PrincessExplorer;
    if (!PE || !PE.scene || !PE.gfx43 || !PE.gfx43.THREE) return false;
    if (PE.scene.getObjectByName("pe-phase1c-keep")) return true;

    const THREE = PE.gfx43.THREE;
    const scene = PE.scene;
    const glassTex = createStainedGlassTexture(THREE);
    const sharedGlassMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: glassTex || undefined,
      emissive: new THREE.Color(SPEC.palette.glassEmissive),
      emissiveMap: glassTex || undefined,
      emissiveIntensity: glassTex ? 0.55 : 0.45
    });

    // 1. Replace legacy castle keep children with the merged/protected Phase 1C keep.
    let legacyKeep = null;
    for (let i = 0; i < scene.children.length; i++) {
      const ch = scene.children[i];
      if (ch && ch.isGroup && ch.children && ch.children.some(function (m) { return m.userData && m.userData.flag; })) {
        legacyKeep = ch;
        break;
      }
    }
    const newKeep = buildKeepGroup(THREE, sharedGlassMat);
    if (legacyKeep) {
      disposeAndRemoveChildren(legacyKeep, {});
      legacyKeep.add(newKeep);
    } else {
      scene.add(newKeep);
    }

    // 2. Upgrade v34-gatehouse decorative meshes while preserving v34-portcullis & v34-drawbridge.
    const gate = scene.getObjectByName("v34-gatehouse");
    let portcullisObj = null;
    let portcullisBacking = null;
    if (gate) {
      disposeAndRemoveChildren(gate, {
        "v34-portcullis": true,
        "v34-drawbridge": true,
        "pe-phase1c-gatehouse-decor": true,
        "pe-phase1c-portcullis-backing": true
      });
      gate.add(buildGatehouseDecor(THREE, sharedGlassMat));
      portcullisObj = gate.getObjectByName ? gate.getObjectByName("v34-portcullis") : null;
      portcullisBacking = buildPortcullisBacking(THREE);
      gate.add(portcullisBacking);
      syncPortcullisBacking(portcullisBacking, portcullisObj);
    }

    // 3. Batch redundant static courtyard/fence meshes into pe-phase1c-static-batch.
    batchStaticCourtyardMeshes(THREE, scene);
    const staticBatch = scene.getObjectByName("pe-phase1c-static-batch");

    // 4. Shift castle zone sign sprite (21.2 u) & earned star (23.8 u) synchronously above the 19.2 u finial.
    if (PE.zones && PE.zones.castle) {
      var markerDeltaY = SPEC.keep.signHeight - SPEC.keep.legacySignBaseY;
      liftMarkerHeight(PE.zones.castle.sprite, markerDeltaY);
      liftMarkerHeight(PE.zones.castle.star, markerDeltaY);
    }

    // 5. Minimal shadow-camera frustum/bias expansion for crisp 19.2 u spire shadows.
    expandShadowFrustum(scene);

    // 6. Reduced-motion / __videoPause gated pennant wave animation.
    const pennants = newKeep.userData.pennants;
    if (pennants && !root.__pePhase1cRafActive) {
      root.__pePhase1cRafActive = true;
      const dummy = new THREE.Object3D();
      const anchors = pennants.userData.anchors || [];
      let rafId = 0;
      const tick = function (now) {
        if (portcullisBacking) syncPortcullisBacking(portcullisBacking, portcullisObj);
        if (staticBatch) staticBatch.visible = !isPlayerInCastle();
        const pocket = scene.getObjectByName("v53-inside");
        if (pocket) pocket.visible = isPlayerInCastle();
        if (!isMotionPaused()) {
          const t = (now || 0) * 0.001;
          for (let i = 0; i < anchors.length; i++) {
            const a = anchors[i];
            dummy.position.set(a.x, a.y, a.z);
            dummy.scale.setScalar(a.scale);
            dummy.rotation.set(0, Math.sin(t * 2.8 + i * 1.15) * 0.28, Math.sin(t * 1.7 + i) * 0.04);
            dummy.updateMatrix();
            pennants.setMatrixAt(i, dummy.matrix);
          }
          pennants.instanceMatrix.needsUpdate = true;
        }
        rafId = root.requestAnimationFrame ? root.requestAnimationFrame(tick) : 0;
      };
      if (root.requestAnimationFrame) rafId = root.requestAnimationFrame(tick);
      root.__pePhase1cStop = function () {
        if (rafId && root.cancelAnimationFrame) root.cancelAnimationFrame(rafId);
        root.__pePhase1cRafActive = false;
      };
    }

    return true;
  }

  const api = {
    SPEC,
    isMotionPaused,
    isPlayerInCastle,
    protectVisibility,
    liftMarkerHeight,
    isSharedMaterial,
    disposeAndRemoveChildren,
    tagCourtyardStaticGroup,
    batchStaticCourtyardMeshes,
    syncHomeBatch,
    lastBatchStats: null,
    upgradeRuntime,
    buildKeepGroup,
    buildGatehouseDecor,
    buildPortcullisBacking,
    syncPortcullisBacking,
    expandShadowFrustum
  };

  if (root) root.PECastleUpgrade = api;

  if (typeof document !== "undefined") {
    const boot = function () {
      let tries = 0;
      const attempt = function () {
        if (upgradeRuntime() || tries++ > 40) return;
        setTimeout(attempt, 150);
      };
      attempt();
    };
    function keepInteriorSnap() {
      const PE = root.PrincessExplorer;
      if (!PE || typeof PE.snapCamera !== "function" || PE.snapCamera._joh110) return;
      const orig = PE.snapCamera.bind(PE);
      const wrapped = function () {
        const out = orig.apply(PE, arguments);
        const c = PE.v3 && PE.v3.castle;
        if (c && c.inCastle && typeof c.placeInteriorCamera === "function" && PE.camera) {
          c.placeInteriorCamera(PE.camera);
        }
        return out;
      };
      wrapped._joh110 = 1;
      PE.snapCamera = wrapped;
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
      boot();
    }
    function keepInteriorFade() {
      const PE = root.PrincessExplorer;
      if (!PE || typeof PE.v51fade !== "function" || PE.v51fade._joh110) return;
      const orig = PE.v51fade.bind(PE);
      const wrapped = function () {
        const c = PE.v3 && PE.v3.castle;
        const cam = PE.camera;
        const indoors = !!(c && c.inCastle && cam);
        const px = indoors ? cam.position.x : 0;
        const py = indoors ? cam.position.y : 0;
        const pz = indoors ? cam.position.z : 0;
        const qx = indoors ? cam.quaternion.x : 0;
        const qy = indoors ? cam.quaternion.y : 0;
        const qz = indoors ? cam.quaternion.z : 0;
        const qw = indoors ? cam.quaternion.w : 1;
        const out = orig.apply(PE, arguments);
        if (indoors && cam) {
          cam.position.set(px, py, pz);
          cam.quaternion.set(qx, qy, qz, qw);
        }
        return out;
      };
      wrapped._joh110 = 1;
      PE.v51fade = wrapped;
    }
    const snapTries = { n: 0 };
    const snapBoot = function () {
      keepInteriorSnap();
      keepInteriorFade();
      const PE = root.PrincessExplorer;
      const ready = PE && PE.snapCamera && PE.snapCamera._joh110 && PE.v51fade && PE.v51fade._joh110;
      if (!ready && snapTries.n++ < 40) setTimeout(snapBoot, 150);
    };
    snapBoot();
  }
})(typeof window !== "undefined" ? window : globalThis);
