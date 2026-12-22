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

  function disposeTree(root) {
    if (!root) return;
    if (window.GameKit && typeof window.GameKit.disposeGroup === "function") {
      try {
        window.GameKit.disposeGroup(root);
        return;
      } catch (_) {}
    }
    root.traverse(function (o) {
      if (o.geometry && typeof o.geometry.dispose === "function") {
        o.geometry.dispose();
      }
      var mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m || typeof m.dispose !== "function") continue;
        ["map", "alphaMap", "emissiveMap", "bumpMap", "normalMap"].forEach(function (k) {
          if (m[k] && typeof m[k].dispose === "function") m[k].dispose();
        });
        m.dispose();
      }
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
      try { c.inCastle = false; } catch (_) {}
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
      if (gateMesh && gateMesh.parent) gateMesh.parent.remove(gateMesh);
      gateMesh = typeof builder === "function" ? builder() : null;
      if (gateMesh) scene.add(gateMesh);
      return gateMesh;
    }

    function removeGate() {
      if (gateMesh && gateMesh.parent) gateMesh.parent.remove(gateMesh);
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
        try { l.target.removeEventListener(l.type, l.fn, l.options); } catch (_) {}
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

  window.PEZoneKit = {
    create: createZoneController,
    disposeTree: disposeTree,
    fade: fade,
    clearKeys: clearKeys,
    setZoneUiIsolated: setZoneUiIsolated,
    isAnyZoneActive: function () { return cameraBus.isAnyZoneActive(); },
    cameraBus: cameraBus
  };
})();
