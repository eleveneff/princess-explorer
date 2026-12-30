/* Sunridge Colonial Kingdom — Round 2 for Princess Explorer.
 * Dramatic Williamsburg-style Colonial Virginia overhaul + all Round 1 fixes:
 * F1 deferred reload restore, F2 merged/instanced draw budget (<< 250 draws),
 * F3 reliable stop opening + Liberty Feather Quill celebration/passport badge,
 * F4 home Garden prompt & v35-arenas fully hidden inside Sunridge,
 * F5 recognizable landmarks & tea ship visible from wharf rings,
 * F6 visible Exit Sunridge button, F7 Martha close-up camera & welcome talk,
 * F8 colonial-dressed townsfolk, upgraded Upper Primary 3 distractors & signposts.
 */
(function () {
  "use strict";

  var PE = window.PrincessExplorer;
  if (!PE || !PE.scene || !PE.camera || !PE.princess) return;

  var Wallet = window.PEWallet;
  var ZoneKit = window.PEZoneKit;
  var LessonEngine = window.PELessonEngine;
  var Chars = window.PEColonialChars;
  var Props = window.PEColonialProps;
  var Video = window.PEMonumentVideo;
  if (!Wallet || !ZoneKit || !LessonEngine || !Chars || !Props) return;

  var THREE = (PE.gfx43 && PE.gfx43.THREE) || window.THREE;
  if (!THREE) return;

  var GATE = { x: 34, z: 18 };
  var GATE_R = 4.8;
  var CARE_STABLE_R = 3.4;
  var GATE_PRICE = 40;
  var READING_PAY = [8, 4, 4];

  var STOPS = [
    {
      id: "colonies",
      icon: "🇺🇸",
      title: "The Thirteen Colonies & the Flag",
      x: 0,
      z: -0.6,
      guideNote: "Guide: Princess Martha Washington. In real history, Martha Washington was not a princess. She was George Washington's wife and helped the soldiers at Valley Forge during the winter of 1777–78.",
      passage: "Thirteen colonies stretched along the Atlantic coast of North America. Colonists built towns, farms, shops, and busy harbors beside the ocean. Each colony had its own local leaders and its own customs. At first, Britain ruled all thirteen colonies from far across the sea. Over time, colonists grew frustrated by taxes passed without their consent. They began meeting together to share ideas and protect their rights. One famous legend says Betsy Ross sewed the very first American flag. Historians treat that story as a legend rather than a proven fact. The real historical milestone happened on June 14, 1777. On that date, Congress passed the Flag Resolution adopting the stars and stripes. Sunridge honors the teamwork that helped thirteen separate colonies act as one nation.",
      fact: "Betsy Ross sewing the first flag is a legend. The verified fact is Congress passed the Flag Resolution on June 14, 1777.",
      questions: [
        {
          prompt: "Why do historians describe the Betsy Ross story as a legend?",
          choices: [
            "There is no reliable proof, unlike the June 14, 1777 Flag Resolution.",
            "It happened in 1789 after the Constitution was already ratified.",
            "Betsy Ross lived in Virginia rather than Philadelphia at that time."
          ],
          answer: 0,
          teach: "The verified fact is the Flag Resolution passed by Congress on June 14, 1777."
        },
        {
          prompt: "What does the word 'consent' most likely mean in this passage?",
          choices: [
            "Permission or agreement",
            "Written notice from abroad",
            "A local meeting hall"
          ],
          answer: 0,
          teach: "Colonists objected to paying taxes without their agreement or representation."
        },
        {
          prompt: "Why did the thirteen colonies start meeting together?",
          choices: [
            "To share ideas and protect their rights together",
            "To replace their local leaders with British governors",
            "To divide the Atlantic coast into smaller colonies"
          ],
          answer: 0,
          teach: "Cooperation helped thirteen separate colonies speak with one voice."
        }
      ]
    },
    {
      id: "daily",
      icon: "🕯️",
      title: "Daily Life in Colonial Town",
      x: -10.5,
      z: 6.2,
      passage: "Life in a colonial town required patience, skill, and steady teamwork from every family member. Families rose at sunrise to tend gardens, feed livestock, and carry fresh water from the well. Without electricity, households used beeswax or tallow candles after dusk. Many families spun wool and linen into homespun cloth on wooden wheels. Children learned reading, writing, and arithmetic from hornbooks or small village schools. Blacksmiths shaped iron tools and horseshoes over glowing coals. Bakers, coopers, and printers kept the busy marketplace running smoothly each week. Even young apprentices worked carefully beside masters to learn a dependable trade. Neighbors traded goods instead of always using metal coins. Every chore helped keep the community warm, fed, and prepared for changing seasons.",
      fact: "Colonial families often made homespun cloth, dipped candles, and traded goods within their towns.",
      questions: [
        {
          prompt: "Why did colonial households rely on candles after dusk?",
          choices: [
            "They did not have electricity for lamps.",
            "Glass windows were only allowed in shops.",
            "Town wells closed every evening at sunset."
          ],
          answer: 0,
          teach: "Without electric lights, families used beeswax or tallow candles in the evening."
        },
        {
          prompt: "What can you infer about a colonial apprentice?",
          choices: [
            "They learned a trade by practicing beside an experienced master.",
            "They sold printed newspapers in neighboring towns and colonies.",
            "They worked in shops only once their parents owned a local mill."
          ],
          answer: 0,
          teach: "Apprentices watched and assisted masters so they could master a useful craft."
        },
        {
          prompt: "What does 'dependable' mean in the sentence about learning a dependable trade?",
          choices: [
            "Reliable and steady",
            "Quick and temporary",
            "Imported and costly"
          ],
          answer: 0,
          teach: "A dependable trade provided reliable work and income in a colonial town."
        }
      ]
    },
    {
      id: "revere",
      icon: "🏮",
      title: "Old North Church & Paul Revere",
      x: -17.2,
      z: -9.8,
      passage: "On the cool night of April 18, 1775, tension filled the quiet streets of Boston. Watchers looked toward the tall steeple of Old North Church for an urgent signal. Two bright lanterns were hung high in the steeple to warn that British troops were crossing by water. Paul Revere did not shout the famous modern line from later poems. Instead, he warned that 'the Regulars are coming out.' William Dawes rode on a separate route to carry the same warning. When British patrols captured Revere along the road, the alarm did not end. A young doctor named Samuel Prescott escaped the patrol and finished the ride to Concord. Careful planning and shared courage kept the entire countryside prepared.",
      fact: "Two lanterns hung in Old North Church. Revere warned 'the Regulars are coming out.' Dawes rode too, and Samuel Prescott finished the ride after Revere was captured.",
      questions: [
        {
          prompt: "What warning did Paul Revere actually say?",
          choices: [
            "'The Regulars are coming out.'",
            "'The British are coming by land!'",
            "'Meet the delegates in Concord!'"
          ],
          answer: 0,
          teach: "Revere called British soldiers 'the Regulars' rather than shouting the later poem's slogan."
        },
        {
          prompt: "Who finished the ride to Concord after Paul Revere was captured?",
          choices: [
            "Samuel Prescott",
            "William Dawes",
            "Baron von Steuben"
          ],
          answer: 0,
          teach: "William Dawes rode too, and Samuel Prescott completed the warning ride to Concord."
        },
        {
          prompt: "Why were two lanterns placed in the Old North Church steeple?",
          choices: [
            "To signal that British troops were moving across the water",
            "To signal that British troops were marching only by land",
            "To alert ships that the harbor was closed"
          ],
          answer: 0,
          teach: "Two lanterns served as a quick visual signal meaning the route crossed the water."
        }
      ]
    },
    {
      id: "bell",
      icon: "🔔",
      title: "The Liberty Bell",
      x: 11.5,
      z: -11.4,
      passage: "In the heart of Sunridge stands a bronze bell modeled after the famous Liberty Bell. The real bell was ordered for Pennsylvania's State House in Philadelphia. Its rim carries an inscription about proclaiming liberty throughout the land. Long before it became a national symbol, the bell summoned lawmakers to meetings and called citizens to hear announcements. A popular legend claims the bell rang joyfully on July 4, 1776. Historians explain that the July 4 ringing is a legend, not a proven fact. Over many years, a large crack formed along the side of the bell. Repair workers tried to stop the crack from spreading, but it eventually silenced the chime. Today, the quiet bell reminds visitors that freedom requires steady care.",
      fact: "The Liberty Bell ringing on July 4, 1776 is a legend. Its real early job was calling lawmakers and citizens together.",
      questions: [
        {
          prompt: "Which statement about the Liberty Bell is a legend rather than a proven fact?",
          choices: [
            "That it rang on July 4, 1776 to announce independence",
            "That it was ordered for Pennsylvania's State House",
            "That it was used to summon lawmakers to meetings"
          ],
          answer: 0,
          teach: "Historians note that the famous July 4 ringing story is a legend."
        },
        {
          prompt: "What does the word 'summoned' mean in this passage?",
          choices: [
            "Called people to come together",
            "Warned ships away from shore",
            "Recorded names on parchment"
          ],
          answer: 0,
          teach: "The bell rang to call lawmakers and citizens to assemble."
        },
        {
          prompt: "Why did the Liberty Bell eventually stop ringing?",
          choices: [
            "A crack along the bell spread too far to repair safely.",
            "It was moved inside a brick church steeple.",
            "Lawmakers began using lanterns instead of bells."
          ],
          answer: 0,
          teach: "The wide crack silenced the chime, yet the bell stayed a powerful symbol."
        }
      ]
    },
    {
      id: "hall",
      icon: "🏛️",
      title: "Independence Hall",
      x: 0,
      z: -13.2,
      passage: "Sunlight shines warmly across the red brick walls of Independence Hall. Inside the real hall in Philadelphia, delegates from the thirteen colonies debated difficult choices. They wanted to explain clearly why the colonies should become an independent nation. Thomas Jefferson drafted the Declaration of Independence with ideas about natural rights and fair government. On July 4, 1776, Congress formally adopted the Declaration. However, most delegates did not sign the parchment copy on that July day. The majority of delegates gathered later and signed it on August 2, 1776. That careful step shows how seriously they weighed their promise. Every signature meant taking responsibility for the future of a young country.",
      fact: "The Declaration of Independence was adopted on July 4, 1776. Most delegates signed the parchment copy on August 2, 1776.",
      questions: [
        {
          prompt: "When did most delegates actually sign the Declaration of Independence?",
          choices: [
            "August 2, 1776",
            "July 4, 1776",
            "June 14, 1777"
          ],
          answer: 0,
          teach: "Congress adopted the Declaration on July 4, and most delegates signed on August 2, 1776."
        },
        {
          prompt: "What is the difference between 'adopted' and 'signed' in this passage?",
          choices: [
            "Adopted means approved the text; signed means adding names later.",
            "Adopted means drafted in private; signed means read aloud to Britain.",
            "Adopted happened in early August; signed happened earlier in June."
          ],
          answer: 0,
          teach: "Approval happened on July 4, while most signatures were added on August 2."
        },
        {
          prompt: "Why did delegates debate carefully before signing?",
          choices: [
            "They knew their choice carried serious weight for the nation.",
            "They were waiting for the Congress Flag Resolution of 1777.",
            "They needed written permission from the Boston harbor master."
          ],
          answer: 0,
          teach: "Delegates weighed the risks and future of the new nation with great care."
        }
      ]
    },
    {
      id: "washington",
      icon: "⭐",
      title: "George Washington",
      x: 9.8,
      z: 3.4,
      videoId: "washington",
      passage: "George Washington stepped forward as commander of the Continental Army during a challenging time. Soldiers came from many different colonies with different habits and little training. Washington encouraged discipline, fairness, and steady patience even when supplies ran low. Instead of giving up after setbacks, he listened carefully to trusted advisors and kept his army united. After the war ended, citizens admired him because he returned power peacefully instead of ruling like a king. Later, the nation elected George Washington as the first President of the United States. Today, the tall white Washington Monument in Washington, D.C. honors his leadership. You can watch an optional short video about the monument below for zero coins.",
      fact: "George Washington led the Continental Army and became the first U.S. President. His wife, Martha Washington, was not a princess and supported the camp at Valley Forge.",
      questions: [
        {
          prompt: "Why did citizens deeply admire George Washington after the war?",
          choices: [
            "He gave up power peacefully instead of ruling like a king.",
            "He drafted the Declaration of Independence back in 1776.",
            "He organized the Boston Tea Party protest late in 1773."
          ],
          answer: 0,
          teach: "Giving up military power peacefully set a strong example for the new republic."
        },
        {
          prompt: "What does the word 'discipline' mean in this passage?",
          choices: [
            "Self-control and steady order",
            "Agreement with every new law",
            "Courage during a long sea voyage"
          ],
          answer: 0,
          teach: "Discipline helped soldiers from different colonies work together as one army."
        },
        {
          prompt: "What can you infer about leadership from Washington's story?",
          choices: [
            "Good leaders listen to advisors and stay patient in tough times.",
            "Good leaders keep full military power after a long war ends.",
            "Good leaders rely strictly on soldiers from their home colony."
          ],
          answer: 0,
          teach: "Steady patience and teamwork helped keep the Continental Army together."
        }
      ]
    },
    {
      id: "valley",
      icon: "❄️",
      title: "Winter at Valley Forge",
      x: -10.5,
      z: -11.4,
      passage: "During the winter of 1777–78, the Continental Army camped at Valley Forge in Pennsylvania. Cold wind swept across the hills as soldiers built small wooden cabins together. Warm coats, boots, and fresh food were scarce, so everyone shared what little they had. Martha Washington traveled to the camp and helped organize comfort, sewing, and encouragement for the troops. That winter also brought a skillful teacher named Baron von Steuben. He wrote clear training drills in plain steps and practiced patiently with the soldiers every day. By spring, the army marched out far more confident, organized, and united than before. Valley Forge teaches that perseverance and mutual care can turn a difficult season into strength.",
      fact: "Valley Forge took place in the winter of 1777–78. Baron von Steuben trained the army, and Martha Washington visited to help the soldiers.",
      questions: [
        {
          prompt: "How did Baron von Steuben help the Continental Army at Valley Forge?",
          choices: [
            "He taught clear daily drills that made the army well organized.",
            "He rode to warn Concord after Samuel Prescott was stopped.",
            "He served as the first elected governor of Pennsylvania."
          ],
          answer: 0,
          teach: "Baron von Steuben's patient daily drills prepared the army for spring."
        },
        {
          prompt: "What does the word 'perseverance' mean in the last sentence?",
          choices: [
            "Keeping going steadily even when things are hard",
            "Changing plans whenever weather turns cold",
            "Returning home before spring arrives"
          ],
          answer: 0,
          teach: "Perseverance helped the camp grow stronger through the winter of 1777–78."
        },
        {
          prompt: "How did Martha Washington contribute at Valley Forge?",
          choices: [
            "She organized comfort, sewing, and encouragement at camp.",
            "She drafted the Flag Resolution for the delegates in Congress.",
            "She commanded the midnight riders who left from Boston."
          ],
          answer: 0,
          teach: "Martha Washington supported the camp with practical care and encouragement."
        }
      ]
    },
    {
      id: "teaparty",
      icon: "⛵",
      title: "Boston Tea Party Harbor",
      x: 17.6,
      z: 10.0,
      videoId: "liberty",
      passage: "Along Sunridge's quiet wooden wharf rests a merchant ship inspired by Boston Harbor. On the night of December 16, 1773, disguised colonists boarded three ships carrying taxed tea. They protested paying taxes to a distant Parliament where they had no voice. Working quickly and quietly, they emptied 342 chests of tea into the harbor water. Remarkably, they dumped only the tea and damaged nothing else on board. Nobody was hurt during the entire protest. When one ship padlock broke by accident, the colonists even replaced it the next day. Their careful restraint showed the protest focused on a principle, not on harming people. As a closing note, you can watch an optional Statue of Liberty video below for zero coins.",
      fact: "On December 16, 1773, disguised colonists dumped 342 chests of tea. Only tea was dumped, nobody was hurt, and a broken padlock was replaced.",
      questions: [
        {
          prompt: "How many chests of tea were emptied on December 16, 1773?",
          choices: [
            "342 chests",
            "243 chests",
            "173 chests"
          ],
          answer: 0,
          teach: "Disguised colonists emptied 342 chests of taxed tea into Boston Harbor."
        },
        {
          prompt: "Why does the passage say the colonists showed 'restraint'?",
          choices: [
            "They dumped only tea, hurt nobody, and fixed a broken padlock.",
            "They waited until June 14, 1777 to protest against Parliament.",
            "They asked British soldiers to stand guard beside the wharf."
          ],
          answer: 0,
          teach: "Restraint means keeping control and limiting damage to match the protest's goal."
        },
        {
          prompt: "What main principle were the disguised colonists protesting?",
          choices: [
            "Being taxed without having a voice in government",
            "Being required to sign the Declaration in August",
            "Being forbidden to build wooden wharves"
          ],
          answer: 0,
          teach: "They objected to taxes passed by a Parliament where colonists had no representation."
        }
      ]
    }
  ];

  var PROOFS = [
    {
      id: "proof_flag",
      icon: "🏁",
      title: "Flag Fact Check",
      x: -3.8,
      z: 3.4,
      teach: "Betsy Ross sewing the first flag is a legend. The verified fact is that Congress passed the Flag Resolution on June 14, 1777.",
      questions: [
        {
          prompt: "Which date marks the verified Flag Resolution?",
          choices: ["June 14, 1777", "July 4, 1776", "August 2, 1776"],
          answer: 0,
          teach: "June 14, 1777 is the historical fact; Betsy Ross is a legend."
        }
      ]
    },
    {
      id: "proof_ride",
      icon: "🐎",
      title: "Midnight Ride Check",
      x: -13.5,
      z: -4.2,
      teach: "Two lanterns hung in Old North Church. Revere warned 'the Regulars are coming out.' William Dawes rode too, and Samuel Prescott finished the ride after Revere was captured.",
      questions: [
        {
          prompt: "How many lanterns signaled crossing by water in Old North Church?",
          choices: ["Two lanterns", "One lantern", "Three lanterns"],
          answer: 0,
          teach: "Two lanterns warned Boston watchers that troops were moving by water."
        }
      ]
    },
    {
      id: "proof_dates",
      icon: "📜",
      title: "July 4 vs. August 2 Check",
      x: 5.5,
      z: -9.5,
      teach: "Congress adopted the Declaration on July 4, 1776, and most delegates signed on August 2, 1776. The Liberty Bell ringing on July 4 is a legend.",
      questions: [
        {
          prompt: "Which statement is true?",
          choices: [
            "Adopted July 4; most signed August 2.",
            "Signed July 4; most adopted August 2.",
            "Adopted June 14; signed December 16."
          ],
          answer: 0,
          teach: "Adopted July 4, mostly signed August 2, and the July 4 bell ringing is a legend."
        }
      ]
    },
    {
      id: "proof_tea",
      icon: "⚓",
      title: "Harbor Facts Check",
      x: 14.2,
      z: 13.0,
      teach: "On December 16, 1773, disguised colonists dumped 342 chests of tea. Only tea was dumped, nobody was hurt, and the broken padlock was replaced.",
      questions: [
        {
          prompt: "What happened to the broken padlock on the ship?",
          choices: [
            "It was replaced.",
            "It was tossed overboard with the tea.",
            "It was kept as a souvenir in Philadelphia."
          ],
          answer: 0,
          teach: "Participants replaced the broken padlock and harmed nobody."
        }
      ]
    }
  ];

  var MARTHA_POS = { x: 0, z: -4.0 };
  var MARTHA_LINES = [
    {
      icon: "👑",
      title: "Welcome to Sunridge!",
      message: "Hello, explorer! I'm Princess Martha Washington, your friendly guide to our colonial Virginia town. Follow the cobblestone streets and visit all 8 glowing golden rings to earn the Liberty Feather Quill! Start right in front of me with The Thirteen Colonies & the Flag.",
      fact: "In real history, Martha Washington was not a princess. She was George Washington's wife and helped care for soldiers at Valley Forge during the winter of 1777–78."
    },
    {
      icon: "🏮",
      title: "Tip from Martha: Old North Church",
      message: "Look west down the cross street toward Old North Church! Can you spot the two glowing golden lanterns high in the white belfry? They remind us of Paul Revere, William Dawes, and Samuel Prescott's midnight ride.",
      fact: "Two lanterns signaled British troops were crossing by water. Samuel Prescott finished the ride to Concord after Revere was captured."
    },
    {
      icon: "⛵",
      title: "Tip from Martha: Town & Harbor",
      message: "North stands Independence Hall with its white clock cupola, and right beside it is the Liberty Bell pavilion. East along the wharf floats our merchant tea ship — visit all 8 stops to stamp your Sunridge passport!",
      fact: "The Liberty Bell ringing on July 4, 1776 is a legend, and most delegates signed the Declaration on August 2, 1776."
    }
  ];

  function bag() {
    var s = PE.state();
    if (!s || !s.sunridge || typeof s.sunridge !== "object") return null;
    if (!s.sunridge.reads) s.sunridge.reads = {};
    if (!s.sunridge.proofs) s.sunridge.proofs = {};
    if (!s.sunridge.world) s.sunridge.world = "home";
    return s.sunridge;
  }

  function ensureBag() {
    var s = PE.state();
    if (!s) return null;
    if (!s.sunridge || typeof s.sunridge !== "object") {
      s.sunridge = {
        world: "home",
        gate: 0,
        reads: {},
        proofs: {},
        souvenir: 0,
        passport: 0
      };
    }
    if (!s.sunridge.reads) s.sunridge.reads = {};
    if (!s.sunridge.proofs) s.sunridge.proofs = {};
    return s.sunridge;
  }

  function readCount() {
    var b = bag();
    if (!b || !b.reads) return 0;
    return STOPS.filter(function (st) { return !!b.reads[st.id]; }).length;
  }

  function gateOpen() {
    var b = bag();
    return !!(b && b.gate);
  }

  var mode = "home";
  var worldGroup = null;
  var skyGroup = null;
  var townObstacles = [];
  var spotItems = [];
  var ringInst = null;
  var marthaObj = null;
  var marthaIdx = 0;
  var promptEl = null;
  var trackerEl = null;
  var welcomeEl = null;
  var souvenirEl = null;
  var nearTarget = null;
  var busy = false;
  var camLock = null;
  var disposed = false;
  var userPaused = false;
  var hiddenPaused = false;
  var rafId = 0;
  var reloadRafId = 0;
  var reloadTimerId = 0;
  var clock = 0;
  var lastDt = 0;
  var trackedListeners = [];
  function listen(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== "function") return;
    for (var i = 0; i < trackedListeners.length; i++) {
      var r = trackedListeners[i];
      if (r[0] === target && r[1] === type && r[2] === fn) return;
    }
    target.addEventListener(type, fn, opts);
    trackedListeners.push([target, type, fn, opts]);
  }
  function unlisten(target, type, fn) {
    for (var i = trackedListeners.length - 1; i >= 0; i--) {
      var r = trackedListeners[i];
      if (r[0] === target && r[1] === type && r[2] === fn) {
        try { r[0].removeEventListener(r[1], r[2], r[3]); } catch (e) { console.warn("sunridge:unlisten", e); }
        trackedListeners.splice(i, 1);
      }
    }
  }
  function unlistenAll() {
    for (var i = 0; i < trackedListeners.length; i++) {
      var rec = trackedListeners[i];
      try { rec[0].removeEventListener(rec[1], rec[2], rec[3]); } catch (_) {}
    }
    trackedListeners.length = 0;
  }
  function isHardPaused() {
    return !!(userPaused || hiddenPaused || (typeof document !== "undefined" && document.hidden));
  }
  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (reloadRafId) { cancelAnimationFrame(reloadRafId); reloadRafId = 0; }
    if (reloadTimerId) { clearTimeout(reloadTimerId); reloadTimerId = 0; }
    lastFrameMs = 0;
  }
  function startLoop() {
    if (disposed || isHardPaused() || rafId) return;
    lastFrameMs = 0;
    rafId = requestAnimationFrame(loop);
  }
  function disposeGpuTree(root) {
    if (!root) return;
    if (root.parent && typeof root.parent.remove === "function") root.parent.remove(root);
    if (typeof window !== "undefined" && window.PEMatch && typeof window.PEMatch.disposeObjectGpu === "function") {
      window.PEMatch.disposeObjectGpu(root);
    } else if (typeof window !== "undefined" && window.PEZoneKit && typeof window.PEZoneKit.disposeTree === "function") {
      window.PEZoneKit.disposeTree(root);
    }
  }
  function isTouchInput() {
    try {
      return !!(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    } catch (_) { return false; }
  }
  function actionHint(verb) {
    return (isTouchInput() ? "Tap" : "Press <kbd>E</kbd> or tap") + (verb ? " " + verb : "");
  }
  function pause() {
    userPaused = true;
    stopLoop();
  }
  function resume() {
    userPaused = false;
    if (!hiddenPaused && !(typeof document !== "undefined" && document.hidden)) startLoop();
  }
  var princessWasVisible = true;
  var welcomeTimer = null;
  var lastFrameMs = 0;

  function reducedMotion() {
    if (typeof window !== "undefined" && (window.__videoPause || window.__reduceMotion || window.__peReducedMotion)) return true;
    try {
      if (PE && PE.reduceMotion) return true;
      var s = PE && PE.state && PE.state();
      if (s && (s.reduceMotion || s.reducedMotion)) return true;
    } catch (_) {}
    try {
      if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (_) {}
    return false;
  }

  function isMuted() {
    try {
      if (typeof window !== "undefined" && window.PESfx && typeof window.PESfx.muted === "function" && window.PESfx.muted()) return true;
    } catch (_) {}
    try {
      var btn = document.getElementById("sound");
      if (btn && /off/i.test(btn.textContent || "")) return true;
    } catch (_) {}
    try {
      var s = PE && PE.state && PE.state();
      if (s && (s.sound === false || s.muted === true)) return true;
    } catch (_) {}
    return false;
  }

  function playSfx(name) {
    if (isMuted() || !name) return false;
    try {
      if (PE && PE.shell && typeof PE.shell.sfx === "function") {
        PE.shell.sfx(name);
        return true;
      }
      if (typeof window !== "undefined" && window.PESfx && typeof window.PESfx.play === "function") {
        return !!window.PESfx.play(name);
      }
    } catch (_) {}
    return false;
  }

  function injectSunridgeCss() {
    if (document.getElementById("sunridge-ui-css")) return;
    var st = document.createElement("style");
    st.id = "sunridge-ui-css";
    st.textContent = [
      /* Hide home world Garden / zone prompts cleanly inside Sunridge (F4) */
      "body.sunridge-active #prompt{display:none !important;visibility:hidden !important;pointer-events:none !important}",
      /* Hide Pony Stable care prompt while Sunridge East Gate owns the prompt slot (JOH-83) */
      "body.sunridge-gate-near #care-prompt{display:none !important;visibility:hidden !important;pointer-events:none !important}",
      /* Ensure Exit Sunridge button stays unmistakably visible on iPad landscape (F6) */
      "body.sunridge-active #castle-exit-btn{display:flex !important;visibility:visible !important;z-index:30 !important;top:12px !important;right:205px !important;bottom:auto !important;left:auto !important;transform:none !important;height:52px !important;padding:0 16px 0 12px !important}",
      "body.sunridge-active #castle-exit-btn kbd{display:none !important}",
      "@media (max-width:1060px){body.sunridge-active #castle-exit-btn{top:12px !important;right:192px !important;height:48px !important;font-size:15px !important}}",
      /* Compact progress tracker chip */
      "#sunridge-tracker{position:fixed;top:138px;left:14px;z-index:25;display:none;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;border:3px solid #8a5b35;background:rgba(255,250,238,.94);color:#273b59;font:800 14px/1.2 'Trebuchet MS',system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.18);cursor:pointer}",
      "body.sunridge-active #sunridge-tracker{display:inline-flex}",
      "#sunridge-tracker.earned{background:linear-gradient(135deg,#fff6cf,#ffd966);border-color:#b88014;color:#4a3004}",
      /* Gentle arrival welcome bubble */
      "#sunridge-welcome{position:fixed;top:138px;left:50%;transform:translateX(-50%);z-index:24;display:none;max-width:min(540px,84vw);padding:10px 18px;border-radius:18px;border:3px solid #d46a88;background:rgba(255,250,246,.96);color:#2a2433;font:700 15px/1.35 'Trebuchet MS',system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.18);text-align:center}",
      "#sunridge-welcome.show{display:block}",
      /* Souvenir celebration modal */
      "#sunridge-souvenir{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(28,38,58,.52);backdrop-filter:blur(3px);padding:18px;font-family:'Trebuchet MS',system-ui,sans-serif}",
      "#sunridge-souvenir.show{display:flex}",
      "#sunridge-souvenir .sv-card{width:min(520px,92vw);background:linear-gradient(180deg,#fffdf5,#f8ead0);border:4px solid #c99224;border-radius:24px;padding:24px;text-align:center;color:#2c2530;box-shadow:0 16px 46px rgba(0,0,0,.36)}",
      "#sunridge-souvenir .sv-stamp{display:inline-block;margin:8px 0 12px;padding:6px 14px;border-radius:999px;border:3px dashed #2f5b8a;color:#2f5b8a;font:800 13px/1.2 system-ui,sans-serif;letter-spacing:.6px;transform:rotate(-2deg)}",
      "#sunridge-souvenir .sv-btn{margin-top:14px;min-height:48px;padding:10px 24px;border-radius:14px;border:3px solid #2f5b8a;background:#2f5b8a;color:#fff;font:800 16px/1 system-ui,sans-serif;cursor:pointer}",
      /* Reduced motion guard for Sunridge overlays */
      "@media (prefers-reduced-motion:reduce){#sunridge-souvenir{backdrop-filter:none}#sunridge-souvenir .sv-stamp{transform:none}}",
      /* Phone HUD wrap so controls never clip or overlap on 390x844 */
      "@media (max-width:560px){body.sunridge-active #castle-exit-btn{top:64px !important;right:56px !important;left:auto !important;height:40px !important;padding:0 12px 0 10px !important;font-size:13px !important;max-width:calc(100vw - 66px)}#sunridge-tracker{top:112px;left:10px;right:auto;max-width:calc(100vw - 66px);padding:6px 12px;font-size:12px;white-space:normal;line-height:1.25}#sunridge-welcome{top:158px;left:50%;width:min(360px,calc(100vw - 20px));max-width:calc(100vw - 20px);padding:8px 12px;font-size:13px}#sunridge-prompt{bottom:262px !important;max-width:calc(100vw - 20px) !important;padding:8px 14px !important;font-size:14px !important;box-sizing:border-box !important}#sunridge-souvenir{padding:12px}#sunridge-souvenir .sv-card{width:min(366px,calc(100vw - 24px));padding:18px 14px;border-radius:18px}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function ensureTracker() {
    injectSunridgeCss();
    if (trackerEl) return trackerEl;
    trackerEl = document.createElement("button");
    trackerEl.id = "sunridge-tracker";
    trackerEl.type = "button";
    listen(trackerEl, "click", function () {
      var b = bag();
      if (b && b.souvenir) showSouvenir();
      else openMarthaTalk();
    });
    document.body.appendChild(trackerEl);
    return trackerEl;
  }

  function updateTracker() {
    var el = ensureTracker();
    var done = readCount();
    var b = bag();
    if (b && b.souvenir) {
      el.classList.add("earned");
      el.textContent = "🪶 Liberty Feather Quill · 8/8";
    } else {
      el.classList.remove("earned");
      el.textContent = "📜 Reading stops " + done + "/" + STOPS.length;
    }
    updateRingColors();
  }

  function updateRingColors() {
    if (!ringInst) return;
    var b = bag();
    var c = new THREE.Color();
    for (var i = 0; i < spotItems.length; i++) {
      var sm = spotItems[i];
      if (sm.type === "read") {
        c.setHex(b && b.reads && b.reads[sm.id] ? 0x3eb870 : 0xf4c44e);
      } else if (sm.type === "proof") {
        c.setHex(b && b.proofs && b.proofs[sm.id] ? 0x45a38e : 0x67c488);
      } else {
        continue;
      }
      if (typeof sm.ringIdx === "number") ringInst.setColorAt(sm.ringIdx, c);
    }
    if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
  }

  function showWelcome() {
    injectSunridgeCss();
    if (!welcomeEl) {
      welcomeEl = document.createElement("div");
      welcomeEl.id = "sunridge-welcome";
      document.body.appendChild(welcomeEl);
    }
    welcomeEl.innerHTML = "👑 <b>Welcome to Sunridge!</b> Visit the 8 glowing rings to learn our story.";
    welcomeEl.classList.add("show");
    clearTimeout(welcomeTimer);
    welcomeTimer = null;
    welcomeTimer = setTimeout(function () {
      welcomeTimer = null;
      if (welcomeEl) welcomeEl.classList.remove("show");
    }, 6500);
  }

  function showSouvenir() {
    injectSunridgeCss();
    if (!souvenirEl) {
      souvenirEl = document.createElement("div");
      souvenirEl.id = "sunridge-souvenir";
      souvenirEl.setAttribute("role", "dialog");
      souvenirEl.setAttribute("aria-modal", "true");
      souvenirEl.innerHTML =
        '<div class="sv-card">' +
        '<div style="margin-bottom:6px">' +
        '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">' +
        '<circle cx="48" cy="48" r="44" fill="#fff5d2" stroke="#c99224" stroke-width="4"/>' +
        '<path d="M68 18C49 20 34 38 28 62l-8 14 14-8c24-6 42-21 44-40-4 2-10 3-15 2 3-4 5-8 5-12z" fill="#f4b942" stroke="#7c5210" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M24 72L62 34" stroke="#7c5210" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>' +
        '</div>' +
        '<h2 style="margin:4px 0;color:#273b59">Liberty Feather Quill Earned!</h2>' +
        '<div class="sv-stamp">SUNRIDGE PASSPORT STAMP ✓</div>' +
        '<p style="margin:8px 0;font-size:16px;line-height:1.45">“Wonderful work, explorer! You finished all 8 Colonial Virginia reading stops and learned the real stories behind the legends.”</p>' +
        '<p style="margin:4px 0;font-size:13px;color:#6c5234">— Princess Martha Washington (reminder: the real Martha Washington was not a princess, she was George Washington’s wife who helped at Valley Forge!)</p>' +
        '<button type="button" class="sv-btn">Keep Exploring</button>' +
        '</div>';
      listen(souvenirEl.querySelector(".sv-btn"), "click", function () {
        souvenirEl.classList.remove("show");
      });
      listen(souvenirEl, "click", function (ev) {
        if (ev.target === souvenirEl) souvenirEl.classList.remove("show");
      });
      document.body.appendChild(souvenirEl);
    }
    souvenirEl.classList.add("show");
  }

  function syncSouvenir(triggerCelebrate) {
    var b = ensureBag();
    if (!b) return "";
    var done = STOPS.filter(function (st) { return !!b.reads[st.id]; }).length;
    var note = "";
    if (done === STOPS.length && !b.souvenir) {
      b.souvenir = 1;
      b.passport = 1;
      Wallet.persist();
      note = "Souvenir unlocked: Liberty Feather Quill & Sunridge Passport Stamp!";
      if (triggerCelebrate) showSouvenir();
    }
    updateTracker();
    return note;
  }

  var zone = ZoneKit.create({
    id: "sunridge",
    ownNames: ["sunridge-world", "sunridge-sky"],
    isActive: function () { return mode === "sunridge"; }
  });

  var lesson = LessonEngine.create({
    prefix: "sunridge",
    wallet: Wallet,
    readingPay: READING_PAY,
    onOpenVideo: function (videoKey) {
      if (Video && typeof Video.open === "function") Video.open(videoKey);
    },
    onComplete: function (res) {
      var b = ensureBag();
      if (!b) return null;
      if (res.mode === "reading") {
        b.reads[res.id] = 1;
        var note = syncSouvenir(false);
        Wallet.persist();
        Wallet.hud();
        updateTracker();
        return { note: note };
      } else if (res.mode === "proof") {
        b.proofs[res.id] = 1;
        Wallet.persist();
        updateTracker();
      }
      return null;
    },
    onClose: function (was) {
      var b = bag();
      if (was && was.mode === "reading" && was.bonusNote && b && b.souvenir) {
        showSouvenir();
      }
      updateTracker();
      refreshNear();
    }
  });

  function openMarthaTalk() {
    var line = MARTHA_LINES[marthaIdx % MARTHA_LINES.length];
    marthaIdx++;
    return lesson.openTalk(line);
  }

  function buildWorld() {
    if (worldGroup) return worldGroup;
    worldGroup = new THREE.Group();
    worldGroup.name = "sunridge-world";
    skyGroup = new THREE.Group();
    skyGroup.name = "sunridge-sky";
    townObstacles = [];
    spotItems = [];

    // Bright daytime colonial sky dome (1 draw)
    var skyMat = new THREE.MeshBasicMaterial({ color: 0x9ed3f5, side: THREE.BackSide });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(150, 18, 10), skyMat);
    skyGroup.add(sky);

    // Entire Williamsburg-style Colonial Virginia town, streets, landmarks, harbor, ship, fences, market, well, gardens & signposts (~9 draws!)
    var town = Props.buildColonialTown(STOPS);
    if (town) worldGroup.add(town);

    // Collision obstacles matching town layout
    townObstacles.push({ x: 0, z: -19.5, r: 5.2 });   // Independence Hall
    townObstacles.push({ x: 11.5, z: -15.5, r: 2.6 }); // Liberty Bell
    townObstacles.push({ x: -20.0, z: -15.0, r: 4.5 }); // Old North Church
    townObstacles.push({ x: -4.6, z: 6.2, r: 1.25 });  // Town Well
    townObstacles.push({ x: -11.2, z: 4.6, r: 1.4 });  // Forge
    [
      [-11.5, 12.2, 2.9], [-14.2, 2.2, 3.0], [-14.2, -7.5, 2.9],
      [10.6, 13.8, 3.0], [14.5, -4.2, 2.9], [-10.8, -19.5, 2.8]
    ].forEach(function (h) { townObstacles.push({ x: h[0], z: h[1], r: h[2] }); });

    // Instanced trees around outer town perimeter (2 draws total)
    var trees = Props.buildTrees([
      { x: -24, z: 16, scale: 1.1 }, { x: -27, z: 6, scale: 0.96 }, { x: -27, z: -4, scale: 1.05 },
      { x: -27, z: -24, scale: 1.15 }, { x: -15, z: -28, scale: 1.02 }, { x: -2, z: -30, scale: 1.1 },
      { x: 10, z: -28, scale: 1.05 }, { x: 18, z: -23, scale: 0.95 }, { x: 17, z: -13, scale: 0.9 },
      { x: -8, z: 22, scale: 1.05 }, { x: 6, z: 24, scale: 0.95 }, { x: -18, z: 20, scale: 1.08 }
    ]);
    if (trees) worldGroup.add(trees);

    // Named Princess-style characters (2 draws each!)
    marthaObj = Chars.buildColonialWoman({
      name: "princess-martha-washington",
      gown: 0xd46a88,
      tiara: true
    });
    if (marthaObj) {
      marthaObj.position.set(MARTHA_POS.x, 0, MARTHA_POS.z);
      worldGroup.add(marthaObj);
      townObstacles.push({ x: MARTHA_POS.x, z: MARTHA_POS.z, r: 0.65 });
      spotItems.push({ id: "martha", type: "talk", data: { id: "martha", title: "Princess Martha Washington", x: MARTHA_POS.x, z: MARTHA_POS.z } });
    }

    var george = Chars.buildColonialMan({
      name: "george-washington",
      coat: 0x244270,
      officer: true
    });
    if (george) {
      george.position.set(6.4, 0, -2.2);
      george.rotation.y = -0.5;
      worldGroup.add(george);
      townObstacles.push({ x: 6.4, z: -2.2, r: 0.65 });
    }

    // Colonial-dressed townsfolk via InstancedMesh (only 2 draws total!)
    var crowd = Chars.buildTownCrowd([
      { role: "woman", x: -5.6, z: -1.4, rot: 1.45, tint: 0xe6a8b8 }, // market seller
      { role: "woman", x: -4.2, z: 2.3, rot: 1.15, tint: 0xb6cee6 },
      { role: "woman", x: 5.2, z: 6.2, rot: -1.65, tint: 0xc2dcae },  // market seller
      { role: "woman", x: 4.5, z: -6.2, rot: -0.9, tint: 0xe6d4a4 },
      { role: "woman", x: -13.2, z: -12.6, rot: 0.6, tint: 0xd4bce0 },
      { role: "woman", x: -3.2, z: 11.4, rot: 0.4, tint: 0xe8c4ac },
      { role: "man", x: -9.8, z: 4.9, rot: 1.8, tint: 0x725948 },     // blacksmith near forge
      { role: "man", x: 6.8, z: -4.5, rot: -1.2, tint: 0x8ea3b8 },
      { role: "man", x: -8.2, z: -4.0, rot: 0.7, tint: 0x98866e },
      { role: "man", x: 15.6, z: 6.8, rot: -1.4, tint: 0x7f9a88 },    // dockworker
      { role: "man", x: 3.4, z: 12.6, rot: 2.2, tint: 0x9c82a4 },
      { role: "man", x: -15.4, z: -10.8, rot: 0.3, tint: 0x7b98a8 }
    ]);
    if (crowd) worldGroup.add(crowd);

    // ALL 12 glowing floor rings merged into ONE InstancedMesh (1 draw total!)
    var ringCount = STOPS.length + PROOFS.length;
    var ringGeo = new THREE.RingGeometry(1.05, 1.48, 24);
    var ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    ringInst = new THREE.InstancedMesh(ringGeo, ringMat, ringCount);
    ringInst.frustumCulled = false;
    ringInst.name = "sunridge-rings";
    var dummy = new THREE.Object3D();
    var idx = 0;

    STOPS.forEach(function (st) {
      dummy.position.set(st.x, 0.08, st.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ringInst.setMatrixAt(idx, dummy.matrix);
      spotItems.push({ id: st.id, type: "read", data: st, ringIdx: idx });
      idx++;
    });
    PROOFS.forEach(function (pf) {
      dummy.position.set(pf.x, 0.08, pf.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(0.92, 0.92, 1);
      dummy.updateMatrix();
      ringInst.setMatrixAt(idx, dummy.matrix);
      spotItems.push({ id: pf.id, type: "proof", data: pf, ringIdx: idx });
      idx++;
    });
    ringInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(ringInst);
    updateRingColors();

    // Return gate back to Home meadow
    var backGate = Props.buildEastGate({ name: "sunridge-exit-gate", title: "Home Castle", sub: ((typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ? "Tap" : "Press E") + " to return", unlocked: true });
    backGate.position.set(0, 0, 18);
    backGate.scale.set(0.76, 0.76, 0.76);
    worldGroup.add(backGate);
    spotItems.push({ id: "exit", type: "exit", data: { id: "exit", title: "Return to Home", x: 0, z: 16.5 }, mesh: backGate });

    return worldGroup;
  }

  function ensurePrompt() {
    if (promptEl) return promptEl;
    promptEl = document.createElement("div");
    promptEl.id = "sunridge-prompt";
    promptEl.style.cssText = "position:fixed;bottom:92px;left:50%;transform:translateX(-50%);z-index:26;display:none;padding:10px 18px;border-radius:16px;border:3px solid #8a5b35;background:rgba(255,250,240,.95);color:#273b59;font:800 16px/1.3 'Trebuchet MS',system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.22);text-align:center;cursor:pointer;max-width:90vw";
    listen(promptEl, "click", function () { tryUse(); });
    document.body.appendChild(promptEl);
    return promptEl;
  }

  function setPrompt(html) {
    var el = ensurePrompt();
    if (!html) {
      el.style.display = "none";
      return;
    }
    el.innerHTML = html;
    el.style.display = "block";
  }

  function hideForeignHomeNodes() {
    if (mode !== "sunridge" || !PE.scene || !PE.scene.children) return;
    var biscuit = PE.scene.getObjectByName ? PE.scene.getObjectByName("v34-biscuit") : null;
    for (var i = 0; i < PE.scene.children.length; i++) {
      var o = PE.scene.children[i];
      if (!o || o === PE.princess || o === biscuit || o === PE.camera || o.isLight) continue;
      if (o.name === "sunridge-world" || o.name === "sunridge-sky") continue;
      if (o.visible) {
        o._sunridgeHidden = true;
        o.visible = false;
      }
    }
  }

  function restoreForeignHomeNodes() {
    if (!PE.scene || !PE.scene.children) return;
    for (var i = 0; i < PE.scene.children.length; i++) {
      var o = PE.scene.children[i];
      if (o && o._sunridgeHidden) {
        o.visible = true;
        delete o._sunridgeHidden;
      }
    }
  }

  var townOpaqueMeshes = null;
  function keepTownOpaque() {
    if (!worldGroup) return;
    if (!townOpaqueMeshes) {
      townOpaqueMeshes = [];
      var wanted = { "town-opaque": 1, "town-glass": 1, "town-metal": 1, "town-glow": 1 };
      worldGroup.traverse(function (o) {
        if (o && o.isMesh && wanted[o.name]) townOpaqueMeshes.push(o);
      });
    }
    for (var i = 0; i < townOpaqueMeshes.length; i++) {
      var m = townOpaqueMeshes[i].material;
      if (!m) continue;
      if (m.transparent) {
        m.transparent = false;
        m.needsUpdate = true;
      }
      if (m.opacity !== 1) m.opacity = 1;
      if (!m.depthWrite) m.depthWrite = true;
      if (!townOpaqueMeshes[i].visible) townOpaqueMeshes[i].visible = true;
    }
  }

  function enter(silent) {
    if (mode === "sunridge" || busy) return false;
    busy = true;
    injectSunridgeCss();
    var finish = function () {
      buildWorld();
      mode = "sunridge";
      document.body.classList.remove("sunridge-gate-near");
      document.body.classList.add("sunridge-active");
      var b = ensureBag();
      if (b) b.world = "sunridge";
      zone.removeGate();
      if (skyGroup && skyGroup.parent !== PE.scene) PE.scene.add(skyGroup);
      zone.enter({
        worldGroup: worldGroup,
        obstacles: townObstacles,
        spawn: { x: 0, y: 0, z: 10.5, rot: Math.PI },
        exitLabel: "Exit Sunridge"
      });
      hideForeignHomeNodes();
      var introEl = document.getElementById("intro");
      if (introEl) introEl.classList.add("hidden");
      var howtoEl = document.getElementById("howto");
      if (howtoEl) howtoEl.classList.add("hidden");
      keepTownOpaque();
      syncSouvenir(false);
      updateTracker();
      Wallet.persist();
      ensureRenderHook();
      nearTarget = null;
      setPrompt("");
      if (PE.camera && PE.camera.userData) {
        PE.camera.userData.v51hold = 1;
      }
      frameCam(true);
      busy = false;
      ZoneKit.fade(false, 180);
      if (!silent) showWelcome();
    };
    if (silent) finish();
    else ZoneKit.fade(true, 200, finish);
    return true;
  }

  function leave(toFountain) {
    if (mode !== "sunridge" || busy) return false;
    busy = true;
    if (Video && Video.isOpen()) Video.close();
    if (lesson.isOpen()) lesson.close();
    if (souvenirEl) souvenirEl.classList.remove("show");
    if (welcomeEl) welcomeEl.classList.remove("show");
    if (camLock === "martha" && PE.princess) PE.princess.visible = princessWasVisible;
    camLock = null;
    var finish = function () {
      mode = "home";
      document.body.classList.remove("sunridge-active");
      var b = ensureBag();
      if (b) b.world = "home";
      if (trackerEl) trackerEl.style.display = "";
      if (skyGroup && skyGroup.parent === PE.scene) PE.scene.remove(skyGroup);
      restoreForeignHomeNodes();
      var safePos = { x: GATE.x - 3.5, z: GATE.z, rot: Math.PI / 2 };
      zone.leave({
        worldGroup: worldGroup,
        homePos: safePos,
        skipSnap: true
      });
      if (reloadRafId) { cancelAnimationFrame(reloadRafId); reloadRafId = 0; }
      clearTimeout(reloadTimerId);
      reloadTimerId = 0;
      clearTimeout(welcomeTimer);
      welcomeTimer = null;
      lastFrameMs = 0;
      if (worldGroup) {
        disposeGpuTree(worldGroup);
        worldGroup = null;
      }
      if (skyGroup) {
        disposeGpuTree(skyGroup);
        skyGroup = null;
      }
      townOpaqueMeshes = null;
      ringInst = null;
      marthaObj = null;
      townObstacles = [];
      spotItems = [];
      if (PE.camera && PE.princess) {
        var hy = PE.groundH ? +PE.groundH(safePos.x, safePos.z) || 0 : 0;
        PE.camera.near = 0.1;
        PE.camera.far = 400;
        PE.camera.updateProjectionMatrix();
        PE.camera.position.set(safePos.x, hy + 8.0, safePos.z + 11.5);
        camLookAt(safePos.x, hy + 1.6, safePos.z);
      }
      if (PE.fixes && PE.fixes.prepHome) PE.fixes.prepHome();
      setPrompt("");
      nearTarget = null;
      Wallet.persist();
      busy = false;
      ZoneKit.fade(false, 180);
    };
    ZoneKit.fade(true, 200, finish);
    return true;
  }

  function camLookAt(x, y, z) {
    if (window.PECameraBus && typeof window.PECameraBus.nativeLookAt === "function") {
      window.PECameraBus.nativeLookAt(PE.camera, x, y, z);
    } else if (THREE && THREE.Object3D && THREE.Object3D.prototype && THREE.Object3D.prototype.lookAt) {
      THREE.Object3D.prototype.lookAt.call(PE.camera, x, y, z);
    } else if (PE.camera && typeof PE.camera.lookAt === "function") {
      PE.camera.lookAt(x, y, z);
    }
  }

  function frameCam(instant, dt) {
    if (mode !== "sunridge") return;
    var p = PE.princess.position;
    if (camLock === "gate") {
      PE.camera.position.set(GATE.x - 9, 5.2, GATE.z + 8);
      camLookAt(GATE.x, 2.2, GATE.z);
      return;
    }
    if (camLock === "town") {
      PE.camera.position.set(-2.5, 10.5, 20.5);
      camLookAt(0.5, 3.0, -9.0);
      return;
    }
    if (camLock === "martha") {
      PE.camera.position.set(1.55, 1.65, -2.35);
      camLookAt(MARTHA_POS.x, 1.38, MARTHA_POS.z);
      return;
    }
    if (camLock === "church") {
      PE.camera.position.set(-20.2, 5.2, 0.4);
      camLookAt(-20.0, 7.2, -15.0);
      return;
    }
    if (camLock === "hall") {
      PE.camera.position.set(0, 5.8, -1.8);
      camLookAt(0, 5.4, -19.5);
      return;
    }
    if (camLock === "bell") {
      PE.camera.position.set(10.5, 3.6, -8.5);
      camLookAt(11.5, 2.2, -15.5);
      return;
    }
    if (camLock === "harbor") {
      PE.camera.position.set(12.8, 5.2, 16.2);
      camLookAt(22.5, 2.4, 9.6);
      return;
    }
    // Gentle gameplay follow camera — keeps landmarks & ship cleanly framed!
    var targetPos = new THREE.Vector3(p.x, p.y + 6.4, p.z + 11.2);
    var lookAtPos = new THREE.Vector3(p.x, p.y + 2.2, p.z - 2.6);
    if (p.x > 13.5 && p.z > 5.5) {
      // Near the wharf, subtly pan toward the tea ship & harbor water!
      targetPos.set(p.x - 4.2, p.y + 5.2, p.z + 6.2);
      lookAtPos.set(22.6, 2.1, p.z - 0.3);
    } else if (p.x < -13.5 && p.z < -6.5) {
      // Near Old North Church, pull back extra on 4:3 iPad landscape (aspect < 1.4) so gold spire finial is never cropped!
      var aspect = (PE.camera && PE.camera.aspect) ? PE.camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight || 1));
      if (aspect < 1.4) {
        targetPos.set(p.x + 3.4, p.y + 5.0, p.z + 14.5);
        lookAtPos.set(-19.8, 7.6, -15.0);
      } else {
        targetPos.set(p.x + 3.0, p.y + 4.8, p.z + 11.5);
        lookAtPos.set(-19.8, 6.4, -15.0);
      }
    } else if (Math.abs(p.x) < 4.5 && p.z < -10.5) {
      // Near Independence Hall, pull slightly back so clock tower & cupola fit under HUD!
      targetPos.set(p.x, p.y + 4.8, p.z + 11.8);
      lookAtPos.set(0, 5.0, -19.5);
    }
    if (instant || reducedMotion()) PE.camera.position.copy(targetPos);
    else {
      var stepDt = typeof dt === "number" && isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 1 / 60;
      var alpha = 1 - Math.pow(1 - 0.14, stepDt * 60);
      PE.camera.position.lerp(targetPos, alpha);
    }
    camLookAt(lookAtPos.x, lookAtPos.y, lookAtPos.z);
  }

  function homeGateMesh() {
    if (mode !== "home" || zone.otherKingdomActive()) return;
    var unlocked = gateOpen();
    zone.ensureGate(PE.scene, function () {
      var g = Props.buildEastGate({
        name: "sunridge-home-gate",
        title: "Sunridge",
        sub: unlocked ? "Colonial Town · Open!" : "Colonial Town · 40 coins",
        unlocked: unlocked
      });
      g.position.set(GATE.x, PE.groundH ? +PE.groundH(GATE.x, GATE.z) || 0 : 0, GATE.z);
      g.rotation.y = -Math.PI / 2;
      return g;
    });
  }

  function nearestSpot() {
    var p = PE.princess.position;
    var best = null;
    var bestD = 3.2;
    for (var i = 0; i < spotItems.length; i++) {
      var sm = spotItems[i];
      var r = sm.type === "talk" ? 2.4 : 3.2;
      var d = Math.hypot(p.x - sm.data.x, p.z - sm.data.z);
      if (d < r && d < bestD) {
        bestD = d;
        best = sm;
      }
    }
    return best;
  }

  function refreshNear() {
    if (mode !== "sunridge") return;
    nearTarget = nearestSpot();
  }

  function setGateNear(on) {
    if (!document.body || !document.body.classList) return;
    if (on) {
      injectSunridgeCss();
      document.body.classList.add("sunridge-gate-near");
    } else {
      document.body.classList.remove("sunridge-gate-near");
    }
  }

  var STABLE_PRIORITY_MARGIN = 0.65;
  function stableHasPriority(pos) {
    if (!pos || !PE.care || typeof PE.care.own !== "function" || !PE.care.own("stable")) return false;
    if (typeof PE.care.spot !== "function") return false;
    var s = PE.care.spot("stable");
    if (!s || !isFinite(s.x) || !isFinite(s.z)) return false;
    var ds = Math.hypot(pos.x - s.x, pos.z - s.z);
    if (ds >= CARE_STABLE_R) return false;
    var dg = Math.hypot(pos.x - GATE.x, pos.z - GATE.z);
    return ds <= dg + STABLE_PRIORITY_MARGIN;
  }

  function tryUse() {
    if (lesson.isOpen() || (Video && Video.isOpen()) || lesson.recentlyClosed(180)) return false;
    if (souvenirEl && souvenirEl.classList.contains("show")) {
      souvenirEl.classList.remove("show");
      return true;
    }
    if (mode === "home") {
      if (zone.otherKingdomActive()) return false;
      var pos = PE.princess.position;
      if (stableHasPriority(pos)) return false;
      var d = Math.hypot(pos.x - GATE.x, pos.z - GATE.z);
      if (d > GATE_R) return false;
      if (gateOpen()) {
        enter(false);
        return true;
      }
      if (!Wallet.canSpend(GATE_PRICE)) {
        setPrompt("Sunridge East Gate · Need " + GATE_PRICE + " coins (you have " + Wallet.getCoins() + ")");
        return true;
      }
      var res = Wallet.spend(GATE_PRICE);
      if (res.ok) {
        var b = ensureBag();
        if (b) b.gate = 1;
        Wallet.persist();
        zone.removeGate();
        enter(false);
      }
      return true;
    }

    if (mode === "sunridge") {
      var target = nearestSpot();
      nearTarget = target;
      if (!target) return false;
      if (target.type === "exit") {
        leave(false);
        return true;
      }
      if (target.type === "talk") {
        openMarthaTalk();
        return true;
      }
      if (target.type === "read") {
        var st = target.data;
        var b2 = bag();
        lesson.openReading(st, { alreadyPaid: !!(b2 && b2.reads && b2.reads[st.id]) });
        return true;
      }
      if (target.type === "proof") {
        lesson.openProof(target.data);
        return true;
      }
    }
    return false;
  }

  function poll(dt) {
    dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0;
    if (isHardPaused() || window.__videoPause || lesson.isOpen() || (souvenirEl && souvenirEl.classList.contains("show"))) {
      setGateNear(false);
      setPrompt("");
      return;
    }
    if (mode === "home") {
      if (zone.otherKingdomActive()) {
        setGateNear(false);
        setPrompt("");
        return;
      }
      var gp = PE.princess.position;
      var dg = Math.hypot(gp.x - GATE.x, gp.z - GATE.z);
      if (dg < GATE_R && !stableHasPriority(gp)) {
        nearTarget = { type: "gate" };
        setGateNear(true);
        var isTouch = (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
        var actHint = isTouch ? "Tap" : "Press <kbd>E</kbd> or tap";
        if (gateOpen()) setPrompt("🏛️ <b>Sunridge East Gate</b> (Open!) · " + actHint + " to enter");
        else setPrompt("🏛️ <b>Sunridge East Gate</b> · " + actHint + " to unlock (" + GATE_PRICE + " coins)");
      } else {
        setGateNear(false);
        if (nearTarget && nearTarget.type === "gate") {
          nearTarget = null;
          setPrompt("");
        }
      }
      return;
    }

    // Inside Sunridge — keep Exit button & body state locked on
    var exitBtn = document.getElementById("castle-exit-btn");
    if (exitBtn && !exitBtn.classList.contains("show")) {
      exitBtn.classList.add("show");
      var ft = exitBtn.querySelector(".ft");
      if (ft) ft.textContent = "Exit Sunridge";
    }

    frameCam(false, dt);
    var p = PE.princess.position;
    // Clamp gently inside Sunridge town + wharf edge (right beside tea ship)
    if (p.x > 19.6) p.x = 19.6;
    if (p.x < -28) p.x = -28;
    if (p.z > 21) p.z = 21;
    if (p.z < -25) p.z = -25;

    var best = nearestSpot();
    nearTarget = best;
    if (!best) {
      setPrompt("");
      return;
    }
    if (best.type === "exit") {
      setPrompt("<b>Home Gate</b> · " + actionHint("to leave Sunridge"));
    } else if (best.type === "talk") {
      setPrompt("👑 <b>Princess Martha Washington</b><br>" + actionHint("to talk"));
    } else if (best.type === "read") {
      var b = bag();
      var done = !!(b && b.reads && b.reads[best.id]);
      setPrompt(best.data.icon + " <b>" + best.data.title + "</b>" + (done ? " · Read ✓" : " · 8/4/4 coins") + "<br>" + actionHint("to read"));
    } else if (best.type === "proof") {
      setPrompt(best.data.icon + " <b>" + best.data.title + "</b> (Practice · 0 coins)<br>" + actionHint(""));
    }
  }

  // Hijack #castle-exit-btn cleanly while inside Sunridge
  var exitBtnEl = document.getElementById("castle-exit-btn");
  if (exitBtnEl && !exitBtnEl._sunridge) {
    listen(exitBtnEl, "click", function (ev) {
      if (mode !== "sunridge") return;
      ev.preventDefault();
      ev.stopPropagation();
      leave(true);
    }, true);
    exitBtnEl._sunridge = 1;
  }

  listen(window, "keydown", function (ev) {
    if (ev.key !== "e" && ev.key !== "E") return;
    if (window.PEZoneKit && window.PEZoneKit.isInputBlocked && window.PEZoneKit.isInputBlocked({ ev: ev, mode: mode, selfZone: "sunridge" })) return;
    if (mode === "sunridge") {
      // Never allow home E handlers (Garden/Wardrobe/etc.) to fire inside Sunridge (F4)
      ev.preventDefault();
      ev.stopPropagation();
      tryUse();
      return;
    }
    if (tryUse()) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);

  var _baseRenderFn = null;
  var _sunridgeWrappedRender = null;
  function getRawDraw() {
    if (PE.renderer && typeof PE.renderer._v54raw === "function") {
      return PE.renderer._v54raw._origRaw || PE.renderer._v54raw;
    }
    return _baseRenderFn;
  }
  function ensureRenderHook() {
    if (!PE.renderer || typeof PE.renderer.render !== "function") return;
    if (PE.renderer.render !== _sunridgeWrappedRender) {
      var prev = PE.renderer.render.bind(PE.renderer);
      if (!_baseRenderFn) _baseRenderFn = prev;
      var wrapped = function (sc, cam) {
        if (mode === "sunridge") {
          if (PE.camera && PE.camera.userData) PE.camera.userData.v51hold = true;
          hideForeignHomeNodes();
          keepTownOpaque();
          frameCam(!!camLock);
          var rawDraw = getRawDraw();
          if (rawDraw) return rawDraw.call(PE.renderer, sc, cam);
        }
        return prev(sc, cam);
      };
      wrapped._sunridgeSelf = 1;
      PE.renderer.render = wrapped;
      _sunridgeWrappedRender = wrapped;
    }
    if (typeof PE.renderer._v54raw === "function" && !PE.renderer._v54raw._sunridgeSelf) {
      var origRaw = PE.renderer._v54raw;
      var rawWrap = function (sc, cam) {
        if (mode === "sunridge") {
          if (PE.camera && PE.camera.userData) PE.camera.userData.v51hold = true;
          hideForeignHomeNodes();
          keepTownOpaque();
          frameCam(!!camLock);
        }
        return origRaw.call(PE.renderer, sc, cam);
      };
      rawWrap._sunridgeSelf = 1;
      rawWrap._origRaw = origRaw;
      PE.renderer._v54raw = rawWrap;
    }
  }
  ensureRenderHook();

  function onPageHide() {
    hiddenPaused = true;
    stopLoop();
  }
  function onPageShow() {
    hiddenPaused = false;
    if (!userPaused) startLoop();
  }
  function onVisibilityChange() {
    if (typeof document !== "undefined" && document.hidden) {
      hiddenPaused = true;
      stopLoop();
    } else {
      hiddenPaused = false;
      if (!userPaused) startLoop();
    }
  }
  function bindLifecycleListeners() {
    listen(window, "pagehide", onPageHide);
    listen(window, "pageshow", onPageShow);
    if (typeof document !== "undefined") listen(document, "visibilitychange", onVisibilityChange);
  }
  bindLifecycleListeners();

  function loop(ts) {
    rafId = 0;
    if (disposed || isHardPaused()) return;
    var now = typeof ts === "number" ? ts : (typeof performance !== "undefined" ? performance.now() : Date.now());
    var rawDt = lastFrameMs ? (now - lastFrameMs) / 1000 : 1 / 60;
    lastFrameMs = now;
    var dt = Math.max(0, Math.min(rawDt, 0.05));
    lastDt = dt;
    if (!window.__videoPause && !lesson.isOpen() && !(Video && Video.isOpen()) && !(souvenirEl && souvenirEl.classList.contains("show"))) {
      clock += dt;
    }
    if (mode === "home") homeGateMesh();
    poll(dt);
    if (!disposed && !isHardPaused()) rafId = requestAnimationFrame(loop);
  }
  startLoop();

  // F1 Fix: Defer reload restore until home world finishes initializing so parking captures everything!
  function scheduleReloadRestore() {
    var initBag = bag();
    if (!initBag || initBag.world !== "sunridge") return;
    var tries = 0;
    var lastCount = -1;
    var stable = 0;
    var attempt = function () {
      reloadRafId = 0;
      if (disposed || isHardPaused()) return;
      tries++;
      var count = PE.scene ? PE.scene.children.length : 0;
      if (count > 3 && count === lastCount) stable++;
      else stable = 0;
      lastCount = count;
      if (stable >= 2 || tries >= 18) {
        enter(true);
        hideForeignHomeNodes();
        updateTracker();
        return;
      }
      reloadTimerId = setTimeout(function () {
        reloadTimerId = 0;
        if (!disposed && !isHardPaused()) reloadRafId = requestAnimationFrame(attempt);
      }, 90);
    };
    var runAttempt = function () {
      reloadTimerId = 0;
      attempt();
    };
    if (document.readyState === "complete") reloadTimerId = setTimeout(runAttempt, 120);
    else {
      var onLoad = function () { unlisten(window, "load", onLoad); reloadTimerId = setTimeout(runAttempt, 120); };
      listen(window, "load", onLoad, { once: true });
    }
  }
  scheduleReloadRestore();

  PE.sunridge = {
    world: function () { return mode; },
    isParked: function () { return zone.isParked(); },
    parked: function () { return zone.isParked(); },
    gate: function () { return { x: GATE.x, z: GATE.z, y: PE.groundH ? +PE.groundH(GATE.x, GATE.z) || 0 : 0 }; },
    price: function () { return GATE_PRICE; },
    unlocked: gateOpen,
    use: tryUse,
    enter: function () { return enter(false); },
    leave: function (toFountain) { return leave(!!toFountain); },
    bag: bag,
    stops: function () { return STOPS.slice(); },
    proofs: function () { return PROOFS.slice(); },
    readingPay: function () { return READING_PAY.slice(); },
    openStop: function (id) {
      var st = STOPS.find(function (s) { return s.id === id; });
      if (!st) return false;
      var b = bag();
      return lesson.openReading(st, { alreadyPaid: !!(b && b.reads && b.reads[st.id]) });
    },
    openProof: function (id) {
      var pf = PROOFS.find(function (p) { return p.id === id; });
      if (!pf) return false;
      return lesson.openProof(pf);
    },
    map: function () { if (PE.v55 && PE.v55.map) PE.v55.map("sunridge"); },
    talkMartha: openMarthaTalk,
    showSouvenir: showSouvenir,
    lesson: lesson,
    look: function (name) {
      if (name === "martha") {
        if (camLock !== "martha" && PE.princess) princessWasVisible = PE.princess.visible;
        if (PE.princess) PE.princess.visible = false;
      } else if (camLock === "martha" && PE.princess) {
        PE.princess.visible = princessWasVisible;
      }
      camLock = name || null;
      ensureRenderHook();
      if (PE.camera && PE.camera.userData) PE.camera.userData.v51hold = true;
      keepTownOpaque();
      frameCam(true);
      PE.camera.updateMatrixWorld(true);
      var rawDraw = getRawDraw();
      if (rawDraw) rawDraw.call(PE.renderer, PE.scene, PE.camera);
    },
    release: function () {
      if (camLock === "martha" && PE.princess) PE.princess.visible = princessWasVisible;
      camLock = null;
    },
    pause: pause,
    resume: resume,
    getDebugState: function () {
      return Object.freeze({
        active: mode === "sunridge",
        mode: mode,
        paused: !!(isHardPaused() || lesson.isOpen() || (Video && Video.isOpen()) || (typeof window !== "undefined" && window.__videoPause) || (souvenirEl && souvenirEl.classList.contains("show"))),
        userPaused: userPaused,
        hiddenPaused: hiddenPaused,
        disposed: disposed,
        rafCount: (rafId ? 1 : 0) + (reloadRafId ? 1 : 0),
        rafId: rafId,
        reloadRafId: reloadRafId,
        listenerCount: trackedListeners.length,
        timerCount: (reloadTimerId ? 1 : 0) + (welcomeTimer ? 1 : 0),
        clock: +clock.toFixed(4),
        lastDt: +lastDt.toFixed(4),
        reducedMotion: reducedMotion(),
        muted: isMuted(),
        hasWorld: !!worldGroup,
        hasSky: !!skyGroup
      });
    },
    dispose: function () {
      disposed = true;
      stopLoop();
      clearTimeout(reloadTimerId);
      reloadTimerId = 0;
      clearTimeout(welcomeTimer);
      welcomeTimer = null;
      unlistenAll();
      if (exitBtnEl) delete exitBtnEl._sunridge;
      restoreForeignHomeNodes();
      if (document.body && document.body.classList) {
        document.body.classList.remove("sunridge-active");
        document.body.classList.remove("sunridge-gate-near");
      }
      if (worldGroup) {
        disposeGpuTree(worldGroup);
        worldGroup = null;
      }
      if (skyGroup) {
        disposeGpuTree(skyGroup);
        skyGroup = null;
      }
      townOpaqueMeshes = null;
      ringInst = null;
      marthaObj = null;
      townObstacles = [];
      spotItems = [];
      nearTarget = null;
      if (souvenirEl) souvenirEl.classList.remove("show");
      var tr = document.getElementById("sunridge-tracker");
      if (tr) tr.style.display = "none";
      if (window.PEZoneKit && window.PEZoneKit.setZoneUiIsolated) window.PEZoneKit.setZoneUiIsolated("sunridge", false);
      if (camLock === "martha" && PE.princess) PE.princess.visible = princessWasVisible;
      camLock = null;
      mode = "home";
      busy = false;
      userPaused = false;
      hiddenPaused = false;
    },
    souvenir: function () { return !!(bag() && bag().souvenir); },
    wordCount: LessonEngine.wordCount,
    reducedMotion: reducedMotion,
    muted: isMuted,
    playSfx: playSfx,
    paused: function () { return isHardPaused() || lesson.isOpen() || !!(Video && Video.isOpen()) || !!window.__videoPause || !!(souvenirEl && souvenirEl.classList.contains("show")); }
  };
})();
