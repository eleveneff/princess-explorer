/* Neutral zone kit for Princess Explorer kingdoms.
 * Handles enter/leave lifecycle, parking/restoring home scene nodes,
 * obstacle adoption, castle blocking, fade overlay, and safe disposal.
 */
(function () {
  "use strict";

  function PE() {
    return window.PrincessExplorer || null;
  }

  /* Central camera & zone state bus shared by v52/v54/v55/v56/v57/sunridge. */
  var _camHandlers = [];
  var _activeZoneId = "home";
  var _skipCastleAutoEnter = 0;

  function nativeLookAt(cam, x, y, z) {
    var api = PE();
    var T = (api && api.gfx43 && api.gfx43.THREE) || window.THREE;
    if (T && T.Object3D && T.Object3D.prototype && T.Object3D.prototype.lookAt) {
      T.Object3D.prototype.lookAt.call(cam, x, y, z);
    } else if (cam && typeof cam.lookAt === "function") {
      cam.lookAt(x, y, z);
    }
  }

  function detectActiveZone() {
    var api = PE();
    if (!api) return _activeZoneId || "home";
    if (api.sunridge && api.sunridge.world && api.sunridge.world() === "sunridge") return "sunridge";
    if (api.v55 && api.v55.world && api.v55.world() === "frostmere") return "frostmere";
    if (api.v56 && api.v56.world && api.v56.world() === "cove") return "cove";
    if (api.v57 && api.v57.world && api.v57.world() === "blossomvale") return "blossomvale";
    return _activeZoneId || "home";
  }

  var HOME_PROMPT_IDS = ["prompt", "care-prompt", "swan-exit", "v54-lilies"];
  var ZONE_UI_IDS = {
    frostmere: ["v55-note"],
    cove: ["v56-note"],
    blossomvale: ["v57-note"],
    sunridge: ["sunridge-tracker"]
  };

  function setZoneUiIsolated(zoneId, on) {
    var z = zoneId || "home";
    var saved = setZoneUiIsolated._saved || (setZoneUiIsolated._saved = {});
    if (on) {
      HOME_PROMPT_IDS.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (saved[id] === undefined) saved[id] = el.style.display;
        el.style.display = "none";
      });
      Object.keys(ZONE_UI_IDS).forEach(function (other) {
        if (other === z) return;
        ZONE_UI_IDS[other].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.style.display = "none";
        });
      });
      _activeZoneId = z;
    } else {
      Object.keys(saved).forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.style.display = saved[id];
      });
      setZoneUiIsolated._saved = {};
      if (_activeZoneId === z) _activeZoneId = "home";
    }
  }

  var cameraBus = {
    version: "pr-a-1",
    nativeLookAt: nativeLookAt,
    register: function (id, priority, handler) {
      cameraBus.unregister(id);
      _camHandlers.push({ id: id, priority: priority || 0, handler: handler });
      _camHandlers.sort(function (a, b) { return b.priority - a.priority; });
    },
    unregister: function (id) {
      _camHandlers = _camHandlers.filter(function (h) { return h.id !== id; });
    },
    dispatch: function (ctx) {
      for (var i = 0; i < _camHandlers.length; i++) {
        var h = _camHandlers[i];
        if (h && typeof h.handler === "function" && h.handler(ctx)) return h.id;
      }
      return null;
    },
    activeZone: detectActiveZone,
    isAnyZoneActive: function () { return detectActiveZone() !== "home"; },
    setActiveZone: function (id) { _activeZoneId = id || "home"; },
    canAutoEnterCastle: function () {
      var api = PE();
      if (_skipCastleAutoEnter > 0) return false;
      if (detectActiveZone() !== "home") return false;
      if (api && api.v54 && api.v54.riding && api.v54.riding()) return false;
      return true;
    },
    suppressCastleAutoEnter: function (ms) {
      _skipCastleAutoEnter++;
      setTimeout(function () {
        if (_skipCastleAutoEnter > 0) _skipCastleAutoEnter--;
      }, ms || 250);
    },
    setZoneUiIsolated: setZoneUiIsolated
  };
  window.PECameraBus = cameraBus;

  function defaultKeepNode(o) {
    var api = PE();
    if (!o || !api) return false;
    var biscuit = api.scene && api.scene.getObjectByName ? api.scene.getObjectByName("v34-biscuit") : null;
    if (o === api.princess || o === biscuit || o === api.camera) return true;
    if (o.isLight) return true;
    return false;
  }

  var TEX_SLOTS = ["map", "alphaMap", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap", "bumpMap", "aoMap", "lightMap", "specularMap", "envMap"];

  function disposeTree(root) {
    if (!root || typeof root.traverse !== "function") return;
    var seenGeo = new Set();
    var seenMat = new Set();
    var seenTex = new Set();
    root.traverse(function (o) {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && !seenGeo.has(o.geometry) && typeof o.geometry.dispose === "function") {
        seenGeo.add(o.geometry);
        o.geometry.dispose();
      }
      var mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m || seenMat.has(m)) continue;
        seenMat.add(m);
        for (var j = 0; j < TEX_SLOTS.length; j++) {
          var t = m[TEX_SLOTS[j]];
          if (t && !(t.userData && t.userData.shared) && !seenTex.has(t) && typeof t.dispose === "function") {
            seenTex.add(t);
            t.dispose();
          }
        }
        if (!(m.userData && m.userData.shared) && typeof m.dispose === "function") m.dispose();
      }
      if (o.isInstancedMesh && !(o.userData && o.userData.shared) && typeof o.dispose === "function") o.dispose();
    });
  }

  function fade(on, ms, done) {
    var el = document.getElementById("fountain-fade");
    if (!el) {
      if (typeof done === "function") done();
      return;
    }
    if (on) {
      el.classList.add("on");
      setTimeout(function () {
        if (typeof done === "function") done();
      }, ms || 220);
    } else {
      el.classList.remove("on");
      setTimeout(function () {
        if (typeof done === "function") done();
      }, ms || 180);
    }
  }

  function clearKeys() {
    var api = PE();
    if (!api || !api.keys) return;
    var k = api.keys;
    for (var name in k) {
      if (Object.prototype.hasOwnProperty.call(k, name)) k[name] = false;
    }
  }

  function createZoneController(opts) {
    var zoneId = (opts && opts.id) || "zone";
    var ownNames = (opts && opts.ownNames) || [zoneId + "-world", zoneId + "-sky"];
    var isActive = (opts && opts.isActive) || function () { return false; };
    var parked = null;
    var savedObstacles = null;
    var castleWrapped = false;
    var origEnterCastle = null;
    var prevShadow = null;
    var gateMesh = null;
    var trackedListeners = [];

    function isOwn(o) {
      if (!o || !o.name) return false;
      return ownNames.indexOf(o.name) >= 0;
    }

    function blockCastle() {
      var api = PE();
      var c = api && api.v3 && api.v3.castle;
      if (!c || typeof c.enterCastle !== "function" || castleWrapped) return;
      var orig = c.enterCastle.bind(c);
      origEnterCastle = orig;
      c.enterCastle = function () {
        if (isActive() || cameraBus.isAnyZoneActive()) return;
        return orig();
      };
      castleWrapped = true;
    }

    function releaseCastle() {
      var api = PE();
      var c = api && api.v3 && api.v3.castle;
      if (!c) return;
      var desc = Object.getOwnPropertyDescriptor(c, "inCastle") || (Object.getPrototypeOf(c) && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c), "inCastle"));
      if (desc && desc.get && !desc.set) return;
      try { c.inCastle = false; } catch (_) { /* benign: read-only or proxied flag on mock/runtime */ }
    }

    function parkHome() {
      var api = PE();
      if (!api || !api.scene || parked) return;
      parked = [];
      api.scene.children.slice().forEach(function (o) {
        if (defaultKeepNode(o) || isOwn(o)) return;
        api.scene.remove(o);
        parked.push(o);
      });
      if (api.renderer && api.renderer.shadowMap) {
        prevShadow = api.renderer.shadowMap.autoUpdate;
        api.renderer.shadowMap.autoUpdate = false;
      }
    }

    function restoreHome() {
      var api = PE();
      if (!api || !api.scene) return;
      if (parked) {
        parked.forEach(function (o) {
          if (o && o.parent !== api.scene) api.scene.add(o);
        });
        parked = null;
      }
      if (api.renderer && api.renderer.shadowMap && prevShadow !== null) {
        api.renderer.shadowMap.autoUpdate = prevShadow;
        api.renderer.shadowMap.needsUpdate = true;
        prevShadow = null;
      }
    }

    function adoptObstacles(list) {
      var api = PE();
      if (!api || !Array.isArray(api.obstacles)) return;
      if (!savedObstacles) {
        savedObstacles = api.obstacles.slice();
      }
      api.obstacles.length = 0;
      (list || []).forEach(function (ob) { api.obstacles.push(ob); });
    }

    function releaseObstacles() {
      var api = PE();
      if (!api || !Array.isArray(api.obstacles) || !savedObstacles) return;
      api.obstacles.length = 0;
      savedObstacles.forEach(function (ob) { api.obstacles.push(ob); });
      savedObstacles = null;
    }

    function ensureGate(scene, builder) {
      if (!scene) return null;
      if (gateMesh && gateMesh.parent === scene) return gateMesh;
      if (gateMesh) {
        if (gateMesh.parent) gateMesh.parent.remove(gateMesh);
        disposeTree(gateMesh);
        gateMesh = null;
      }
      gateMesh = typeof builder === "function" ? builder() : null;
      if (gateMesh) scene.add(gateMesh);
      return gateMesh;
    }

    function removeGate() {
      if (gateMesh) {
        if (gateMesh.parent) gateMesh.parent.remove(gateMesh);
        disposeTree(gateMesh);
      }
      gateMesh = null;
    }

    function otherKingdomActive() {
      var api = PE();
      if (!api) return false;
      if (api.v55 && api.v55.world && api.v55.world() !== "home") return true;
      if (api.v56 && api.v56.world && api.v56.world() !== "home") return true;
      if (api.v57 && api.v57.world && api.v57.world() !== "home") return true;
      if (api.v63 && api.v63.swan && ((api.v63.swan.homeParked && api.v63.swan.homeParked()) || (api.v63.swan.active && api.v63.swan.active()))) return true;
      return false;
    }

    function trackListener(target, type, fn, options) {
      if (!target || typeof target.addEventListener !== "function") return;
      target.addEventListener(type, fn, options);
      trackedListeners.push({ target: target, type: type, fn: fn, options: options });
    }

    function clearListeners() {
      for (var i = 0; i < trackedListeners.length; i++) {
        var l = trackedListeners[i];
        try { l.target.removeEventListener(l.type, l.fn, l.options); } catch (_) { /* benign: target may already be torn down */ }
      }
      trackedListeners.length = 0;
    }

    function enter(opts2) {
      var api = PE();
      if (!api || !api.scene) return false;
      clearKeys();
      blockCastle();
      parkHome();
      setZoneUiIsolated(zoneId, true);
      if (opts2 && opts2.worldGroup && opts2.worldGroup.parent !== api.scene) {
        api.scene.add(opts2.worldGroup);
      }
      if (opts2 && opts2.obstacles) adoptObstacles(opts2.obstacles);
      if (api.princess && opts2 && opts2.spawn) {
        api.princess.position.set(opts2.spawn.x, opts2.spawn.y || 0, opts2.spawn.z);
        if (typeof opts2.spawn.rot === "number") api.princess.rotation.y = opts2.spawn.rot;
      }
      var exitBtn = document.getElementById("castle-exit-btn");
      if (exitBtn) {
        exitBtn.classList.add("show");
        exitBtn.dataset.zoneOn = zoneId;
        if (zoneId === "sunridge") exitBtn.dataset.sunridgeOn = "1";
        var ft = exitBtn.querySelector(".ft");
        if (ft && opts2 && opts2.exitLabel) ft.textContent = opts2.exitLabel;
      }
      return true;
    }

    function leave(opts2) {
      var api = PE();
      if (!api || !api.scene) return false;
      clearKeys();
      cameraBus.suppressCastleAutoEnter(300);
      if (opts2 && opts2.worldGroup && opts2.worldGroup.parent === api.scene) {
        api.scene.remove(opts2.worldGroup);
      }
      if (opts2 && opts2.disposeWorld && opts2.worldGroup) {
        disposeTree(opts2.worldGroup);
      }
      releaseObstacles();
      restoreHome();
      releaseCastle();
      cleanupReturnState(zoneId);
      setZoneUiIsolated(zoneId, false);
      if (api.camera && api.camera.userData) {
        delete api.camera.userData.v51hold;
      }
      if (api.princess && opts2 && opts2.homePos) {
        var hy = api.groundH ? +api.groundH(opts2.homePos.x, opts2.homePos.z) || 0 : 0;
        api.princess.position.set(opts2.homePos.x, hy, opts2.homePos.z);
        if (typeof opts2.homePos.rot === "number") api.princess.rotation.y = opts2.homePos.rot;
      }
      var exitBtn = document.getElementById("castle-exit-btn");
      if (exitBtn) {
        exitBtn.classList.remove("show");
        exitBtn.dataset.zoneOn = "";
        exitBtn.dataset.sunridgeOn = "";
        var ft = exitBtn.querySelector(".ft");
        if (ft) ft.textContent = "Exit to Fountain";
      }
      if (api.snapCamera && !(opts2 && opts2.skipSnap)) api.snapCamera();
      return true;
    }

    function dispose(opts2) {
      clearKeys();
      clearListeners();
      cameraBus.unregister(zoneId);
      removeGate();
      if (opts2 && opts2.worldGroup) {
        if (opts2.worldGroup.parent) opts2.worldGroup.parent.remove(opts2.worldGroup);
        disposeTree(opts2.worldGroup);
      }
      releaseObstacles();
      restoreHome();
      releaseCastle();
      setZoneUiIsolated(zoneId, false);
      var api = PE();
      var c = api && api.v3 && api.v3.castle;
      if (castleWrapped && origEnterCastle && c) {
        c.enterCastle = origEnterCastle;
        castleWrapped = false;
        origEnterCastle = null;
      }
      return true;
    }

    return {
      id: zoneId,
      enter: enter,
      leave: leave,
      dispose: dispose,
      trackListener: trackListener,
      clearListeners: clearListeners,
      parkHome: parkHome,
      restoreHome: restoreHome,
      adoptObstacles: adoptObstacles,
      releaseObstacles: releaseObstacles,
      blockCastle: blockCastle,
      releaseCastle: releaseCastle,
      ensureGate: ensureGate,
      removeGate: removeGate,
      otherKingdomActive: otherKingdomActive,
      isParked: function () { return !!parked; }
    };
  }

  /* Centralized room-transition, overlay, material, and kingdom-data guard registry (JOH-50 R2).
   * Protects vertex-colored hero materials from legacy overlays, keeps deprecated flat
   * placeholders hidden, clears stale v51fade/v52fade flags through each module's owning
   * reset hook (keeping viewStore/fadeStore in sync), restores exact original material
   * opacity/transparent/depthWrite defaults without clobbering translucent fountain meshes,
   * and validates extracted kingdom data modules with expected key counts.
   */
  var DEPRECATED_PLACEHOLDERS = Object.freeze(["v52-leaf"]);
  var HERO_MESH_NAMES = Object.freeze([
    "v34-drawbridge-mesh",
    "v34-portcullis-mesh",
    "v34-courtyard-fountain",
    "v34-fountain-water",
    "v34-fountain-spout",
    "v34-fountain-drop",
    "v34-arrival-ripple"
  ]);
  // Narrow visibility restore list: never blindly unhide portcullis or idle arrival ripple
  var HERO_VISIBLE_ON_RETURN = Object.freeze([
    "v34-drawbridge-mesh",
    "v34-courtyard-fountain",
    "v34-fountain-water",
    "v34-fountain-spout",
    "v34-moat",
    "moat-water",
    "v46-skirt",
    "v46-stream",
    "v45-lawn"
  ]);
  // Exact designed defaults from index.html so translucent water/spout are never forced opaque
  var FOUNTAIN_MATERIAL_DEFAULTS = Object.freeze({
    "v34-courtyard-fountain": Object.freeze({ opacity: 1, transparent: false, depthWrite: true }),
    "v34-fountain-water": Object.freeze({ opacity: 0.85, transparent: true, depthWrite: true }),
    "v34-fountain-spout": Object.freeze({ opacity: 0.55, transparent: true, depthWrite: false })
  });
  var RETURN_SPAWN = Object.freeze({ x: 8.08, z: 8.14 });
  var DATA_SPECS = Object.freeze({
    frostmereData: Object.freeze({ file: "frostmere-data.js", consumer: "v55", keys: 21 }),
    coveData: Object.freeze({ file: "cove-data.js", consumer: "v56", keys: 19 }),
    blossomvaleData: Object.freeze({ file: "blossomvale-data.js", consumer: "v57", keys: 27 })
  });
  var _customGuards = [];

  function isVertexColored(mat) {
    if (!mat) return false;
    var list = Array.isArray(mat) ? mat : [mat];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].vertexColors === true) return true;
    }
    return false;
  }

  function isFading(mesh) {
    return !!(mesh && mesh.userData && (mesh.userData.v51fade || mesh.userData.v52fade));
  }

  function enforceHeroMaterial(mesh) {
    if (!mesh || !mesh.userData || !mesh.userData.origMat) return false;
    // Never fight an active v51fade/v52fade camera transparency override
    if (isFading(mesh)) return false;
    if (mesh.material !== mesh.userData.origMat) {
      mesh.material = mesh.userData.origMat;
      return true;
    }
    return false;
  }

  function hideDeprecatedPlaceholders(root) {
    var api = PE();
    var target = root || (api && api.scene);
    if (!target || typeof target.traverse !== "function") return 0;
    var hidden = 0;
    target.traverse(function (o) {
      if (!o || !o.name) return;
      if (DEPRECATED_PLACEHOLDERS.indexOf(o.name) >= 0 && o.visible) {
        o.visible = false;
        hidden++;
      }
    });
    return hidden;
  }

  function recordMaterialDefaults(mesh) {
    if (!mesh || !mesh.material || isFading(mesh)) return null;
    if (!mesh.userData) mesh.userData = {};
    if (mesh.userData.peOrigMatProps) return mesh.userData.peOrigMatProps;
    var known = mesh.name && FOUNTAIN_MATERIAL_DEFAULTS[mesh.name];
    var list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    var saved = list.map(function (m) {
      if (!m) return null;
      return {
        opacity: known ? known.opacity : (typeof m.opacity === "number" ? m.opacity : 1),
        transparent: known ? known.transparent : !!m.transparent,
        depthWrite: known ? known.depthWrite : (typeof m.depthWrite === "boolean" ? m.depthWrite : true)
      };
    });
    mesh.userData.peOrigMatProps = saved;
    return saved;
  }

  function restoreMaterialDefaults(mesh) {
    if (!mesh || !mesh.material || isFading(mesh)) return false;
    var saved = recordMaterialDefaults(mesh);
    if (!saved) return false;
    var list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      var s = saved[i];
      if (!m || !s) continue;
      if (typeof s.opacity === "number" && m.opacity !== s.opacity) {
        m.opacity = s.opacity;
        changed = true;
      }
      if (typeof s.transparent === "boolean" && !!m.transparent !== s.transparent) {
        m.transparent = s.transparent;
        changed = true;
      }
      if (typeof s.depthWrite === "boolean" && m.depthWrite !== s.depthWrite) {
        m.depthWrite = s.depthWrite;
        changed = true;
      }
    }
    return changed;
  }

  function clearV51Fade(root) {
    var api = PE();
    // Preferred path: invoke v51.js owning hook so internal viewStore stays in sync
    if (api && typeof api.v51resetFade === "function") {
      return api.v51resetFade();
    }
    var target = root || (api && api.scene);
    if (!target || typeof target.traverse !== "function") return 0;
    var cleared = 0;
    target.traverse(function (o) {
      if (!o || !o.userData) return;
      var saved = o.userData.v51fade;
      if (!saved) return;
      if (saved.material) o.material = saved.material;
      if (saved.raycast) o.raycast = saved.raycast;
      delete o.userData.v51fade;
      cleared++;
    });
    return cleared;
  }

  function clearV52Fade(root) {
    var api = PE();
    // Preferred path: invoke v52.js owning hook so internal fadeStore stays in sync
    if (api && typeof api.v52resetFade === "function") {
      return api.v52resetFade();
    }
    var target = root || (api && api.scene);
    if (!target || typeof target.traverse !== "function") return 0;
    var cleared = 0;
    target.traverse(function (o) {
      if (!o || !o.userData || !o.userData.v52fade) return;
      o.material = o.userData.v52fade;
      delete o.userData.v52fade;
      cleared++;
    });
    return cleared;
  }

  function checkKingdomData(name, data, expectedCount) {
    var spec = DATA_SPECS[name];
    var expected = typeof expectedCount === "number" ? expectedCount : (spec ? spec.keys : null);
    var file = spec ? spec.file : name;
    if (!data || typeof data !== "object") {
      console.error("[PEZoneKit] Missing PE." + name + " (" + file + ") — kingdom data failed to load.");
      return false;
    }
    var actual = Object.keys(data).length;
    if (expected !== null && actual !== expected) {
      console.error("[PEZoneKit] PE." + name + " (" + file + ") key count mismatch: expected " + expected + ", got " + actual + ".");
      return false;
    }
    return true;
  }

  function verifyAllKingdomData() {
    var api = PE();
    var missing = [];
    if (!api) return Object.keys(DATA_SPECS);
    Object.keys(DATA_SPECS).forEach(function (key) {
      var spec = DATA_SPECS[key];
      if (!checkKingdomData(key, api[key], spec.keys)) missing.push(key);
    });
    return missing;
  }

  function registerGuard(id, fn) {
    unregisterGuard(id);
    if (typeof fn === "function") _customGuards.push({ id: id, fn: fn });
  }

  function unregisterGuard(id) {
    _customGuards = _customGuards.filter(function (g) { return g.id !== id; });
  }

  function resetCourtyardCamera(api, opts) {
    api = api || PE();
    var cam = api && api.camera;
    var out = {
      reset: false,
      fovRestored: false,
      viewOffsetCleared: false,
      projUpdated: false,
      snapScheduled: false,
      snapped: false
    };
    if (!cam) return out;
    var ud = cam.userData || (cam.userData = {});

    var baseFov = (typeof ud.v51fov === "number" && isFinite(ud.v51fov) && ud.v51fov > 0)
      ? ud.v51fov
      : (typeof ud.v54fov === "number" && isFinite(ud.v54fov) && ud.v54fov > 0
        ? ud.v54fov
        : (typeof ud.v55fov === "number" && isFinite(ud.v55fov) && ud.v55fov > 0 ? ud.v55fov : 55));

    function applyCameraDefaults() {
      ud.v54chase = 0;
      ud.v54lag = null;
      ud.v54yaw = null;
      ud.v63camLift = 0;
      delete ud.v51hold;
      delete ud.v51fov;
      ud.v52own = false;

      if (cam.fov !== baseFov) {
        cam.fov = baseFov;
        out.fovRestored = true;
      }

      if (cam.view && cam.view.enabled && typeof cam.clearViewOffset === "function") {
        cam.clearViewOffset();
        out.viewOffsetCleared = true;
      }

      cam.near = 0.1;
      cam.far = 400;
      if (typeof window !== "undefined" && isFinite(window.innerWidth) && isFinite(window.innerHeight) && window.innerWidth > 0 && window.innerHeight > 0) {
        cam.aspect = window.innerWidth / window.innerHeight;
      }
      if (typeof cam.updateProjectionMatrix === "function") {
        cam.updateProjectionMatrix();
        out.projUpdated = true;
      }
      if (typeof api.setCam === "function") {
        api.setCam(0, 8, 11.5);
      }
    }

    function snapToCourtyard() {
      if (detectActiveZone() !== "home") return false;
      var c = api.v3 && api.v3.castle;
      if (c && c.inCastle) return false;
      if (api.v54 && typeof api.v54.riding === "function" && api.v54.riding()) return false;
      var p = api.princess && api.princess.position;
      if (!p || !isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) return false;

      applyCameraDefaults();
      if (typeof api.snapCamera === "function") {
        api.snapCamera();
      } else if (cam.position && typeof cam.position.set === "function") {
        cam.position.set(p.x, p.y + 8, p.z + 11.5);
      }
      nativeLookAt(cam, p.x, p.y + 1.6, p.z);
      out.snapped = true;
      return true;
    }

    applyCameraDefaults();
    cameraBus.suppressCastleAutoEnter(350);
    out.reset = true;

    if (opts && opts.snapNow) {
      snapToCourtyard();
    } else if (opts && opts.deferSnap) {
      out.snapScheduled = true;
      var runDeferred = function () { snapToCourtyard(); };
      if (typeof queueMicrotask === "function") {
        queueMicrotask(runDeferred);
      } else {
        Promise.resolve().then(runDeferred);
      }
    }
    return out;
  }

  function cleanupReturnState(zoneId, opts) {
    var api = PE();
    var scene = (opts && opts.scene) || (api && api.scene);
    var report = {
      zoneId: zoneId || "home",
      v51Cleared: 0,
      v52Cleared: 0,
      heroRestored: 0,
      placeholdersHidden: 0,
      materialsRestored: 0,
      fountains: [],
      leftoverV51: 0,
      leftoverV52: 0,
      missingData: []
    };
    if (api && api.v53 && typeof api.v53.uncloak === "function") {
      api.v53.uncloak();
    }
    if (scene && typeof scene.traverse === "function") {
      report.v51Cleared = clearV51Fade(scene);
      report.v52Cleared = clearV52Fade(scene);
      scene.traverse(function (o) {
        if (!o) return;
        if (o.userData && o.userData.v51fade) report.leftoverV51++;
        if (o.userData && o.userData.v52fade) report.leftoverV52++;
        if (!o.name) return;
        if (DEPRECATED_PLACEHOLDERS.indexOf(o.name) >= 0 && o.visible) {
          o.visible = false;
          report.placeholdersHidden++;
        }
        if (HERO_VISIBLE_ON_RETURN.indexOf(o.name) >= 0 && !o.visible && (!o.userData || o.userData.v54shell !== 0)) {
          o.visible = true;
        }
        if (HERO_MESH_NAMES.indexOf(o.name) >= 0) {
          if (enforceHeroMaterial(o)) report.heroRestored++;
          if (FOUNTAIN_MATERIAL_DEFAULTS[o.name]) {
            if (restoreMaterialDefaults(o)) report.materialsRestored++;
            var fm = Array.isArray(o.material) ? o.material[0] : o.material;
            report.fountains.push({
              name: o.name,
              visible: !!o.visible,
              opacity: fm && typeof fm.opacity === "number" ? fm.opacity : null,
              transparent: fm ? !!fm.transparent : null,
              depthWrite: fm && typeof fm.depthWrite === "boolean" ? fm.depthWrite : null
            });
          }
        }
      });
    }
    report.missingData = verifyAllKingdomData();
    if (!opts || !opts.skipCameraReset) {
      report.cameraReset = resetCourtyardCamera(api, { deferSnap: !(opts && opts.skipDeferSnap) });
    }
    if (api && api.fixes && typeof api.fixes.prepHome === "function") {
      try { api.fixes.prepHome(); } catch (_) { /* optional home recull */ }
    }
    for (var i = 0; i < _customGuards.length; i++) {
      _customGuards[i].fn({ zoneId: report.zoneId, scene: scene, report: report });
    }
    return report;
  }

  var guards = {
    version: "joh-50-2",
    DEPRECATED_PLACEHOLDERS: DEPRECATED_PLACEHOLDERS,
    HERO_MESH_NAMES: HERO_MESH_NAMES,
    HERO_VISIBLE_ON_RETURN: HERO_VISIBLE_ON_RETURN,
    FOUNTAIN_MATERIAL_DEFAULTS: FOUNTAIN_MATERIAL_DEFAULTS,
    RETURN_SPAWN: RETURN_SPAWN,
    DATA_SPECS: DATA_SPECS,
    isVertexColored: isVertexColored,
    isFading: isFading,
    enforceHeroMaterial: enforceHeroMaterial,
    hideDeprecatedPlaceholders: hideDeprecatedPlaceholders,
    recordMaterialDefaults: recordMaterialDefaults,
    restoreMaterialDefaults: restoreMaterialDefaults,
    clearV51Fade: clearV51Fade,
    clearV52Fade: clearV52Fade,
    checkKingdomData: checkKingdomData,
    verifyAllKingdomData: verifyAllKingdomData,
    resetCourtyardCamera: resetCourtyardCamera,
    cleanupReturnState: cleanupReturnState,
    register: registerGuard,
    unregister: unregisterGuard
  };


  var INPUT_OVERLAY_IDS = [
    "panel", "mg", "learn-layer", "door41", "a35", "v4",
    "v55-lesson", "v56-lesson", "v56-card", "v57-lesson", "v57-play",
    "sunridge-lesson", "care-activity-card", "grown-panel", "settings",
    "howto", "v45-panel", "shop", "intro", "v55-map", "v56-map", "v57-map"
  ];

  function isEditableTarget(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || "");
  }

  function isOverlayOpen() {
    var api = PE();
    if (window.PEWorldCovered && window.PEWorldCovered()) return true;
    if (document && document.body && document.body.classList) {
      if (document.body.classList.contains("learn-on") || document.body.classList.contains("a35")) return true;
    }
    if (!document || typeof document.getElementById !== "function") return false;
    var getCS = (window && typeof window.getComputedStyle === "function") ? window.getComputedStyle : null;
    for (var i = 0; i < INPUT_OVERLAY_IDS.length; i++) {
      var id = INPUT_OVERLAY_IDS[i];
      var el = document.getElementById(id);
      if (!el || el.hidden || (el.classList && el.classList.contains("hidden"))) continue;
      if (id === "learn-layer" && api && api.learn && api.learn.mode && api.learn.mode() === "garden") continue;
      if (getCS) {
        var cs = getCS(el);
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) continue;
      }
      return true;
    }
    return false;
  }

  function isOtherKingdomActive(selfZone) {
    var api = PE();
    if (!api) return false;
    if (selfZone !== "frostmere" && api.v55 && ((api.v55.world && api.v55.world() !== "home") || (api.v55.parked && api.v55.parked()))) return true;
    if (selfZone !== "cove" && api.v56 && ((api.v56.world && api.v56.world() !== "home") || (api.v56.parked && api.v56.parked()))) return true;
    if (selfZone !== "blossomvale" && api.v57 && ((api.v57.world && api.v57.world() !== "home") || (api.v57.parked && api.v57.parked()))) return true;
    if (selfZone !== "sunridge" && api.sunridge && ((api.sunridge.world && api.sunridge.world() !== "home") || (api.sunridge.isParked && api.sunridge.isParked()))) return true;
    if (api.v63 && api.v63.swan && api.v63.swan.homeParked && api.v63.swan.homeParked()) return true;
    var active = detectActiveZone();
    if (active !== "home" && active !== selfZone) return true;
    return false;
  }

  function isInputBlocked(opts) {
    opts = opts || {};
    var ev = opts.ev;
    if (ev) {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return true;
      if (isEditableTarget(ev.target)) return true;
    }
    var mode = opts.mode || "home";
    var selfZone = opts.selfZone || "";
    var api = PE();
    if (mode === "home") {
      if (opts.parked) return true;
      if (isOtherKingdomActive(selfZone)) return true;
      if (cameraBus.isAnyZoneActive()) return true;
      if (api && api.v3 && api.v3.castle && api.v3.castle.inCastle) return true;
    } else if (selfZone && mode === selfZone) {
      if (isOtherKingdomActive(selfZone)) return true;
    } else if (selfZone && mode !== selfZone) {
      return true;
    }
    if (isOverlayOpen()) return true;
    return false;
  }

  function bindActFallback(act, flagKey, isBlocked, onUse) {
    if (!act || (flagKey && act[flagKey])) return false;
    // index.html already forwards #act pointerdown and detail=0 clicks as E keydowns.
    var forwarded = false;
    act.addEventListener("pointerdown", function () { forwarded = true; }, true);
    act.addEventListener("pointercancel", function () { forwarded = false; }, true);
    act.addEventListener("click", function (ev) {
      var handled = forwarded || (ev && ev.detail === 0);
      forwarded = false;
      if (handled || (typeof isBlocked === "function" && isBlocked())) return;
      if (typeof onUse === "function" && onUse()) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (ev && ev.stopPropagation) ev.stopPropagation();
      }
    }, true);
    if (flagKey) act[flagKey] = 1;
    return true;
  }

  window.PEZoneKit = {
    create: createZoneController,
    disposeTree: disposeTree,
    fade: fade,
    clearKeys: clearKeys,
    setZoneUiIsolated: setZoneUiIsolated,
    isAnyZoneActive: function () { return cameraBus.isAnyZoneActive(); },
    isEditableTarget: isEditableTarget,
    isOverlayOpen: isOverlayOpen,
    isInputBlocked: isInputBlocked,
    bindActFallback: bindActFallback,
    cameraBus: cameraBus,
    guards: guards
  };
})();
