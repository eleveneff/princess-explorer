/* Princess Explorer — Frostmere static kingdom data.
   Pure-move extraction from v55.js (JOH-46); zero behavior or visual changes. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE) return;
  const GATE = { x: -46, z: -52 };
  const AREAS = [
    ["Aurora Gate", 0, -46],
    ["White Channel", 0, -36],
    ["Glint Basin", 0, 0],
    ["Weather Watch", 18, -8],
    ["Mirror Rink", -16, 8],
    ["Fox Run", 8, 22],
    ["Penguin Shore", -8, -28],
    ["Polar Hollow", -24, 16],
    ["Fox Copse", 28, 14],
    ["Aurora Ridge", 0, 40]
  ];
  const NEIGHBORS = ["Frostmere", "Coral Cove", "Sunmead", "Starhollow", "Bramblewood", "Glassharbor", "Moonorchard"];
  const PASSAGE = "Aurora Snow reads the sky at Weather Watch. She looks at the thermometer first. A thick gray cloud can hide the sun and bring snow. Snow is water that froze in the cloud. When the sun warms the snow, it melts, and the water runs downhill to the river.";
  const READING = [
    {
      prompt: "What is the main idea?",
      choices: ["Aurora reads the sky, the thermometer, and how snow melts into the river", "Aurora checks the thermometer before walking down to the river dock", "The passage describes every shop, sled, and hill inside Frostmere", "A thick cloud can hide the sun, so the whole sky is only about clouds"],
      answer: 0,
      teach: "The passage is about reading the sky. Aurora checks the thermometer, watches a thick cloud, and sees snow melt into the river. One of those facts alone is not the main idea."
    },
    {
      prompt: "In the sentence “When the sun warms the snow, it melts,” what does melts mean?",
      choices: ["The snow turns into water", "The snow turns into clouds", "The snow blows across ice", "The snow turns into frost"],
      answer: 0,
      teach: "Melts means the frozen snow becomes liquid water. The sun warming the snow is what happens first, not the meaning of melts."
    },
    {
      prompt: "Why does Aurora look at the thermometer before she talks about the cloud?",
      choices: ["The passage says she looks at the thermometer first", "A thermometer measures how thick a cloud is", "She likes to study the weather every day", "She looks at the thermometer because the cloud is already gray"],
      answer: 0,
      teach: "The second sentence says she looks at the thermometer first. The thermometer does not measure the cloud."
    }
  ];
  const READING_PRACTICE = {
    prompt: "Which tool tells Aurora how cold it is?",
    choices: ["The thermometer", "The weather vane", "The snow ruler", "The barometer"],
    answer: 0,
    teach: "A thermometer shows how warm or cold the air is. Looking at it first is a detail, not the tool."
  };
  const THERMO = [
    {
      prompt: "The red column reaches the 32 mark. The marks count by 2s in degrees F. What is the temperature?",
      choices: ["32°F", "30°F", "34°F", "28°F"],
      answer: 0,
      teach: "Read the mark the red column has reached. The marks go 30, then 32. The column is on 32, so it is 32°F."
    },
    {
      prompt: "This morning the column was at 36°F. Now it is at 32°F. How did the temperature change?",
      choices: ["It got 4 degrees colder", "It got 4 degrees warmer", "It got 2 degrees colder", "It got 6 degrees warmer"],
      answer: 0,
      teach: "36 minus 32 is 4, and the column moved down, so it got 4 degrees colder. 4 degrees warmer uses the right amount in the wrong direction."
    },
    {
      prompt: "Which temperature is colder?",
      choices: ["28°F", "36°F", "32°F", "40°F"],
      answer: 0,
      teach: "On this thermometer a smaller number is colder. 28°F is colder than 36°F."
    }
  ];
  const THERMO_PRACTICE = {
    prompt: "The red column moves from 34°F down to 30°F. What happened?",
    choices: ["It got 4 degrees colder", "It got 4 degrees warmer", "It got 2 degrees warmer", "It stayed the same temp"],
    answer: 0,
    teach: "34 minus 30 is 4, and the column moved down. The air got 4 degrees colder."
  };
  const CLOUDS = [
    {
      prompt: "A cloud turns gray. What made it look gray?",
      choices: ["It got thick and blocked the sunlight", "It floated higher and froze the air", "It split into tiny glowing ribbons", "It soaked up blue sky from the sea"],
      answer: 0,
      teach: "A thick cloud blocks sunlight, so the cloud looks gray. Being in the sky is true of every cloud, and a gray cloud does not always mean snow yet."
    },
    {
      prompt: "Snow is falling from the gray cloud. What kind of precipitation is snow?",
      choices: ["Frozen water", "Liquid drops", "Warm sea mist", "Dry dust bits"],
      answer: 0,
      teach: "Precipitation is water falling from a cloud. Snow is that water after it freezes. Rain is the liquid kind."
    },
    {
      prompt: "Fluffy white clouds sit in a bright blue sky. What weather do they usually mean?",
      choices: ["Fair weather", "Heavy hail", "Strong gale", "Thick sleet"],
      answer: 0,
      teach: "Fluffy white clouds in a bright sky usually mean fair weather. A thick gray cloud is the one that can bring snow or rain."
    }
  ];
  const CLOUDS_PRACTICE = {
    prompt: "Which cloud is most likely to bring snow?",
    choices: ["A thick gray cloud", "A fluffy white puff", "A thin sunlit wisp", "A clear blue patch"],
    answer: 0,
    teach: "A thick gray cloud blocks the sun and can bring snow or rain. A bright fluffy cloud usually means fair weather."
  };
  const CYCLE = [
    {
      prompt: "Snow on the hill melts and the ground cannot hold all the water. Where does the extra water go?",
      choices: ["It runs downhill and feeds the river", "It climbs uphill and forms a glacier", "It freezes inside the sunny sky dome", "It sinks away and turns into dry sand"],
      answer: 0,
      teach: "Melted snow that the ground cannot hold runs downhill. That water feeds rivers."
    },
    {
      prompt: "The sun warms the river and water rises into the air. What can that water become?",
      choices: ["A cloud", "A stone", "A drift", "A frost"],
      answer: 0,
      teach: "Water rises into the air, cools, and can form a cloud. That is part of the water cycle."
    },
    {
      prompt: "Ice is frozen water. What is ice after it melts?",
      choices: ["Liquid water", "Frozen water", "Solid icicle", "Hard snowcap"],
      answer: 0,
      teach: "Ice and snow are frozen water. When they melt, they become liquid water."
    }
  ];
  const CYCLE_PRACTICE = {
    prompt: "A puddle of melted snow runs down the path to the river. What is that moving water?",
    choices: ["Runoff", "Icicle", "Tundra", "Glaze"],
    answer: 0,
    teach: "Water that runs downhill after snow melts is runoff. It can feed the river."
  };
  const CHART = [
    {
      prompt: "The chart shows Monday 2, Tuesday 5, and Wednesday 3. Which day had the most snowflakes?",
      choices: ["Tuesday", "Monday", "Wednesday", "Thursday"],
      answer: 0,
      teach: "Find the tallest bar. Tuesday has 5, which is more than 2 or 3. Wednesday is higher than Monday, but it is not the highest."
    },
    {
      prompt: "Tuesday has 5 snowflakes and Monday has 2. How many more does Tuesday have?",
      choices: ["3 more", "5 more", "2 more", "7 more"],
      answer: 0,
      teach: "Compare the two bars. 5 minus 2 is 3, so Tuesday has 3 more. 5 is Tuesday's total, not the difference."
    },
    {
      prompt: "Monday has 2 snowflakes and Wednesday has 3. How many is that together?",
      choices: ["5 snowflakes", "3 snowflakes", "6 snowflakes", "4 snowflakes"],
      answer: 0,
      teach: "Add the two bars. 2 plus 3 is 5 snowflakes."
    }
  ];
  const CHART_PRACTICE = {
    prompt: "A tally shows 4 snowy mornings and 1 rainy morning. How many mornings is that?",
    choices: ["5 mornings", "4 mornings", "3 mornings", "6 mornings"],
    answer: 0,
    teach: "Add every tally mark. 4 plus 1 is 5 mornings."
  };
  const DEPTH = [
    {
      prompt: "The pole is marked in inches. The snow in the drift reaches the 6. How deep is the snow?",
      choices: ["6 inches", "4 inches", "5 inches", "8 inches"],
      answer: 0,
      teach: "Read the mark level with the top of the snow. The snow reaches 6, so it is 6 inches deep."
    },
    {
      prompt: "Yesterday the snow was 4 inches deep. Today it reaches 6 inches. How much new snow fell?",
      choices: ["2 inches", "6 inches", "4 inches", "3 inches"],
      answer: 0,
      teach: "Find the change. 6 minus 4 is 2, so 2 inches of new snow fell. 6 is today's depth, not the new snow."
    },
    {
      prompt: "One spot is 3 inches deep and another is 5 inches deep. How many inches is that altogether?",
      choices: ["8 inches", "5 inches", "6 inches", "9 inches"],
      answer: 0,
      teach: "Add the two measurements. 3 plus 5 is 8 inches."
    }
  ];
  const DEPTH_PRACTICE = {
    prompt: "The snow reaches the 5 on the pole. How deep is it?",
    choices: ["5 inches", "4 inches", "6 inches", "3 inches"],
    answer: 0,
    teach: "The number level with the snow is the depth. 5 means 5 inches."
  };
  const PROOF_PACKS = {
    thermo: { title: "Read the thermometer", bank: THERMO, practice: THERMO_PRACTICE },
    clouds: { title: "Name the clouds", bank: CLOUDS, practice: CLOUDS_PRACTICE },
    cycle: { title: "Follow the melt", bank: CYCLE, practice: CYCLE_PRACTICE },
    chart: { title: "Read the snow chart", bank: CHART, practice: CHART_PRACTICE },
    depth: { title: "Measure the snow", bank: DEPTH, practice: DEPTH_PRACTICE }
  };
  const PROOF_SPOTS = [
    { id: "thermo", name: "Read the thermometer", x: 13.2, z: -13.2 },
    { id: "clouds", name: "Name the clouds", x: 5.5, z: 33.5 },
    { id: "cycle", name: "Follow the melt", x: 7.2, z: -24.5 },
    { id: "chart", name: "Read the snow chart", x: -12, z: 12 },
    { id: "depth", name: "Measure the snow", x: -8, z: 18 }
  ];
  const CHAIN = ["read", "thermo", "clouds", "cycle", "chart", "depth"];
  const QUEST = [
    { id: "channel", name: "White Channel", x: 0, z: -36, prompt: "Press E to touch the ice", line: "The ice is smooth and bright." },
    { id: "penguins", name: "Penguin Shore", x: -8, z: -28, prompt: "Press E to spot a penguin", line: "You spotted a penguin on the ice." },
    { id: "tracks", name: "Fox Run", x: 8, z: 22, prompt: "Press E to follow the tracks", line: "The fox tracks lead on through the snow." },
    { id: "stones", name: "Glint Basin", x: 0, z: 0, prompt: "Press E to cross the stones", line: "You stepped across the stones." },
    { id: "rink", name: "Mirror Rink", x: -16, z: 8, prompt: "Press E to glide once", line: "One smooth glide on the rink." },
    { id: "hollow", name: "Polar Hollow", x: -24, z: 16, prompt: "Press E to find the snow star", line: "A snow star sits in the hollow." },
    { id: "ridge", name: "Aurora Ridge", x: 0, z: 40, prompt: "Press E to look out", line: "From the ridge you can see the whole kingdom." }
  ];

  const GATE_PRICE = 40;
  PE.frostmereData = {
    GATE,
    AREAS,
    NEIGHBORS,
    PASSAGE,
    READING,
    READING_PRACTICE,
    THERMO,
    THERMO_PRACTICE,
    CLOUDS,
    CLOUDS_PRACTICE,
    CYCLE,
    CYCLE_PRACTICE,
    CHART,
    CHART_PRACTICE,
    DEPTH,
    DEPTH_PRACTICE,
    PROOF_PACKS,
    PROOF_SPOTS,
    CHAIN,
    QUEST,
    GATE_PRICE
  };
})();
