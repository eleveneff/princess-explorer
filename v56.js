/* Princess Explorer — Coral Cove.
   The lagoon is its own scene. Home is detached while it is up.
   Plan: docs/plan-coral-cove.md. No new coin source. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;
  const GATE_PRICE = 40;
  const HOUSE = { x: 0, z: 26 };
  const POOLS = { x: 12, z: 10 };
  const SHELLS = { x: -10, z: 4 };
  const LOOK = { x: 2.2, z: 23.2 };
  const SHRINE = { x: 8, z: 2 };
  const ROOM = { x: 220, z: 0 };
  const READING = [
    {
      prompt: "What is the main idea?",
      choices: ["The cove is a small shore, and the ocean is the wide water beyond it", "The ocean is a garden", "The cove is a mountain", "The map has no water"],
      answer: 0,
      teach: "A cove is a small bend of the shore. The ocean is the great water beyond it. Amara touches the cove first, then the ocean."
    },
    {
      prompt: "In the sentence “She slid her finger out to the ocean,” what does out mean?",
      choices: ["Toward the wider water", "Back into the castle", "Under the sand", "Up the lighthouse stair"],
      answer: 0,
      teach: "Out means away from the small cove and toward the wider water."
    },
    {
      prompt: "Why does she touch the cove before the ocean?",
      choices: ["The passage says she starts at the cove and then moves to the ocean", "The ocean is closer", "The map is blank", "Sir Biscuit moves the card"],
      answer: 0,
      teach: "The last sentences say she puts her finger on the cove first, then slides it out to the ocean."
    }
  ];
  const READING_PRACTICE = {
    prompt: "Which one is a cove?",
    choices: ["A small bend of the shore", "A whole ocean", "A mountain peak", "A castle hall"],
    answer: 0,
    teach: "A cove is a small bend of the shore."
  };
  const SCALE = [
    {
      prompt: "1 inch stands for 4 miles. The harbor line is 3 inches. How many miles is the voyage?",
      choices: ["12 miles", "7 miles", "3 miles", "34 miles"],
      answer: 0,
      teach: "Multiply the inches by the miles in one inch. 3 times 4 is 12 miles."
    },
    {
      prompt: "She has sailed 1 inch of that line. How many miles is that?",
      choices: ["4 miles", "1 mile", "8 miles", "12 miles"],
      answer: 0,
      teach: "One inch on this map is 4 miles."
    },
    {
      prompt: "The tide pools are 2 inches past the cove. How many miles past the cove?",
      choices: ["8 miles", "2 miles", "6 miles", "14 miles"],
      answer: 0,
      teach: "2 times 4 is 8 miles."
    }
  ];
  const SCALE_PRACTICE = {
    prompt: "1 inch stands for 5 miles, and the dock is 2 inches away. How many miles?",
    choices: ["10 miles", "2 miles", "5 miles", "7 miles"],
    answer: 0,
    teach: "2 times 5 is 10 miles."
  };
  const TIDE = [
    {
      prompt: "The chart says 6 am high, 12 pm low, 6 pm high. When is low tide?",
      choices: ["12 pm", "6 am", "6 pm", "Midnight"],
      answer: 0,
      teach: "Find the row that says Low. That row is 12 pm."
    },
    {
      prompt: "How many hours from the morning high tide to low tide?",
      choices: ["6 hours", "2 hours", "12 hours", "1 hour"],
      answer: 0,
      teach: "From 6 am to 12 pm is 6 hours."
    },
    {
      prompt: "She can walk the pools only at low tide. Which time does she choose?",
      choices: ["12 pm", "6 am", "6 pm", "9 am"],
      answer: 0,
      teach: "Low tide is the time she can walk the pools. That is 12 pm."
    }
  ];
  const TIDE_PRACTICE = {
    prompt: "The chart says low tide at 3 pm. What time does she go?",
    choices: ["3 pm", "6 am", "Noon", "9 pm"],
    answer: 0,
    teach: "She goes at the time the chart marks Low."
  };
  const SHELL_SET = [
    {
      prompt: "The shells sit in 3 groups of 5. How many shells is that?",
      choices: ["15 shells", "8 shells", "35 shells", "53 shells"],
      answer: 0,
      teach: "Skip-count by fives. 5, 10, 15. Three groups of 5 is 15 shells."
    },
    {
      prompt: "She skip-counts the shells: 5, 10, 15. What comes next?",
      choices: ["20", "16", "25", "18"],
      answer: 0,
      teach: "Counting by fives goes 5, 10, 15, 20. Four groups of 5 is 20."
    },
    {
      prompt: "Half of 8 shells are pink. How many are pink?",
      choices: ["4 shells", "8 shells", "2 shells", "6 shells"],
      answer: 0,
      teach: "Half of 8 is 4. Four shells are pink."
    }
  ];
  const SHELL_PRACTICE = {
    prompt: "2 groups of 5 shells. How many shells?",
    choices: ["10 shells", "7 shells", "25 shells", "2 shells"],
    answer: 0,
    teach: "2 times 5 is 10 shells."
  };
  const DEPTH_SET = [
    {
      prompt: "The pool is 2 tens and 6 ones feet deep. How many feet is that?",
      choices: ["26 feet", "62 feet", "8 feet", "206 feet"],
      answer: 0,
      teach: "2 tens is 20. 6 ones make 26 feet."
    },
    {
      prompt: "In 26 feet, which digit is in the tens place?",
      choices: ["2", "6", "0", "8"],
      answer: 0,
      teach: "The tens digit is the first digit. In 26, the tens digit is 2."
    },
    {
      prompt: "Another pool is 40 feet plus 5 feet. How deep is it?",
      choices: ["45 feet", "405 feet", "9 feet", "54 feet"],
      answer: 0,
      teach: "40 + 5 is 45 feet. That is 4 tens and 5 ones."
    }
  ];
  const DEPTH_PRACTICE = {
    prompt: "3 tens and 1 one. How many is that?",
    choices: ["31", "13", "4", "301"],
    answer: 0,
    teach: "3 tens is 30, and 1 one makes 31."
  };
  const LESSONS = {
    reading: { title: "The cove and the ocean", bank: READING, practice: READING_PRACTICE },
    math: { title: "Map scale", bank: SCALE, practice: SCALE_PRACTICE },
    shells: { title: "Skip-count the shells", bank: SHELL_SET, practice: SHELL_PRACTICE },
    depths: { title: "Place-value depths", bank: DEPTH_SET, practice: DEPTH_PRACTICE }
  };
  const STEPS = [
    ["chart", "Chart the ocean"],
    ["measure", "Measure the voyage"],
    ["compass", "Compass to the pools"],
    ["tide", "Read the tide chart"],
    ["stamp", "Passport stamp"]
  ];

  function coins() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function bag() {
    const s = PE.state();
    if (!s.v56 || typeof s.v56 !== "object") return null;
    return s.v56;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v56 || typeof s.v56 !== "object") {
      s.v56 = { world: "home", gate: 0, quest: {}, shrine: 0, passport: { cove: 0 }, lessonDay: 0, lessonClears: 0 };
    }
    if (!s.v56.quest) s.v56.quest = {};
    if (!s.v56.passport) s.v56.passport = { cove: 0 };
    return s.v56;
  }
  function persist() { if (PE.save) PE.save(); }
  function hud() { if (PE.renderHUD) PE.renderHUD(); }
  function today() { return Math.floor(Date.now() / 86400000); }
  function mix(q) {
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = order[i]; order[i] = order[j]; order[j] = t;
    }
    return { prompt: q.prompt, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer), teach: q.teach };
  }
  function tex(url, rx, ry) {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rx || 1, ry || 1);
    return t;
  }
  function lambert(color, map) {
    return new THREE.MeshLambertMaterial({ color, map: map || null });
  }
  function add(parent, geo, material, x, y, z) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  let world = null;
  let parked = null;
  let mode = "home";
  let interior = false;
  let boating = false;
  let busy = false;
  let lesson = null;
  let card = null;
  let camLock = null;
  let talk = 0;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function dockPoint() {
    const d = PE.scene.getObjectByName("v54-cove-dock");
    if (!d) return { x: 13.4, z: 56 };
    const v = new THREE.Vector3();
    d.getWorldPosition(v);
    return { x: v.x, z: v.z };
  }
  function nearDock() {
    if (!PE.princess || mode !== "home") return false;
    const g = dockPoint();
    return Math.hypot(PE.princess.position.x - g.x, PE.princess.position.z - g.z) < 5.2;
  }
  function note(text) {
    let el = document.getElementById("v56-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v56-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:31;background:#fffaf2;border:4px solid #2f9fd4;border-radius:16px;padding:10px 16px;font:700 18px Trebuchet MS,sans-serif;color:#14344a;display:none;text-align:center;max-width:92vw";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }
  function gateOpen() { const v = bag(); return !!(v && v.gate); }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      note("Unlock Coral Cove: 40 coins. Not enough coins.");
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    ensure().gate = 1;
    persist();
    hud();
    note("");
    return true;
  }

  function swan() {
    const g = new THREE.Group();
    g.name = "v56-harbor-swan";
    const white = lambert("#fffdf8");
    const gold = lambert("#f0c14a");
    const body = add(g, new THREE.SphereGeometry(0.72, 18, 14), white, 0, 0.55, 0);
    body.scale.set(1.15, 0.72, 1.7);
    const neck = add(g, new THREE.CylinderGeometry(0.07, 0.1, 0.9, 10), white, 0, 1.05, 0.7);
    neck.rotation.x = 0.5;
    add(g, new THREE.SphereGeometry(0.16, 14, 12), white, 0, 1.45, 1.05);
    add(g, new THREE.ConeGeometry(0.08, 0.22, 8), gold, 0, 1.42, 1.22).rotation.x = Math.PI / 2;
    [-1, 1].forEach((s) => {
      const wing = add(g, new THREE.SphereGeometry(0.42, 14, 10), white, s * 0.7, 0.7, -0.05);
      wing.scale.set(0.35, 0.7, 1.1);
      wing.rotation.z = s * -0.5;
    });
    return g;
  }
  function turtle() {
    const g = new THREE.Group();
    const shell = lambert("#3f8f6b");
    const skin = lambert("#7d9a4a");
    add(g, new THREE.SphereGeometry(0.55, 18, 14), shell, 0, 0.45, 0).scale.y = 0.62;
    add(g, new THREE.SphereGeometry(0.22, 14, 12), skin, 0, 0.38, 0.62);
    [[-0.4, 0.4], [0.4, 0.4], [-0.35, -0.35], [0.35, -0.35]].forEach((p) => {
      const fin = add(g, new THREE.SphereGeometry(0.16, 12, 10), skin, p[0], 0.22, p[1]);
      fin.scale.set(1.4, 0.35, 0.8);
    });
    const eye = lambert("#1c2430");
    [-0.08, 0.08].forEach((x) => add(g, new THREE.SphereGeometry(0.035, 8, 8), eye, x, 0.48, 0.78));
    g.rotation.y = Math.PI;
    return g;
  }
  function rayFish() {
    const g = new THREE.Group();
    const body = add(g, new THREE.SphereGeometry(0.7, 18, 12), lambert("#5b6fbf"), 0, 0.28, 0);
    body.scale.set(1.3, 0.22, 0.9);
    [-1, 1].forEach((s) => {
      const fin = add(g, new THREE.SphereGeometry(0.45, 14, 10), lambert("#7f93d6"), s * 0.85, 0.28, 0);
      fin.scale.set(1.1, 0.16, 0.55);
    });
    [-0.12, 0.12].forEach((x) => add(g, new THREE.SphereGeometry(0.04, 8, 8), lambert("#1c2430"), x, 0.4, 0.35));
    return g;
  }
  function gull() {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.28, 14, 12), lambert("#fffdf8"), 0, 0.4, 0).scale.set(0.8, 0.7, 1.3);
    [-1, 1].forEach((s) => {
      const wing = add(g, new THREE.SphereGeometry(0.34, 12, 10), lambert("#f4f7fb"), s * 0.45, 0.48, 0);
      wing.scale.set(1.3, 0.12, 0.45);
      wing.rotation.z = s * 0.3;
    });
    add(g, new THREE.ConeGeometry(0.06, 0.2, 8), lambert("#e0a04a"), 0, 0.38, 0.32).rotation.x = Math.PI / 2;
    [-0.08, 0.08].forEach((x) => add(g, new THREE.SphereGeometry(0.03, 8, 8), lambert("#1c2430"), x, 0.5, 0.16));
    return g;
  }
  function friend() {
    const g = new THREE.Group();
    g.name = "v56-nia";
    const src = PE.princess;
    if (src) {
      const body = src.clone(true);
      body.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
          if (!m || !m.color) return m;
          const c = m.clone();
          const r = c.color.r, gv = c.color.g, b = c.color.b;
          if (r > 0.7 && gv > 0.45 && b < 0.55) c.color.set("#4a3428");
          else if (r > 0.75 && b > 0.4 && r - gv > 0.12) c.color.set("#2f9a8a");
          return c;
        });
        o.material = Array.isArray(o.material) ? mats : mats[0];
      });
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      g.add(body);
    }
    return g;
  }
  function mapTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#f6e7c3";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#3cb8c8";
    g.beginPath();
    g.ellipse(128, 150, 70, 48, 0, 0, 7);
    g.fill();
    g.fillStyle = "#1f6f9a";
    g.fillRect(150, 40, 90, 70);
    g.fillStyle = "#14344a";
    g.font = "700 22px Trebuchet MS, sans-serif";
    g.fillText("Ocean", 158, 80);
    g.fillText("Cove", 96, 156);
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildCove() {
    const root = new THREE.Group();
    root.name = "v56-world";
    const wood = lambert("#ffffff", tex("assets/frost/wood.jpg", 2, 1));
    const stone = lambert("#ffffff", tex("assets/frost/rock.jpg", 1, 2));
    const sand = new THREE.MeshBasicMaterial({ color: "#f0d7a4", side: THREE.DoubleSide });
    const waterMat = new THREE.MeshBasicMaterial({ color: "#3ec8d4", side: THREE.DoubleSide, fog: false });
    const shallows = new THREE.MeshBasicMaterial({ color: "#8fe6dc", side: THREE.DoubleSide, fog: false });
    const floor = add(root, new THREE.CircleGeometry(42, 40), sand, 0, 0, 12);
    floor.rotation.x = -Math.PI / 2;
    const sea = add(root, new THREE.CircleGeometry(16, 48), waterMat, 0, 0.06, 12);
    sea.rotation.x = -Math.PI / 2;
    sea.name = "v56-lagoon";
    const ring = add(root, new THREE.RingGeometry(16.2, 22, 48), new THREE.MeshBasicMaterial({ color: "#e4c07a", side: THREE.DoubleSide }), 0, 0.05, 12);
    ring.rotation.x = -Math.PI / 2;
    ring.name = "v56-sand-ring";
    [[4.2, 8, 1.3], [-5, 14, 1.1], [2, 16, 0.9]].forEach((p) => {
      const pool = add(root, new THREE.CircleGeometry(p[2], 18), shallows, p[0], 0.08, p[1]);
      pool.rotation.x = -Math.PI / 2;
    });
    const colors = ["#f4a3b5", "#f0b06a", "#ffe3c4"];
    [[6, 11, 0.7], [3.2, 13.5, 0.5], [-4, 10, 0.65], [-1, 15, 0.45], [8, 14, 0.4]].forEach((p, i) => {
      const head = add(root, new THREE.SphereGeometry(0.55, 16, 12), lambert(colors[i % 3]), p[0], 0.45, p[1]);
      head.scale.set(p[2] * 1.6, p[2], p[2] * 1.3);
    });
    const boat = swan();
    boat.position.set(0, 0, 1.2);
    root.add(boat);
    const dock = new THREE.Group();
    dock.name = "v56-dock";
    const pier = add(dock, new THREE.BoxGeometry(3.2, 0.16, 1.1), wood, 0, 0.28, 0);
    pier.name = "v56-pier";
    [[-1.3, 0.4], [1.3, 0.4], [-1.3, -0.4], [1.3, -0.4]].forEach((p) => {
      add(dock, new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), wood, p[0], 0.1, p[1]);
    });
    root.add(dock);
    const sign = board("Coral Cove");
    sign.position.set(2.4, 1.3, -0.2);
    root.add(sign);
    const rose = new THREE.Group();
    [[0, 0, "N"], [1.6, 0, "E"], [0, 1.6, "S"], [-1.6, 0, "W"]].forEach((p, i) => {
      const label = ["N", "E", "S", "W"][i];
      const plate = board(label);
      plate.position.set(POOLS.x + (i === 3 ? -1.4 : i === 1 ? 1.4 : 0), 0.9, POOLS.z + (i === 0 ? -1.4 : i === 2 ? 1.4 : 0));
      root.add(plate);
    });
    root.add(rose);
    const chart = board("Tide chart\n6 am high\n12 pm low\n6 pm high");
    chart.position.set(POOLS.x + 1.6, 1.35, POOLS.z + 0.2);
    chart.name = "v56-tide-board";
    root.add(chart);
    const turtleG = turtle();
    turtleG.position.set(6, 0, 8);
    const rayG = rayFish();
    rayG.position.set(-6, 0, 13);
    rayG.rotation.y = 0.4;
    const gullG = gull();
    gullG.position.set(4, 1.5, 20);
    gullG.rotation.y = Math.PI;
    root.add(turtleG, rayG, gullG);
    for (let i = 0; i < 7; i++) {
      const shell = add(root, new THREE.SphereGeometry(0.22, 12, 10), lambert(i % 2 ? "#f4a3b5" : "#fff6ea"), SHELLS.x + (i - 3) * 0.45, 0.16, SHELLS.z);
      shell.scale.y = 0.55;
    }
    const bed = add(root, new THREE.CircleGeometry(2.2, 18), new THREE.MeshBasicMaterial({ color: "#cfe8b0" }), SHELLS.x, 0.04, SHELLS.z);
    bed.rotation.x = -Math.PI / 2;
    add(root, new THREE.BoxGeometry(2.4, 0.08, 0.08), lambert("#f2f6f8"), -4, 0.08, 6);
    add(root, new THREE.BoxGeometry(0.08, 0.5, 1.4), wood, 5.5, 0.3, 3);
    const tower = add(root, new THREE.CylinderGeometry(1.1, 1.45, 5.2, 16), lambert("#f7f3ea"), HOUSE.x, 2.6, HOUSE.z);
    tower.name = "v56-lighthouse";
    add(root, new THREE.CylinderGeometry(1.25, 1.25, 0.35, 16), lambert("#f7f4ee"), HOUSE.x, 4.4, HOUSE.z);
    add(root, new THREE.CylinderGeometry(0.7, 0.85, 1.1, 14), lambert("#d7f4ff"), HOUSE.x, 5.5, HOUSE.z);
    add(root, new THREE.ConeGeometry(1.15, 1.1, 14), lambert("#e07a62"), HOUSE.x, 6.4, HOUSE.z);
    add(root, new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshBasicMaterial({ color: "#fff4c4" }), HOUSE.x, 5.5, HOUSE.z + 0.7);
    const stair = add(root, new THREE.BoxGeometry(1.2, 0.16, 2.4), wood, LOOK.x, 1.15, LOOK.z);
    stair.name = "v56-lookout";
    const shrine = new THREE.Group();
    shrine.name = "v56-shrine";
    shrine.visible = false;
    add(shrine, new THREE.CylinderGeometry(1.1, 1.2, 0.25, 16), sand, 0, 0.12, 0);
    [0, 2.1, 4.2].forEach((a, i) => {
      const shell = add(shrine, new THREE.SphereGeometry(0.38, 14, 12), lambert(["#fff6ea", "#f4a3b5", "#f0b06a"][i]), Math.cos(a) * 0.45, 0.4, Math.sin(a) * 0.45);
      shell.scale.y = 0.6;
    });
    shrine.position.set(SHRINE.x, 0, SHRINE.z);
    root.add(shrine);
    const room = new THREE.Group();
    room.name = "v56-room";
    room.position.set(ROOM.x, 0, ROOM.z);
    room.visible = false;
    add(room, new THREE.BoxGeometry(8, 0.2, 8), lambert("#ffffff", tex("assets/frost/wood.jpg", 2, 2)), 0, 0, 0);
    add(room, new THREE.CircleGeometry(1.6, 20), lambert("#e7f4ea"), 0, 0.12, -0.2).rotation.x = -Math.PI / 2;
    [[-4, 0], [4, 0]].forEach((p) => add(room, new THREE.BoxGeometry(0.3, 3.2, 8), lambert("#f7f1e4"), p[0], 1.6, 0));
    add(room, new THREE.BoxGeometry(8, 3.2, 0.3), lambert("#f7f1e4"), 0, 1.6, -4);
    const table = add(room, new THREE.BoxGeometry(1.8, 0.7, 1.1), wood, 0, 0.45, -0.6);
    table.name = "v56-table";
    const cloth = add(room, new THREE.PlaneGeometry(1.5, 0.9), new THREE.MeshBasicMaterial({ map: mapTexture() }), 0, 0.82, -0.6);
    cloth.rotation.x = -Math.PI / 2;
    add(room, new THREE.BoxGeometry(0.08, 0.7, 0.35), lambert("#e07a9a"), 3.2, 1.8, -3.2);
    const nia = friend();
    nia.position.set(0, 0.1, -2.3);
    nia.rotation.y = Math.PI;
    room.add(nia);
    root.add(room);
    const skyMat = new THREE.MeshBasicMaterial({ color: "#8fd0f2", side: THREE.BackSide, depthWrite: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 20, 14), skyMat);
    sky.renderOrder = -1;
    sky.name = "v56-sky";
    const cols = [
      { x: HOUSE.x, z: HOUSE.z, r: 1.7, kind: "lighthouse" },
      { x: 6, z: 8, r: 0.8, kind: "turtle" },
      { x: POOLS.x, z: POOLS.z, r: 0.4, kind: "pool" }
    ];
    root.userData.cols = cols;
    root.userData.sky = sky;
    return { root, sky };
  }

  function board(text) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#fff8ec";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#8d5a34";
    g.lineWidth = 16;
    g.strokeRect(8, 8, 496, 240);
    g.fillStyle = "#14344a";
    const big = String(text).indexOf("\n") < 0 && String(text).length < 3;
    g.font = big ? "700 150px Trebuchet MS, sans-serif" : "700 40px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    String(text).split("\n").forEach((line, i) => g.fillText(line, 256, 70 + i * 48));
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.2, 8), lambert("#6b4632"));
    const group = new THREE.Group();
    post.position.y = -0.7;
    mesh.position.y = 0.15;
    group.add(post, mesh);
    return group;
  }

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit()) return true;
    if (o.isLight) return true;
    if (o.name === "v55-world" || o.name === "v55-sky" || o.name === "v56-world" || o.name === "v56-sky") return true;
    return false;
  }
  function parkHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o)) return;
      PE.scene.remove(o);
      parked.push(o);
    });
  }
  function restoreHome() {
    if (!parked) return;
    parked.forEach((o) => { if (o && o.parent !== PE.scene) PE.scene.add(o); });
    parked = null;
  }
  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
  }
  function adoptObstacles() {
    const list = PE.obstacles;
    const cols = world && world.userData.cols;
    if (!list || !cols) return;
    if (!list._v56home) list._v56home = list.slice();
    list.length = 0;
    cols.forEach((c) => list.push(c));
  }
  function releaseObstacles() {
    const list = PE.obstacles;
    if (!list || !list._v56home) return;
    list.length = 0;
    list._v56home.forEach((c) => list.push(c));
    delete list._v56home;
  }
  function fade(on, done) {
    let el = document.getElementById("v56-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v56-fade";
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .45s ease;background:#0e6a86";
      document.body.appendChild(el);
    }
    el.style.opacity = on ? "1" : "0";
    setTimeout(done, on ? 420 : 380);
  }
  function placeHero(x, y, z, yaw) {
    if (PE.princess) {
      PE.princess.position.set(x, y, z);
      PE.princess.rotation.y = yaw || 0;
    }
    const dog = biscuit();
    if (dog) dog.position.set(x + 0.9, y, z + 0.4);
  }
  function enter(byBoat, restore) {
    if (mode === "cove" || busy) return false;
    if (PE.v55 && PE.v55.world && PE.v55.world() === "frostmere") return false;
    if (!restore && !payGate()) return false;
    hud();
    busy = true;
    endBoats();
    fade(true, () => {
      const castle = PE.v3 && PE.v3.castle;
      if (castle) castle.inCastle = false;
      parkHome();
      const built = buildCove();
      world = built.root;
      PE.scene.add(world);
      PE.scene.add(built.sky);
      adoptObstacles();
      mode = "cove";
      interior = false;
      boating = !!byBoat;
      talk = 0;
      const v = ensure();
      v.world = "cove";
      v.pos = byBoat ? { x: 0, y: 0.7, z: 1.2 } : { x: 1.8, y: 0, z: 0.2 };
      placeHero(v.pos.x, v.pos.y, v.pos.z, byBoat ? 0 : Math.PI);
      const swanMesh = world.getObjectByName("v56-harbor-swan");
      if (swanMesh) swanMesh.visible = true;
      refreshShrine();
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(fountain) {
    if (mode !== "cove" || busy) return;
    busy = true;
    fade(true, () => {
      interior = false;
      boating = false;
      talk = 0;
      hideCard();
      const sky = world && world.userData.sky;
      if (world && world.parent) world.parent.remove(world);
      if (sky && sky.parent) sky.parent.remove(sky);
      world = null;
      releaseObstacles();
      restoreHome();
      mode = "home";
      const v = ensure();
      v.world = "home";
      const spot = fountain ? { x: 6.1, z: 5.9 } : { x: dockPoint().x + 2, z: dockPoint().z - 3 };
      const y = PE.groundH ? +PE.groundH(spot.x, spot.z) || 0 : 0;
      placeHero(spot.x, y, spot.z, 0);
      v.pos = { x: spot.x, y, z: spot.z };
      const exit = document.getElementById("castle-exit-btn");
      if (exit) exit.classList.remove("show");
      persist();
      fade(false, () => { busy = false; });
    });
  }
  function setInterior(on) {
    interior = on;
    talk = 0;
    const room = world && world.getObjectByName("v56-room");
    if (room) room.visible = on;
    if (!PE.princess) return;
    if (on) placeHero(ROOM.x + 0.7, 0.1, ROOM.z + 1.4, Math.PI);
    else placeHero(HOUSE.x + 2.2, 0, HOUSE.z - 2.4, Math.PI);
    const dog = biscuit();
    if (dog && on) dog.position.set(ROOM.x + 1.6, 0.1, ROOM.z + 0.2);
  }

  function questDone(id) {
    const v = ensure();
    v.quest[id] = 1;
    if (STEPS.every(([key]) => v.quest[key])) {
      v.shrine = 1;
      v.passport.cove = 1;
    }
    refreshShrine();
    persist();
    paintLog();
  }
  function refreshShrine() {
    const shrine = world && world.getObjectByName("v56-shrine");
    const v = bag();
    if (shrine) shrine.visible = !!(v && v.shrine);
  }
  function showCard(html) {
    css();
    let el = document.getElementById("v56-card");
    el.innerHTML = html;
    el.classList.add("show");
  }
  function hideCard() {
    card = null;
    const el = document.getElementById("v56-card");
    if (el) { el.classList.remove("show"); el.innerHTML = ""; }
  }
  function openChart() {
    card = { kind: "chart" };
    showCard(`<h2>Chart the ocean</h2><p>Which water touches the cove?</p><button data-chart="0" type="button">The ocean</button><button data-chart="1" type="button">A garden</button><button data-chart="2" type="button">A mountain</button><button data-chart="3" type="button">A castle</button>`);
  }
  function openMeasure() {
    card = { kind: "measure", i: 0, q: mix(SCALE[0]) };
    paintMeasure();
  }
  function paintMeasure() {
    const q = card.q;
    showCard(`<h2>Measure the voyage</h2><p>${card.i + 1} of 3. This proof pays 0 coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-measure="${i}" type="button">${c}</button>`).join("") + (card.note ? `<p>${card.note}</p>` : ""));
  }
  function openTide() {
    card = { kind: "tide", i: 0, phase: "ask", q: mix(TIDE[0]), practice: mix(TIDE_PRACTICE) };
    paintTide();
  }
  function paintTide() {
    if (card.phase === "teach") {
      showCard(`<h2>Let's learn it</h2><p>${TIDE[card.i].teach}</p><p>Practice pays 0 coins.</p><button id="v56-tide-next" type="button">Next</button>`);
      return;
    }
    const q = card.phase === "practice" ? card.practice : card.q;
    showCard(`<h2>Read the tide chart</h2><p>${card.phase === "practice" ? "This practice does not change your coins." : (card.i + 1) + " of 3. This proof pays 0 coins."}</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-tide="${i}" type="button">${c}</button>`).join(""));
  }
  function openMenu() {
    card = { kind: "menu" };
    showCard(`<h2>Map house</h2><p>Nia keeps the chart on the table. The first clear today pays coins. Another set today pays 0.</p><button data-menu="reading" type="button">Read the cove</button><button data-menu="math" type="button">Map scale</button><button data-menu="shells" type="button">Skip-count the shells</button><button data-menu="depths" type="button">Place-value depths</button>`);
  }
  function openLesson(which) {
    const pack = LESSONS[which] || LESSONS.reading;
    const v = bag();
    const due = v && v.lessonDay === today() ? "none" : "full";
    lesson = { which: pack === LESSONS.reading && which !== "reading" ? "reading" : (which || "reading"), i: 0, phase: "ask", due, first: [1, 1, 1], bank: pack.bank, practiceBank: pack.practice, title: pack.title, shown: mix(pack.bank[0]), practice: mix(pack.practice) };
    if (!LESSONS[lesson.which]) lesson.which = "reading";
    paintLesson();
    return { ok: true, total: 3, due };
  }
  function paintLesson() {
    css();
    const el = document.getElementById("v56-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    const title = lesson.title || "The cove and the ocean";
    if (lesson.phase === "teach") {
      el.innerHTML = `<h2>Let's learn it</h2><p>${lesson.bank[lesson.i].teach}</p><p>Practice next. It pays 0 coins.</p><button id="v56-next" type="button">Next</button>`;
    } else if (lesson.phase === "practice") {
      const q = lesson.practice;
      el.innerHTML = `<h2>Try one like it</h2><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("");
    } else {
      const q = lesson.shown;
      el.innerHTML = `<h2>${title}</h2><p>${lesson.i + 1} of 3. Nia reads it with you.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-q="${i}" type="button">${c}</button>`).join("");
    }
  }
  function answerLesson(choice, practice) {
    if (!lesson) return { ok: false };
    if (practice || lesson.phase === "practice") {
      const right = choice === lesson.practice.answer;
      if (right) lesson.phase = "ask";
      paintLesson();
      return { ok: true, practice: true, pay: 0, right, score: coins() };
    }
    const right = choice === lesson.shown.answer;
    if (!right) {
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      paintLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const slot = [8, 4, 4][lesson.i];
    const pay = lesson.due === "full" && lesson.first[lesson.i] ? slot : 0;
    if (pay) PE.state().score = coins() + pay;
    lesson.i += 1;
    if (lesson.i >= 3) return finishLesson(pay);
    lesson.phase = "ask";
    lesson.shown = mix(lesson.bank[lesson.i]);
    lesson.practice = mix(lesson.practiceBank);
    paintLesson();
    hud();
    persist();
    return { ok: true, right: true, pay, score: coins() };
  }
  function finishLesson(lastPay) {
    const v = ensure();
    v.lessonClears = (v.lessonClears || 0) + 1;
    v.lessonDay = today();
    v.passport.cove = 1;
    questDone("stamp");
    hud();
    const score = coins();
    lesson = null;
    const el = document.getElementById("v56-lesson");
    if (el) el.classList.remove("show");
    note("The map house writes one passport line. 0 coins.");
    return { ok: true, done: true, pay: lastPay, stamp: 1, score };
  }

  function tryUse() {
    if (busy || lesson) return false;
    if (mode === "home" && nearDock()) {
      const riding = PE.v54 && PE.v54.riding && PE.v54.riding();
      return enter(!!riding);
    }
    if (mode !== "cove") return false;
    if (boating) {
      boating = false;
      placeHero(1.8, 0, 0.4, Math.PI);
      return true;
    }
    if (card) return false;
    if (!interior && PE.princess && Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - (HOUSE.z - 2.4)) < 2.4) {
      setInterior(true);
      return true;
    }
    if (interior && PE.princess && Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z + 3.2)) < 1.6) {
      setInterior(false);
      return true;
    }
    if (interior && PE.princess) {
      const d = Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z - 2.3));
      if (d < 2.2) {
        if (!talk) { talk = 1; note("Hello, Amara. The map is on the table. Want to read it with me?"); return true; }
        if (!bag() || !bag().quest || !bag().quest.chart) { note(""); openChart(); return true; }
        note("");
        openMenu();
        return true;
      }
    }
    if (!interior && PE.princess) {
      if (Math.hypot(PE.princess.position.x, PE.princess.position.z + 6) < 3) { leave(false); return true; }
      if (Math.hypot(PE.princess.position.x - POOLS.x, PE.princess.position.z - POOLS.z) < 3.2) {
        questDone("compass");
        openTide();
        return true;
      }
      if (Math.hypot(PE.princess.position.x - 2.4, PE.princess.position.z + 0.2) < 2.2) {
        openMeasure();
        return true;
      }
    }
    return false;
  }

  function frameCam() {
    if (!PE.camera || !PE.princess) return;
    if (world) world.visible = true;
    const castle = PE.v3 && PE.v3.castle;
    if (castle) castle.inCastle = false;
    const sky = world && world.userData.sky;
    if (sky) sky.visible = true;
    PE.camera.near = 0.1;
    PE.camera.far = 400;
    PE.camera.updateProjectionMatrix();
    const p = PE.princess.position;
    function aim(x, y, z, lx, ly, lz) {
      PE.camera.position.set(x, y, z);
      PE.camera.lookAt(lx, ly, lz);
      if (sky) sky.position.copy(PE.camera.position);
      PE.camera.updateMatrixWorld(true);
    }
    if (camLock === "aerial" || camLock === "map") { aim(6, 28, -10, 0, 0, 12); return; }
    if (camLock === "phone") { aim(6, 6.5, -2, 0.4, 0.4, 10); return; }
    if (interior || camLock === "lesson" || camLock === "math") { aim(ROOM.x + 2.4, 1.8, ROOM.z + 3.4, ROOM.x, 1.05, ROOM.z - 1.4); return; }
    if (camLock === "shrine") { aim(SHRINE.x + 3.6, 2.4, SHRINE.z + 3.6, SHRINE.x, 0.45, SHRINE.z); return; }
    if (camLock === "compass") { aim(POOLS.x - 1.4, 1.9, POOLS.z + 3.4, POOLS.x + 0.2, 1.05, POOLS.z); return; }
    if (camLock === "tide") { aim(POOLS.x + 0.2, 1.8, POOLS.z + 2.8, POOLS.x + 1.6, 1.25, POOLS.z + 0.2); return; }
    if (boating || camLock === "arrival") { aim(6, 7.2, -2, 0.5, 0.35, 12); return; }
    const yaw = PE.princess.rotation.y || 0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    aim(p.x - backX * 5.2, p.y + 2.3, p.z - backZ * 5.2, p.x, p.y + 1.1, p.z);
  }
  function paintLog() {
    const el = document.getElementById("v56-log");
    if (!el) return;
    const v = bag();
    const q = (v && v.quest) || {};
    el.innerHTML = `<h2>Quest log</h2>` + STEPS.map(([id, name]) => `<p>${q[id] ? "☑" : "☐"} ${name}</p>`).join("") + (v && v.shrine ? "<p>Shell shrine on the sand. 0 coins.</p>" : "");
  }
  function css() {
    if (document.getElementById("v56-css")) return;
    const s = document.createElement("style");
    s.id = "v56-css";
    s.textContent = [
      "#v56-card,#v56-lesson,#v56-log{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(560px,94vw);max-height:72vh;overflow:auto;background:#fffaf2;border:5px solid #2f9fd4;border-radius:16px;padding:12px;z-index:46;display:none;font:700 18px Trebuchet MS,sans-serif;color:#14344a}",
      "#v56-card.show,#v56-lesson.show,#v56-log.show{display:block}",
      "#v56-log h2,#v56-card h2,#v56-lesson h2{margin:0 0 4px}",
      "#v56-log p,#v56-card p,#v56-lesson p{margin:4px 0}",
      "#v56-card button,#v56-lesson button,#v56-log button{display:block;width:100%;margin:6px 0;min-height:48px;border:3px solid #1f6f8a;background:#fff;border-radius:12px;font:700 18px Trebuchet MS,sans-serif}",
      "#v56-map{position:fixed;inset:0;z-index:40;background:rgba(20,50,70,.35);display:none;align-items:center;justify-content:center}",
      "#v56-map canvas{touch-action:none}",
      "#v56-map.show{display:flex}",
      "#v56-map .sheet{width:min(640px,92vw);background:#f6e7c3;border:8px solid #8d5a34;border-radius:18px;padding:12px}"
    ].join("");
    document.head.appendChild(s);
    ["v56-card", "v56-lesson", "v56-log"].forEach((id) => {
      const el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    });
    const map = document.createElement("div");
    map.id = "v56-map";
    map.innerHTML = `<div class="sheet"><h2>Coral Cove</h2><canvas id="v56-map-canvas" width="640" height="420"></canvas><button id="v56-log-btn" type="button">Quest log</button><button id="v56-map-x" type="button">Close</button></div>`;
    document.body.appendChild(map);
    document.getElementById("v56-card").addEventListener("click", onCard);
    document.getElementById("v56-lesson").addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.id === "v56-next" && lesson) { lesson.phase = "practice"; paintLesson(); }
      if (t.dataset.q != null) answerLesson(+t.dataset.q, false);
      if (t.dataset.p != null) answerLesson(+t.dataset.p, true);
    });
    map.addEventListener("click", (ev) => {
      if (ev.target.id === "v56-map-x") map.classList.remove("show");
      if (ev.target.id === "v56-log-btn") { paintLog(); document.getElementById("v56-log").classList.add("show"); }
    });
    const exit = document.getElementById("castle-exit-btn");
    if (exit && !exit._v56) {
      exit.addEventListener("click", (ev) => {
        if (mode !== "cove") return;
        ev.preventDefault();
        ev.stopPropagation();
        leave(true);
      }, true);
      exit._v56 = 1;
    }
    const act = document.getElementById("act");
    if (act) act.addEventListener("click", () => { tryUse(); }, true);
  }
  function onCard(ev) {
    const t = ev.target;
    if (!card) return;
    if (card.kind === "menu" && t.dataset.menu) {
      hideCard();
      openLesson(t.dataset.menu);
      return;
    }
    if (card.kind === "chart" && t.dataset.chart != null) {
      if (+t.dataset.chart === 0) {
        questDone("chart");
        hideCard();
        note("You charted the ocean. 0 coins.");
      } else note("The wide water beyond the cove is the ocean.");
      return;
    }
    if (card.kind === "measure" && t.dataset.measure != null) {
      if (+t.dataset.measure !== card.q.answer) { card.note = SCALE[card.i].teach; paintMeasure(); return; }
      card.i += 1;
      card.note = "";
      if (card.i >= 3) { questDone("measure"); hideCard(); note("The voyage is 12 miles. 0 coins."); return; }
      card.q = mix(SCALE[card.i]);
      paintMeasure();
      return;
    }
    if (card.kind === "tide") {
      if (t.id === "v56-tide-next") { card.phase = "practice"; paintTide(); return; }
      if (t.dataset.tide == null) return;
      const q = card.phase === "practice" ? card.practice : card.q;
      if (+t.dataset.tide !== q.answer) {
        if (card.phase !== "practice") { card.phase = "teach"; paintTide(); }
        return;
      }
      if (card.phase === "practice") { card.phase = "ask"; paintTide(); return; }
      card.i += 1;
      if (card.i >= 3) { questDone("tide"); hideCard(); note("Low tide is 12 pm. 0 coins."); return; }
      card.q = mix(TIDE[card.i]);
      card.phase = "ask";
      paintTide();
    }
  }
  function drawMap() {
    const canvas = document.getElementById("v56-map-canvas");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    g.fillStyle = "#f6e7c3";
    g.fillRect(0, 0, 640, 420);
    g.fillStyle = "#5ec8d4";
    g.beginPath();
    g.ellipse(320, 230, 120, 80, 0, 0, 7);
    g.fill();
    g.fillStyle = "#e4c07a";
    g.font = "700 22px Trebuchet MS, sans-serif";
    g.fillStyle = "#14344a";
    g.fillText("Coral Cove", 40, 40);
    g.fillText("You", 470, 300);
    [["Harbor", 250, 360], ["Tide pools", 450, 140], ["Map house", 250, 80], ["Shell garden", 40, 250]].forEach((p) => g.fillText(p[0], p[1], p[2]));
  }
  function openMap() {
    css();
    drawMap();
    document.getElementById("v56-map").classList.add("show");
  }
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v56) return;
    const prev = renderer.render.bind(renderer);
    renderer.render = function (scene, camera) {
      if (mode === "cove") {
        frameCam();
        if (PE.scene.fog) {
          PE.scene.fog.color.set("#b7e6f6");
          PE.scene.fog.near = 80;
          PE.scene.fog.far = 220;
        }
        if (PE.scene.background && PE.scene.background.set) PE.scene.background.set("#7ec8ea");
        if (renderer.setClearColor) renderer.setClearColor("#7ec8ea");
        return prev(scene, camera);
      }
      return prev(scene, camera);
    };
    renderer._v56 = 1;
  }
  function actionLabel() {
    if (lesson || card) return "";
    if (mode === "home" && nearDock()) return gateOpen() ? "Press E to enter Coral Cove" : "Press E to unlock";
    if (mode !== "cove") return "";
    if (boating) return "Press E to step onto the dock";
    if (!interior && PE.princess && Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - (HOUSE.z - 2.4)) < 2.4) return "Press E to go inside";
    if (interior) return talk ? "Press E to start the lesson" : "Press E to talk";
    if (PE.princess && Math.hypot(PE.princess.position.x - POOLS.x, PE.princess.position.z - POOLS.z) < 3.2) return "Press E. The pools are east of the dock.";
    if (PE.princess && Math.hypot(PE.princess.position.x, PE.princess.position.z + 6) < 3) return "Press E to go home";
    return "";
  }
  function poll() {
    if (mode === "home" && nearDock() && !gateOpen()) {
      note(coins() < GATE_PRICE ? "Unlock Coral Cove: 40 coins. Not enough coins." : "Unlock Coral Cove: 40 coins");
    } else if (mode === "home") {
      const el = document.getElementById("v56-note");
      if (el && /Unlock Coral Cove/.test(el.textContent || "")) note("");
    }
    const hint = document.getElementById("act-hint");
    const label = actionLabel();
    if (hint && label && (mode === "cove" || nearDock())) hint.textContent = label;
    const exit = document.getElementById("castle-exit-btn");
    if (exit) {
      if (mode === "cove") exit.classList.add("show");
      else if (exit.dataset.v56on === "1") exit.classList.remove("show");
      if (mode === "cove") exit.dataset.v56on = "1";
    }
    const bar = document.getElementById("prompt");
    if (mode === "cove" && bar) bar.classList.add("hidden");
  }

  css();
  hookRender();
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (tryUse()) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);
  requestAnimationFrame(function loop() { poll(); requestAnimationFrame(loop); });
  const saved = bag();
  if (saved && saved.world === "cove") enter(false, true);

  PE.v56 = {
    world: () => mode,
    gate: dockPoint,
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    prompt: () => {
      const el = document.getElementById("v56-note");
      return el && el.style.display !== "none" ? el.textContent : "";
    },
    use: tryUse,
    enter: () => enter(false),
    sail: () => enter(true),
    leave: (fountain) => leave(!!fountain),
    bag: () => bag(),
    quest: () => (bag() && bag().quest) || {},
    shrine: () => !!(bag() && bag().shrine),
    inside: () => interior,
    boating: () => boating,
    openLesson: (which) => openLesson(which || "reading"),
    answer: (choice) => answerLesson(choice, false),
    lesson: () => lesson,
    card: () => card,
    measure: () => openMeasure(),
    tide: () => openTide(),
    chart: () => openChart(),
    map: openMap,
    log: () => { css(); paintLog(); document.getElementById("v56-log").classList.add("show"); },
    look: (name) => {
      camLock = name;
      if (name === "lesson" || name === "math") setInterior(true);
      else if (interior) setInterior(false);
      frameCam();
      const raw = PE.renderer && PE.renderer._v54raw;
      if (raw) raw(PE.scene, PE.camera);
    },
    release: () => { camLock = null; },
    spots: () => [{ id: "harbor", x: 0, z: 0 }, { id: "pools", x: POOLS.x, z: POOLS.z }, { id: "shells", x: SHELLS.x, z: SHELLS.z }, { id: "house", x: HOUSE.x, z: HOUSE.z }, { id: "look", x: LOOK.x, z: LOOK.z }],
    areas: () => ["Swan harbor", "Tide pools", "Shell garden", "Map house", "Lookout"]
  };
})();
