/* Princess Explorer — Coral Cove static kingdom data.
   Pure-move extraction from v56.js (JOH-47); zero behavior or visual changes. */
(function () {
  const PE = window.PrincessExplorer;
  if (!PE) return;
  const GATE_PRICE = 40;
  const HOUSE = { x: 0, z: 26 };
  const POOLS = { x: 12, z: 10 };
  const SHELLS = { x: -10, z: 4 };
  const LOOK = { x: 6.2, z: 31.2 };
  const SHRINE = { x: 8, z: 2 };
  const ROOM = { x: 220, z: 0 };
  const READING = [
    {
      prompt: "What is the main idea?",
      choices: ["A small cove meets the wide ocean beyond it", "The ocean stops right before the small shore", "The wide cove surrounds a tiny inland island", "The coastal map shows only hills and trails"],
      answer: 0,
      teach: "A cove is a small bend of the shore. The ocean is the great water beyond it. Amara touches the cove first, then the ocean."
    },
    {
      prompt: "In the sentence “She slid her finger out to the ocean,” what does out mean?",
      choices: ["Toward the wider water", "Back into the castle", "Across the sandy shore", "Up the lighthouse stair"],
      answer: 0,
      teach: "Out means away from the small cove and toward the wider water."
    },
    {
      prompt: "Why does she touch the cove before the ocean?",
      choices: ["She starts at the cove and moves to the ocean", "The ocean sits closer to the castle than the cove", "The map only shows the cove without any ocean", "She traces the ocean first before reaching land"],
      answer: 0,
      teach: "The last sentences say she puts her finger on the cove first, then slides it out to the ocean."
    }
  ];
  const READING_PRACTICE = {
    prompt: "Which one is a cove?",
    choices: ["A small bend of the shore", "A wide stretch of open sea", "A high ridge along the bay", "A deep dock near the sand"],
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
  PE.coveData = {
    GATE_PRICE,
    HOUSE,
    POOLS,
    SHELLS,
    LOOK,
    SHRINE,
    ROOM,
    READING,
    READING_PRACTICE,
    SCALE,
    SCALE_PRACTICE,
    TIDE,
    TIDE_PRACTICE,
    SHELL_SET,
    SHELL_PRACTICE,
    DEPTH_SET,
    DEPTH_PRACTICE,
    LESSONS,
    STEPS
  };
})();
