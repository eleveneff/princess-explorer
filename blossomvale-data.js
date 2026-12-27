/* Princess Explorer — Blossomvale static kingdom data.
   Pure-move extraction from v57.js (JOH-48). Zero behavioral, visual, or PRNG changes. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE) return;
  const GATE = { x: 30, z: -20 };
  const HOUSE = { x: 14, z: -6 };
  const POND = { x: -8, z: -4 };
  const BED = { x: 2, z: 7 };
  const FLY = { x: 10, z: 12 };
  const ROOM = { x: 220, z: 0 };
  const PASSAGE = "Rosalind keeps the meadow at Blossomvale. Bees visit the rainbow flowers and carry pollen from one bloom to the next. That pollen helps the flowers make seeds. A seed rests in the soil, then grows into a new plant. A plant needs sun, water, and soil. The pond is a habitat for ducks and frogs. Frogs eat insects, and those insects eat leaves.";
  const READING = [
    {
      prompt: "What is the main idea?",
      choices: ["Living things in the meadow depend on one another", "Bees only visit the rainbow flowers in the spring", "The meadow is a dry garden without any wild ponds", "Frogs and ducks live there without needing plants"],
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
      choices: ["The bees carry pollen that helps the flowers make seeds", "The bees visit flowers only to rest in the shade", "Every flower needs an animal to dig around its roots", "Bees carry pollen, so the flowers no longer need water"],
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
      choices: ["10 plums", "8 plums", "12 plums", "24 plums"],
      answer: 0,
      teach: "Add the fruit on both trees. 6 plus 4 is 10. 8 is 4 plus 4, and 24 is 6 times 4."
    },
    {
      prompt: "You pick 3 plums from a branch that had 8. How many are left?",
      choices: ["5 plums", "8 plums", "11 plums", "24 plums"],
      answer: 0,
      teach: "Subtract the ones you picked. 8 minus 3 is 5. 11 would be adding them."
    },
    {
      prompt: "Four baskets each hold 2 plums. How many plums is that?",
      choices: ["8 plums", "6 plums", "10 plums", "12 plums"],
      answer: 0,
      teach: "Four groups of 2. 2 plus 2 plus 2 plus 2 is 8."
    }
  ];
  const ORCHARD_PRACTICE = {
    prompt: "A low branch has 5 plums and you pick 1. How many stay on the branch?",
    choices: ["4 plums", "5 plums", "6 plums", "8 plums"],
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
  PE.blossomvaleData = {
    GATE,
    HOUSE,
    POND,
    BED,
    FLY,
    ROOM,
    PASSAGE,
    READING,
    READING_PRACTICE,
    BEES,
    BEES_PRACTICE,
    CYCLE,
    CYCLE_PRACTICE,
    ORCHARD,
    ORCHARD_PRACTICE,
    CHAIN,
    CHAIN_PRACTICE,
    BURROW,
    BURROW_PRACTICE,
    WING,
    WING_PRACTICE,
    PROOF_PACKS,
    PROOF_SPOTS,
    QUEST_CHAIN,
    NEIGHBORS,
    WING_PAY,
    GATE_PRICE
  };
})();
