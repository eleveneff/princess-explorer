/* Princess Explorer — Blossomvale.
   A kingdom kit Sunridge can copy: gate, park and restore, a 3-question
   reading that pays 8/4/4 once a day, proofs that pay 0, a souvenir, and a map.
   Home is detached while this scene is up. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE || !PE.gfx43 || !PE.scene || !PE.v54) return;
  const THREE = PE.gfx43.THREE;
  const GATE = { x: 30, z: -20 };
  const HOUSE = { x: 14, z: -6 };
  const POND = { x: -8, z: -4 };
  const BED = { x: 2, z: 7 };
  const ROOM = { x: 220, z: 0 };
  const PASSAGE = "Rosalind keeps the meadow at Blossomvale. Bees visit the rainbow flowers and carry pollen from one bloom to the next. That pollen helps the flowers make seeds. A seed rests in the soil, then grows into a new plant. A plant needs sun, water, and soil. The pond is a habitat for ducks and frogs. Frogs eat insects, and those insects eat leaves.";
  const READING = [
    {
      prompt: "What is the main idea?",
      choices: ["Bees, seeds, and the pond show how living things in the meadow depend on one another", "Bees visit the flowers", "The passage is about everything outdoors", "Frogs eat insects, so the meadow is only about frogs"],
      answer: 0,
      teach: "The whole passage is about living things in the meadow. Bees help flowers make seeds, plants need sun and water, and frogs eat insects. One of those facts alone is not the main idea."
    },
    {
      prompt: "In the sentence “The pond is a habitat for ducks and frogs,” what does habitat mean?",
      choices: ["The place where those animals live", "A pond is made of water", "Any outdoor place", "A habitat is a pond that has already dried up"],
      answer: 0,
      teach: "A habitat is the place a living thing calls home. The sentence names the pond as that place for ducks and frogs."
    },
    {
      prompt: "Why do the flowers need the bees?",
      choices: ["The bees carry pollen that helps the flowers make seeds", "The passage says bees visit flowers", "Every flower needs an animal", "Bees carry pollen, so the flowers no longer need water"],
      answer: 0,
      teach: "The passage says pollen helps the flowers make seeds, and the bees carry that pollen. A visit by itself is only a detail."
    }
  ];
  const READING_PRACTICE = {
    prompt: "Which sentence tells what a plant needs?",
    choices: ["A plant needs sun, water, and soil", "Bees visit the flowers", "The whole meadow", "Sun and water, but only after the plant has seeds"],
    answer: 0,
    teach: "The passage says a plant needs sun, water, and soil. The bee sentence is a different fact."
  };
  const BEES = [
    {
      prompt: "Four bees are on the pink flowers and three are on the yellow flowers. How many bees is that?",
      choices: ["7 bees", "4 bees, the pink row", "Four and three are the two rows", "A lot of bees"],
      answer: 0,
      teach: "Add the two groups. 4 plus 3 is 7 bees. 4 is only the pink row."
    },
    {
      prompt: "The bees land in pairs: 2, 4, 6. What number comes next?",
      choices: ["8", "7, one more than 6", "The count goes up", "8, and then the pattern stops"],
      answer: 0,
      teach: "Each pair adds 2. 6 plus 2 is 8."
    },
    {
      prompt: "One flower has 5 bees and another has 5 bees. How many bees is that altogether?",
      choices: ["10 bees", "5 bees, one flower", "Each flower has 5", "The bees together"],
      answer: 0,
      teach: "Add the equal groups. 5 plus 5 is 10."
    }
  ];
  const BEES_PRACTICE = {
    prompt: "Two bees leave a group of 6. How many bees stay?",
    choices: ["4 bees", "6 bees, the whole group", "Two bees left", "Fewer bees"],
    answer: 0,
    teach: "Take away the ones that left. 6 minus 2 is 4."
  };
  const CYCLE = [
    {
      prompt: "A seed is planted on day 1. The sprout shows on day 5. How many days did the seed wait?",
      choices: ["4 days", "5 days, the day the sprout shows", "It was planted on day 1", "A few days"],
      answer: 0,
      teach: "Count the change. 5 minus 1 is 4, so the seed waited 4 days."
    },
    {
      prompt: "The life cycle card shows seed, sprout, flower, and fruit. How many stages are pictured?",
      choices: ["4 stages", "3 stages, if you skip the fruit", "The card has stages", "Seed and fruit only"],
      answer: 0,
      teach: "Count every stage on the card. Seed, sprout, flower, and fruit are 4."
    },
    {
      prompt: "A sprout grows 2 centimeters each day for 3 days. How many centimeters is that?",
      choices: ["6 centimeters", "3 centimeters, the number of days", "2 centimeters each day", "The sprout grew"],
      answer: 0,
      teach: "Three groups of 2. 2 plus 2 plus 2 is 6 centimeters."
    }
  ];
  const CYCLE_PRACTICE = {
    prompt: "A flower opens on day 8 and the plant was a sprout on day 6. How many days passed?",
    choices: ["2 days", "8 days, the later day", "Day 6 and day 8", "Some days passed"],
    answer: 0,
    teach: "8 minus 6 is 2. Two days passed."
  };
  const ORCHARD = [
    {
      prompt: "One tree has 6 ripe plums and the next tree has 4. How many plums is that?",
      choices: ["10 plums", "6 plums, the fuller tree", "6 and 4 are the two trees", "The orchard"],
      answer: 0,
      teach: "Add the fruit on both trees. 6 plus 4 is 10."
    },
    {
      prompt: "You pick 3 plums from a branch that had 8. How many are left?",
      choices: ["5 plums", "8 plums, the branch before you picked", "You picked 3", "Fewer plums"],
      answer: 0,
      teach: "Subtract the ones you picked. 8 minus 3 is 5."
    },
    {
      prompt: "Four baskets each hold 2 plums. How many plums is that?",
      choices: ["8 plums", "4 plums, the number of baskets", "2 plums in a basket", "The baskets together"],
      answer: 0,
      teach: "Four groups of 2. 2 plus 2 plus 2 plus 2 is 8."
    }
  ];
  const ORCHARD_PRACTICE = {
    prompt: "A low branch has 5 plums and you pick 1. How many stay on the branch?",
    choices: ["4 plums", "5 plums, the whole branch", "You picked 1", "The branch"],
    answer: 0,
    teach: "5 minus 1 is 4 plums still on the branch."
  };
  const CHAIN = [
    {
      prompt: "Two frogs each eat 3 insects. How many insects is that?",
      choices: ["6 insects", "3 insects, one frog", "Two frogs and three insects", "The food chain"],
      answer: 0,
      teach: "Two groups of 3. 3 plus 3 is 6 insects."
    },
    {
      prompt: "Those 6 insects had been eating leaves. If each insect ate 2 leaves, how many leaves is that?",
      choices: ["12 leaves", "6 leaves, one for each insect", "2 leaves each", "The insects ate"],
      answer: 0,
      teach: "Six groups of 2. 6 times 2 is 12 leaves."
    },
    {
      prompt: "A food chain has grass, an insect, and a frog. How many living things are in that chain?",
      choices: ["3 living things", "2 living things, if you skip the grass", "The chain is outdoors", "Grass and a frog only"],
      answer: 0,
      teach: "Count each living thing in the chain. Grass, an insect, and a frog are 3."
    }
  ];
  const CHAIN_PRACTICE = {
    prompt: "One frog eats 4 insects. How many insects is that?",
    choices: ["4 insects", "1 insect, the frog", "The frog ate", "A few insects"],
    answer: 0,
    teach: "The frog eats 4 insects, so the count is 4."
  };
  const BURROW = [
    {
      prompt: "Three burrows each have 2 bunnies. How many bunnies is that?",
      choices: ["6 bunnies", "3 bunnies, one for each burrow", "2 bunnies in a burrow", "The burrows"],
      answer: 0,
      teach: "Three groups of 2. 2 plus 2 plus 2 is 6 bunnies."
    },
    {
      prompt: "A burrow had 7 bunnies and 2 hopped out to the pond. How many are still inside?",
      choices: ["5 bunnies", "7 bunnies, the whole burrow", "2 hopped out", "Fewer bunnies"],
      answer: 0,
      teach: "7 minus 2 is 5 bunnies still inside."
    },
    {
      prompt: "The meadow has 4 bunny burrows and 1 fox den. How many homes is that?",
      choices: ["5 homes", "4 homes, the bunny burrows", "Burrows and a den", "The animals' homes"],
      answer: 0,
      teach: "Add every home. 4 plus 1 is 5."
    }
  ];
  const BURROW_PRACTICE = {
    prompt: "Two burrows have 3 bunnies each. How many bunnies is that?",
    choices: ["6 bunnies", "3 bunnies, one burrow", "Two burrows", "The bunnies"],
    answer: 0,
    teach: "Two groups of 3. 3 plus 3 is 6."
  };
  const WING = [
    {
      prompt: "You see 4 butterflies, then 3 more land. How many butterflies are there?",
      choices: ["7 butterflies", "4 butterflies, the first group", "Four and three", "A flutter of butterflies"],
      answer: 0,
      teach: "Add both groups. 4 plus 3 is 7."
    },
    {
      prompt: "Butterflies rest in a row: 2, 4, 6. What comes next?",
      choices: ["8", "7, the next counting number", "The row grows", "8, so the row is finished"],
      answer: 0,
      teach: "The row adds 2 each time. 6 plus 2 is 8."
    },
    {
      prompt: "Five butterflies are in the jar and you let 2 fly free. How many stay?",
      choices: ["3 butterflies", "5 butterflies, the full jar", "You let 2 go", "The jar"],
      answer: 0,
      teach: "5 minus 2 is 3 butterflies still in the jar."
    }
  ];
  const WING_PRACTICE = {
    prompt: "A jar has 6 butterflies and 1 flies out. How many stay?",
    choices: ["5 butterflies", "6 butterflies, the jar before", "1 flew out", "The butterflies"],
    answer: 0,
    teach: "6 minus 1 is 5."
  };
  const PROOF_PACKS = {
    bees: { title: "Count the bees", bank: BEES, practice: BEES_PRACTICE },
    cycle: { title: "Follow the life cycle", bank: CYCLE, practice: CYCLE_PRACTICE },
    orchard: { title: "Count the orchard", bank: ORCHARD, practice: ORCHARD_PRACTICE },
    chain: { title: "Follow the food chain", bank: CHAIN, practice: CHAIN_PRACTICE },
    burrow: { title: "Count the burrow", bank: BURROW, practice: BURROW_PRACTICE }
  };
  const PROOF_SPOTS = [
    { id: "bees", name: "Count the bees", x: 4.2, z: 11.5 },
    { id: "cycle", name: "Follow the life cycle", x: 18, z: 4 },
    { id: "orchard", name: "Count the orchard", x: 24, z: 16 },
    { id: "chain", name: "Follow the food chain", x: -4, z: 14 },
    { id: "burrow", name: "Count the burrow", x: -16, z: 10 }
  ];
  const QUEST_CHAIN = ["read", "bees", "cycle", "orchard", "chain", "burrow"];
  const NEIGHBORS = ["Blossomvale", "Frostmere", "Coral Cove", "Sunridge", "Sunmead", "Starhollow", "Bramblewood"];
  const WING_PAY = [6, 7, 7];
  const GATE_PRICE = 40;

  function coins() {
    const n = Math.max(0, Math.floor(+PE.state().score || 0));
    if (PE.state().score !== n) PE.state().score = n;
    return n;
  }
  function bag() {
    const s = PE.state();
    if (!s.v57 || typeof s.v57 !== "object") return null;
    if (!s.v57.passport) s.v57.passport = { vale: 0, gardener: 0 };
    if (s.v57.passport.gardener == null) s.v57.passport.gardener = 0;
    if (!s.v57.quest) s.v57.quest = {};
    if (!s.v57.world) s.v57.world = "home";
    return s.v57;
  }
  function ensure() {
    const s = PE.state();
    if (!s.v57 || typeof s.v57 !== "object") s.v57 = { world: "home", pos: null, gate: 0, passport: { vale: 0, gardener: 0 }, quest: {}, bloom: 0, bloomDay: 0 };
    if (!s.v57.passport) s.v57.passport = { vale: 0, gardener: 0 };
    if (s.v57.passport.gardener == null) s.v57.passport.gardener = 0;
    if (!s.v57.quest) s.v57.quest = {};
    return s.v57;
  }
  function gateOpen() { const v = bag(); return !!(v && v.gate); }
  function persist() { if (PE.save) PE.save(); }
  function hud() { if (PE.renderHUD) PE.renderHUD(); }
  function today() { return Math.floor(Date.now() / 86400000); }
  function mix(q) {
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    return { prompt: q.prompt, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer), teach: q.teach };
  }
  function groundAt(x, z) { return PE.groundH ? +PE.groundH(x, z) || 0 : 0; }
  function cue(name) { if (window.PESfx) PESfx.play(name); }

  let world = null;
  let parked = null;
  let mode = "home";
  let interior = false;
  let lesson = null;
  let talk = 0;
  let busy = false;
  let camLock = null;
  let playing = false;
  let playLoop = 0;
  let flies = [];
  let caught = 0;
  const biscuit = () => PE.scene.getObjectByName("v34-biscuit");

  function keepNode(o) {
    if (!o) return false;
    if (o === PE.princess || o === biscuit() || o === PE.camera) return true;
    if (o.isLight) return true;
    return false;
  }
  function blockCastle() {
    const c = PE.v3 && PE.v3.castle;
    if (!c || c._v57block || !c.enterCastle) return;
    const orig = c.enterCastle.bind(c);
    c.enterCastle = function () {
      if (mode === "blossomvale") return;
      return orig();
    };
    c._v57block = 1;
  }
  function releaseCastle() {
    blockCastle();
    const c = PE.v3 && PE.v3.castle;
    if (c) c.inCastle = false;
    if (world) world.visible = true;
  }
  function parkHome() {
    if (parked) return;
    parked = [];
    PE.scene.children.slice().forEach((o) => {
      if (keepNode(o) || o.name === "v57-world" || o.name === "v57-sky") return;
      PE.scene.remove(o);
      parked.push(o);
    });
  }
  function restoreHome() {
    if (!parked) return;
    parked.forEach((o) => { if (o && o.parent !== PE.scene) PE.scene.add(o); });
    parked = null;
  }
  function disposeTree(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (!m || !m.dispose) return;
        ["map", "alphaMap", "emissiveMap"].forEach((k) => { if (m[k] && m[k].dispose) m[k].dispose(); });
        m.dispose();
      });
    });
    if (root.parent) root.parent.remove(root);
  }
  function lambert(color) { return new THREE.MeshLambertMaterial({ color: color }); }
  function add(parent, geo, color, x, y, z) {
    const mesh = new THREE.Mesh(geo, lambert(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }
  function woodMat() {
    const t = new THREE.TextureLoader().load("assets/frost/wood.jpg");
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshLambertMaterial({ color: "#ffffff", map: t });
  }
  function triangles(geo, x, y, z) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const attr = src.attributes.position;
    const pos = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i);
      pos.push(v.x + x, v.y + y, v.z + z);
    }
    return pos;
  }
  function bunnyGeo() {
    const pos = [];
    pos.push(...triangles(new THREE.SphereGeometry(0.28, 10, 8), 0, 0.28, 0));
    pos.push(...triangles(new THREE.SphereGeometry(0.16, 8, 6), 0, 0.52, 0.12));
    pos.push(...triangles(new THREE.ConeGeometry(0.05, 0.28, 6), -0.06, 0.78, 0));
    pos.push(...triangles(new THREE.ConeGeometry(0.05, 0.28, 6), 0.06, 0.78, 0));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function sign(title, sub) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#6b3a4a";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#fff6ee";
    ctx.fillRect(28, 28, 968, 456);
    ctx.strokeStyle = "#6b3a4a";
    ctx.lineWidth = 16;
    ctx.strokeRect(48, 48, 928, 416);
    ctx.fillStyle = "#3a2430";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 120px Trebuchet MS, sans-serif";
    ctx.fillText(title, 512, 200);
    ctx.font = "700 72px Trebuchet MS, sans-serif";
    ctx.fillText(sub, 512, 330);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    board.position.y = 2.45;
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8), "#6b4632", 0, 0.85, 0);
    g.add(board);
    return g;
  }
  function recolor(mesh) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = mats.map((m) => {
      if (!m || !m.color) return m;
      const c = m.clone();
      const hex = c.color.getHexString();
      const r = c.color.r, g = c.color.g, b = c.color.b;
      const blonde = r > 0.72 && g > 0.45 && g < 0.92 && b < 0.55 && r > b + 0.2;
      const pink = r > 0.75 && b > 0.4 && r - g > 0.12;
      if (blonde) c.color.set("#a56b3c");
      else if (pink || hex === "ff5fa2" || hex === "ff8cc6" || hex === "ff3f8e") c.color.set("#6aaa62");
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  }
  function buildRosalind() {
    const g = new THREE.Group();
    g.name = "v57-rosalind";
    const src = PE.princess;
    if (!src) return g;
    const body = src.clone(true);
    body.traverse((o) => { if (o.isMesh) recolor(o); });
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.copy(src.scale);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), lambert("#f2b6c8"));
    crown.position.set(0, 1.55, 0.02);
    crown.rotation.x = Math.PI / 2.4;
    body.add(crown);
    [0, 1.2, 2.4, 3.6, 4.8].forEach((a) => {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lambert("#ff8eb0"));
      petal.position.set(Math.cos(a) * 0.16, 1.58, Math.sin(a) * 0.08);
      body.add(petal);
    });
    g.add(body);
    return g;
  }
  function blossomArch() {
    const g = new THREE.Group();
    const yard = new THREE.Mesh(new THREE.CircleGeometry(6.2, 28), lambert("#8dce72"));
    yard.rotation.x = -Math.PI / 2;
    yard.position.y = 0.04;
    g.add(yard);
    const trunk = lambert("#8a5a32");
    const bloom = lambert("#f4a0b8");
    [-1.7, 1.7].forEach((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.4, 10), trunk);
      post.position.set(x, 1.7, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), bloom);
      head.position.set(x, 3.5, 0);
      g.add(post, head);
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.22, 10, 24, Math.PI), bloom);
    bow.position.y = 3.35;
    bow.rotation.z = Math.PI;
    g.add(bow);
    const petals = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      petals[i * 3] = (Math.random() - 0.5) * 4.2;
      petals[i * 3 + 1] = 1.2 + Math.random() * 2.6;
      petals[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    const bits = new THREE.BufferGeometry();
    bits.setAttribute("position", new THREE.BufferAttribute(petals, 3));
    g.add(new THREE.Points(bits, new THREE.PointsMaterial({ color: "#ffd0e0", size: 0.08, transparent: true, opacity: 0.9, depthWrite: false })));
    [[-2.4, 1.6, "#ff8eb4"], [2.2, 1.5, "#ffe08a"], [-1.2, -1.4, "#9fd0ff"], [1.4, -1.2, "#d7b0f2"]].forEach((f) => {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lambert(f[2]));
      flower.position.set(f[0], 0.16, f[1]);
      g.add(flower);
    });
    const board = sign("Blossom Arch", "Blossomvale");
    board.position.set(3.4, 0, 2.2);
    g.add(board);
    return g;
  }
  function buildVale() {
    const root = new THREE.Group();
    root.name = "v57-world";
    const cols = [];
    function col(x, z, r) { cols.push({ x: x, z: z, r: r }); }
    const outdoor = new THREE.Group();
    outdoor.name = "v57-outdoor";
    root.add(outdoor);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(46, 48), lambert("#b7e39a"));
    ground.rotation.x = -Math.PI / 2;
    ground.name = "v57-ground";
    outdoor.add(ground);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4.2, 28), lambert("#7ec8ea"));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(POND.x, 0.04, POND.z);
    pond.name = "v57-pond";
    outdoor.add(pond);
    const bank = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.1, 28), lambert("#d7ecc0"));
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(POND.x, 0.05, POND.z);
    outdoor.add(bank);
    const trees = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const rad = 16 + (i % 3) * 6;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad * 0.85;
      if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 7) continue;
      if (Math.hypot(x - BED.x, z - BED.z) < 5) continue;
      if (Math.hypot(x - POND.x, z - POND.z) < 7) continue;
      if (Math.hypot(x, z + 34) < 6) continue;
      if (Math.hypot(x - 24, z - 16) < 6) continue;
      trees.push([x, z, 0.9 + (i % 4) * 0.18]);
    }
    const dummy = new THREE.Object3D();
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.5, 8), lambert("#8a5a32"), Math.max(1, trees.length));
    const treeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.72, 12, 10), lambert("#f4a0b8"), Math.max(1, trees.length));
    treeMesh.name = "v57-blossoms";
    treeMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(treeMesh.count * 3).fill(1), 3);
    trees.forEach((p, i) => {
      dummy.position.set(p[0], 0.75, p[1]);
      dummy.scale.set(p[2], p[2], p[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p[0], 1.85 * p[2], p[1]);
      dummy.scale.set(p[2], p[2] * 0.85, p[2]);
      dummy.updateMatrix();
      treeMesh.setMatrixAt(i, dummy.matrix);
      col(p[0], p[1], 0.7);
    });
    outdoor.add(trunks, treeMesh);
    root.userData.trunks = trunks;
    root.userData.trees = trees;
    root.userData.treeMesh = treeMesh;
    const colors = ["#ff8eb4", "#ffe08a", "#9fd0ff", "#d7b0f2", "#ffb07a", "#fff6ea"];
    const soil = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), lambert("#c4a06a"));
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(BED.x, 0.03, BED.z);
    outdoor.add(soil);
    const flowerGeo = new THREE.SphereGeometry(0.34, 10, 8);
    const flowers = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rad = 1.2 + (i % 5) * 0.55;
      flowers.push([BED.x + Math.cos(a) * rad, BED.z + Math.sin(a) * rad * 0.8, colors[i % colors.length]]);
    }
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, lambert("#ffffff"), flowers.length);
    flowerMesh.name = "v57-bed";
    flowerMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(flowers.length * 3), 3);
    const tint = new THREE.Color();
    flowers.forEach((f, i) => {
      dummy.position.set(f[0], 0.16, f[1]);
      dummy.scale.set(1, 0.7, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
      tint.set(f[2]);
      flowerMesh.setColorAt(i, tint);
    });
    flowerMesh.instanceColor.needsUpdate = true;
    outdoor.add(flowerMesh);
    root.userData.flowers = flowers;
    root.userData.flowerMesh = flowerMesh;
    const bedSign = sign("Rainbow bed", "Grows each day");
    bedSign.position.set(BED.x + 3.2, 0, BED.z + 0.4);
    outdoor.add(bedSign);
    const orchard = [];
    for (let i = 0; i < 8; i++) orchard.push([22 + (i % 4) * 2.2, 14 + Math.floor(i / 4) * 2.4, 0.75]);
    const fruitTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 6), lambert("#8a5a32"), orchard.length);
    const fruit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 10, 8), lambert("#c45b8a"), orchard.length);
    fruit.name = "v57-orchard";
    orchard.forEach((p, i) => {
      dummy.position.set(p[0], 0.6, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fruitTrunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p[0], 1.45, p[1]);
      dummy.scale.set(p[2], p[2], p[2]);
      dummy.updateMatrix();
      fruit.setMatrixAt(i, dummy.matrix);
      col(p[0], p[1], 0.6);
    });
    outdoor.add(fruitTrunk, fruit);
    const orchardSign = sign("Plum orchard", "Count the fruit");
    orchardSign.position.set(19.2, 0, 12.2);
    orchardSign.rotation.y = Math.PI;
    outdoor.add(orchardSign);
    const burrow = new THREE.Group();
    burrow.name = "v57-burrow";
    const mound = add(burrow, new THREE.SphereGeometry(1.1, 14, 10), "#c4a574", 0, 0.35, 0);
    mound.scale.y = 0.45;
    const hole = add(burrow, new THREE.CircleGeometry(0.38, 16), "#5a4030", 0.15, 0.42, 0.72);
    hole.rotation.x = -0.8;
    burrow.position.set(-16, 0, 10);
    outdoor.add(burrow);
    col(-16, 10, 1.1);
    const nook = new THREE.Group();
    nook.name = "v57-nook";
    add(nook, new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8), "#8a5a32", -0.35, 0.7, 0);
    add(nook, new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8), "#8a5a32", 0.35, 0.7, 0);
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 256;
    const cg = canvas.getContext("2d");
    cg.fillStyle = "#fff8ee";
    cg.fillRect(0, 0, 256, 256);
    ["#ff8eb4", "#ffe08a", "#9fd0ff", "#d7b0f2"].forEach((color, i) => {
      cg.fillStyle = color;
      cg.beginPath();
      cg.arc(70 + (i % 2) * 110, 80 + Math.floor(i / 2) * 90, 28, 0, 7);
      cg.fill();
    });
    const paint = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) paint.colorSpace = THREE.SRGBColorSpace;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshLambertMaterial({ map: paint }));
    sheet.position.set(0, 1.15, 0);
    nook.add(sheet);
    nook.position.set(-10, 0, 6);
    outdoor.add(nook);
    const wingSign = sign("Butterfly net", "3 in a row");
    wingSign.position.set(10, 0, 12);
    wingSign.name = "v57-wing-sign";
    outdoor.add(wingSign);
    const bunnies = [[2.2, 2.4], [3.1, 3.2], [4.0, 2.2], [4.8, 3.4], [5.6, 2.6]];
    const herd = new THREE.InstancedMesh(bunnyGeo(), lambert("#f4efe8"), bunnies.length);
    herd.name = "v57-herd";
    bunnies.forEach((p, i) => {
      dummy.position.set(p[0], 0, p[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      herd.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(herd);
    root.userData.herd = herd;
    root.userData.bunnies = bunnies.map((p) => p.slice());
    const ducks = [[POND.x + 1.2, POND.z + 0.4], [POND.x - 0.8, POND.z + 1.1], [POND.x + 0.4, POND.z - 1.2], [POND.x + 1.6, POND.z - 0.6]];
    const duckGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const duckMesh = new THREE.InstancedMesh(duckGeo, lambert("#ffe08a"), ducks.length);
    duckMesh.name = "v57-ducks";
    ducks.forEach((p, i) => {
      dummy.position.set(p[0], 0.2, p[1]);
      dummy.updateMatrix();
      duckMesh.setMatrixAt(i, dummy.matrix);
    });
    outdoor.add(duckMesh);
    const house = new THREE.Group();
    house.name = "v57-house";
    const trunkH = add(house, new THREE.CylinderGeometry(1.3, 1.6, 3.2, 12), "#8a5a32", 0, 1.6, 0);
    trunkH.name = "v57-trunk";
    col(HOUSE.x, HOUSE.z, 1.5);
    add(house, new THREE.CylinderGeometry(2.4, 2.6, 0.28, 16), "#e7c9a4", 0, 3.3, 0);
    add(house, new THREE.SphereGeometry(2.1, 16, 12), "#f4a0b8", 0, 5.1, 0);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), lambert("#6b4632"));
    door.position.set(0, 1.15, 1.45);
    house.add(door);
    const houseSign = sign("Treehouse", "Rosalind's class");
    houseSign.position.set(3.2, 0, 1.6);
    house.add(houseSign);
    house.position.set(HOUSE.x, 0, HOUSE.z);
    outdoor.add(house);
    const ret = blossomArch();
    ret.position.set(0, 0, -34);
    ret.name = "v57-return";
    outdoor.add(ret);
    const medal = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 18), lambert("#f2b6c8"));
    medal.position.set(HOUSE.x + 2.4, 2.2, HOUSE.z + 1.2);
    medal.name = "v57-medal";
    medal.visible = false;
    outdoor.add(medal);
    const room = new THREE.Group();
    room.name = "v57-room";
    room.visible = false;
    room.position.set(ROOM.x, 0, ROOM.z);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6.2, 28), woodMat());
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.02;
    room.add(floor);
    const wall = add(room, new THREE.CylinderGeometry(6.4, 6.4, 3.6, 24, 1, true), "#f6ead8", 0, 1.8, 0);
    wall.material.side = THREE.BackSide;
    const rug = add(room, new THREE.CircleGeometry(2.2, 20), "#f7c1d4", 0, 0.06, 0.2);
    rug.rotation.x = -Math.PI / 2;
    const boardC = document.createElement("canvas");
    boardC.width = 512; boardC.height = 320;
    const bg = boardC.getContext("2d");
    bg.fillStyle = "#245c32";
    bg.fillRect(0, 0, 512, 320);
    bg.fillStyle = "#f4fff4";
    bg.font = "700 36px Trebuchet MS, sans-serif";
    bg.fillText("seed", 40, 120);
    bg.fillText("sprout", 40, 180);
    bg.fillText("flower", 40, 240);
    const boardTex = new THREE.CanvasTexture(boardC);
    if (THREE.SRGBColorSpace) boardTex.colorSpace = THREE.SRGBColorSpace;
    const chalk = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshLambertMaterial({ map: boardTex }));
    chalk.position.set(0, 1.8, -5.7);
    room.add(chalk);
    const rosa = buildRosalind();
    rosa.position.set(2.1, 0, -0.8);
    rosa.rotation.y = 0.6;
    room.add(rosa);
    root.add(room);
    const skyMat = new THREE.MeshBasicMaterial({ color: "#8fd4f8", side: THREE.BackSide, depthWrite: false, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 20, 12), skyMat);
    sky.name = "v57-sky";
    root.add(sky);
    root.userData.cols = cols;
    root.userData.sky = sky;
    root.userData.outdoor = outdoor;
    root.userData.room = room;
    return root;
  }

  function note(text) {
    let el = document.getElementById("v57-note");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-note";
      el.style.cssText = "position:fixed;left:50%;bottom:108px;transform:translateX(-50%);z-index:30;background:#fffaf2;border:4px solid #e7a0b8;border-radius:16px;padding:10px 16px;font:700 18px Trebuchet MS,sans-serif;color:#5a3040;display:none;text-align:center;max-width:92vw";
      document.body.appendChild(el);
    }
    el.style.display = text ? "block" : "none";
    el.textContent = text || "";
  }
  function refreshGateNote() {
    if (mode !== "home" || !nearHomeGate() || gateOpen()) {
      const el = document.getElementById("v57-note");
      if (el && /Unlock Blossomvale/.test(el.textContent || "")) note("");
      return;
    }
    note(coins() < GATE_PRICE ? "Unlock Blossomvale: 40 coins. Not enough coins." : "Unlock Blossomvale: 40 coins");
  }
  function payGate() {
    if (gateOpen()) return true;
    const have = coins();
    if (have < GATE_PRICE) {
      note("Unlock Blossomvale: 40 coins. Not enough coins.");
      return false;
    }
    PE.state().score = have - GATE_PRICE;
    ensure().gate = 1;
    persist();
    hud();
    note("");
    return true;
  }
  function endBoats() {
    if (PE.v54 && PE.v54.riding && PE.v54.riding() && PE.v54.stop) PE.v54.stop();
    if (PE.care && PE.care.boat && PE.care.boat.on && PE.care.boat.on() && PE.care.boat.stop) PE.care.boat.stop();
  }
  function adoptObstacles() {
    const list = PE.obstacles;
    const cols = world && world.userData.cols;
    if (!list || !cols) return;
    if (!list._v57home) list._v57home = list.slice();
    list.length = 0;
    cols.forEach((c) => list.push(c));
  }
  function releaseObstacles() {
    const list = PE.obstacles;
    if (!list || !list._v57home) return;
    list.length = 0;
    list._v57home.forEach((c) => list.push(c));
    delete list._v57home;
  }
  function visitBloom() {
    const v = ensure();
    const day = today();
    if (v.bloomDay !== day) {
      v.bloom = Math.min(6, (v.bloom || 0) + 1);
      v.bloomDay = day;
      persist();
    }
    applyBloom();
    return v.bloom || 0;
  }
  function applyBloom() {
    const mesh = world && world.userData.flowerMesh;
    const flowers = world && world.userData.flowers;
    if (!mesh || !flowers) return;
    const step = 0.45 + Math.min(6, (bag() && bag().bloom) || 0) * 0.12;
    const dummy = new THREE.Object3D();
    flowers.forEach((f, i) => {
      dummy.position.set(f[0], 0.12 + step * 0.08, f[1]);
      dummy.scale.set(step, step * 0.7, step);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  function fade(on, done) {
    let el = document.getElementById("v57-fade");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-fade";
      el.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;opacity:0;transition:opacity .45s ease;background:radial-gradient(circle at 50% 40%, rgba(255,220,230,.35), rgba(90,150,90,.55) 50%, #143018 100%)";
      document.body.appendChild(el);
    }
    el.style.opacity = on ? "1" : "0";
    setTimeout(done, on ? 480 : 460);
  }
  function enter(restore) {
    if (mode === "blossomvale" || busy) return false;
    if (!restore && !payGate()) return false;
    hud();
    busy = true;
    endBoats();
    fade(true, () => {
      endBoats();
      releaseCastle();
      parkHome();
      world = buildVale();
      PE.scene.add(world);
      adoptObstacles();
      PE.scene.fog = new THREE.Fog("#d7f0c8", 28, 90);
      PE.scene.background = new THREE.Color("#8fd4f8");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#8fd4f8");
      mode = "blossomvale";
      interior = false;
      talk = 0;
      const v = ensure();
      v.world = "blossomvale";
      v.pos = { x: 0, y: 0, z: -30 };
      if (PE.princess) {
        PE.princess.position.set(0, 0, -30);
        PE.princess.rotation.y = 0;
      }
      const dog = biscuit();
      if (dog) dog.position.set(1.2, 0, -28.6);
      visitBloom();
      refreshMedal();
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
    return true;
  }
  function leave(fountain) {
    if (mode !== "blossomvale" || busy) return;
    busy = true;
    closePlay();
    endBoats();
    fade(true, () => {
      interior = false;
      talk = 0;
      releaseObstacles();
      if (world) {
        disposeTree(world);
        world = null;
      }
      restoreHome();
      mode = "home";
      const v = ensure();
      v.world = "home";
      const spot = fountain ? { x: 6.1, z: 5.9 } : { x: GATE.x - 6, z: GATE.z + 4 };
      const y = groundAt(spot.x, spot.z);
      v.pos = { x: spot.x, y: y, z: spot.z };
      if (PE.princess) PE.princess.position.set(spot.x, y, spot.z);
      const dog = biscuit();
      if (dog) dog.position.set(spot.x - 1, y, spot.z + 0.8);
      const exit = document.getElementById("castle-exit-btn");
      if (exit) exit.classList.remove("show");
      persist();
      camLock = null;
      fade(false, () => { busy = false; });
    });
  }
  function nearHomeGate() {
    if (!PE.princess || mode !== "home") return false;
    return Math.hypot(PE.princess.position.x - GATE.x, PE.princess.position.z - GATE.z) < 5.4;
  }
  function nearReturn() {
    if (!PE.princess || mode !== "blossomvale" || interior) return false;
    return Math.hypot(PE.princess.position.x, PE.princess.position.z + 34) < 4.4;
  }
  function nearHouse() {
    if (!PE.princess || interior) return false;
    return Math.hypot(PE.princess.position.x - HOUSE.x, PE.princess.position.z - HOUSE.z) < 3.4;
  }
  function setInterior(on) {
    interior = !!on;
    talk = 0;
    if (!world) return;
    const out = world.userData.outdoor;
    const room = world.userData.room;
    const sky = world.userData.sky;
    if (out) out.visible = !on;
    if (room) room.visible = on;
    if (sky) sky.visible = !on;
    if (PE.princess) {
      if (on) {
        PE.princess.position.set(ROOM.x - 0.6, 0, ROOM.z + 1.8);
        PE.princess.rotation.y = 0.4;
      } else {
        PE.princess.position.set(HOUSE.x, 0, HOUSE.z + 3.2);
        PE.princess.rotation.y = Math.PI;
      }
    }
    const dog = biscuit();
    if (dog) dog.position.set(on ? ROOM.x + 1.4 : HOUSE.x + 1.2, 0, on ? ROOM.z + 2.2 : HOUSE.z + 3.6);
  }
  function nearProof() {
    if (mode !== "blossomvale" || interior || !PE.princess) return null;
    const p = PE.princess.position;
    let best = null;
    let bestD = 2.8;
    PROOF_SPOTS.forEach((spot) => {
      const d = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (d < bestD) { bestD = d; best = spot; }
    });
    return best;
  }
  function nearWing() {
    if (mode !== "blossomvale" || interior || !PE.princess) return false;
    return Math.hypot(PE.princess.position.x - 10, PE.princess.position.z - 12) < 2.8;
  }
  function tryUse() {
    if (busy || lesson || playing) return false;
    if (mode === "home" && nearHomeGate()) return enter(false);
    if (mode !== "blossomvale") return false;
    if (nearReturn() && !interior) { leave(false); return true; }
    if (interior && PE.princess && Math.hypot(PE.princess.position.x - ROOM.x, PE.princess.position.z - (ROOM.z + 4.6)) < 2.2) {
      setInterior(false);
      return true;
    }
    if (interior) {
      if (!talk) {
        talk = 1;
        showTalk("Hello, Amara. The meadow is in bloom. Want to read it with me?");
        return true;
      }
      hideTalk();
      openLesson();
      return true;
    }
    if (nearHouse()) { setInterior(true); return true; }
    if (nearWing()) { openWing(); return true; }
    const proof = nearProof();
    if (proof) {
      const done = bag() && bag().quest && bag().quest[proof.id];
      if (done) note(proof.name + " is already proved. 0 coins.");
      else openProof(proof.id);
      return true;
    }
    return false;
  }
  function showTalk(text) {
    let el = document.getElementById("v57-talk");
    if (!el) {
      el = document.createElement("div");
      el.id = "v57-talk";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
  }
  function hideTalk() {
    const el = document.getElementById("v57-talk");
    if (el) el.classList.remove("show");
  }
  function lessonDue(which) {
    const v = bag();
    const dayKey = which === "wing" ? "wingDay" : "lessonDay";
    if (!v || v[dayKey] !== today()) return which === "wing" ? "wing" : "full";
    return "none";
  }
  function questDone(id) {
    const v = ensure();
    v.quest[id] = 1;
    if (QUEST_CHAIN.every((key) => v.quest[key])) {
      v.souvenir = 1;
      v.passport.gardener = 1;
    }
    refreshMedal();
    persist();
  }
  function refreshMedal() {
    const medal = world && world.getObjectByName("v57-medal");
    const v = bag();
    if (medal) medal.visible = !!(v && v.souvenir);
  }
  function openLesson() {
    if (lesson || mode !== "blossomvale" || !interior) return { ok: false };
    lesson = {
      which: "read", i: 0, first: [1, 1, 1], phase: "ask", due: lessonDue("read"),
      bank: READING, practiceBank: READING_PRACTICE, title: "Meadow reading",
      shown: mix(READING[0]), practice: mix(READING_PRACTICE)
    };
    showLesson();
    return { ok: true, total: 3, due: lesson.due };
  }
  function openProof(id) {
    const pack = PROOF_PACKS[id];
    if (!pack || lesson) return { ok: false };
    lesson = {
      which: id, i: 0, first: [1, 1, 1], phase: "ask", due: "proof",
      bank: pack.bank, practiceBank: pack.practice, title: pack.title,
      shown: mix(pack.bank[0]), practice: mix(pack.practice)
    };
    showLesson();
    return { ok: true, total: 3, pay: 0, id };
  }
  function openWing() {
    if (lesson || playing) return { ok: false };
    lesson = {
      which: "wing", i: 0, first: [1, 1, 1], phase: "ask", due: lessonDue("wing"),
      bank: WING, practiceBank: WING_PRACTICE, title: "Butterfly gate",
      shown: mix(WING[0]), practice: mix(WING_PRACTICE)
    };
    showLesson();
    return { ok: true, total: 3, due: lesson.due };
  }
  function showLesson() {
    const el = document.getElementById("v57-lesson");
    if (!el || !lesson) return;
    el.classList.add("show");
    el.classList.toggle("side", lesson.due === "proof");
    const teach = lesson.bank[lesson.i].teach;
    if (lesson.phase === "teach") {
      el.innerHTML = `<h2>Let's learn it</h2><p>${teach}</p><p>Practice next. It pays 0 coins.</p><button id="v57-next" type="button">Next</button>`;
    } else if (lesson.phase === "practice") {
      const q = lesson.practice;
      el.innerHTML = `<h2>Try one like it</h2><p>This practice does not change your coins.</p><p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-p="${i}" type="button">${c}</button>`).join("");
    } else {
      const q = lesson.shown;
      const payLine = lesson.due === "proof" ? "This proof pays 0 coins." : lesson.due === "wing" || lesson.which === "wing" ? "Three in a row opens the net. The first clear today pays 20 coins in all. The game pays 0." : "The first clear today pays coins. Another set today pays 0.";
      const pass = lesson.which === "read" ? `<p class="pass">${PASSAGE}</p>` : "";
      el.innerHTML = `<h2>${lesson.title}</h2><p>${lesson.i + 1} of 3. ${payLine}</p>${pass}<p>${q.prompt}</p>` + q.choices.map((c, i) => `<button data-q="${i}" type="button">${c}</button>`).join("");
    }
  }
  function answerLesson(choice, practice) {
    if (!lesson) return { ok: false };
    if (practice || lesson.phase === "practice") {
      const right = choice === lesson.practice.answer;
      cue(right ? "right" : "wrong");
      if (right) lesson.phase = "ask";
      showLesson();
      return { ok: true, practice: true, pay: 0, right, score: coins() };
    }
    const right = choice === lesson.shown.answer;
    if (!right) {
      lesson.first[lesson.i] = 0;
      lesson.phase = "teach";
      cue("wrong");
      showLesson();
      return { ok: true, right: false, tutorial: true, score: coins() };
    }
    const table = lesson.which === "wing" ? WING_PAY : [8, 4, 4];
    const slot = table[lesson.i];
    const pay = (lesson.due === "full" || lesson.due === "wing") && lesson.first[lesson.i] ? slot : 0;
    if (pay) {
      PE.state().score = coins() + pay;
      cue("coin");
    }
    cue("right");
    hud();
    lesson.i += 1;
    if (lesson.i >= 3) return finishLesson(pay);
    lesson.phase = "ask";
    lesson.shown = mix(lesson.bank[lesson.i]);
    lesson.practice = mix(lesson.practiceBank);
    showLesson();
    persist();
    return { ok: true, right: true, pay, score: coins() };
  }
  function finishLesson(lastPay) {
    const which = lesson.which || "read";
    const v = ensure();
    if (which === "read") {
      v.passport.vale = 1;
      v.lessonDay = today();
    }
    if (which === "wing") v.wingDay = today();
    if (which !== "wing") questDone(which);
    hud();
    const watcher = v.passport.gardener ? 1 : 0;
    lesson = null;
    talk = 0;
    const el = document.getElementById("v57-lesson");
    if (el) el.classList.remove("show");
    if (which === "wing") openPlay();
    if (watcher) note("Master Gardener. 0 coins.");
    return { ok: true, done: true, pay: lastPay, stamp: v.passport.vale || 0, gardener: watcher, score: coins() };
  }
  function openPlay() {
    playing = true;
    caught = 0;
    flies = [];
    for (let i = 0; i < 6; i++) {
      flies.push({ x: 80 + Math.random() * 640, y: 80 + Math.random() * 360, vx: 0.4 + Math.random() * 0.5, hue: i, caught: false });
    }
    const el = document.getElementById("v57-play");
    if (el) el.classList.add("show");
    const canvas = document.getElementById("v57-fly");
    if (canvas) {
      canvas.width = 900;
      canvas.height = 520;
    }
    if (playLoop) cancelAnimationFrame(playLoop);
    const step = () => {
      if (!playing) return;
      drawFlies();
      playLoop = requestAnimationFrame(step);
    };
    playLoop = requestAnimationFrame(step);
    note("Catch 5 butterflies. This game pays 0 coins.");
  }
  function drawFlies() {
    const canvas = document.getElementById("v57-fly");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    const sky = g.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, "#bfe6ff");
    sky.addColorStop(1, "#e7f8d8");
    g.fillStyle = sky;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#7dce6e";
    g.fillRect(0, 430, canvas.width, 90);
    flies.forEach((f) => {
      if (f.caught) return;
      f.x += f.vx;
      f.y += Math.sin(f.x * 0.02 + f.hue) * 0.6;
      if (f.x > canvas.width - 40) f.vx = -Math.abs(f.vx);
      if (f.x < 40) f.vx = Math.abs(f.vx);
      const colors = ["#ff8eb4", "#ffe08a", "#9fd0ff", "#d7b0f2", "#ffb07a", "#fff"];
      g.fillStyle = colors[f.hue % colors.length];
      g.beginPath();
      g.ellipse(f.x - 10, f.y, 14, 8, -0.4, 0, 7);
      g.ellipse(f.x + 10, f.y, 14, 8, 0.4, 0, 7);
      g.fill();
      g.fillStyle = "#5a4030";
      g.beginPath();
      g.arc(f.x, f.y, 4, 0, 7);
      g.fill();
    });
    g.fillStyle = "#fffaf2";
    g.fillRect(24, 18, 220, 48);
    g.fillStyle = "#5a3040";
    g.font = "700 22px Trebuchet MS, sans-serif";
    g.fillText("Jar " + caught + " / 5    0 coins", 36, 50);
  }
  function catchFly(x, y) {
    if (!playing) return { ok: false };
    const canvas = document.getElementById("v57-fly");
    if (!canvas) return { ok: false };
    const rect = canvas.getBoundingClientRect();
    const px = (x - rect.left) * (canvas.width / rect.width);
    const py = (y - rect.top) * (canvas.height / rect.height);
    let hit = false;
    flies.forEach((f) => {
      if (f.caught || hit) return;
      if (Math.hypot(f.x - px, f.y - py) < 36) {
        f.caught = true;
        hit = true;
        caught += 1;
        cue("right");
      }
    });
    if (caught >= 5) {
      note("The butterflies rest in the jar. 0 coins.");
      closePlay();
      return { ok: true, done: true, pay: 0, score: coins() };
    }
    return { ok: true, caught, pay: 0, score: coins() };
  }
  function closePlay() {
    playing = false;
    if (playLoop) cancelAnimationFrame(playLoop);
    playLoop = 0;
    const el = document.getElementById("v57-play");
    if (el) el.classList.remove("show");
  }
  function herdStep() {
    const herd = world && world.userData.herd;
    const bunnies = world && world.userData.bunnies;
    if (!herd || !bunnies || interior) return;
    const dummy = new THREE.Object3D();
    bunnies.forEach((p, i) => {
      const dx = POND.x - p[0];
      const dz = POND.z - p[1];
      const d = Math.hypot(dx, dz) || 1;
      if (d > 1.6) {
        p[0] += (dx / d) * 0.02;
        p[1] += (dz / d) * 0.02;
      } else {
        p[0] = 2 + (i % 3);
        p[1] = 2 + i * 0.4;
      }
      dummy.position.set(p[0], 0, p[1]);
      dummy.rotation.y = Math.atan2(dx, dz);
      dummy.updateMatrix();
      herd.setMatrixAt(i, dummy.matrix);
    });
    herd.instanceMatrix.needsUpdate = true;
    const dog = biscuit();
    if (dog && bunnies[0]) dog.position.set(bunnies[0][0] + 1.1, 0, bunnies[0][1] + 0.8);
  }
  function fadeTrees() {
    const mesh = world && world.userData.treeMesh;
    const trees = world && world.userData.trees;
    if (!mesh || !trees || !PE.camera || !PE.princess || interior) return;
    const cam = PE.camera.position;
    const p = PE.princess.position;
    const dummy = new THREE.Object3D();
    trees.forEach((tree, i) => {
      const ax = cam.x, az = cam.z, bx = p.x, bz = p.z;
      const abx = bx - ax, abz = bz - az;
      const ab2 = abx * abx + abz * abz || 1;
      let t = ((tree[0] - ax) * abx + (tree[1] - az) * abz) / ab2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + abx * t, cz = az + abz * t;
      const along = Math.hypot(tree[0] - cx, tree[1] - cz);
      const nearCam = Math.hypot(tree[0] - ax, tree[1] - az);
      const hide = (along < 1.8 && t < 0.96) || nearCam < 2.2;
      const trunks = world.userData.trunks;
      dummy.position.set(tree[0], hide ? -40 : 1.85 * tree[2], tree[1]);
      dummy.scale.set(tree[2], tree[2] * 0.85, tree[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (trunks) {
        dummy.position.set(tree[0], hide ? -40 : 0.75, tree[1]);
        dummy.scale.set(tree[2], tree[2], tree[2]);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (world.userData.trunks) world.userData.trunks.instanceMatrix.needsUpdate = true;
  }
  function frameCam() {
    if (!PE.camera || !PE.princess) return;
    const sky = world && world.userData.sky;
    if (sky) sky.position.copy(PE.camera.position);
    if (camLock === "aerial" || camLock === "map") {
      PE.camera.position.set(0, 42, 26);
      PE.camera.lookAt(0, 0, 0);
      return;
    }
    if (camLock === "gate") {
      const lawn = PE.scene.getObjectByName("v54-world");
      if (lawn) lawn.visible = true;
      if (PE.scene.background && PE.scene.background.set) PE.scene.background.set("#8fd4f8");
      if (PE.renderer && PE.renderer.setClearColor) PE.renderer.setClearColor("#8fd4f8");
      const y = groundAt(GATE.x, GATE.z);
      PE.camera.position.set(GATE.x - 8, y + 2.4, GATE.z + 6);
      PE.camera.lookAt(GATE.x, y + 1.7, GATE.z);
      return;
    }
    if (camLock === "bed") {
      PE.camera.position.set(BED.x + 2.2, 2.6, BED.z + 7.2);
      PE.camera.lookAt(BED.x, 0.5, BED.z);
      return;
    }
    if (camLock === "orchard") {
      PE.camera.position.set(14, 3.4, 7);
      PE.camera.lookAt(23, 1.3, 15);
      return;
    }
    if (interior || camLock === "class") {
      PE.camera.position.set(ROOM.x + 0.4, 2.15, ROOM.z + 6.4);
      PE.camera.lookAt(ROOM.x, 1.35, ROOM.z - 0.8);
      return;
    }
    const p = PE.princess.position;
    const yaw = PE.princess.rotation.y || 0;
    PE.camera.position.set(p.x - Math.sin(yaw) * 6.2, p.y + 2.6, p.z - Math.cos(yaw) * 6.2);
    PE.camera.lookAt(p.x, p.y + 1.15, p.z);
  }
  function hookRender() {
    const renderer = PE.renderer;
    if (!renderer || renderer._v57) return;
    const prev = renderer.render.bind(renderer);
    const raw = renderer._v54raw || prev;
    renderer.render = function (scene, camera) {
      if (camLock === "gate" && mode === "home") {
        frameCam();
        return raw(scene, camera);
      }
      if (mode === "blossomvale") {
        frameCam();
        if (renderer.shadowMap && renderer._v57shadow == null) {
          renderer._v57shadow = renderer.shadowMap.enabled;
          renderer.shadowMap.enabled = false;
        }
        if (playing || (document.getElementById("v57-lesson") && document.getElementById("v57-lesson").classList.contains("show"))) return;
        return raw(scene, camera);
      }
      if (renderer._v57shadow != null && renderer.shadowMap) {
        renderer.shadowMap.enabled = renderer._v57shadow;
        renderer._v57shadow = null;
      }
      return prev(scene, camera);
    };
    renderer._v57 = 1;
  }
  function pushOut(p) {
    const cols = world && world.userData.cols;
    if (!cols || interior) return;
    cols.forEach((c) => {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const need = c.r + 0.45;
      if (d < need && d > 0.001) {
        p.x = c.x + (dx / d) * need;
        p.z = c.z + (dz / d) * need;
      }
    });
  }
  function actionLabel() {
    if (lesson || playing) return "";
    if (mode === "home" && nearHomeGate()) return gateOpen() ? "Press E to enter Blossomvale" : "Press E to unlock";
    if (mode !== "blossomvale") return "";
    if (interior) return talk ? "Press E to start the lesson" : "Press E to talk";
    if (nearHouse()) return "Press E to go inside";
    if (nearReturn()) return "Press E to go home";
    if (nearWing()) return "Press E for the butterfly gate";
    const proof = nearProof();
    if (proof) return "Press E to prove it. 0 coins.";
    return "";
  }
  function poll() {
    if (PE.camera) PE.camera.userData.v51hold = mode === "blossomvale";
    const covered = playing || (document.getElementById("v57-lesson") && document.getElementById("v57-lesson").classList.contains("show"));
    if (mode === "blossomvale" && !covered && !busy) {
      releaseCastle();
      herdStep();
      fadeTrees();
      if (PE.princess && !interior) {
        const p = PE.princess.position;
        const r = Math.hypot(p.x, p.z);
        if (r > 44) { p.x *= 44 / r; p.z *= 44 / r; }
        pushOut(p);
        const v = bag();
        if (v) v.pos = { x: p.x, y: p.y, z: p.z };
      }
      const quest = document.getElementById("v57-quest");
      if (quest) {
        const next = QUEST_CHAIN.find((id) => !(bag() && bag().quest && bag().quest[id]));
        quest.style.display = "block";
        quest.textContent = next ? (next === "read" ? "Read with Rosalind" : "Next: " + next) : "Master Gardener";
      }
    }
    const quest = document.getElementById("v57-quest");
    if (quest && mode !== "blossomvale") quest.style.display = "none";
    refreshGateNote();
    const bar = document.getElementById("prompt");
    if (mode === "blossomvale") {
      if (bar) { bar.classList.add("hidden"); bar.style.pointerEvents = "none"; }
    } else if (bar) bar.style.pointerEvents = "";
    const act = document.getElementById("act");
    const hint = document.getElementById("act-hint");
    const label = actionLabel();
    if (act && hint && label && (mode === "blossomvale" || nearHomeGate())) hint.textContent = label;
    const exit = document.getElementById("castle-exit-btn");
    if (exit) {
      if (mode === "blossomvale") {
        exit.classList.add("show");
        exit.dataset.v57on = "1";
      } else if (exit.dataset.v57on === "1") {
        exit.classList.remove("show");
        exit.dataset.v57on = "";
      }
    }
  }
  function homeGateMesh() {
    if (mode !== "home") return;
    let gate = PE.scene.getObjectByName("v57-home-gate");
    if (!gate) {
      gate = blossomArch();
      gate.name = "v57-home-gate";
      const host = PE.scene.getObjectByName("v54-world") || PE.scene;
      host.add(gate);
    }
    gate.position.set(GATE.x, groundAt(GATE.x, GATE.z), GATE.z);
    const face = Math.atan2(-GATE.x, -GATE.z);
    gate.rotation.y = face;
  }
  function css() {
    if (document.getElementById("v57-css")) return;
    const s = document.createElement("style");
    s.id = "v57-css";
    s.textContent = [
      "#v57-map{position:fixed;inset:0;z-index:40;background:rgba(40,28,16,.35);display:none;align-items:center;justify-content:center}",
      "#v57-map.show{display:flex}",
      "#v57-map .sheet{width:min(720px,92vw);height:min(560px,86vh);background:#f6e4c4;border:8px solid #8d5a34;border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;color:#3a2a22;font-family:Trebuchet MS,sans-serif}",
      "#v57-map header{display:flex;justify-content:space-between;align-items:center}",
      "#v57-map nav{display:flex;gap:8px;margin:8px 0}",
      "#v57-map nav button,#v57-map .sky,#v57-lesson button,#v57-play button{border:3px solid #8d5a34;background:#fff8ec;border-radius:12px;padding:8px 12px;font-weight:700;min-height:48px;font-size:18px}",
      "#v57-map .body{flex:1;overflow:auto;background:rgba(255,255,255,.35);border-radius:12px;padding:8px}",
      "#v57-lesson{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,94vw);max-height:calc(100vh - 96px);overflow:auto;background:#fff;border:5px solid #e7a0b8;border-radius:16px;padding:12px 14px 16px;z-index:45;display:none;font:700 18px Trebuchet MS,sans-serif;color:#5a3040;box-sizing:border-box}",
      "#v57-lesson.show{display:block}",
      "#v57-lesson.side{left:16px;right:auto;bottom:16px;transform:none;width:min(440px,42vw);max-height:calc(100vh - 120px)}",
      "#v57-lesson h2{margin:0 0 6px;font-size:26px}",
      "#v57-lesson p{margin:8px 0}",
      "#v57-lesson .pass{max-height:16vh;overflow:auto;background:#fff4f8;border-radius:12px;padding:8px 10px}",
      "#v57-lesson button{display:block;width:100%;margin:6px 0;text-align:left}",
      "#v57-talk{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);max-width:min(480px,92vw);background:#fff;border:4px solid #e7a0b8;border-radius:16px;padding:12px 14px;z-index:44;display:none;font:700 18px Trebuchet MS,sans-serif;color:#5a3040}",
      "#v57-talk.show{display:block}",
      "#v57-quest{position:fixed;left:16px;top:132px;z-index:16;max-width:280px;background:#fffaf2;border:3px solid #e7a0b8;border-radius:12px;padding:8px 12px;font:700 16px Trebuchet MS,sans-serif;color:#5a3040;display:none}",
      "#v57-play{position:fixed;inset:0;z-index:80;display:none;background:#e7f6ff}",
      "#v57-play.show{display:block}",
      "#v57-play canvas{width:100%;height:100%;display:block;touch-action:none}",
      "#v57-play .bar{position:absolute;top:12px;right:12px}"
    ].join("");
    document.head.appendChild(s);
    const map = document.createElement("div");
    map.id = "v57-map";
    map.innerHTML = `<div class="sheet"><header><h2>Kingdom map</h2><button id="v57-map-x" type="button">Close</button></header><nav><button data-tab="home" type="button">Home</button><button data-tab="vale" type="button">Blossomvale</button><button data-tab="kings" type="button">Kingdoms</button></nav><div class="body" id="v57-map-body"></div></div>`;
    document.body.appendChild(map);
    const lessonEl = document.createElement("div");
    lessonEl.id = "v57-lesson";
    document.body.appendChild(lessonEl);
    const play = document.createElement("div");
    play.id = "v57-play";
    play.innerHTML = `<canvas id="v57-fly"></canvas><div class="bar"><button id="v57-play-x" type="button">Close</button></div>`;
    document.body.appendChild(play);
    const quest = document.createElement("div");
    quest.id = "v57-quest";
    document.body.appendChild(quest);
    map.addEventListener("click", (ev) => {
      const tab = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-tab");
      if (tab) paintMap(tab);
      if (ev.target && ev.target.id === "v57-map-x") map.classList.remove("show");
    });
    const fly = document.getElementById("v57-fly");
    if (fly) fly.addEventListener("pointerdown", (ev) => catchFly(ev.clientX, ev.clientY));
    const close = document.getElementById("v57-play-x");
    if (close) close.addEventListener("click", () => closePlay());
    lessonEl.addEventListener("click", (ev) => {
      const q = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-q");
      const p = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-p");
      if (q != null) answerLesson(+q, false);
      if (p != null) answerLesson(+p, true);
      if (ev.target && ev.target.id === "v57-next" && lesson && lesson.phase === "teach") {
        lesson.phase = "practice";
        showLesson();
      }
    });
    const exit = document.getElementById("castle-exit-btn");
    if (exit && !exit._v57) {
      exit.addEventListener("click", (ev) => {
        if (mode !== "blossomvale") return;
        ev.preventDefault();
        ev.stopPropagation();
        leave(true);
      }, true);
      exit._v57 = 1;
    }
    const act = document.getElementById("act");
    if (act) act.addEventListener("click", () => { tryUse(); }, true);
  }
  function paintMap(tab) {
    const body = document.getElementById("v57-map-body");
    if (!body) return;
    document.querySelectorAll("#v57-map nav button").forEach((b) => b.classList.toggle("on", b.getAttribute("data-tab") === tab));
    const stamp = bag() && bag().passport && bag().passport.gardener;
    if (tab === "kings") {
      body.innerHTML = NEIGHBORS.map((name) => {
        const here = name === "Blossomvale" && stamp ? name + " — Master Gardener" : name === "Sunridge" ? name + " — coming next" : name === "Blossomvale" || name === "Frostmere" || name === "Coral Cove" ? name : name + " — coming soon";
        return `<div class="pin">${here}</div>`;
      }).join("");
      return;
    }
    const c = document.createElement("canvas");
    c.width = 640; c.height = 420;
    const g = c.getContext("2d");
    g.fillStyle = "#f3e2c2";
    g.fillRect(0, 0, 640, 420);
    g.strokeStyle = "#8d5a34";
    g.lineWidth = 8;
    g.strokeRect(16, 16, 608, 388);
    if (tab === "home") {
      g.fillStyle = "#8dce72";
      g.beginPath();
      g.arc(320, 230, 150, 0, 7);
      g.fill();
      g.fillStyle = "#f4a0b8";
      g.beginPath();
      g.arc(430, 120, 16, 0, 7);
      g.fill();
      g.fillStyle = "#3a2430";
      g.font = "700 28px Trebuchet MS, sans-serif";
      g.fillText("Blossom Arch", 360, 100);
      g.fillText("Home meadow", 250, 240);
    } else {
      g.fillStyle = "#b7e39a";
      g.fillRect(48, 48, 544, 324);
      g.fillStyle = "#7ec8ea";
      g.beginPath();
      g.ellipse(180, 250, 50, 34, 0, 0, 7);
      g.fill();
      g.fillStyle = "#f4a0b8";
      g.beginPath();
      g.arc(420, 160, 36, 0, 7);
      g.fill();
      g.fillStyle = "#ff8eb4";
      g.beginPath();
      g.arc(300, 200, 22, 0, 7);
      g.fill();
      g.fillStyle = "#3a2430";
      g.font = "700 24px Trebuchet MS, sans-serif";
      g.fillText("Treehouse", 390, 140);
      g.fillText("Pond", 150, 240);
      g.fillText("Flower bed", 250, 180);
      if (stamp) g.fillText("Master Gardener", 60, 90);
    }
    body.innerHTML = "";
    body.appendChild(c);
  }
  function openMap() {
    const map = document.getElementById("v57-map");
    if (!map) return;
    map.classList.add("show");
    paintMap(mode === "blossomvale" ? "vale" : "home");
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
  requestAnimationFrame(function loop() {
    if (mode === "home") homeGateMesh();
    poll();
    requestAnimationFrame(loop);
  });
  const saved = bag();
  if (saved && saved.world === "blossomvale") enter(true);

  PE.v57 = {
    world: () => mode,
    gate: () => ({ x: GATE.x, z: GATE.z, y: groundAt(GATE.x, GATE.z) }),
    price: () => GATE_PRICE,
    unlocked: gateOpen,
    use: tryUse,
    enter: () => enter(false),
    leave: (fountain) => leave(!!fountain),
    bag: () => bag(),
    quest: () => (bag() && bag().quest) || {},
    souvenir: () => !!(bag() && bag().souvenir),
    lesson: () => lesson,
    openLesson,
    openProof,
    openWing,
    answer: (choice) => answerLesson(choice, false),
    key: () => (lesson ? (lesson.phase === "practice" ? lesson.practice.answer : lesson.shown.answer) : null),
    proofs: () => PROOF_SPOTS.map((spot) => ({ id: spot.id, name: spot.name, x: spot.x, z: spot.z })),
    chain: () => QUEST_CHAIN.slice(),
    passage: () => PASSAGE,
    fact: () => "Bees carry pollen so flowers can make seeds. A habitat is a living thing's home. Plants need sun, water, and soil.",
    bloom: () => (bag() && bag().bloom) || 0,
    grow: () => visitBloom(),
    spots: () => [
      { id: "gate", x: 0, z: -30 },
      { id: "bed", x: BED.x, z: BED.z },
      { id: "house", x: HOUSE.x, z: HOUSE.z + 3 },
      { id: "orchard", x: 24, z: 16 },
      { id: "pond", x: POND.x + 2, z: POND.z + 2 },
      { id: "wing", x: 10, z: 12 },
      { id: "burrow", x: -16, z: 12 }
    ],
    neighbors: () => NEIGHBORS.slice(),
    map: openMap,
    look: (name) => {
      camLock = name;
      if (name === "class") setInterior(true);
      else if (name === "ground" || name === "aerial" || name === "map" || name === "gate" || name === "bed" || name === "orchard") setInterior(false);
      frameCam();
      if (PE.renderer && PE.renderer._v54raw) PE.renderer._v54raw(PE.scene, PE.camera);
    },
    release: () => { camLock = null; },
    cabin: (on) => setInterior(!!on),
    inside: () => interior,
    play: () => playing,
    closePlay,
    catch: catchFly,
    wingPay: () => WING_PAY.slice(),
    paused: () => {
      const lessonEl = document.getElementById("v57-lesson");
      const playEl = document.getElementById("v57-play");
      return !!((lessonEl && lessonEl.classList.contains("show")) || (playEl && playEl.classList.contains("show")));
    }
  };
})();
