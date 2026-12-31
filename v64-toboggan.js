/* Princess Explorer — Frostmere neon toboggan.
   Own ride scene. Reuses PE mini-game payout caps (10 a play, 30 a day).
   Does not edit locked v54.js, JOH-114 landmarks, the 40-coin gate, or return spawn. */
(function (root) {
  "use strict";

  const PAY_PER_GAME = 10;
  const PAY_PER_DAY = 30;
  const ENTRY = { x: 17.2, z: 27.4, r: 3.4 };
  const FOX_RUN = { x: 8, z: 22, r: 6.5 };
  const LEN = 228;
  const LANE_W = 3.55;
  const CRUISE = 16.5;
  const GATES = [
    { z: 62, pack: "reading" },
    { z: 124, pack: "thermo" },
    { z: 184, pack: "cycle" }
  ];
  const COIN_Z = [28, 40, 52, 78, 92, 108, 140, 154, 168, 198, 210];

  function todayStamp() {
    return Math.floor(Date.now() / 86400000);
  }

  function payoutFor(score, todayPaid) {
    const w = Math.max(0, Math.floor(+score || 0));
    let raw = Math.max(0, Math.round(w / 5));
    if (w > 0) raw = Math.max(1, raw);
    const left = Math.max(0, PAY_PER_DAY - Math.max(0, Math.floor(+todayPaid || 0)));
    return Math.min(PAY_PER_GAME, raw, left);
  }

  function choiceLens(choices) {
    return (choices || []).map((c) => String(c).length);
  }

  function similarLengths(choices) {
    const lens = choiceLens(choices);
    if (lens.length < 3) return false;
    const mn = Math.min.apply(null, lens);
    const mx = Math.max.apply(null, lens);
    return mx - mn <= 10;
  }

  function noPunctGiveaway(choices) {
    const marks = (choices || []).map((c) => /[.!?]$/.test(String(c).trim()));
    return marks.every((m) => m === marks[0]);
  }

  function shuffleLanes(question, rng) {
    const rand = typeof rng === "function" ? rng : Math.random;
    const src = question || {};
    const choices = (src.choices || []).slice(0, 3);
    while (choices.length < 3) choices.push("Look again");
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    const lanes = order.map((i) => choices[i]);
    const answerLane = order.indexOf(src.answer == null ? 0 : src.answer);
    return {
      prompt: src.prompt || "",
      lanes: lanes,
      answerLane: answerLane < 0 ? 0 : answerLane,
      teach: src.teach || ""
    };
  }

  function trackY(z) {
    const u = Math.max(0, Math.min(1, z / LEN));
    return 18 * (1 - u) + Math.sin(z * 0.045) * 0.55;
  }

  function centerX(z) {
    return Math.sin(z * 0.028) * 4.2;
  }

  function laneX(z, lane) {
    return centerX(z) - lane * LANE_W;
  }

  function framingSample(view) {
    const w = view && view.w ? view.w : 1194;
    const h = view && view.h ? view.h : 834;
    const fov = ((view && view.fov) || 58) * Math.PI / 180;
    const aspect = w / h;
    const cam = { x: 0, y: trackY(8) + 3.15, z: 8 - 7.4 };
    const look = { x: 0, y: trackY(18) + 0.7, z: 18 };
    function project(p) {
      const dx = p.x - cam.x;
      const dy = p.y - cam.y;
      const dz = p.z - cam.z;
      const fx = look.x - cam.x;
      const fy = look.y - cam.y;
      const fz = look.z - cam.z;
      const fl = Math.hypot(fx, fy, fz) || 1;
      const ffx = fx / fl, ffy = fy / fl, ffz = fz / fl;
      const rx = -ffz, rz = ffx;
      const rl = Math.hypot(rx, rz) || 1;
      const rrx = rx / rl, rrz = rz / rl;
      const ux = -ffy * rrz;
      const uy = ffx * rrz - ffz * rrx;
      const uz = ffy * rrx;
      const cx = dx * rrx + dz * rrz;
      const cy = dx * ux + dy * uy + dz * uz;
      const cz = dx * ffx + dy * ffy + dz * ffz;
      if (cz <= 0.2) return { x: -999, y: -999, behind: true };
      const ndcX = (cx / cz) / Math.tan(fov * 0.5) / aspect;
      const ndcY = (cy / cz) / Math.tan(fov * 0.5);
      return { x: (ndcX * 0.5 + 0.5) * w, y: (0.5 - ndcY * 0.5) * h, behind: false };
    }
    const sled = project({ x: 0, y: trackY(8) + 0.55, z: 8 });
    const roof = project({ x: 0, y: trackY(8) + 1.35, z: 8 });
    const underside = cam.y < trackY(8) + 0.15;
    return {
      cam: cam,
      look: look,
      sled: sled,
      roof: roof,
      sledOnScreen: !sled.behind && sled.x > 40 && sled.x < w - 40 && sled.y > 40 && sled.y < h - 40,
      roofVisible: !roof.behind && roof.y > 20 && roof.y < h - 20,
      underside: underside
    };
  }

  const apiMath = {
    PAY_PER_GAME: PAY_PER_GAME,
    PAY_PER_DAY: PAY_PER_DAY,
    ENTRY: ENTRY,
    FOX_RUN: FOX_RUN,
    LEN: LEN,
    GATES: GATES,
    payoutFor: payoutFor,
    shuffleLanes: shuffleLanes,
    similarLengths: similarLengths,
    noPunctGiveaway: noPunctGiveaway,
    trackY: trackY,
    centerX: centerX,
    laneX: laneX,
    framingSample: framingSample,
    todayStamp: todayStamp
  };
  root.PETobogganMath = apiMath;

  const PE = root.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !root.NeonFx) return;
  const THREE = PE.gfx43.THREE;
  const NeonFx = root.NeonFx;

  let riding = false;
  let rideScene = null;
  let rideCam = null;
  let fx = null;
  let sled = null;
  let coinsMesh = null;
  let glow = null;
  let gateGroups = [];
  let owned = [];
  let ownedTex = [];
  let signOwned = [];
  let signTex = [];
  let saved = null;
  let pose = { z: 4, lane: 0, x: 0, y: 0, yaw: 0, speed: 0, score: 0, coins: 0, gates: 0 };
  let keys = { left: false, right: false, fwd: false, back: false };
  let lastMs = 0;
  let finishOpen = false;
  let teachUntil = 0;
  let gateState = [];
  let coinState = [];
  let signRoot = null;
  let hud = null;
  let laneBtns = [];
  let lastGateKey = null;
  let lastAward = 0;
  let camLag = { x: 0, y: 0, z: 0, yaw: 0 };
  let baseFov = 58;

  function isTouch() {
    return !!(document.body && document.body.classList.contains("touch"));
  }
  function isReducedMotion() {
    try {
      if (root.PECore && typeof root.PECore.reducedMotion === "function") return !!root.PECore.reducedMotion();
      if (root.__videoPause || root.__reduceMotion || root.__peReducedMotion) return true;
      if (root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (err) {
      if (typeof console !== "undefined" && console.debug) console.debug("v64 reducedMotion check skipped:", err);
    }
    return false;
  }
  function frostWorld() {
    return PE.scene && PE.scene.getObjectByName("v55-world");
  }
  function inFrost() {
    return !!(PE.v55 && PE.v55.world && PE.v55.world() === "frostmere");
  }
  function nearEntry() {
    if (!inFrost() || riding || !PE.princess) return false;
    const p = PE.princess.position;
    const sx = signRoot ? signRoot.position.x : ENTRY.x;
    const sz = signRoot ? signRoot.position.z : ENTRY.z;
    return Math.hypot(p.x - ENTRY.x, p.z - ENTRY.z) < ENTRY.r || Math.hypot(p.x - sx, p.z - sz) < ENTRY.r;
  }
  function bag() {
    const s = PE.state();
    if (!s.v64toboggan || typeof s.v64toboggan !== "object") {
      s.v64toboggan = { day: todayStamp(), today: 0, plays: 0 };
    }
    if (s.v64toboggan.day !== todayStamp()) {
      s.v64toboggan.day = todayStamp();
      s.v64toboggan.today = 0;
    }
    return s.v64toboggan;
  }
  function coinsNow() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function awardCoins(n) {
    if (root.PEWallet && typeof root.PEWallet.award === "function") {
      root.PEWallet.award(n);
      return;
    }
    PE.state().score = coinsNow() + n;
    if (PE.save) PE.save();
    if (PE.renderHUD) PE.renderHUD();
  }
  function questionBank(pack) {
    const d = PE.frostmereData || {};
    if (pack === "thermo") return d.THERMO || [];
    if (pack === "cycle") return d.CYCLE || [];
    return d.READING || [];
  }
  function pickThreeChoices(q) {
    const src = q || {};
    const all = (src.choices || []).slice();
    const ansIdx = src.answer == null ? 0 : Math.min(Math.max(0, src.answer), Math.max(0, all.length - 1));
    const ans = all[ansIdx] != null ? String(all[ansIdx]) : "Frozen water";
    const others = all.filter((_, idx) => idx !== ansIdx).map((c) => String(c));
    others.sort((a, b) => Math.abs(a.length - ans.length) - Math.abs(b.length - ans.length));
    const picked = [ans].concat(others.slice(0, 2));
    while (picked.length < 3) picked.push("Look again");
    return {
      prompt: src.prompt || "",
      choices: picked,
      answer: 0,
      teach: src.teach || ""
    };
  }
  function alignLaneOrder(q, targetLane) {
    if (targetLane == null || targetLane < 0 || targetLane > 2 || q.answerLane === targetLane) return q;
    const lanes = q.lanes.slice();
    const tmp = lanes[targetLane];
    lanes[targetLane] = lanes[q.answerLane];
    lanes[q.answerLane] = tmp;
    return { prompt: q.prompt, lanes: lanes, answerLane: targetLane, teach: q.teach };
  }
  function pickQuestion(pack, i, targetLane) {
    const bank = questionBank(pack);
    const fallback = {
      prompt: "Snow is frozen water. What is snow?",
      choices: ["Frozen water", "Warm rain", "Dry sand"],
      answer: 0,
      teach: "Snow is water that froze in a cloud."
    };
    const pool = bank.length ? bank : [fallback];
    let chosen = null;
    for (let k = 0; k < pool.length; k++) {
      const cand = pickThreeChoices(pool[(i + k) % pool.length]);
      if (similarLengths(cand.choices) && noPunctGiveaway(cand.choices)) {
        chosen = cand;
        break;
      }
    }
    if (!chosen) chosen = pickThreeChoices(pool[i % pool.length]);
    return alignLaneOrder(shuffleLanes(chosen), targetLane);
  }

  function trackOwned(obj) {
    if (obj) owned.push(obj);
    return obj;
  }
  function trackTex(tex) {
    if (tex) ownedTex.push(tex);
    return tex;
  }
  function trackSignOwned(obj) {
    if (obj) signOwned.push(obj);
    return obj;
  }
  function trackSignTex(tex) {
    if (tex) signTex.push(tex);
    return tex;
  }
  function makeCanvasSign(text, w, h, fg, bg, opts) {
    const o = opts || {};
    const c = document.createElement("canvas");
    c.width = Math.max(w, 512);
    c.height = Math.max(h, 256);
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = o.borderColor || fg;
    g.lineWidth = o.borderWidth || 12;
    g.strokeRect(8, 8, c.width - 16, c.height - 16);
    let bodyCenterY = c.height / 2;
    if (o.header) {
      const barH = Math.round(c.height * 0.28);
      g.fillStyle = o.headerBg || "#110a2d";
      g.fillRect(14, 14, c.width - 28, barH);
      g.fillStyle = o.headerColor || "#3cf6ff";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "900 " + Math.round(barH * 0.68) + "px Trebuchet MS, sans-serif";
      g.fillText(String(o.header), c.width / 2, 14 + barH / 2 + 2);
      bodyCenterY = 14 + barH + (c.height - 28 - barH) / 2;
    }
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const raw = String(text);
    const words = raw.split(/\s+/);
    const baseSize = o.fontSize || 38;
    const lines = [];
    let cur = "";
    words.forEach((word) => {
      const next = cur ? cur + " " + word : word;
      g.font = "800 " + baseSize + "px Trebuchet MS, sans-serif";
      if (g.measureText(next).width > c.width - 44 && cur) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    });
    if (cur) lines.push(cur);
    const shown = lines.slice(0, 3);
    const size = shown.length > 2 ? Math.max(26, baseSize - 8) : baseSize;
    g.font = "800 " + size + "px Trebuchet MS, sans-serif";
    shown.forEach((line, i) => {
      g.fillText(line, c.width / 2, bodyCenterY + (i - (shown.length - 1) / 2) * (size + 8));
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildChamferedSled(opts) {
    const o = opts || {};
    const track = o.track || trackOwned;
    const g = new THREE.Group();
    g.name = o.name || "v64-sled";
    const runnerGeo = new THREE.BoxGeometry(0.11, 0.1, 1.92);
    const runnerMat = new THREE.MeshLambertMaterial({ color: 0x3cf6ff, emissive: 0x22c8e8, emissiveIntensity: 0.42 });
    const leftRunner = new THREE.Mesh(runnerGeo, runnerMat);
    leftRunner.position.set(-0.46, 0.08, 0.04);
    const rightRunner = new THREE.Mesh(runnerGeo, runnerMat);
    rightRunner.position.set(0.46, 0.08, 0.04);

    let deckGeo = null;
    if (THREE.Shape && THREE.ExtrudeGeometry) {
      const sh = new THREE.Shape();
      sh.moveTo(-0.56, -0.82);
      sh.lineTo(0.56, -0.82);
      sh.lineTo(0.58, 0.62);
      sh.lineTo(0.32, 0.98);
      sh.lineTo(-0.32, 0.98);
      sh.lineTo(-0.58, 0.62);
      sh.closePath();
      deckGeo = new THREE.ExtrudeGeometry(sh, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 1
      });
      deckGeo.rotateX(Math.PI / 2);
    } else {
      deckGeo = new THREE.BoxGeometry(1.16, 0.18, 1.82);
    }
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xf4e3cf, emissive: 0x7c4828, emissiveIntensity: 0.16 });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, 0.3, 0);

    const trimMat = new THREE.MeshLambertMaterial({ color: 0xff86e0, emissive: 0xe648b8, emissiveIntensity: 0.48 });
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.48), trimMat);
    trimL.position.set(-0.56, 0.3, -0.06);
    const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.48), trimMat);
    trimR.position.set(0.56, 0.3, -0.06);

    const backGeo = new THREE.BoxGeometry(0.96, 0.34, 0.16);
    const back = new THREE.Mesh(backGeo, trimMat);
    back.position.set(0, 0.46, -0.74);

    const prowMat = new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0xf09c20, emissiveIntensity: 0.35 });
    const prow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.72, 6), prowMat);
    prow.rotation.z = Math.PI / 2;
    prow.position.set(0, 0.34, 0.94);

    g.add(leftRunner, rightRunner, deck, trimL, trimR, back, prow);
    [leftRunner, rightRunner, deck, trimL, trimR, back, prow].forEach(track);

    if (o.withPrincess) {
      const gownMat = new THREE.MeshLambertMaterial({ color: 0xff70b8, emissive: 0x8a2858, emissiveIntensity: 0.25 });
      const skinMat = new THREE.MeshLambertMaterial({ color: 0xf7cfa8 });
      const hairMat = new THREE.MeshLambertMaterial({ color: 0x6f4222 });
      const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd038, emissive: 0xb8860b, emissiveIntensity: 0.35 });
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.42, 8), gownMat);
      skirt.position.set(0, 0.56, -0.08);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 8), gownMat);
      torso.position.set(0, 0.88, -0.08);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skinMat);
      head.position.set(0, 1.24, -0.08);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6), hairMat);
      hair.position.set(0, 1.28, -0.14);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.14, 6), goldMat);
      crown.position.set(0, 1.48, -0.08);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 5, 10), runnerMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 1.04, -0.06);
      g.add(skirt, torso, head, hair, crown, scarf);
      [skirt, torso, head, hair, crown, scarf].forEach(track);
    }
    return g;
  }

  function disposeSign() {
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    const texSlots = ["map", "envMap", "alphaMap", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "lightMap"];
    signTex.forEach((t) => {
      if (t && !seenTex.has(t)) {
        seenTex.add(t);
        if (t.dispose) t.dispose();
      }
    });
    signTex = [];
    signOwned.forEach((o) => {
      if (!o) return;
      if (o.isInstancedMesh && typeof o.dispose === "function") o.dispose();
      if (o.geometry && !seenGeo.has(o.geometry)) {
        seenGeo.add(o.geometry);
        if (o.geometry.dispose) o.geometry.dispose();
      }
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach((m) => {
        if (!m || seenMat.has(m)) return;
        seenMat.add(m);
        texSlots.forEach((slot) => {
          const t = m[slot];
          if (t && !seenTex.has(t)) {
            seenTex.add(t);
            if (t.dispose) t.dispose();
          }
        });
        if (m.dispose) m.dispose();
      });
      if (o.parent) o.parent.remove(o);
    });
    signOwned = [];
    if (signRoot && signRoot.parent) signRoot.parent.remove(signRoot);
    signRoot = null;
  }

  function ensureSign() {
    if (!inFrost()) {
      if (signRoot) disposeSign();
      return;
    }
    const world = frostWorld() || PE.scene;
    if (signRoot && signRoot.parent === world) return;
    if (signRoot) disposeSign();
    const THREE_ = THREE;
    const g = new THREE_.Group();
    g.name = "v64-sled-sign";
    const post = new THREE_.Mesh(
      new THREE_.CylinderGeometry(0.09, 0.11, 1.7, 8),
      new THREE_.MeshLambertMaterial({ color: 0x6b4632 })
    );
    post.position.y = 0.85;
    trackSignOwned(post);
    const tex = makeCanvasSign("NEON\nSLED", 256, 160, "#f4fbff", "#1a1244", { fontSize: 48, borderColor: "#3cf6ff" });
    trackSignTex(tex);
    const board = new THREE_.Mesh(
      new THREE_.PlaneGeometry(1.7, 1.05),
      new THREE_.MeshLambertMaterial({ map: tex, emissive: 0x3cf6ff, emissiveIntensity: 0.35, side: THREE_.DoubleSide })
    );
    board.position.set(0, 2.45, 0.04);
    board.name = "v64-sled-board";
    trackSignOwned(board);
    const glowCard = new THREE_.Mesh(
      new THREE_.PlaneGeometry(2.05, 1.28),
      NeonFx.createNeonFx ? new THREE_.MeshBasicMaterial({
        color: 0xff86e0,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE_.AdditiveBlending,
        side: THREE_.FrontSide,
        fog: false
      }) : new THREE_.MeshBasicMaterial({ color: 0xff86e0 })
    );
    glowCard.position.set(0, 2.45, 0.02);
    glowCard.rotation.y = Math.PI;
    glowCard.name = "v64-sled-glow";
    trackSignOwned(glowCard);
    const sledProp = buildChamferedSled({ name: "v64-entry-sled", withPrincess: false, track: trackSignOwned });
    sledProp.position.set(1.35, 0.02, 0.2);
    sledProp.scale.setScalar(0.92);
    g.add(post, board, glowCard, sledProp);
    const y = PE.v55 && PE.v55.height ? PE.v55.height(ENTRY.x, ENTRY.z) : 0;
    g.position.set(ENTRY.x + 2.1, y, ENTRY.z + 0.4);
    g.rotation.y = Math.atan2(FOX_RUN.x - ENTRY.x, FOX_RUN.z - ENTRY.z);
    world.add(g);
    signRoot = g;
  }

  function css() {
    if (document.getElementById("v64-toboggan-css")) return;
    const s = document.createElement("style");
    s.id = "v64-toboggan-css";
    s.textContent = [
      "#v64-hud{position:fixed;left:0;right:0;top:78px;z-index:36;display:none;justify-content:center;pointer-events:none;font-family:Trebuchet MS,sans-serif}",
      "#v64-hud.show{display:flex}",
      "#v64-hud .pill{pointer-events:none;background:rgba(18,8,42,.78);color:#f4fbff;border:2px solid #3cf6ff;border-radius:16px;padding:8px 14px;margin:0 6px;font-weight:800;min-height:48px;display:flex;align-items:center}",
      "#v64-q{position:fixed;left:50%;top:132px;transform:translateX(-50%);z-index:37;display:none;max-width:min(720px,92vw);background:rgba(18,8,42,.86);color:#fff;border:3px solid #ff86e0;border-radius:16px;padding:10px 16px;font:800 18px/1.3 Trebuchet MS,sans-serif;text-align:center}",
      "body.v64-riding #joy,body.v64-riding #act,body.v64-riding #v55-quest,body.v64-riding #hud,body.v64-riding #badges,body.v64-riding #hint,body.v64-riding #prompt,body.v64-riding #v55-note,body.v64-riding #gear,body.v64-riding #zoom,body.v64-riding #touch-toggle,body.v64-riding #shop-btn,body.v64-riding #v4-btn,body.v64-riding #pe-postcards-btn,body.v64-riding #pe-sky-btn{display:none!important}",
      "#v64-q.show{display:block}",
      "#v64-lanes{display:flex;gap:8px;justify-content:center;margin-top:8px;flex-wrap:wrap}",
      "#v64-lanes button,#v64-lanes span{background:rgba(60,246,255,.16);color:#f4fbff;border:2px solid #3cf6ff;border-radius:12px;padding:6px 10px;min-width:28%;font:800 15px Trebuchet MS,sans-serif;pointer-events:none}",
      "#v64-pad{position:fixed;left:0;right:0;bottom:18px;z-index:38;display:none;justify-content:space-between;padding:0 18px;pointer-events:none}",
      "#v64-pad.show{display:flex}",
      "#v64-pad button,#v64-exit,#v64-done{pointer-events:auto;min-width:64px;min-height:64px;border:0;border-radius:18px;font:900 22px Trebuchet MS,sans-serif;background:#f4fbff;color:#1a1244;box-shadow:0 5px 0 #3cf6ff}",
      "#v64-exit{position:fixed;right:16px;top:64px;z-index:38;display:none;min-width:48px;min-height:48px;padding:0 14px}",
      "#v64-exit.show{display:block}",
      "#v64-card{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(8,4,20,.55)}",
      "#v64-card.show{display:flex}",
      "#v64-card .sheet{background:#1a1244;color:#f4fbff;border:4px solid #ff86e0;border-radius:20px;padding:22px 24px;max-width:min(460px,92vw);text-align:center;font-family:Trebuchet MS,sans-serif}",
      "#v64-card h2{margin:0 0 8px;font-size:28px}",
      "#v64-done{margin-top:12px;padding:0 22px}"
    ].join("");
    document.head.appendChild(s);
  }

  function ensureHud() {
    css();
    if (hud) return hud;
    hud = document.createElement("div");
    hud.id = "v64-hud";
    hud.innerHTML = '<div class="pill" id="v64-speed">0 mph</div><div class="pill" id="v64-coins">Stars 0</div><div class="pill" id="v64-pay">Up to 10 coins</div>';
    document.body.appendChild(hud);
    const q = document.createElement("div");
    q.id = "v64-q";
    const qt = document.createElement("div");
    qt.id = "v64-q-text";
    const lanesBox = document.createElement("div");
    lanesBox.id = "v64-lanes";
    laneBtns = [0, 1, 2].map((li) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.lane = String(li);
      btn.disabled = true;
      lanesBox.appendChild(btn);
      return btn;
    });
    q.appendChild(qt);
    q.appendChild(lanesBox);
    document.body.appendChild(q);
    const pad = document.createElement("div");
    pad.id = "v64-pad";
    pad.innerHTML = '<button type="button" id="v64-left" aria-label="Steer left">◀</button><button type="button" id="v64-right" aria-label="Steer right">▶</button>';
    document.body.appendChild(pad);
    const exit = document.createElement("button");
    exit.id = "v64-exit";
    exit.type = "button";
    exit.textContent = "Leave";
    document.body.appendChild(exit);
    const card = document.createElement("div");
    card.id = "v64-card";
    card.innerHTML = '<div class="sheet"><h2>Sparkle finish!</h2><p id="v64-card-line">You rode the neon ice.</p><button type="button" id="v64-done">Back to Frostmere</button></div>';
    document.body.appendChild(card);
    function hold(id, key) {
      const el = document.getElementById(id);
      const on = (ev) => {
        ev.preventDefault();
        if (el.setPointerCapture && ev.pointerId != null) {
          try {
            el.setPointerCapture(ev.pointerId);
          } catch (err) {
            if (typeof console !== "undefined" && console.debug) console.debug("v64 pointer capture skipped:", err);
          }
        }
        keys[key] = true;
      };
      const off = () => { keys[key] = false; };
      el.addEventListener("pointerdown", on);
      el.addEventListener("pointerup", off);
      el.addEventListener("pointercancel", off);
      el.addEventListener("lostpointercapture", off);
    }
    hold("v64-left", "left");
    hold("v64-right", "right");
    exit.addEventListener("click", () => stopRide(false));
    document.getElementById("v64-done").addEventListener("click", () => stopRide(true));
    return hud;
  }

  function showRideUi(on) {
    ensureHud();
    hud.classList.toggle("show", on);
    document.getElementById("v64-pad").classList.toggle("show", on && isTouch());
    document.getElementById("v64-exit").classList.toggle("show", on);
    if (!on) {
      document.getElementById("v64-q").classList.remove("show");
      document.getElementById("v64-card").classList.remove("show");
    }
    hideWalkUi(on);
  }

  function hideWalkUi(on) {
    ["joy", "act", "v55-quest", "hud", "badges", "hint", "prompt", "v55-note", "gear", "zoom", "touch-toggle", "shop-btn", "v4-btn", "pe-postcards-btn", "pe-sky-btn"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (on) {
        if (el.dataset.v64hide == null) el.dataset.v64hide = el.style.display || "";
        el.style.display = "none";
      } else if (el.dataset.v64hide != null) {
        el.style.display = el.dataset.v64hide;
        delete el.dataset.v64hide;
      }
    });
  }

  function saveHost() {
    const renderer = PE.renderer;
    saved = {
      fog: PE.scene.fog || null,
      background: PE.scene.background || null,
      toneMapping: renderer ? renderer.toneMapping : null,
      exposure: renderer ? renderer.toneMappingExposure : null,
      clear: null,
      clearAlpha: 1,
      camPos: PE.camera.position.clone(),
      camQuat: PE.camera.quaternion.clone(),
      fov: PE.camera.fov,
      near: PE.camera.near,
      far: PE.camera.far,
      princess: PE.princess ? PE.princess.position.clone() : null,
      princessYaw: PE.princess ? PE.princess.rotation.y : 0,
      frostVisible: frostWorld() ? frostWorld().visible : null
    };
    if (renderer && renderer.getClearColor && THREE.Color) {
      saved.clear = renderer.getClearColor(new THREE.Color()).getHex();
      saved.clearAlpha = renderer.getClearAlpha ? renderer.getClearAlpha() : 1;
    }
  }

  function restoreHost() {
    if (!saved) return;
    PE.scene.fog = saved.fog;
    PE.scene.background = saved.background;
    const renderer = PE.renderer;
    if (renderer) {
      if (saved.toneMapping != null) renderer.toneMapping = saved.toneMapping;
      if (saved.exposure != null) renderer.toneMappingExposure = saved.exposure;
      if (saved.clear != null && renderer.setClearColor) renderer.setClearColor(saved.clear, saved.clearAlpha);
    }
    PE.camera.position.copy(saved.camPos);
    PE.camera.quaternion.copy(saved.camQuat);
    PE.camera.fov = saved.fov;
    PE.camera.near = saved.near;
    PE.camera.far = saved.far;
    PE.camera.updateProjectionMatrix();
    if (PE.princess && saved.princess) {
      PE.princess.position.copy(saved.princess);
      PE.princess.rotation.y = saved.princessYaw;
    }
    const fw = frostWorld();
    if (fw && saved.frostVisible != null) fw.visible = saved.frostVisible;
    saved = null;
  }

  function disposeRide() {
    // neon-fx owns InstancedMeshes (edges, coin glow, sparks, streaks) and its dispose()
    // frees geometry but not the instanceMatrix/instanceColor buffers. Release those first.
    if (rideScene) {
      rideScene.traverse((o) => {
        if (o.isInstancedMesh && typeof o.dispose === "function" && !(o.userData && o.userData.shared)) o.dispose();
      });
    }
    if (fx) {
      fx.dispose();
      fx = null;
    }
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    const texSlots = ["map", "envMap", "alphaMap", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "lightMap"];
    ownedTex.forEach((t) => {
      if (t && !seenTex.has(t)) {
        seenTex.add(t);
        if (t.dispose) t.dispose();
      }
    });
    ownedTex = [];
    function releaseObj(o) {
      if (!o) return;
      if (o.isInstancedMesh && typeof o.dispose === "function") o.dispose();
      if (o.geometry && !seenGeo.has(o.geometry)) {
        seenGeo.add(o.geometry);
        if (o.geometry.dispose) o.geometry.dispose();
      }
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach((m) => {
        if (!m || seenMat.has(m)) return;
        seenMat.add(m);
        texSlots.forEach((slot) => {
          const t = m[slot];
          if (t && !seenTex.has(t)) {
            seenTex.add(t);
            if (t.dispose) t.dispose();
          }
        });
        if (m.dispose) m.dispose();
      });
      if (o.parent) o.parent.remove(o);
    }
    owned.forEach(releaseObj);
    owned = [];
    disposeSign();
    if (rideScene) {
      const leftovers = [];
      rideScene.traverse((o) => leftovers.push(o));
      leftovers.forEach(releaseObj);
      while (rideScene.children.length) rideScene.remove(rideScene.children[0]);
    }
    rideScene = null;
    rideCam = null;
    sled = null;
    coinsMesh = null;
    glow = null;
    gateGroups = [];
  }

  function buildTrack(scene, themeFx) {
    const segs = 72;
    const half = 6.4;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const z = (i / segs) * LEN;
      const y = trackY(z);
      const cx = centerX(z);
      pos.push(cx - half, y, z, cx + half, y, z);
      uv.push(0, i / segs, 1, i / segs);
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const map = NeonFx.makeNeonTrackTexture(THREE);
    trackTex(map);
    const mat = themeFx.glossyFloorMaterial({
      map: map,
      color: 0x3a6ea8,
      shininess: 36,
      specular: 0x2a5870,
      emissive: 0x123050,
      emissiveIntensity: 0.42
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = "v64-ice-chute";
    scene.add(mesh);
    trackOwned(mesh);

    const edgeSpots = [];
    for (let i = 0; i < 28; i++) {
      const z = 6 + i * 7.6;
      const y = trackY(z) + 0.12;
      edgeSpots.push({ x: centerX(z) - 6.15, y: y, z: z, yaw: 0 });
      edgeSpots.push({ x: centerX(z) + 6.15, y: y, z: z, yaw: 0 });
    }
    themeFx.makeNeonEdges(edgeSpots, { color: 0x2a8aa8, w: 0.16, h: 0.1, d: 2.4, name: "v64-edge-lights" });

    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 180; i++) {
      // Keep stars in the sky ahead of the start camera. A nearby untextured point
      // draws as a hard white square on the left of the chute.
      starPos.push((Math.sin(i * 12.1) * 80), 26 + (i % 14), 16 + ((i * 11) % (LEN + 8)));
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    const starCanvas = document.createElement("canvas");
    starCanvas.width = 64;
    starCanvas.height = 64;
    const starCtx = starCanvas.getContext("2d");
    const starGrad = starCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    starGrad.addColorStop(0, "rgba(255,255,255,1)");
    starGrad.addColorStop(0.42, "rgba(220,245,255,0.9)");
    starGrad.addColorStop(1, "rgba(220,245,255,0)");
    starCtx.fillStyle = starGrad;
    starCtx.fillRect(0, 0, 64, 64);
    const starMap = trackTex(new THREE.CanvasTexture(starCanvas));
    if (THREE.SRGBColorSpace) starMap.colorSpace = THREE.SRGBColorSpace;
    starMap.needsUpdate = true;
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xf4fbff,
      size: 0.72,
      map: starMap,
      transparent: true,
      depthWrite: false,
      fog: false
    }));
    stars.name = "v64-stars";
    scene.add(stars);
    trackOwned(stars);

    const auroraGeo = new THREE.PlaneGeometry(90, 22, 1, 1);
    const auroraMat = new THREE.MeshBasicMaterial({
      color: 0x7af0ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.FrontSide,
      fog: false
    });
    const aurora = new THREE.Mesh(auroraGeo, auroraMat);
    aurora.position.set(0, 26, LEN * 0.62);
    aurora.rotation.x = -0.35;
    aurora.name = "v64-aurora";
    aurora.visible = false;
    scene.add(aurora);
    trackOwned(aurora);

    const hemi = new THREE.HemisphereLight(0x9ad8ff, 0x2a1848, 0.86);
    const sun = new THREE.DirectionalLight(0xd8f6ff, 1.05);
    sun.position.set(-12, 22, 8);
    scene.add(hemi, sun);
  }

  function buildSled(scene) {
    const g = buildChamferedSled({ name: "v64-sled", withPrincess: true, track: trackOwned });
    scene.add(g);
    sled = g;
    return g;
  }

  function buildCoins(scene, themeFx) {
    const geo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12);
    const mat = themeFx.emissiveMaterial({ color: 0xffd038, emissiveIntensity: 0.85 });
    const mesh = new THREE.InstancedMesh(geo, mat, COIN_Z.length);
    mesh.name = "v64-coins";
    const dummy = new THREE.Object3D();
    coinState = COIN_Z.map((z, i) => {
      const lane = (i % 3) - 1;
      dummy.position.set(laneX(z, lane), trackY(z) + 0.55, z);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      return { z: z, lane: lane, taken: false };
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    trackOwned(mesh);
    coinsMesh = mesh;
    // Gold coin meshes already read on the ice. Leave the square halo cards off.
    glow = null;
  }

  function buildGates(scene) {
    const laneNames = ["LEFT", "MIDDLE", "RIGHT"];
    const laneColors = ["#3cf6ff", "#ffd038", "#ff86e0"];
    const laneOrder = [0, 1, 2];
    for (let s = laneOrder.length - 1; s > 0; s--) {
      const j = Math.floor(Math.random() * (s + 1));
      const t = laneOrder[s];
      laneOrder[s] = laneOrder[j];
      laneOrder[j] = t;
    }
    gateState = GATES.map((g, i) => {
      const q = pickQuestion(g.pack, i, laneOrder[i % laneOrder.length]);
      const group = new THREE.Group();
      group.name = "v64-gate-" + i;
      group.position.set(0, trackY(g.z), g.z);
      [-1, 0, 1].forEach((lane, li) => {
        const tex = makeCanvasSign(
          q.lanes[li],
          512,
          256,
          "#ffffff",
          li === 1 ? "#122f4d" : "#251446",
          {
            header: laneNames[li],
            headerColor: laneColors[li],
            headerBg: "#0d0826",
            borderColor: laneColors[li],
            borderWidth: 12,
            fontSize: 38
          }
        );
        trackTex(tex);
        const board = new THREE.Mesh(
          new THREE.PlaneGeometry(3.22, 2.35),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
        );
        board.position.set(laneX(g.z, lane) - centerX(g.z), 1.65, 0);
        board.rotation.y = Math.PI;
        group.add(board);
        trackOwned(board);
      });
      scene.add(group);
      gateGroups.push(group);
      return { z: g.z, q: q, done: false };
    });
  }

  function buildRide() {
    disposeRide();
    rideScene = new THREE.Scene();
    rideCam = new THREE.PerspectiveCamera(baseFov, (PE.camera.aspect || 1.43), 0.2, 260);
    const theme = NeonFx.createNeonTheme({
      name: "frostmere-neon",
      fogNear: 48,
      fogFar: 210,
      exposure: 1.0,
      palette: { magenta: 0xff86e0, cyan: 0x5cf0ff }
    });
    fx = NeonFx.createNeonFx({
      THREE: THREE,
      scene: rideScene,
      camera: rideCam,
      renderer: PE.renderer,
      theme: theme,
      streaks: true
    });
    fx.enter();
    buildTrack(rideScene, fx);
    buildSled(rideScene);
    buildCoins(rideScene, fx);
    buildGates(rideScene);
    pose = { z: 4, lane: 0, x: 0, y: trackY(4) + 0.2, yaw: 0, speed: 8, score: 0, coins: 0, gates: 0 };
    camLag = { x: pose.x, y: pose.y + 3.15, z: pose.z - 7.4, yaw: 0 };
    finishOpen = false;
    teachUntil = 0;
    lastGateKey = null;
    lastAward = 0;
  }

  function currentLane() {
    const rel = pose.x - centerX(pose.z);
    if (rel > LANE_W * 0.5) return -1;
    if (rel < -LANE_W * 0.5) return 1;
    return 0;
  }

  function hideCoin(i) {
    const dummy = new THREE.Object3D();
    dummy.position.set(0, -999, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    coinsMesh.setMatrixAt(i, dummy.matrix);
    coinsMesh.instanceMatrix.needsUpdate = true;
    if (glow) {
      glow.set(i, 0, -999, 0, 0.001);
      glow.flush();
    }
  }

  function updateRide(dt) {
    if (!riding || finishOpen) return;
    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    pose.x -= steer * 7.4 * dt;
    const maxX = 5.1;
    const cx = centerX(pose.z);
    pose.x = Math.max(cx - maxX, Math.min(cx + maxX, pose.x));
    let target = CRUISE;
    if (keys.fwd) target += 1.6;
    if (keys.back) target -= 3.2;
    pose.speed += (target - pose.speed) * Math.min(1, dt * 2.4);
    pose.z += pose.speed * dt;
    pose.y = trackY(pose.z) + 0.22;
    pose.yaw = Math.atan2(centerX(pose.z + 4) - centerX(pose.z), 4);
    if (sled) {
      sled.position.set(pose.x, pose.y, pose.z);
      sled.rotation.y = pose.yaw;
      sled.rotation.z = steer * 0.12;
    }
    coinState.forEach((c, i) => {
      if (c.taken) return;
      if (Math.abs(pose.z - c.z) < 1.3 && Math.abs(pose.x - laneX(c.z, c.lane)) < 1.15) {
        c.taken = true;
        pose.coins += 1;
        pose.score += 1;
        hideCoin(i);
        if (fx) fx.burst(laneX(c.z, c.lane), trackY(c.z) + 0.6, c.z, "coin");
      }
    });
    const qEl = document.getElementById("v64-q");
    let showing = null;
    gateState.forEach((g) => {
      if (!g.done && pose.z > g.z - 28 && pose.z < g.z + 1.2) showing = g;
      if (!g.done && pose.z >= g.z) {
        g.done = true;
        const lane = currentLane();
        if (lane === g.q.answerLane - 1) {
          pose.gates += 1;
          pose.score += 2;
          if (fx) fx.burst(pose.x, pose.y + 0.8, pose.z, "boost");
        } else {
          pose.speed *= 0.72;
          teachUntil = performance.now() + 2200;
          if (qEl) {
            const qt = document.getElementById("v64-q-text");
            if (qt) qt.textContent = g.q.teach || "Try the lane that matches the question.";
            qEl.classList.add("show");
          }
        }
      }
    });
    if (qEl && showing && performance.now() > teachUntil) {
      const key = showing.z + ":" + showing.q.prompt;
      if (lastGateKey !== key) {
        lastGateKey = key;
        const qt = document.getElementById("v64-q-text");
        if (qt) qt.textContent = showing.q.prompt;
        const names = ["Left", "Middle", "Right"];
        laneBtns.forEach((btn, i) => {
          btn.textContent = names[i] + ": " + (showing.q.lanes[i] || "");
        });
      }
      qEl.classList.add("show");
    } else if (qEl && !showing && performance.now() > teachUntil) {
      lastGateKey = null;
      qEl.classList.remove("show");
    }
    if (pose.z >= LEN) openFinish();
    const wantFov = baseFov + Math.min(2, pose.speed / CRUISE * 2);
    rideCam.fov += (wantFov - rideCam.fov) * Math.min(1, dt * 3);
    rideCam.updateProjectionMatrix();
    const k = 1 - Math.exp(-4 * dt);
    const ky = 1 - Math.exp(-2.4 * dt);
    camLag.yaw += (pose.yaw - camLag.yaw) * ky;
    const backX = pose.x - Math.sin(camLag.yaw) * 7.4;
    const backZ = pose.z - Math.cos(camLag.yaw) * 7.4;
    camLag.x += (backX - camLag.x) * k;
    camLag.y += ((pose.y + 3.15) - camLag.y) * k;
    camLag.z += (backZ - camLag.z) * k;
    camLag.y = Math.max(camLag.y, trackY(pose.z) + 2.2);
    rideCam.position.set(camLag.x, camLag.y, camLag.z);
    rideCam.lookAt(pose.x + Math.sin(pose.yaw) * 9, pose.y + 0.85, pose.z + Math.cos(pose.yaw) * 9);
    if (fx) {
      fx.update(dt, {
        x: pose.x,
        y: pose.y,
        z: pose.z,
        yaw: pose.yaw,
        speed: pose.speed,
        speed01: pose.speed / CRUISE,
        time: performance.now() / 1000,
        quiet: isReducedMotion()
      });
    }
    const mph = Math.round(pose.speed * 2.237);
    const speedEl = document.getElementById("v64-speed");
    const coinEl = document.getElementById("v64-coins");
    if (speedEl) speedEl.textContent = mph + " mph";
    if (coinEl) coinEl.textContent = "Stars " + pose.score;
  }

  function openFinish() {
    if (finishOpen) return;
    finishOpen = true;
    const b = bag();
    lastAward = payoutFor(pose.score, b.today);
    if (lastAward > 0) {
      b.today += lastAward;
      b.plays = (b.plays || 0) + 1;
      awardCoins(lastAward);
    } else {
      b.plays = (b.plays || 0) + 1;
      if (PE.save) PE.save();
    }
    const line = document.getElementById("v64-card-line");
    if (line) {
      line.textContent = "You collected " + pose.coins + (pose.coins === 1 ? " sparkle coin" : " sparkle coins") + " and answered " + pose.gates + (pose.gates === 1 ? " gate" : " gates") + ". +" + lastAward + (lastAward === 1 ? " coin." : " coins.");
    }
    document.getElementById("v64-card").classList.add("show");
    if (fx) fx.burst(pose.x, pose.y + 1.2, pose.z, "boost");
  }

  function startRide() {
    if (riding || !inFrost()) return false;
    if (root.PEInput && root.PEInput.reset) root.PEInput.reset("toboggan");
    saveHost();
    const fw = frostWorld();
    if (fw) fw.visible = false;
    buildRide();
    riding = true;
    document.body.classList.add("v64-riding");
    lastMs = performance.now();
    showRideUi(true);
    return true;
  }

  function stopRide() {
    if (!riding) return false;
    riding = false;
    finishOpen = false;
    document.body.classList.remove("v64-riding");
    showRideUi(false);
    if (fx) fx.exit();
    disposeRide();
    restoreHost();
    if (root.PEInput && root.PEInput.reset) root.PEInput.reset("toboggan-exit");
    keys.left = keys.right = keys.fwd = keys.back = false;
    return true;
  }

  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v64tob) return;
    const prev = renderer.render.bind(renderer);
    renderer.render = function (scene, camera) {
      ensureSign();
      hintIfNear();
      if (riding && rideScene && rideCam) {
        document.body.classList.add("v64-riding");
        hideWalkUi(true);
        if (!document.hidden && !root.__videoPause) {
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
          lastMs = now;
          updateRide(dt);
        } else {
          lastMs = performance.now();
        }
        const raw = renderer._v54raw || prev;
        return raw(rideScene, rideCam);
      }
      return prev(scene, camera);
    };
    renderer._v64tob = 1;
  }

  function hintIfNear() {
    if (!nearEntry()) return;
    const act = document.getElementById("act");
    const hint = document.getElementById("act-hint");
    if (act && hint) {
      act.classList.add("ready");
      act.classList.remove("idle");
      hint.textContent = isTouch() ? "Tap to ride" : "Press E to ride";
    }
  }

  function onKey(ev, down) {
    if (!riding) return;
    const k = ev.key;
    if (k === "a" || k === "A" || k === "ArrowLeft") keys.left = down;
    if (k === "s" || k === "S" || k === "ArrowRight") keys.right = down;
    if (k === "w" || k === "W" || k === "ArrowUp") keys.fwd = down;
    if (k === "z" || k === "Z" || k === "ArrowDown") keys.back = down;
    if (down && (k === "Escape" || k === "x" || k === "X")) {
      ev.preventDefault();
      stopRide();
    }
    if (riding) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  window.addEventListener("keydown", (ev) => {
    if (riding) {
      onKey(ev, true);
      return;
    }
    if (!nearEntry()) return;
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked && window.PEZoneKit.isInputBlocked({ ev: ev, mode: "frostmere", selfZone: "frostmere" })) return;
    if (ev.key === "e" || ev.key === "E") {
      ev.preventDefault();
      ev.stopPropagation();
      startRide();
    }
  }, true);
  window.addEventListener("keyup", (ev) => onKey(ev, false), true);

  const act = document.getElementById("act");
  if (act) {
    let forwarded = false;
    act.addEventListener("pointerdown", () => { forwarded = true; }, true);
    act.addEventListener("click", (ev) => {
      const handled = forwarded || (ev && ev.detail === 0);
      forwarded = false;
      if (!nearEntry() || riding) return;
      if (handled) {
        ev.preventDefault();
        ev.stopPropagation();
        startRide();
      }
    }, true);
  }

  hookRender();

  PE.v64toboggan = {
    riding: () => riding,
    entry: () => ({ x: ENTRY.x, z: ENTRY.z, r: ENTRY.r }),
    start: startRide,
    stop: stopRide,
    payoutFor: payoutFor,
    lastAward: () => lastAward,
    pose: () => ({ z: pose.z, x: pose.x, score: pose.score, coins: pose.coins, gates: pose.gates }),
    payCaps: () => ({ perPlay: PAY_PER_GAME, perDay: PAY_PER_DAY }),
    math: apiMath
  };
})(typeof window !== "undefined" ? window : globalThis);
