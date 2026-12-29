/* Princess Explorer — JOH-134: Dynamic Sky / Time-of-Day presets pilot (PESky)
 * Classic browser script + CommonJS/Node-friendly factory (`module.exports` if present).
 *
 * Sets ONLY existing cheap scene parameters:
 *   - scene.background color
 *   - scene.fog color & near/far (or density for FogExp2)
 *   - hemisphere light color/groundColor/intensity
 *   - directional sun light color/intensity
 *   - renderer.toneMappingExposure
 *
 * Zero new lights, shadows, post-processing, or textures.
 * Draw calls: +0 in morning/day/golden, +1 max in twilight (single merged glow mesh).
 * Strictly WebGL2-compatible. Does NOT edit JOH-114 builders (pe-care-heroes.js).
 */
(function (root) {
  "use strict";

  var PRESET_ORDER = ["morning", "day", "golden", "twilight"];
  var DEFAULT_PRESET = "day";
  var DEFAULT_EASE_SEC = 1.5;
  var MAX_DT_SEC = 0.05;

  var PRESETS = {
    morning: {
      name: "morning",
      label: "Morning",
      icon: "\uD83C\uDF05",
      bg: "#cde8ff",
      fogColor: "#ffe8d6",
      fogNear: 72,
      fogFar: 210,
      fogDensity: 0.0045,
      hemiSky: "#e8f4ff",
      hemiGround: "#c9e49e",
      hemiIntensity: 1.28,
      sunColor: "#ffd9b0",
      sunIntensity: 1.92,
      exposure: 1.22,
      twilightGlow: 0
    },
    day: {
      name: "day",
      label: "Day",
      icon: "\u2600\uFE0F",
      bg: "#b3e0fa",
      fogColor: "#eef7ff",
      fogNear: 78,
      fogFar: 225,
      fogDensity: 0.004,
      hemiSky: "#f0f9ff",
      hemiGround: "#bfe29f",
      hemiIntensity: 1.32,
      sunColor: "#ffedd2",
      sunIntensity: 2.05,
      exposure: 1.26,
      twilightGlow: 0
    },
    golden: {
      name: "golden",
      label: "Golden",
      icon: "\uD83C\uDF07",
      bg: "#a9c8f5",
      fogColor: "#ffdfb3",
      fogNear: 68,
      fogFar: 200,
      fogDensity: 0.005,
      hemiSky: "#ffe4c4",
      hemiGround: "#b8c982",
      hemiIntensity: 1.18,
      sunColor: "#ffc47a",
      sunIntensity: 2.2,
      exposure: 1.24,
      twilightGlow: 0
    },
    twilight: {
      name: "twilight",
      label: "Twilight",
      icon: "\uD83C\uDF06",
      bg: "#6e82b8",
      fogColor: "#d2bdd8",
      fogNear: 64,
      fogFar: 195,
      fogDensity: 0.0055,
      hemiSky: "#ead8f2",
      hemiGround: "#b7c48a",
      hemiIntensity: 1.18,
      sunColor: "#ffbe8c",
      sunIntensity: 1.68,
      exposure: 1.16,
      twilightGlow: 1
    }
  };

  function hexToRgb(hex) {
    var clean = String(hex || "#ffffff").replace(/^#/, "");
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (!isFinite(n)) return { r: 1, g: 1, b: 1 };
    return {
      r: ((n >> 16) & 255) / 255,
      g: ((n >> 8) & 255) / 255,
      b: (n & 255) / 255
    };
  }

  function rgbToHex(r, g, b) {
    var cr = Math.max(0, Math.min(255, Math.round(r * 255)));
    var cg = Math.max(0, Math.min(255, Math.round(g * 255)));
    var cb = Math.max(0, Math.min(255, Math.round(b * 255)));
    return (
      "#" +
      cr.toString(16).padStart(2, "0") +
      cg.toString(16).padStart(2, "0") +
      cb.toString(16).padStart(2, "0")
    );
  }

  function lerpNum(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpHex(a, b, t) {
    var ca = hexToRgb(a);
    var cb = hexToRgb(b);
    return rgbToHex(lerpNum(ca.r, cb.r, t), lerpNum(ca.g, cb.g, t), lerpNum(ca.b, cb.b, t));
  }

  function cloneState(p) {
    return {
      bg: p.bg,
      fogColor: p.fogColor,
      fogNear: p.fogNear,
      fogFar: p.fogFar,
      fogDensity: p.fogDensity,
      hemiSky: p.hemiSky,
      hemiGround: p.hemiGround,
      hemiIntensity: p.hemiIntensity,
      sunColor: p.sunColor,
      sunIntensity: p.sunIntensity,
      exposure: p.exposure,
      twilightGlow: p.twilightGlow
    };
  }

  function interpolateState(from, to, t) {
    return {
      bg: lerpHex(from.bg, to.bg, t),
      fogColor: lerpHex(from.fogColor, to.fogColor, t),
      fogNear: lerpNum(from.fogNear, to.fogNear, t),
      fogFar: lerpNum(from.fogFar, to.fogFar, t),
      fogDensity: lerpNum(from.fogDensity, to.fogDensity, t),
      hemiSky: lerpHex(from.hemiSky, to.hemiSky, t),
      hemiGround: lerpHex(from.hemiGround, to.hemiGround, t),
      hemiIntensity: lerpNum(from.hemiIntensity, to.hemiIntensity, t),
      sunColor: lerpHex(from.sunColor, to.sunColor, t),
      sunIntensity: lerpNum(from.sunIntensity, to.sunIntensity, t),
      exposure: lerpNum(from.exposure, to.exposure, t),
      twilightGlow: lerpNum(from.twilightGlow, to.twilightGlow, t)
    };
  }

  function colorToHex(c, fallback) {
    if (!c) return fallback;
    if (typeof c === "string") return c;
    if (typeof c.getHexString === "function") return "#" + c.getHexString();
    if (typeof c.r === "number" && typeof c.g === "number" && typeof c.b === "number") {
      return rgbToHex(c.r, c.g, c.b);
    }
    return fallback;
  }

  function setColorObj(obj, hex) {
    if (!obj) return;
    if (typeof obj.set === "function") {
      obj.set(hex);
    } else if (typeof obj.setStyle === "function") {
      obj.setStyle(hex);
    } else {
      var rgb = hexToRgb(hex);
      obj.r = rgb.r;
      obj.g = rgb.g;
      obj.b = rgb.b;
    }
  }

  function detectActiveZone(pe) {
    if (!pe) return "home";
    if (pe.v55 && typeof pe.v55.world === "function" && pe.v55.world() === "frostmere") return "frostmere";
    if (pe.v56 && typeof pe.v56.world === "function" && pe.v56.world() === "cove") return "cove";
    if (pe.v57 && typeof pe.v57.world === "function" && pe.v57.world() === "blossomvale") return "blossomvale";
    if (pe.sunridge && typeof pe.sunridge.world === "function" && pe.sunridge.world() === "sunridge") return "sunridge";
    if (pe.v3 && pe.v3.castle && pe.v3.castle.inCastle) return "castle";
    return "home";
  }

  function resolveLights(pe) {
    var hemi = pe && pe.hemi ? pe.hemi : null;
    var sun = pe && pe.sun ? pe.sun : null;
    if ((!hemi || !sun) && pe && pe.scene && Array.isArray(pe.scene.children)) {
      for (var i = 0; i < pe.scene.children.length; i++) {
        var child = pe.scene.children[i];
        if (!child) continue;
        if (!hemi && child.isHemisphereLight) hemi = child;
        if (!sun && child.isDirectionalLight) {
          if (!sun || child.intensity > sun.intensity) sun = child;
        }
      }
    }
    return { hemi: hemi, sun: sun };
  }

  function mergeGlowGeometries(THREE, parts) {
    var totalVerts = 0;
    var totalIdx = 0;
    var prepared = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var g = p.geo;
      if (!g || !g.attributes || !g.attributes.position) continue;
      if (p.matrix) g.applyMatrix4(p.matrix);
      var nonIndexed = g.index ? g.toNonIndexed() : g;
      var pos = nonIndexed.attributes.position;
      totalVerts += pos.count;
      totalIdx += pos.count;
      prepared.push(nonIndexed);
      if (nonIndexed !== g && typeof g.dispose === "function") g.dispose();
    }
    if (!totalVerts) return null;
    var positions = new Float32Array(totalVerts * 3);
    var offset = 0;
    for (var j = 0; j < prepared.length; j++) {
      var pg = prepared[j];
      var arr = pg.attributes.position.array;
      positions.set(arr, offset);
      offset += arr.length;
      if (typeof pg.dispose === "function") pg.dispose();
    }
    var merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return merged;
  }

  function resolveGlowAnchor(scene, primaryNames, groupFallbackName) {
    if (!scene || typeof scene.getObjectByName !== "function") return null;
    for (var i = 0; i < primaryNames.length; i++) {
      var found = scene.getObjectByName(primaryNames[i]);
      if (found) return found;
    }
    if (groupFallbackName) {
      var grp = scene.getObjectByName(groupFallbackName);
      if (grp) {
        var focus = typeof grp.getObjectByName === "function" ? grp.getObjectByName("care-focus") : null;
        return focus || grp;
      }
    }
    return null;
  }

  function createSky(opts) {
    opts = opts || {};
    var pe = opts.PE || (root && root.PrincessExplorer) || null;
    var doc = opts.document !== undefined ? opts.document : (typeof document !== "undefined" ? document : null);
    var customGlowHook = typeof opts.onTwilightGlow === "function" ? opts.onTwilightGlow : null;
    var detectZone = typeof opts.detectZone === "function" ? opts.detectZone : detectActiveZone;

    var disposed = false;
    var currentName = DEFAULT_PRESET;
    var currentState = cloneState(PRESETS[DEFAULT_PRESET]);
    var fromState = cloneState(PRESETS[DEFAULT_PRESET]);
    var targetState = cloneState(PRESETS[DEFAULT_PRESET]);
    var easeDuration = 0;
    var easeElapsed = 0;
    var activeZone = "home";
    var savedHomeSnapshot = null;
    var glowMesh = null;
    var glowMat = null;
    var glowGeo = null;
    var glowBuilt = false;
    var glowHasAll = false;
    var glowAnchorKey = "";
    var glowLookupScene = null;
    var glowLookupChildCount = -1;
    var glowLookupStable = null;
    var glowLookupCorgi = null;
    var glowLookupReady = false;
    var btn = null;
    var btnClickHandler = null;
    var lastGlowAmount = -1;

    function getPE() {
      return pe || (root && root.PrincessExplorer) || null;
    }

    function snapshotCurrentEnvironment(inst) {
      if (!inst) return null;
      var scene = inst.scene || null;
      var renderer = inst.renderer || null;
      var lights = resolveLights(inst);
      var fog = scene ? scene.fog : null;
      return {
        hasBg: !!(scene && scene.background),
        bg: scene && scene.background ? colorToHex(scene.background, currentState.bg) : currentState.bg,
        hasFog: !!fog,
        fogColor: fog ? colorToHex(fog.color, currentState.fogColor) : currentState.fogColor,
        fogNear: fog && typeof fog.near === "number" ? fog.near : null,
        fogFar: fog && typeof fog.far === "number" ? fog.far : null,
        fogDensity: fog && typeof fog.density === "number" ? fog.density : null,
        hasHemi: !!lights.hemi,
        hemiSky: lights.hemi ? colorToHex(lights.hemi.color, currentState.hemiSky) : currentState.hemiSky,
        hemiGround: lights.hemi ? colorToHex(lights.hemi.groundColor, currentState.hemiGround) : currentState.hemiGround,
        hemiIntensity: lights.hemi && typeof lights.hemi.intensity === "number" ? lights.hemi.intensity : null,
        hasSun: !!lights.sun,
        sunColor: lights.sun ? colorToHex(lights.sun.color, currentState.sunColor) : currentState.sunColor,
        sunIntensity: lights.sun && typeof lights.sun.intensity === "number" ? lights.sun.intensity : null,
        hasExposure: !!(renderer && typeof renderer.toneMappingExposure === "number"),
        exposure: renderer && typeof renderer.toneMappingExposure === "number" ? renderer.toneMappingExposure : null
      };
    }

    function clearGlowMesh() {
      if (glowMesh) {
        if (glowMesh.parent && typeof glowMesh.parent.remove === "function") {
          glowMesh.parent.remove(glowMesh);
        }
        glowMesh = null;
      }
      if (glowGeo && typeof glowGeo.dispose === "function") {
        glowGeo.dispose();
        glowGeo = null;
      }
      if (glowMat && typeof glowMat.dispose === "function") {
        glowMat.dispose();
        glowMat = null;
      }
      glowBuilt = false;
      glowHasAll = false;
      glowAnchorKey = "";
      glowLookupScene = null;
      glowLookupChildCount = -1;
      glowLookupStable = null;
      glowLookupCorgi = null;
      glowLookupReady = false;
    }

    function ensureGlowMesh(inst) {
      if (disposed || (glowBuilt && glowHasAll)) return;
      if (!inst || !inst.scene || !inst.gfx43 || !inst.gfx43.THREE) return;
      var THREE = inst.gfx43.THREE;
      if (typeof THREE.BufferGeometry !== "function" || typeof THREE.MeshBasicMaterial !== "function" || typeof THREE.Mesh !== "function") {
        return;
      }

      var childCount = inst.scene.children ? inst.scene.children.length : 0;
      var stable;
      var corgi;
      if (glowLookupReady && glowLookupScene === inst.scene && glowLookupChildCount === childCount) {
        stable = glowLookupStable;
        corgi = glowLookupCorgi;
      } else {
        stable = resolveGlowAnchor(inst.scene, ["care-stable-mesh"], "care-stable");
        corgi = resolveGlowAnchor(inst.scene, ["care-corgi-mesh", "care-corgi-door"], "care-corgi");
        glowLookupScene = inst.scene;
        glowLookupChildCount = childCount;
        glowLookupStable = stable;
        glowLookupCorgi = corgi;
        glowLookupReady = true;
      }
      if (!stable && !corgi) return;

      var anchorKey = (stable ? stable.name : "") + "|" + (corgi ? corgi.name : "");
      if (glowBuilt && anchorKey === glowAnchorKey) return;

      if (typeof inst.scene.updateMatrixWorld === "function") {
        inst.scene.updateMatrixWorld(true);
      }

      var parts = [];
      if (stable) {
        if (typeof stable.updateMatrixWorld === "function") stable.updateMatrixWorld(true);
        var stableLanternPos = new THREE.Vector3(-2.55, 1.16, 2.35);
        var sg = new THREE.SphereGeometry(0.165, 10, 8);
        var sm = new THREE.Matrix4().makeTranslation(stableLanternPos.x, stableLanternPos.y, stableLanternPos.z);
        if (stable.matrixWorld) sm.premultiply(stable.matrixWorld);
        parts.push({ geo: sg, matrix: sm });
      }

      if (corgi) {
        if (typeof corgi.updateMatrixWorld === "function") corgi.updateMatrixWorld(true);
        var cw = corgi.matrixWorld || null;
        // Corgi Castle lantern globe (matches pe-care-heroes.js local coords)
        var cl = new THREE.SphereGeometry(0.165, 10, 8);
        var clm = new THREE.Matrix4().makeTranslation(-1.93, 1.38, 1.93);
        if (cw) clm.premultiply(cw);
        parts.push({ geo: cl, matrix: clm });

        // Warm lit castle windows (right of care-corgi-door + upper keep)
        var winCoords = [
          [0.48, 0.96, 1.47, 0.34, 0.44, 0.04],
          [-0.46, 1.86, 1.42, 0.28, 0.3, 0.04],
          [0.46, 1.86, 1.42, 0.28, 0.3, 0.04]
        ];
        for (var i = 0; i < winCoords.length; i++) {
          var wc = winCoords[i];
          var wg = new THREE.BoxGeometry(wc[3], wc[4], wc[5]);
          var wm = new THREE.Matrix4().makeTranslation(wc[0], wc[1], wc[2]);
          if (cw) wm.premultiply(cw);
          parts.push({ geo: wg, matrix: wm });
        }
      }

      if (!parts.length) return;
      if (glowMesh) clearGlowMesh();
      glowGeo = mergeGlowGeometries(THREE, parts);
      if (!glowGeo) return;
      glowBuilt = true;
      glowHasAll = !!(stable && corgi);
      glowAnchorKey = anchorKey;
      glowMat = new THREE.MeshBasicMaterial({
        color: "#ffd980",
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.name = "pe-sky-twilight-glow";
      glowMesh.visible = false;
      glowMesh.frustumCulled = false;
      glowMesh.userData = glowMesh.userData || {};
      glowMesh.userData.v54shell = 1;
      glowMesh.userData.peSkyGlow = 1;
      inst.scene.add(glowMesh);
    }

    function applyGlow(inst, amount, isHome) {
      var effective = isHome ? Math.max(0, Math.min(1, amount)) : 0;
      if (effective > 0.02 && isHome && (!glowBuilt || !glowHasAll) && !disposed) {
        ensureGlowMesh(inst);
      }
      if (glowMesh && glowMat) {
        glowMesh.visible = effective > 0.02;
        glowMat.opacity = effective * 0.82;
      }
      if (customGlowHook && Math.abs(effective - lastGlowAmount) > 1e-4) {
        lastGlowAmount = effective;
        customGlowHook({
          active: effective > 0.02,
          intensity: effective,
          preset: currentName,
          zone: activeZone,
          targets: ["care-stable-lantern", "care-corgi-windows"]
        });
      }
    }

    function applyStateToScene(inst, state) {
      if (!inst || disposed) return;
      var scene = inst.scene || null;
      var renderer = inst.renderer || null;
      var lights = resolveLights(inst);

      if (scene) {
        if (scene.background) {
          setColorObj(scene.background, state.bg);
        }
        if (scene.fog) {
          if (scene.fog.color) setColorObj(scene.fog.color, state.fogColor);
          if (typeof scene.fog.near === "number") scene.fog.near = state.fogNear;
          if (typeof scene.fog.far === "number") scene.fog.far = state.fogFar;
          if (typeof scene.fog.density === "number") scene.fog.density = state.fogDensity;
        }
      }
      if (lights.hemi) {
        if (lights.hemi.color) setColorObj(lights.hemi.color, state.hemiSky);
        if (lights.hemi.groundColor) setColorObj(lights.hemi.groundColor, state.hemiGround);
        if (typeof lights.hemi.intensity === "number") lights.hemi.intensity = state.hemiIntensity;
      }
      if (lights.sun) {
        if (lights.sun.color) setColorObj(lights.sun.color, state.sunColor);
        if (typeof lights.sun.intensity === "number") lights.sun.intensity = state.sunIntensity;
      }
      if (renderer && typeof renderer.toneMappingExposure === "number") {
        renderer.toneMappingExposure = state.exposure;
      }
      if (renderer && typeof renderer.setClearColor === "function") {
        renderer.setClearColor(state.bg);
      }
      tintHomeSkyDome(inst, state);
      applyGlow(inst, state.twilightGlow, activeZone === "home");
    }

    function tintHomeSkyDome(inst, state) {
      if (!inst || !inst.scene || !state) return;
      var dome = inst.scene.userData && inst.scene.userData.v54sky;
      function paint(o) {
        var m = o && o.material;
        if (!m || !m.uniforms || !m.uniforms.top || !m.uniforms.mid || !m.uniforms.bot) return;
        if (m.uniforms.top.value) setColorObj(m.uniforms.top.value, state.bg);
        if (m.uniforms.mid.value) setColorObj(m.uniforms.mid.value, state.fogColor);
        if (m.uniforms.bot.value) setColorObj(m.uniforms.bot.value, state.hemiSky);
      }
      if (dome) paint(dome);
    }

    function applyForDraw() {
      if (disposed) return;
      var zone = detectZone(getPE());
      if (zone !== activeZone) enterZone(zone);
      if (activeZone === "home") applyStateToScene(getPE(), currentState);
      else applyGlow(getPE(), 0, false);
    }

    function hookDraw(inst) {
      if (!inst || disposed) return;
      // v54 writes home fog/sky, then calls a closed-over original render.
      // Scene.onBeforeRender runs after that lock and before the GPU draw.
      var scene = inst.scene;
      if (scene && !scene._peSkyBefore) {
        var prevBefore = scene.onBeforeRender;
        scene.onBeforeRender = function () {
          applyForDraw();
          if (typeof prevBefore === "function") return prevBefore.apply(this, arguments);
        };
        scene._peSkyBefore = true;
      }
      var renderer = inst.renderer;
      if (renderer && typeof renderer._v54raw === "function" && !renderer._v54raw._peSky) {
        var raw = renderer._v54raw;
        var wrapped = function (drawScene, camera) {
          applyForDraw();
          return raw(drawScene, camera);
        };
        wrapped._peSky = true;
        wrapped._origRaw = raw._origRaw || raw;
        renderer._v54raw = wrapped;
      }
    }

    function restoreEnvironment(inst, snap) {
      if (!inst || !snap) return;
      var scene = inst.scene || null;
      var renderer = inst.renderer || null;
      var lights = resolveLights(inst);

      if (scene && snap.hasBg && scene.background) {
        setColorObj(scene.background, snap.bg);
      }
      if (scene && snap.hasFog && scene.fog) {
        if (scene.fog.color) setColorObj(scene.fog.color, snap.fogColor);
        if (snap.fogNear !== null && typeof scene.fog.near === "number") scene.fog.near = snap.fogNear;
        if (snap.fogFar !== null && typeof scene.fog.far === "number") scene.fog.far = snap.fogFar;
        if (snap.fogDensity !== null && typeof scene.fog.density === "number") scene.fog.density = snap.fogDensity;
      }
      if (snap.hasHemi && lights.hemi) {
        if (lights.hemi.color) setColorObj(lights.hemi.color, snap.hemiSky);
        if (lights.hemi.groundColor) setColorObj(lights.hemi.groundColor, snap.hemiGround);
        if (snap.hemiIntensity !== null && typeof lights.hemi.intensity === "number") lights.hemi.intensity = snap.hemiIntensity;
      }
      if (snap.hasSun && lights.sun) {
        if (lights.sun.color) setColorObj(lights.sun.color, snap.sunColor);
        if (snap.sunIntensity !== null && typeof lights.sun.intensity === "number") lights.sun.intensity = snap.sunIntensity;
      }
      if (snap.hasExposure && renderer && typeof renderer.toneMappingExposure === "number") {
        renderer.toneMappingExposure = snap.exposure;
      }
    }

    function updateButton() {
      if (!btn || disposed) return;
      var preset = PRESETS[currentName] || PRESETS[DEFAULT_PRESET];
      btn.textContent = preset.icon;
      btn.title = "Sky: " + preset.label + " (tap to change)";
      btn.setAttribute("aria-label", "Change sky time of day. Current: " + preset.label);
      btn.style.display = activeZone === "home" ? "" : "none";
    }

    function enterZone(zoneId) {
      if (disposed) return activeZone;
      var next = String(zoneId || "home");
      if (next === activeZone) return activeZone;
      var inst = getPE();

      if (activeZone === "home" && next !== "home") {
        // Leaving home for a kingdom/castle: save current home sky state and restore baseline exposure/lights
        // so kingdoms and rooms render with their own clean sky and zero leaks.
        savedHomeSnapshot = cloneState(currentState);
        var baseline = PRESETS[DEFAULT_PRESET];
        if (inst) {
          var lights = resolveLights(inst);
          if (lights.hemi) {
            if (lights.hemi.color) setColorObj(lights.hemi.color, baseline.hemiSky);
            if (lights.hemi.groundColor) setColorObj(lights.hemi.groundColor, baseline.hemiGround);
            if (typeof lights.hemi.intensity === "number") lights.hemi.intensity = baseline.hemiIntensity;
          }
          if (lights.sun) {
            if (lights.sun.color) setColorObj(lights.sun.color, baseline.sunColor);
            if (typeof lights.sun.intensity === "number") lights.sun.intensity = baseline.sunIntensity;
          }
          if (inst.renderer && typeof inst.renderer.toneMappingExposure === "number") {
            inst.renderer.toneMappingExposure = baseline.exposure;
          }
          applyGlow(inst, 0, false);
        }
        activeZone = next;
        updateButton();
        return activeZone;
      }

      if (activeZone !== "home" && next === "home") {
        // Returning home: cleanly restore every home sky parameter (bg, fog, hemi, sun, exposure, glow).
        activeZone = "home";
        if (savedHomeSnapshot) {
          currentState = cloneState(savedHomeSnapshot);
          savedHomeSnapshot = null;
        }
        easeDuration = 0;
        easeElapsed = 0;
        fromState = cloneState(currentState);
        targetState = cloneState(currentState);
        applyStateToScene(inst, currentState);
        updateButton();
        return activeZone;
      }

      // Switching between two non-home zones: keep home snapshot intact, keep glow hidden.
      activeZone = next;
      if (inst) applyGlow(inst, 0, false);
      updateButton();
      return activeZone;
    }

    function exitZone(zoneId) {
      if (disposed) return activeZone;
      if (!zoneId || activeZone === zoneId) {
        return enterZone("home");
      }
      return activeZone;
    }

    function set(name, options) {
      if (disposed) return false;
      var key = String(name || "").toLowerCase();
      if (!PRESETS[key]) return false;
      options = options || {};
      var easeSec = typeof options.ease === "number" ? Math.max(0, options.ease) : DEFAULT_EASE_SEC;
      currentName = key;
      targetState = cloneState(PRESETS[key]);
      if (easeSec <= 0) {
        fromState = cloneState(targetState);
        currentState = cloneState(targetState);
        easeDuration = 0;
        easeElapsed = 0;
        if (activeZone === "home") applyStateToScene(getPE(), currentState);
      } else {
        fromState = cloneState(currentState);
        easeDuration = easeSec;
        easeElapsed = 0;
      }
      updateButton();
      return true;
    }

    function cycle(options) {
      var idx = PRESET_ORDER.indexOf(currentName);
      var next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
      set(next, options);
      return next;
    }

    function update(dt) {
      if (disposed) return;
      var inst = getPE();
      hookDraw(inst);
      var detected = detectZone(inst);
      if (detected !== activeZone) {
        enterZone(detected);
      }
      if (activeZone !== "home") return;

      var clampedDt = typeof dt === "number" && isFinite(dt) && dt > 0 ? Math.min(MAX_DT_SEC, dt) : 0;
      if (easeDuration > 0 && easeElapsed < easeDuration) {
        easeElapsed = Math.min(easeDuration, easeElapsed + clampedDt);
        var rawT = easeElapsed / easeDuration;
        // Smoothstep easing for calm, natural transitions
        var smoothT = rawT * rawT * (3 - 2 * rawT);
        currentState = interpolateState(fromState, targetState, smoothT);
        if (easeElapsed >= easeDuration) {
          currentState = cloneState(targetState);
          easeDuration = 0;
        }
      }
      applyStateToScene(inst, currentState);
    }

    function get() {
      return {
        name: currentName,
        preset: cloneState(PRESETS[currentName]),
        current: cloneState(currentState),
        zone: activeZone,
        easing: easeDuration > 0 && easeElapsed < easeDuration,
        easeProgress: easeDuration > 0 ? Math.min(1, easeElapsed / easeDuration) : 1,
        twilightActive: activeZone === "home" && currentState.twilightGlow > 0.02,
        glowDraws: activeZone === "home" && glowMesh && glowMesh.visible ? 1 : 0,
        disposed: disposed
      };
    }

    function mountButton() {
      if (!doc || !doc.body || btn || disposed) return;
      btn = doc.createElement("button");
      btn.id = "pe-sky-btn";
      btn.type = "button";
      btn.style.cssText =
        "position:fixed;right:16px;bottom:172px;z-index:22;width:48px;height:48px;min-width:48px;min-height:48px;" +
        "border-radius:999px;border:2px solid rgba(255,255,255,.85);background:rgba(255,255,255,.82);color:#2b3a55;" +
        "font:600 22px/1 system-ui,sans-serif;box-shadow:0 3px 10px rgba(32,48,80,.2);cursor:pointer;" +
        "display:flex;align-items:center;justify-content:center;padding:0;backdrop-filter:blur(4px);" +
        "touch-action:manipulation;-webkit-tap-highlight-color:transparent;";
      btnClickHandler = function (ev) {
        if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
        if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
        if (btn && typeof btn.blur === "function") btn.blur();
        cycle({ ease: DEFAULT_EASE_SEC });
      };
      btn.addEventListener("pointerdown", function (ev) {
        if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
      });
      btn.addEventListener("click", btnClickHandler);
      doc.body.appendChild(btn);
      updateButton();
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      easeDuration = 0;
      easeElapsed = 0;
      savedHomeSnapshot = null;
      if (btn) {
        if (btnClickHandler && typeof btn.removeEventListener === "function") {
          btn.removeEventListener("click", btnClickHandler);
        }
        if (btn.parentNode && typeof btn.parentNode.removeChild === "function") {
          btn.parentNode.removeChild(btn);
        }
        btn = null;
        btnClickHandler = null;
      }
      clearGlowMesh();
      if (customGlowHook) {
        customGlowHook({ active: false, intensity: 0, preset: currentName, zone: activeZone, targets: [] });
      }
    }

    return {
      PRESETS: PRESETS,
      ORDER: PRESET_ORDER,
      MAX_DT: MAX_DT_SEC,
      DEFAULT_EASE: DEFAULT_EASE_SEC,
      set: set,
      get: get,
      cycle: cycle,
      update: update,
      enterZone: enterZone,
      exitZone: exitZone,
      mountButton: mountButton,
      dispose: dispose,
      _snapshot: function () { return snapshotCurrentEnvironment(getPE()); },
      _restore: function (snap) { return restoreEnvironment(getPE(), snap); }
    };
  }

  var api = null;
  if (root) {
    api = createSky({ PE: root.PrincessExplorer || null });
    api.create = createSky;
    root.PESky = api;
    if (root.PrincessExplorer) {
      root.PrincessExplorer.sky = api;
    }
    if (typeof document !== "undefined") {
      if (document.body) api.mountButton();
      else if (typeof document.addEventListener === "function") {
        document.addEventListener("DOMContentLoaded", function () { api.mountButton(); });
      }
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      PRESETS: PRESETS,
      ORDER: PRESET_ORDER,
      DEFAULT_PRESET: DEFAULT_PRESET,
      MAX_DT: MAX_DT_SEC,
      DEFAULT_EASE: DEFAULT_EASE_SEC,
      createSky: createSky,
      hexToRgb: hexToRgb
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
