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

  /* JOH-151 shared parchment map kit for Home, Frostmere, Coral Cove, Blossomvale, Sunridge & Kingdoms. */
  var mapKit = (function () {
    var CANVAS_W = 660;
    var CANVAS_H = 396;
    var PAD = 26;
    var INNER_W = CANVAS_W - PAD * 2;
    var INNER_H = CANVAS_H - PAD * 2;

    var LANDS = {
      home: { id: "home", tab: "home", label: "Home", minX: -62, maxX: 62, minZ: -62, maxZ: 70, ground: "#90c874", water: "#6ebae0", accent: "#d9b77c" },
      frostmere: { id: "frostmere", tab: "frost", label: "Frostmere", minX: -52, maxX: 52, minZ: -52, maxZ: 52, ground: "#dce8f4", water: "#7ab8dc", accent: "#b6cce0" },
      cove: { id: "cove", tab: "cove", label: "Coral Cove", minX: -48, maxX: 48, minZ: -16, maxZ: 56, ground: "#edd4a4", water: "#4dc4d6", accent: "#e4be7a" },
      blossomvale: { id: "blossomvale", tab: "vale", label: "Blossomvale", minX: -46, maxX: 46, minZ: -46, maxZ: 46, ground: "#b7e098", water: "#74c2e6", accent: "#f2a6be" },
      sunridge: { id: "sunridge", tab: "sunridge", label: "Sunridge", minX: -28, maxX: 28, minZ: -24, maxZ: 24, ground: "#d6dcab", water: "#6ebae0", accent: "#c8a974" }
    };

    var TABS = [
      { id: "home", label: "Home", land: "home" },
      { id: "frost", label: "Frostmere", land: "frostmere" },
      { id: "cove", label: "Coral Cove", land: "cove" },
      { id: "vale", label: "Blossomvale", land: "blossomvale" },
      { id: "sunridge", label: "Sunridge", land: "sunridge" },
      { id: "kings", label: "Kingdoms", land: null }
    ];

    var PLAYABLE_ORDER = ["home", "frostmere", "cove", "blossomvale", "sunridge"];
    var COMING_SOON = ["Cloudspire", "Moonhaven", "Emberfall"];

    var SUNRIDGE_SHORT = {
      colonies: "13 Colonies",
      daily: "Daily Life",
      revere: "Old North",
      bell: "Liberty Bell",
      hall: "Indep. Hall",
      washington: "Washington",
      valley: "Valley Forge",
      teaparty: "Tea Harbor"
    };

    function normalizeTab(t) {
      if (!t) return null;
      var k = String(t).toLowerCase();
      if (k === "frostmere") return "frost";
      if (k === "blossomvale") return "vale";
      if (k === "coral cove" || k === "coralcove") return "cove";
      if (k === "kingdoms") return "kings";
      for (var i = 0; i < TABS.length; i++) {
        if (TABS[i].id === k) return k;
      }
      return "home";
    }

    function landForTab(tab) {
      var n = normalizeTab(tab);
      for (var i = 0; i < TABS.length; i++) {
        if (TABS[i].id === n) return TABS[i].land;
      }
      return "home";
    }

    function tabForLand(landId) {
      var l = LANDS[landId];
      return l ? l.tab : "home";
    }

    function plateRect(width, height, pad) {
      var w = width || CANVAS_W;
      var h = height || CANVAS_H;
      var p = pad == null ? PAD : pad;
      var iw = w - p * 2;
      var ih = h - p * 2;
      var srcW = 324;
      var srcH = 204;
      var scale = Math.min(iw / srcW, ih / srcH);
      var dw = srcW * scale;
      var dh = srcH * scale;
      return { x: p + (iw - dw) / 2, y: p + (ih - dh) / 2, w: dw, h: dh };
    }

    function project(landId, wx, wz, width, height, pad) {
      var b = LANDS[landId] || LANDS.home;
      var plate = plateRect(width, height, pad);
      var nx = (wx - b.minX) / (b.maxX - b.minX);
      var nz = (wz - b.minZ) / (b.maxZ - b.minZ);
      return [plate.x + nx * plate.w, plate.y + nz * plate.h];
    }

    function facingVector(rotY) {
      var r = +rotY || 0;
      return [Math.sin(r), Math.cos(r)];
    }

    function isMotionReduced() {
      if (typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
      if (typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("pe-reduce-motion")) return true;
      var api = PE();
      if (api && api.settings && typeof api.settings.get === "function") {
        var s = api.settings.get();
        if (s && s.reduceMotion) return true;
      }
      return false;
    }

    function rectOverlap(a, b) {
      var ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      var iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      return ix * iy;
    }

    function placeLabels(items, width, height, pad) {
      var w = width || CANVAS_W;
      var h = height || CANVAS_H;
      var p = pad == null ? PAD : pad;
      var placed = [];
      var pinRects = items.map(function (it) {
        return { x: it.px - 12, y: it.py - 12, w: 24, h: 24 };
      });
      var candidates = [
        [0, -22, "center"],
        [0, 26, "center"],
        [16, 4, "left"],
        [-16, 4, "right"],
        [14, -18, "left"],
        [-14, -18, "right"],
        [14, 22, "left"],
        [-14, 22, "right"],
        [0, -38, "center"],
        [0, 42, "center"],
        [24, -10, "left"],
        [-24, -10, "right"]
      ];
      var out = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var label = String(it.label || "");
        var estW = Math.max(36, label.length * 7.8 + 10);
        var estH = 20;
        var best = null;
        var bestCost = Infinity;
        for (var c = 0; c < candidates.length; c++) {
          var off = candidates[c];
          var tx = it.px + off[0];
          var ty = it.py + off[1];
          var align = off[2];
          var rx = align === "center" ? tx - estW / 2 : align === "left" ? tx : tx - estW;
          var ry = ty - estH + 4;
          var clampedX = Math.max(p + 2, Math.min(w - p - estW - 2, rx));
          var clampedY = Math.max(p + 2, Math.min(h - p - estH - 2, ry));
          var rect = { x: clampedX, y: clampedY, w: estW, h: estH };
          var cost = 0;
          for (var j = 0; j < placed.length; j++) {
            cost += rectOverlap(rect, placed[j]) * 4;
          }
          for (var k = 0; k < pinRects.length; k++) {
            cost += rectOverlap(rect, pinRects[k]) * 2;
          }
          cost += c * 0.5;
          if (cost < bestCost) {
            bestCost = cost;
            var drawX = align === "center" ? clampedX + estW / 2 : align === "left" ? clampedX : clampedX + estW;
            best = { rect: rect, x: drawX, y: clampedY + estH - 4, align: align };
            if (cost < 1) break;
          }
        }
        placed.push(best.rect);
        out.push({
          item: it,
          x: best.x,
          y: best.y,
          align: best.align,
          rect: best.rect
        });
      }
      return out;
    }

    function ensureStyles() {
      if (typeof document === "undefined" || !document.head) return;
      if (document.getElementById("pe-map-kit-css")) return;
      var s = document.createElement("style");
      s.id = "pe-map-kit-css";
      s.textContent = [
        "@keyframes pe-map-pop{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}",
        "#v55-map,#v56-map,#v57-map{position:fixed;inset:0;z-index:42;background:rgba(40,28,16,.44);display:none;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}",
        "#v55-map.show,#v56-map.show,#v57-map.show{display:flex}",
        "#v55-map.show .sheet,#v56-map.show .sheet,#v57-map.show .sheet{animation:pe-map-pop 165ms cubic-bezier(.22,1,.36,1) both}",
        "#v55-map.pe-rm .sheet,#v56-map.pe-rm .sheet,#v57-map.pe-rm .sheet{animation:none !important;transition:none !important}",
        "@media (prefers-reduced-motion:reduce){#v55-map.show .sheet,#v56-map.show .sheet,#v57-map.show .sheet{animation:none !important;transition:none !important}}",
        "#v55-map .sheet,#v56-map .sheet,#v57-map .sheet{width:min(820px,96vw);height:auto;max-height:min(680px,calc(100vh - 24px));background:#f4e2bc;border:6px solid #8d5a34;border-radius:18px;box-shadow:inset 0 0 0 4px #e7c98a,inset 0 0 0 6px #8d5a34,0 12px 0 rgba(0,0,0,.18);padding:12px 16px;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;overflow:hidden;color:#3a2a22;font-family:Trebuchet MS,sans-serif}",
        "#v55-map header,#v56-map header,#v57-map header{display:flex;justify-content:space-between;align-items:center;gap:10px;flex:0 0 auto}",
        "#v55-map header h2,#v56-map header h2,#v57-map header h2{margin:0;font-size:22px;line-height:1.15;color:#3a2a22}",
        "#v55-map nav,#v56-map nav,#v57-map nav{display:flex;flex-wrap:wrap;gap:6px;margin:0;flex:0 0 auto}",
        "#v55-map nav button,#v56-map nav button,#v57-map nav button,#v55-map #v55-map-x,#v56-map #v56-map-x,#v57-map #v57-map-x,#v55-map .pe-map-extra,#v56-map .pe-map-extra,#v57-map .pe-map-extra{display:inline-flex;align-items:center;justify-content:center;width:auto;min-width:48px;min-height:48px;margin:0;padding:6px 12px;border:3px solid #8d5a34;background:#fff8ec;border-radius:12px;font:800 14px/1.1 Trebuchet MS,sans-serif;color:#3a2a22;cursor:pointer;box-sizing:border-box;white-space:nowrap}",
        "#v55-map nav button,#v56-map nav button,#v57-map nav button{flex:1 1 0;min-width:96px}",
        "#v55-map nav button.on,#v56-map nav button.on,#v57-map nav button.on{background:#ffdce8;border-color:#c2557d;color:#5a243a}",
        "#v55-map .body,#v56-map .body,#v57-map .body{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(255,255,255,.32);border-radius:12px;padding:6px;box-sizing:border-box}",
        ".pe-map-stage{width:100%;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}",
        ".pe-map-canvas{display:block;max-width:100%;max-height:100%;width:auto;height:auto;aspect-ratio:660/396;object-fit:contain;border-radius:10px;cursor:pointer;touch-action:none}",
        ".pe-map-foot{width:100%;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;flex:0 0 auto;padding-top:2px;box-sizing:border-box}",
        ".pe-map-compass{display:inline-flex;align-items:center;gap:7px;max-width:100%;padding:5px 11px;border-radius:999px;background:#fff8ec;border:2px solid #8d5a34;font:700 14px/1.15 Trebuchet MS,sans-serif;color:#3a2a22;box-sizing:border-box}",
        ".pe-map-hint{margin:0;font:700 14px/1.2 Trebuchet MS,sans-serif;color:#5c422c}",
        ".pe-map-legend{width:100%;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px;font:700 14px/1.2 Trebuchet MS,sans-serif;color:#4a3322;flex:0 0 auto}",
        ".pe-map-leg{display:inline-flex;align-items:center;gap:4px}",
        ".pe-kings-grid{width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(168px,1fr));gap:10px;padding:6px;box-sizing:border-box;overflow:hidden}",
        ".pe-king-card{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:4px;min-height:92px;padding:12px;border:3px solid #8d5a34;border-radius:14px;background:#fff8ec;color:#3a2a22;font:700 14px/1.2 Trebuchet MS,sans-serif;text-align:left;cursor:pointer;box-sizing:border-box}",
        ".pe-king-card.here{background:#ffdce8;border-color:#c2557d}",
        ".pe-king-card.soon{background:#ece2cf;border-style:dashed;color:#6e5844;cursor:default}",
        ".pe-king-name{font:800 16px/1.15 Trebuchet MS,sans-serif;color:#3a2a22}",
        ".pe-king-card.soon .pe-king-name{color:#6e5844}",
        ".pe-king-meta{font:700 13px/1.2 Trebuchet MS,sans-serif;color:#5c422c}",
        ".pe-king-badge{display:inline-block;padding:2px 8px;border-radius:999px;font:800 11px/1.2 Trebuchet MS,sans-serif;background:#e7c98a;color:#3a2a22}",
        ".pe-king-badge.open{background:#cbeed6;color:#1d5a36}",
        ".pe-king-badge.lock{background:#f9d8c4;color:#7a3818}",
        ".pe-king-badge.here{background:#c2557d;color:#fff}"
      ].join("");
      document.head.appendChild(s);
    }

    function ensureTabs(mapEl, activeTab) {
      if (!mapEl) return;
      var nav = mapEl.querySelector("nav");
      if (!nav) {
        nav = document.createElement("nav");
        var header = mapEl.querySelector("header");
        if (header && header.nextSibling) mapEl.querySelector(".sheet").insertBefore(nav, header.nextSibling);
        else mapEl.querySelector(".sheet").appendChild(nav);
      }
      if (nav.getAttribute("data-pe-tabs") !== "6") {
        nav.innerHTML = TABS.map(function (t) {
          return '<button data-tab="' + t.id + '" type="button">' + t.label + "</button>";
        }).join("");
        nav.setAttribute("data-pe-tabs", "6");
      }
      var cur = normalizeTab(activeTab);
      nav.querySelectorAll("button").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-tab") === cur);
      });
    }

    function kingdomCostInfo(landId) {
      var api = PE();
      if (landId === "home") return { name: "Home", tab: "home", playable: true, unlocked: true, price: 0 };
      if (landId === "frostmere") {
        var v55 = api && api.v55;
        return {
          name: "Frostmere", tab: "frost", playable: true,
          unlocked: !!(v55 && typeof v55.unlocked === "function" && v55.unlocked()),
          price: v55 && typeof v55.price === "function" ? v55.price() : 40
        };
      }
      if (landId === "cove") {
        var v56 = api && api.v56;
        return {
          name: "Coral Cove", tab: "cove", playable: true,
          unlocked: !!(v56 && typeof v56.unlocked === "function" && v56.unlocked()),
          price: v56 && typeof v56.price === "function" ? v56.price() : 40
        };
      }
      if (landId === "blossomvale") {
        var v57 = api && api.v57;
        return {
          name: "Blossomvale", tab: "vale", playable: true,
          unlocked: !!(v57 && typeof v57.unlocked === "function" && v57.unlocked()),
          price: v57 && typeof v57.price === "function" ? v57.price() : 40
        };
      }
      if (landId === "sunridge") {
        var sr = api && api.sunridge;
        return {
          name: "Sunridge", tab: "sunridge", playable: true,
          unlocked: !!(sr && typeof sr.unlocked === "function" && sr.unlocked()),
          price: sr && typeof sr.price === "function" ? sr.price() : 40
        };
      }
      return { name: String(landId), tab: null, playable: false, unlocked: false, price: 0 };
    }

    function getSpots(landId) {
      var api = PE();
      var spots = [];
      var nextObj = null;

      if (landId === "home") {
        spots = [
          { id: "castle", label: "Castle", x: 0, z: 8, kind: "castle" },
          { id: "swan", label: "Swan dock", x: 0, z: 16, kind: "landmark" },
          { id: "frost-gate", label: "Frostmere Gate", x: -46, z: -52, kind: "gate" },
          { id: "cove-gate", label: "Coral Cove Gate", x: 8, z: 46, kind: "gate" },
          { id: "sun-gate", label: "Sunridge Gate", x: 34, z: 18, kind: "gate" },
          { id: "vale-gate", label: "Blossom Arch", x: 30, z: -20, kind: "gate" }
        ];
        var homeSave = api && typeof api.state === "function" ? (api.state() || {}) : {};
        var homeBadges = homeSave.badges || {};
        [["fencing", "Fencing"], ["tennis", "Tennis"], ["dojo", "Dojo"], ["garden", "Garden"], ["art", "Art Studio"], ["meadow", "Meadow"]].forEach(function (entry) {
          var zone = api && api.zones && api.zones[entry[0]];
          if (!zone || !zone.spot || !isFinite(zone.spot.x) || !isFinite(zone.spot.z)) return;
          spots.push({ id: "home-" + entry[0], label: entry[1], x: zone.spot.x, z: zone.spot.z, kind: "station", done: !!homeBadges[entry[0]] });
        });
        return { spots: spots, next: null };
      }

      if (landId === "frostmere") {
        var fq = (api && api.v55 && api.v55.quest) ? (api.v55.quest() || {}) : {};
        var fChain = (api && api.v55 && api.v55.chain) ? api.v55.chain() : ["read", "thermo", "clouds", "cycle", "chart", "depth"];
        var fProofs = (api && api.v55 && api.v55.proofs) ? api.v55.proofs() : [];
        var fNextKey = fChain.find(function (k) { return !fq[k]; }) || null;
        spots.push({ id: "aurora-gate", label: "Aurora Gate", x: 0, z: -46, kind: "gate" });
        spots.push({ id: "read", label: "Weather Watch", x: 18, z: -8, kind: "station", done: !!fq.read, next: fNextKey === "read" });
        spots.push({ id: "channel", label: "White Channel", x: 0, z: -36, kind: "landmark" });
        spots.push({ id: "basin", label: "Glint Basin", x: 0, z: 0, kind: "landmark" });
        spots.push({ id: "rink", label: "Mirror Rink", x: -16, z: 8, kind: "landmark" });
        spots.push({ id: "fox", label: "Fox Run", x: 8, z: 22, kind: "landmark" });
        for (var i = 0; i < fProofs.length; i++) {
          var fp = fProofs[i];
          var fDone = !!fq[fp.id];
          var fIsNext = fNextKey === fp.id;
          spots.push({ id: fp.id, label: fp.name, x: fp.x, z: fp.z, kind: "station", done: fDone, next: fIsNext });
        }
        nextObj = spots.find(function (s) { return s.next; }) || null;
        return { spots: spots, next: nextObj };
      }

      if (landId === "cove") {
        var cq = (api && api.v56 && api.v56.quest) ? (api.v56.quest() || {}) : {};
        var cOrder = ["chart", "measure", "tide", "shell", "compass", "shrine"];
        var cNext = cOrder.find(function (k) { return !cq[k]; }) || null;
        spots = [
          { id: "harbor", label: "Harbor", x: 0, z: 0, kind: "gate" },
          { id: "lagoon", label: "Lagoon", x: 0, z: 12, kind: "landmark" },
          { id: "chart", label: "Map house", x: 0, z: 26, kind: "station", done: !!cq.chart, next: cNext === "chart" },
          { id: "measure", label: "Lookout", x: 6.2, z: 31.2, kind: "station", done: !!cq.measure, next: cNext === "measure" },
          { id: "tide", label: "Tide pools", x: 12, z: 10, kind: "station", done: !!cq.tide, next: cNext === "tide" },
          { id: "shell", label: "Shell garden", x: -10, z: 4, kind: "station", done: !!cq.shell, next: cNext === "shell" },
          { id: "compass", label: "Compass rose", x: 2.3, z: 1.5, kind: "station", done: !!cq.compass, next: cNext === "compass" },
          { id: "shrine", label: "Shell shrine", x: 8, z: 2, kind: "landmark", done: !!cq.shrine, next: cNext === "shrine" }
        ];
        nextObj = spots.find(function (s) { return s.next; }) || null;
        return { spots: spots, next: nextObj };
      }

      if (landId === "blossomvale") {
        var bq = (api && api.v57 && api.v57.quest) ? (api.v57.quest() || {}) : {};
        var bChain = (api && api.v57 && api.v57.chain) ? api.v57.chain() : ["read", "bees", "cycle", "orchard", "chain", "burrow"];
        var bNext = bChain.find(function (k) { return !bq[k]; }) || null;
        spots = [
          { id: "gate", label: "Blossom Arch", x: 0, z: -30, kind: "gate" },
          { id: "read", label: "Treehouse", x: 14, z: -6, kind: "station", done: !!bq.read, next: bNext === "read" },
          { id: "bees", label: "Pond", x: -8, z: -4, kind: "station", done: !!bq.bees, next: bNext === "bees" },
          { id: "cycle", label: "Flower bed", x: 2, z: 7, kind: "station", done: !!bq.cycle, next: bNext === "cycle" },
          { id: "orchard", label: "Orchard", x: 24, z: 16, kind: "station", done: !!bq.orchard, next: bNext === "orchard" },
          { id: "chain", label: "Meadow wing", x: 10, z: 12, kind: "station", done: !!bq.chain, next: bNext === "chain" },
          { id: "burrow", label: "Burrow", x: -16, z: 12, kind: "station", done: !!bq.burrow, next: bNext === "burrow" }
        ];
        nextObj = spots.find(function (s) { return s.next; }) || null;
        return { spots: spots, next: nextObj };
      }

      if (landId === "sunridge") {
        var sBag = (api && api.sunridge && api.sunridge.bag) ? (api.sunridge.bag() || {}) : {};
        var reads = sBag.reads || {};
        var srStops = (api && api.sunridge && api.sunridge.stops) ? api.sunridge.stops() : [];
        var srNext = null;
        spots.push({ id: "exit", label: "Home Gate", x: 0, z: 16.5, kind: "gate" });
        for (var j = 0; j < srStops.length; j++) {
          var st = srStops[j];
          var done = !!reads[st.id];
          var isNext = !done && !srNext;
          if (isNext) srNext = st.id;
          spots.push({
            id: st.id,
            label: SUNRIDGE_SHORT[st.id] || st.title || st.id,
            x: st.x,
            z: st.z,
            kind: "station",
            done: done,
            next: isNext
          });
        }
        nextObj = spots.find(function (s) { return s.next; }) || null;
        return { spots: spots, next: nextObj };
      }

      return { spots: spots, next: null };
    }

    function drawBookIcon(g, x, y, done, isNext) {
      g.save();
      g.translate(x, y);
      if (isNext) {
        g.strokeStyle = "#e04f7a";
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, 14, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = done ? "#eaf9ef" : "#fff8ec";
      g.strokeStyle = done ? "#2e9b5c" : "#1d6ea8";
      g.lineWidth = 2;
      g.beginPath();
      g.rect(-7, -6, 14, 12);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(0, 6);
      g.stroke();
      g.restore();
    }

    function drawGateIcon(g, x, y) {
      g.save();
      g.translate(x, y);
      g.fillStyle = "#fff4dc";
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-9, 7);
      g.lineTo(-9, -2);
      g.arc(0, -2, 9, Math.PI, 0, false);
      g.lineTo(9, 7);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function drawCastleIcon(g, x, y) {
      g.save();
      g.translate(x, y);
      g.fillStyle = "#8d5a34";
      g.fillRect(-7, -3, 14, 10);
      g.beginPath();
      g.moveTo(-9, -3);
      g.lineTo(0, -13);
      g.lineTo(9, -3);
      g.closePath();
      g.fill();
      g.fillStyle = "#fff4dc";
      g.fillRect(-2.5, 1, 5, 6);
      g.restore();
    }

    function drawStatusBadge(g, x, y, done, isNext) {
      if (isNext) {
        g.save();
        g.translate(x + 9, y - 9);
        g.fillStyle = "#ffd24c";
        g.strokeStyle = "#8d4d14";
        g.lineWidth = 1.5;
        g.beginPath();
        for (var i = 0; i < 5; i++) {
          var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
          var b = a + Math.PI / 5;
          if (i === 0) g.moveTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
          else g.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
          g.lineTo(Math.cos(b) * 3, Math.sin(b) * 3);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        return;
      }
      if (done === true) {
        g.save();
        g.translate(x + 9, y - 9);
        g.fillStyle = "#2e9b5c";
        g.strokeStyle = "#fff8ec";
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(0, 0, 6.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.strokeStyle = "#fff";
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-3, 0);
        g.lineTo(-0.5, 2.6);
        g.lineTo(3.4, -2.6);
        g.stroke();
        g.restore();
      } else if (done === false) {
        g.save();
        g.translate(x + 9, y - 9);
        g.fillStyle = "#fff8ec";
        g.strokeStyle = "#8d5a34";
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(0, 0, 5.2, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
    }

    function drawFallbackTerrain(g, landId) {
      var land = LANDS[landId] || LANDS.home;
      var plate = plateRect();
      g.fillStyle = land.ground;
      g.fillRect(plate.x, plate.y, plate.w, plate.h);
      g.strokeStyle = land.accent;
      g.lineWidth = 12;
      g.lineCap = "round";
      g.lineJoin = "round";
      if (landId === "sunridge") {
        var r1 = project(landId, 0, 16.5);
        var r2 = project(landId, 0, -13.2);
        var r3 = project(landId, -17.2, -9.8);
        var r4 = project(landId, 17.6, 10.0);
        g.beginPath();
        g.moveTo(r1[0], r1[1]);
        g.lineTo(r2[0], r2[1]);
        g.moveTo(r3[0], r3[1]);
        g.lineTo(project(landId, 11.5, -11.4)[0], project(landId, 11.5, -11.4)[1]);
        g.moveTo(project(landId, -10.5, 6.2)[0], project(landId, -10.5, 6.2)[1]);
        g.lineTo(r4[0], r4[1]);
        g.stroke();
        g.fillStyle = land.water;
        g.beginPath();
        var hr = project(landId, 20.5, 13);
        g.ellipse(hr[0], hr[1], 48, 34, -0.3, 0, Math.PI * 2);
        g.fill();
      } else if (landId === "cove") {
        var lg = project(landId, 0, 12);
        g.fillStyle = land.water;
        g.beginPath();
        g.ellipse(lg[0], lg[1], 100, 62, 0, 0, Math.PI * 2);
        g.fill();
      } else if (landId === "blossomvale") {
        var pnd = project(landId, -8, -4);
        g.fillStyle = land.water;
        g.beginPath();
        g.ellipse(pnd[0], pnd[1], 38, 24, 0, 0, Math.PI * 2);
        g.fill();
      } else if (landId === "frostmere") {
        var wc = project(landId, 0, -36);
        g.fillStyle = land.water;
        g.fillRect(wc[0] - 18, wc[1] - 32, 36, 64);
      } else {
        var cs = project(landId, 0, 8);
        g.strokeStyle = land.water;
        g.lineWidth = 10;
        g.beginPath();
        g.arc(cs[0], cs[1] - 20, 46, 0, Math.PI * 2);
        g.stroke();
      }
    }

    function drawHaloText(g, text, x, y, align, size) {
      g.font = "800 " + (size || 14) + "px Trebuchet MS, sans-serif";
      g.textAlign = align || "center";
      g.textBaseline = "alphabetic";
      g.lineJoin = "round";
      g.lineWidth = 4;
      g.strokeStyle = "#fff8e8";
      g.strokeText(text, x, y);
      g.fillStyle = "#2f2018";
      g.fillText(text, x, y);
    }

    function drawYouPin(g, px, py, rotY) {
      var vec = facingVector(rotY);
      var angle = Math.atan2(vec[1], vec[0]);
      g.save();
      g.translate(px, py);
      // Facing arrow pointing in world direction (sin(rotY), cos(rotY))
      g.save();
      g.rotate(angle);
      g.fillStyle = "#e23b3b";
      g.strokeStyle = "#fff8ec";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(18, 0);
      g.lineTo(-9, -8);
      g.lineTo(-5, 0);
      g.lineTo(-9, 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      g.fillStyle = "#e23b3b";
      g.strokeStyle = "#fff8ec";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 5.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    function renderKingdoms(body, opts) {
      opts = opts || {};
      var curZone = detectActiveZone();
      var grid = document.createElement("div");
      grid.className = "pe-kings-grid";
      PLAYABLE_ORDER.forEach(function (landId) {
        var info = kingdomCostInfo(landId);
        var isHere = curZone === landId;
        var card = document.createElement("button");
        card.type = "button";
        card.className = "pe-king-card" + (isHere ? " here" : "");
        card.setAttribute("data-preview-tab", info.tab);
        var badgeClass = isHere ? "here" : info.unlocked ? "open" : "lock";
        var badgeText = isHere ? "You are here" : info.unlocked ? "Open" : ("Locked · " + info.price + " coins");
        var metaText = info.price === 0 ? "Free starting kingdom" : (info.unlocked ? "Gate unlocked" : "Gate cost: " + info.price + " coins");
        card.innerHTML =
          '<span class="pe-king-name">' + info.name + "</span>" +
          '<span class="pe-king-meta">' + metaText + "</span>" +
          '<span class="pe-king-badge ' + badgeClass + '">' + badgeText + "</span>";
        card.addEventListener("click", function () {
          if (typeof opts.onSelectTab === "function") opts.onSelectTab(info.tab);
        });
        grid.appendChild(card);
      });
      COMING_SOON.forEach(function (name) {
        var card = document.createElement("div");
        card.className = "pe-king-card soon";
        card.innerHTML =
          '<span class="pe-king-name">' + name + "</span>" +
          '<span class="pe-king-meta">Preview unavailable</span>' +
          '<span class="pe-king-badge">Coming soon</span>';
        grid.appendChild(card);
      });
      body.appendChild(grid);
      var foot = document.createElement("div");
      foot.className = "pe-map-foot";
      foot.innerHTML = '<span class="pe-map-compass">You are in ' + (LANDS[curZone] ? LANDS[curZone].label : "Home") + '</span><p class="pe-map-hint">Tap a kingdom to see it.</p>';
      body.appendChild(foot);
    }

    function render(opts) {
      opts = opts || {};
      ensureStyles();
      var mapEl = document.getElementById(opts.mapId || "v55-map");
      var body = document.getElementById(opts.bodyId || "v55-map-body");
      if (!mapEl || !body) return null;
      mapEl.classList.toggle("pe-rm", isMotionReduced());
      var tab = normalizeTab(opts.tab || tabForLand(detectActiveZone()));
      ensureTabs(mapEl, tab);
      var titleEl = mapEl.querySelector("header h2");

      if (tab === "kings") {
        body.innerHTML = "";
        if (titleEl) titleEl.textContent = "Kingdoms";
        renderKingdoms(body, opts);
        return { tab: "kings", land: null, pinVisible: false };
      }

      var landId = landForTab(tab) || "home";
      var land = LANDS[landId];
      if (titleEl) titleEl.textContent = land.label + " map";

      var stage = body.querySelector(".pe-map-stage");
      var canvas = body.querySelector("canvas.pe-map-canvas");
      if (!stage || !canvas) {
        body.innerHTML = "";
        stage = document.createElement("div");
        stage.className = "pe-map-stage";
        canvas = document.createElement("canvas");
        canvas.className = "pe-map-canvas";
        stage.appendChild(canvas);
        body.appendChild(stage);
      } else {
        Array.prototype.slice.call(body.children).forEach(function (child) {
          if (child !== stage) body.removeChild(child);
        });
      }
      canvas.setAttribute("data-land", landId);
      var dpr = Math.min(2, Math.max(1, (typeof window !== "undefined" && window.devicePixelRatio) || 1));
      var needW = Math.round(CANVAS_W * dpr);
      var needH = Math.round(CANVAS_H * dpr);
      if (canvas.width !== needW || canvas.height !== needH) {
        canvas.width = needW;
        canvas.height = needH;
      }
      canvas.style.width = "auto";
      canvas.style.height = "auto";
      canvas.style.maxWidth = "100%";
      canvas.style.maxHeight = "100%";

      var g = canvas.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Parchment outer border
      g.fillStyle = "#e7c98a";
      g.fillRect(0, 0, CANVAS_W, CANVAS_H);
      g.fillStyle = "#f4e2bc";
      g.fillRect(8, 8, CANVAS_W - 16, CANVAS_H - 16);

      // Terrain plate (from PE.maps.bake if available — pure 2D canvas, never WebGL)
      var api = PE();
      var baked = null;
      if (landId !== "sunridge" && api && api.maps && typeof api.maps.bake === "function") {
        try { baked = api.maps.bake(landId, true); } catch (err) {
          baked = null;
          if (typeof console !== "undefined" && console.warn) console.warn("[PEZoneKit.maps] terrain bake failed", landId, err);
        }
      }
      var plate = plateRect();
      if (baked && baked.width > 36 && baked.height > 36) {
        g.drawImage(baked, 18, 18, baked.width - 36, baked.height - 36, plate.x, plate.y, plate.w, plate.h);
      } else {
        drawFallbackTerrain(g, landId);
      }

      // Crisp inner frame
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 4;
      g.strokeRect(plate.x, plate.y, plate.w, plate.h);

      // Compass rose (top-right inside inner frame)
      g.save();
      g.translate(CANVAS_W - PAD - 28, PAD + 28);
      g.fillStyle = "rgba(255,248,232,0.88)";
      g.strokeStyle = "#8d5a34";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 18, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#e23b3b";
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(4, -2);
      g.lineTo(-4, -2);
      g.closePath();
      g.fill();
      g.fillStyle = "#3a2a22";
      g.font = "800 14px Trebuchet MS, sans-serif";
      g.textAlign = "center";
      g.fillText("N", 0, 11);
      g.restore();

      var data = getSpots(landId);
      var spots = data.spots.map(function (s) {
        var pt = project(landId, s.x, s.z);
        return Object.assign({}, s, { px: pt[0], py: pt[1] });
      });

      // Draw icons at exact projected world coordinates
      spots.forEach(function (s) {
        if (s.kind === "castle") drawCastleIcon(g, s.px, s.py);
        else if (s.kind === "gate") drawGateIcon(g, s.px, s.py);
        else if (s.kind === "station") drawBookIcon(g, s.px, s.py, !!s.done, !!s.next);
        else {
          g.fillStyle = "#1d6ea8";
          g.strokeStyle = "#fff8ec";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(s.px, s.py, 5.5, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        if (s.kind === "station" || s.done === true || s.next) {
          drawStatusBadge(g, s.px, s.py, s.kind === "station" ? !!s.done : s.done, !!s.next);
        }
      });

      // Draw accurate red "You" pin + facing arrow + orange dog dot ONLY when viewing current kingdom
      var curZone = detectActiveZone();
      var here = curZone === landId;
      canvas.setAttribute("data-pin", here ? "1" : "0");
      var pinPos = null;
      if (here && api && api.princess) {
        var pos = api.princess.position;
        var pp = project(landId, pos.x, pos.z);
        spots.push({ id: "you", label: "You", kind: "you", px: pp[0], py: pp[1] });
        pinPos = { x: pp[0], y: pp[1], rotY: (api.princess.rotation && api.princess.rotation.y) || 0 };
      }

      // Place haloed labels with collision avoidance (moves labels, never pins)
      var layout = placeLabels(spots, CANVAS_W, CANVAS_H, PAD);
      layout.forEach(function (entry) {
        var sz = (entry.item.kind === "gate" || entry.item.kind === "castle" || entry.item.next) ? 15 : 14;
        drawHaloText(g, entry.item.label, entry.x, entry.y, entry.align, sz);
      });

      if (here && api && api.princess && pinPos) {
        var rotY = pinPos.rotY;
        var dog = api.scene && api.scene.getObjectByName ? api.scene.getObjectByName("v34-biscuit") : null;
        if (dog && typeof dog.getWorldPosition === "function" && api.gfx43 && api.gfx43.THREE) {
          var wv = new api.gfx43.THREE.Vector3();
          dog.updateWorldMatrix(true, false);
          dog.getWorldPosition(wv);
          var dp = project(landId, wv.x, wv.z);
          g.fillStyle = "#e98e35";
          g.strokeStyle = "#fff8ec";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(dp[0] + 6, dp[1] + 4, 4.5, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        drawYouPin(g, pinPos.x, pinPos.y, rotY);
        canvas.setAttribute("data-pin-x", pinPos.x.toFixed(1));
        canvas.setAttribute("data-pin-y", pinPos.y.toFixed(1));
        canvas.setAttribute("data-pin-rot", (+rotY).toFixed(3));
      }

      // Legend strip
      var leg = document.createElement("div");
      leg.className = "pe-map-legend";
      leg.innerHTML =
        '<span class="pe-map-leg">● Stop</span>' +
        '<span class="pe-map-leg">✓ Done</span>' +
        '<span class="pe-map-leg">★ Next</span>' +
        '<span class="pe-map-leg">⌒ Gate</span>' +
        '<span class="pe-map-leg" style="color:#c62828">▲ You</span>' +
        '<span class="pe-map-leg" style="color:#d47720">● Sir Biscuit</span>';
      body.appendChild(leg);

      // Footer compass / heading + short hint
      var foot = document.createElement("div");
      foot.className = "pe-map-foot";
      var nextTarget = data.next;
      var headingText;
      var bearing = 0;
      if (!here) {
        headingText = "You are in " + (LANDS[curZone] ? LANDS[curZone].label : "Home");
      } else if (nextTarget) {
        headingText = "Heading: " + nextTarget.label;
        if (api && api.princess) {
          bearing = Math.round(Math.atan2(nextTarget.x - api.princess.position.x, -(nextTarget.z - api.princess.position.z)) * 180 / Math.PI);
        }
      } else if (landId === "home") {
        headingText = "Pick a gate to explore";
      } else {
        headingText = "All stops visited in " + land.label;
      }
      var comp = document.createElement("div");
      comp.className = "pe-map-compass";
      comp.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + bearing + 'deg)"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#8d5a34" stroke-width="2"/><polygon points="12,3 15,12 12,10 9,12" fill="#e23b3b"/><polygon points="12,21 15,12 12,14 9,12" fill="#c9a574"/></svg><span>' + headingText + "</span>";
      foot.appendChild(comp);
      var hint = document.createElement("p");
      hint.className = "pe-map-hint";
      hint.textContent = here ? "Tap a tab to preview another kingdom." : "Preview only — walk through the gate to visit.";
      foot.appendChild(hint);
      body.appendChild(foot);

      return { tab: tab, land: landId, pinVisible: here, pin: pinPos, next: nextTarget, spots: spots.length };
    }

    return {
      CANVAS_W: CANVAS_W,
      CANVAS_H: CANVAS_H,
      PAD: PAD,
      LANDS: LANDS,
      TABS: TABS,
      normalizeTab: normalizeTab,
      landForTab: landForTab,
      tabForLand: tabForLand,
      plateRect: plateRect,
      project: project,
      facingVector: facingVector,
      placeLabels: placeLabels,
      getSpots: getSpots,
      kingdomCostInfo: kingdomCostInfo,
      ensureStyles: ensureStyles,
      ensureTabs: ensureTabs,
      render: render
    };
  })();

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
    guards: guards,
    maps: mapKit
  };
})();
