/* Princess Explorer Phase 1A — Single-Source World Scale & Lighting Presets.
   Greenfield, zero-visual-change baseline anchored to live main dec5e62.
   - Classic <script> global window.PEWorldScale + CommonJS module.exports
   - Zero external dependencies, strictly WebGL2 / Three.js compatible (NO WebGPU)
   - Default active preset is BASE (1.0), matching dec5e62 constants exactly. */
(function (root) {
  "use strict";

  var BASE_SHA = "78f2ec2";
  var VERSION = "1.1.0-phase1d";

  var PRESETS = Object.freeze({
    BASE: 1.0,
    AREA_33: 1.153,
    LINEAR_33: 1.33
  });

  var ACTIVE_PRESET = "BASE";

  var BASE_WORLD = Object.freeze({
    edge: 64,
    riverHalf: 3.4,
    cruise: 11.25,
    lawnInnerRadius: 12.5,
    moat: Object.freeze({ x: 0, z: -1, mid: 9.94, clearRadius: 11 }),
    basin: Object.freeze({ x: 2, z: 56, r: 7.4 }),
    spawn: Object.freeze({ x: 0, y: 0, z: 16 }),
    skyDomeRadius: 300
  });

  var BASE_CASTLE = Object.freeze({
    anchor: Object.freeze({ x: 0, z: -1 }),
    keepMinHeight: 7.0,
    keepMaxHeight: 10.4,
    keepHeight: 10.4,
    gatehouseWidth: 4.5,
    gatehouseTowerOffset: 2.25,
    gatehouseHeight: 4.45,
    gatehouseZ: 5,
    moatMid: 9.94
  });

  var GRAND_CASTLE_TARGET = Object.freeze({
    keepMinHeight: 16.0,
    keepMaxHeight: 20.0,
    keepHeight: 18.0,
    gatehouseWidth: 6.2,
    gatehouseHeight: 7.8
  });

  var BASE_SPREAD = Object.freeze({
    observatory: Object.freeze({ x: -30, z: -18 }),
    stable: Object.freeze({ x: 32, z: 18 }),
    maze: Object.freeze({ x: -6, z: 40 }),
    training: Object.freeze({ x: 34, z: 42 }),
    corgi: Object.freeze({ x: 22, z: -4 })
  });

  var BASE_ZONES = Object.freeze({
    frostmere: Object.freeze({
      id: "frostmere",
      source: "v55.js / frostmere-data.js",
      gate: Object.freeze({ x: -46, z: -52 }),
      center: Object.freeze({ x: 0, z: 0 }),
      radius: 46,
      fog: Object.freeze({ color: "#c5e4fb", near: 36, far: 110 }),
      areas: Object.freeze({
        auroraGate: Object.freeze({ x: 0, z: -46 }),
        whiteChannel: Object.freeze({ x: 0, z: -36 }),
        glintBasin: Object.freeze({ x: 0, z: 0 }),
        weatherWatch: Object.freeze({ x: 18, z: -8 }),
        mirrorRink: Object.freeze({ x: -16, z: 8 }),
        foxRun: Object.freeze({ x: 8, z: 22 }),
        penguinShore: Object.freeze({ x: -8, z: -28 }),
        polarHollow: Object.freeze({ x: -24, z: 16 }),
        foxCopse: Object.freeze({ x: 28, z: 14 }),
        auroraRidge: Object.freeze({ x: 0, z: 40 })
      })
    }),
    cove: Object.freeze({
      id: "cove",
      source: "v56.js / cove-data.js",
      gate: Object.freeze({ x: 13.4, z: 56 }),
      center: Object.freeze({ x: 0, z: 14 }),
      radius: 32,
      house: Object.freeze({ x: 0, z: 26 }),
      pools: Object.freeze({ x: 12, z: 10 }),
      shells: Object.freeze({ x: -10, z: 4 }),
      look: Object.freeze({ x: 6.2, z: 31.2 }),
      shrine: Object.freeze({ x: 8, z: 2 }),
      room: Object.freeze({ x: 220, z: 0 }),
      fog: Object.freeze({ color: "#c5eef8", near: 48, far: 170 })
    }),
    blossomvale: Object.freeze({
      id: "blossomvale",
      source: "v57.js / blossomvale-data.js",
      gate: Object.freeze({ x: 30, z: -20 }),
      center: Object.freeze({ x: 0, z: 0 }),
      radius: 26,
      house: Object.freeze({ x: 14, z: -6 }),
      pond: Object.freeze({ x: -8, z: -4 }),
      bed: Object.freeze({ x: 2, z: 7 }),
      fly: Object.freeze({ x: 10, z: 12 }),
      room: Object.freeze({ x: 220, z: 0 }),
      fog: Object.freeze({ color: "#ffe9f2", near: 28, far: 90 })
    }),
    sunridge: Object.freeze({
      id: "sunridge",
      source: "sunridge.js",
      gate: Object.freeze({ x: 34, z: 18 }),
      center: Object.freeze({ x: 34, z: 18 }),
      radius: 18
    })
  });

  var BASE_SPORTS = Object.freeze({
    studio: Object.freeze({ id: "studio", ang: 118, rad: 16.2, front: 4.6 }),
    tennis: Object.freeze({ id: "court", ang: 178, rad: 15.3, front: 5.4 }),
    training: Object.freeze({ id: "training", x: 34, z: 42, activities: Object.freeze(["fencing", "jiujitsu"]) })
  });

  var BASE_POSTCARDS = Object.freeze({
    fm_snowflake: Object.freeze({ zone: "frostmere", x: 0, z: -45.5, r: 4.5 }),
    fm_penguin: Object.freeze({ zone: "frostmere", x: -8, z: -28, r: 6.5 }),
    fm_aurora: Object.freeze({ zone: "frostmere", x: 18, z: -8, r: 6.5 }),
    cc_shell: Object.freeze({ zone: "cove", x: -10, z: 4, r: 4.5 }),
    cc_tide: Object.freeze({ zone: "cove", x: 12, z: 10, r: 6.5 }),
    cc_compass: Object.freeze({ zone: "cove", x: 2.4, z: -0.2, r: 2.0, innerExclude: 0.35 }),
    bv_honey: Object.freeze({ zone: "blossomvale", x: -8, z: -4, r: 6.0 }),
    bv_blossom: Object.freeze({ zone: "blossomvale", x: 2, z: 7, r: 5.5 }),
    bv_bunny: Object.freeze({ zone: "blossomvale", x: -16, z: 10, r: 4.5 })
  });

  var BASE_CAMERA = Object.freeze({
    fov: 55,
    near: 0.1,
    far: 400,
    interiorNear: 0.3,
    interiorFar: 160
  });

  // Runtime-locked overworld fog & sky boundary (v54.js:2533-2535, 2562-2563).
  var BASE_BACKGROUND = Object.freeze({
    color: "#5aa6ea",
    clearColor: "#5aa6ea"
  });

  var BASE_FOG = Object.freeze({
    baseInit: Object.freeze({ color: "#c5e6fc", near: 72, far: 175 }),
    overworld: Object.freeze({ color: "#c5e6fc", near: 72, far: 175 }),
    overworldHigh: Object.freeze({ color: "#c5e6fc", near: 95, far: 200 }),
    frostmere: Object.freeze({ color: "#c5e4fb", near: 36, far: 110 }),
    cove: Object.freeze({ color: "#c5eef8", near: 48, far: 170 }),
    blossomvale: Object.freeze({ color: "#ffe9f2", near: 28, far: 90 })
  });

  var BASE_SHADOW = Object.freeze({
    baseStatic: Object.freeze({ halfExtent: 60, near: 1, far: 120, mapSize: 2048 }),
    gfx43Follow: Object.freeze({ halfExtent: 25, near: 1, far: 110, mapSize: 2048, bias: -0.0006, normalBias: 0.02 })
  });

  function _round(val) {
    return Math.round(val * 1000) / 1000;
  }

  function resolveScale(scaleOrPreset) {
    if (scaleOrPreset === undefined || scaleOrPreset === null) {
      return PRESETS[ACTIVE_PRESET];
    }
    if (typeof scaleOrPreset === "string") {
      var key = scaleOrPreset.trim().toUpperCase();
      if (Object.prototype.hasOwnProperty.call(PRESETS, key)) {
        return PRESETS[key];
      }
      var parsed = parseFloat(scaleOrPreset);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
      throw new Error("PEWorldScale: unknown preset '" + scaleOrPreset + "'");
    }
    if (typeof scaleOrPreset === "number" && Number.isFinite(scaleOrPreset) && scaleOrPreset > 0) {
      return scaleOrPreset;
    }
    throw new Error("PEWorldScale: invalid scale value");
  }

  function scalePoint(x, z, scaleOrPreset) {
    var s = resolveScale(scaleOrPreset);
    if (s === 1.0) return { x: x, z: z };
    return { x: _round(x * s), z: _round(z * s) };
  }

  function scaleRadius(r, scaleOrPreset) {
    var s = resolveScale(scaleOrPreset);
    if (s === 1.0) return r;
    return _round(r * s);
  }

  function castleDimensions(scaleOrPreset, opts) {
    var o = opts || {};
    var s = resolveScale(scaleOrPreset);
    if (o.grandCastle === true || o.preset === "grandCastle") {
      // Fixed silhouette targets; horizontal anchors (gatehouseZ, moatMid) scale with s.
      return {
        preset: "grandCastle",
        scale: s,
        anchor: scalePoint(BASE_CASTLE.anchor.x, BASE_CASTLE.anchor.z, s),
        keepMinHeight: GRAND_CASTLE_TARGET.keepMinHeight,
        keepMaxHeight: GRAND_CASTLE_TARGET.keepMaxHeight,
        keepHeight: GRAND_CASTLE_TARGET.keepHeight,
        gatehouseWidth: GRAND_CASTLE_TARGET.gatehouseWidth,
        gatehouseTowerOffset: _round(GRAND_CASTLE_TARGET.gatehouseWidth / 2),
        gatehouseHeight: GRAND_CASTLE_TARGET.gatehouseHeight,
        gatehouseZ: scaleRadius(BASE_CASTLE.gatehouseZ, s),
        moatMid: scaleRadius(BASE_CASTLE.moatMid, s)
      };
    }
    return {
      preset: "baseline",
      scale: s,
      anchor: scalePoint(BASE_CASTLE.anchor.x, BASE_CASTLE.anchor.z, s),
      keepMinHeight: scaleRadius(BASE_CASTLE.keepMinHeight, s),
      keepMaxHeight: scaleRadius(BASE_CASTLE.keepMaxHeight, s),
      keepHeight: scaleRadius(BASE_CASTLE.keepHeight, s),
      gatehouseWidth: scaleRadius(BASE_CASTLE.gatehouseWidth, s),
      gatehouseTowerOffset: scaleRadius(BASE_CASTLE.gatehouseTowerOffset, s),
      gatehouseHeight: scaleRadius(BASE_CASTLE.gatehouseHeight, s),
      gatehouseZ: scaleRadius(BASE_CASTLE.gatehouseZ, s),
      moatMid: scaleRadius(BASE_CASTLE.moatMid, s)
    };
  }

  function lightingPresets() {
    return {
      baseline: {
        name: "baseline",
        toneMapping: "ACESFilmicToneMapping",
        exposure: 1.18,
        hemi: { color: "#eaf6ff", groundColor: "#b5d99a", intensity: 1.25 },
        sun: { color: "#ffe7c4", intensity: 1.9, position: { x: 25, y: 40, z: 18 } },
        fill: { color: "#cfe0ff", intensity: 0.35, position: { x: -30, y: 18, z: -25 } }
      },
      storybookDaylight: {
        name: "storybookDaylight",
        toneMapping: "ACESFilmicToneMapping",
        exposure: 1.26,
        hemi: { color: "#f0f9ff", groundColor: "#bfe29f", intensity: 1.32 },
        sun: { color: "#ffedd2", intensity: 2.05, position: { x: 25, y: 40, z: 18 } },
        fill: { color: "#d7e7ff", intensity: 0.42, position: { x: -30, y: 18, z: -25 } }
      }
    };
  }

  function _scaleZone(zone, s) {
    var out = {
      id: zone.id,
      source: zone.source,
      gate: scalePoint(zone.gate.x, zone.gate.z, s),
      center: scalePoint(zone.center.x, zone.center.z, s),
      radius: scaleRadius(zone.radius, s)
    };
    if (zone.fog) {
      out.fog = {
        color: zone.fog.color,
        near: scaleRadius(zone.fog.near, s),
        far: scaleRadius(zone.fog.far, s)
      };
    }
    if (zone.areas) {
      out.areas = {};
      var aKeys = Object.keys(zone.areas);
      for (var i = 0; i < aKeys.length; i++) {
        var ak = aKeys[i];
        out.areas[ak] = scalePoint(zone.areas[ak].x, zone.areas[ak].z, s);
      }
    }
    var ptKeys = ["house", "pools", "shells", "look", "shrine", "pond", "bed", "fly"];
    for (var j = 0; j < ptKeys.length; j++) {
      var pk = ptKeys[j];
      if (zone[pk]) out[pk] = scalePoint(zone[pk].x, zone[pk].z, s);
    }
    if (zone.room) {
      out.room = { x: zone.room.x, z: zone.room.z };
    }
    return out;
  }

  function getConfig(scaleOrPreset, opts) {
    var s = resolveScale(scaleOrPreset);
    var zones = {};
    var zKeys = Object.keys(BASE_ZONES);
    for (var i = 0; i < zKeys.length; i++) {
      var zk = zKeys[i];
      zones[zk] = _scaleZone(BASE_ZONES[zk], s);
    }

    var spread = {};
    var sKeys = Object.keys(BASE_SPREAD);
    for (var j = 0; j < sKeys.length; j++) {
      var sk = sKeys[j];
      spread[sk] = scalePoint(BASE_SPREAD[sk].x, BASE_SPREAD[sk].z, s);
    }

    var postcards = {};
    var pKeys = Object.keys(BASE_POSTCARDS);
    for (var k = 0; k < pKeys.length; k++) {
      var pk = pKeys[k];
      var pc = BASE_POSTCARDS[pk];
      var scaled = scalePoint(pc.x, pc.z, s);
      postcards[pk] = {
        zone: pc.zone,
        x: scaled.x,
        z: scaled.z,
        r: pc.r
      };
      if (pc.innerExclude !== undefined) postcards[pk].innerExclude = pc.innerExclude;
    }

    var fog = {};
    var fKeys = Object.keys(BASE_FOG);
    for (var f = 0; f < fKeys.length; f++) {
      var fk = fKeys[f];
      fog[fk] = {
        color: BASE_FOG[fk].color,
        near: scaleRadius(BASE_FOG[fk].near, s),
        far: scaleRadius(BASE_FOG[fk].far, s)
      };
    }

    return {
      version: VERSION,
      baseSha: BASE_SHA,
      scale: s,
      areaFactor: _round(s * s),
      edge: scaleRadius(BASE_WORLD.edge, s),
      riverHalf: BASE_WORLD.riverHalf,
      cruise: scaleRadius(BASE_WORLD.cruise, s),
      lawnInnerRadius: scaleRadius(BASE_WORLD.lawnInnerRadius, s),
      moat: {
        x: BASE_WORLD.moat.x,
        z: BASE_WORLD.moat.z,
        mid: scaleRadius(BASE_WORLD.moat.mid, s),
        clearRadius: scaleRadius(BASE_WORLD.moat.clearRadius, s)
      },
      basin: {
        x: scalePoint(BASE_WORLD.basin.x, BASE_WORLD.basin.z, s).x,
        z: scalePoint(BASE_WORLD.basin.x, BASE_WORLD.basin.z, s).z,
        r: scaleRadius(BASE_WORLD.basin.r, s)
      },
      spawn: {
        x: scalePoint(BASE_WORLD.spawn.x, BASE_WORLD.spawn.z, s).x,
        y: BASE_WORLD.spawn.y,
        z: scalePoint(BASE_WORLD.spawn.x, BASE_WORLD.spawn.z, s).z
      },
      skyDomeRadius: scaleRadius(BASE_WORLD.skyDomeRadius, s),
      castle: castleDimensions(s, opts),
      zones: zones,
      spread: spread,
      sports: {
        studio: {
          id: BASE_SPORTS.studio.id,
          ang: BASE_SPORTS.studio.ang,
          rad: scaleRadius(BASE_SPORTS.studio.rad, s),
          front: BASE_SPORTS.studio.front
        },
        tennis: {
          id: BASE_SPORTS.tennis.id,
          ang: BASE_SPORTS.tennis.ang,
          rad: scaleRadius(BASE_SPORTS.tennis.rad, s),
          front: BASE_SPORTS.tennis.front
        },
        training: {
          id: BASE_SPORTS.training.id,
          x: scalePoint(BASE_SPORTS.training.x, BASE_SPORTS.training.z, s).x,
          z: scalePoint(BASE_SPORTS.training.x, BASE_SPORTS.training.z, s).z,
          activities: BASE_SPORTS.training.activities.slice()
        }
      },
      postcards: postcards,
      camera: {
        fov: BASE_CAMERA.fov,
        near: BASE_CAMERA.near,
        far: scaleRadius(BASE_CAMERA.far, s),
        interiorNear: BASE_CAMERA.interiorNear,
        interiorFar: BASE_CAMERA.interiorFar
      },
      bg: BASE_BACKGROUND.color,
      background: {
        color: BASE_BACKGROUND.color,
        clearColor: BASE_BACKGROUND.clearColor
      },
      fog: fog,
      shadow: {
        baseStatic: {
          halfExtent: scaleRadius(BASE_SHADOW.baseStatic.halfExtent, s),
          near: BASE_SHADOW.baseStatic.near,
          far: scaleRadius(BASE_SHADOW.baseStatic.far, s),
          mapSize: BASE_SHADOW.baseStatic.mapSize
        },
        gfx43Follow: {
          halfExtent: scaleRadius(BASE_SHADOW.gfx43Follow.halfExtent, s),
          near: BASE_SHADOW.gfx43Follow.near,
          far: scaleRadius(BASE_SHADOW.gfx43Follow.far, s),
          mapSize: BASE_SHADOW.gfx43Follow.mapSize,
          bias: BASE_SHADOW.gfx43Follow.bias,
          normalBias: BASE_SHADOW.gfx43Follow.normalBias
        }
      },
      lighting: lightingPresets()
    };
  }

  var API = {
    VERSION: VERSION,
    BASE_SHA: BASE_SHA,
    PRESETS: PRESETS,
    ACTIVE_PRESET: ACTIVE_PRESET,
    resolveScale: resolveScale,
    getConfig: getConfig,
    scalePoint: scalePoint,
    scaleRadius: scaleRadius,
    castleDimensions: castleDimensions,
    lightingPresets: lightingPresets
  };

  if (root && typeof root === "object") {
    root.PEWorldScale = API;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = API;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
