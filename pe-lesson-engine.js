/* Neutral reading & teach-it / practice lesson engine for Princess Explorer.
 * Supports reading passages (80-150 words), 8/4/4 reading coin rewards,
 * 0-coin teach-it + practice proofs, landmark icons, choice shuffling,
 * talk/guide cards, and optional video button.
 */
(function () {
  "use strict";

  var READING_PAY = [8, 4, 4];

  function mix(q) {
    var order = q.choices.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    return {
      prompt: q.prompt,
      choices: order.map(function (idx) { return q.choices[idx]; }),
      answer: order.indexOf(q.answer),
      teach: q.teach || ""
    };
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function wordCount(text) {
    return String(text || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function injectCss(idPrefix) {
    var styleId = idPrefix + "-lesson-css";
    if (document.getElementById(styleId)) return;
    var st = document.createElement("style");
    st.id = styleId;
    st.textContent = [
      "#" + idPrefix + "-lesson{position:fixed;inset:0;z-index:45;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(28,38,58,.46);backdrop-filter:blur(3px);font-family:'Trebuchet MS',system-ui,sans-serif}",
      "#" + idPrefix + "-lesson.show{display:flex}",
      "#" + idPrefix + "-lesson .le-card{width:min(760px,96vw);max-height:92vh;overflow:auto;background:linear-gradient(180deg,#fffaf0 0%,#f5ead6 100%);color:#2a2433;border:4px solid #8a5b35;border-radius:24px;padding:20px 24px;box-shadow:0 14px 40px rgba(0,0,0,.32)}",
      "#" + idPrefix + "-lesson .le-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}",
      "#" + idPrefix + "-lesson .le-badge{display:inline-block;padding:4px 12px;border-radius:999px;background:#2f5b8a;color:#fff;font:700 13px/1.2 system-ui,sans-serif;letter-spacing:.4px}",
      "#" + idPrefix + "-lesson .le-head{display:flex;align-items:center;gap:12px;margin:4px 0 10px}",
      "#" + idPrefix + "-lesson .le-icon{font-size:34px;line-height:1;width:48px;height:48px;border-radius:14px;background:#fff;border:2px solid #d9c4a3;display:flex;align-items:center;justify-content:center;flex:none}",
      "#" + idPrefix + "-lesson h2{margin:0;font-size:24px;line-height:1.2;color:#273b59}",
      "#" + idPrefix + "-lesson .le-passage{background:#fff;border:2px solid #d9c4a3;border-radius:16px;padding:14px 16px;font-size:17px;line-height:1.58;color:#2c2530;margin:8px 0 14px}",
      "#" + idPrefix + "-lesson .le-fact{background:#eef5fc;border-left:5px solid #2f5b8a;border-radius:10px;padding:10px 14px;font-size:15px;line-height:1.45;color:#1e3550;margin:10px 0 14px}",
      "#" + idPrefix + "-lesson .le-souvenir{background:linear-gradient(135deg,#fff6d6,#ffe69e);border:3px solid #c99224;border-radius:16px;padding:12px 16px;margin:10px 0 14px;display:flex;align-items:center;gap:12px;color:#523708;font-weight:800}",
      "#" + idPrefix + "-lesson .le-prompt{font-size:18px;font-weight:700;margin:10px 0 10px;color:#25202e}",
      "#" + idPrefix + "-lesson .le-choices{display:grid;gap:9px;margin:8px 0 12px}",
      "#" + idPrefix + "-lesson .le-choice{min-height:48px;padding:11px 16px;border-radius:14px;border:3px solid #cbb290;background:#fff;color:#2a2433;font:700 16px/1.3 system-ui,sans-serif;text-align:left;cursor:pointer;touch-action:manipulation}",
      "#" + idPrefix + "-lesson .le-choice:hover{background:#fff5e1;border-color:#2f5b8a}",
      "#" + idPrefix + "-lesson .le-choice.ok{background:#e2f6e5;border-color:#2c8a47;color:#184f28}",
      "#" + idPrefix + "-lesson .le-choice.no{background:#fde6e6;border-color:#b83b3b;color:#631c1c}",
      "#" + idPrefix + "-lesson .le-msg{min-height:24px;font-size:15px;font-weight:700;color:#273b59;margin:8px 0}",
      "#" + idPrefix + "-lesson .le-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}",
      "#" + idPrefix + "-lesson .le-btn{min-height:48px;padding:10px 20px;border-radius:14px;border:3px solid #2f5b8a;background:#2f5b8a;color:#fff;font:800 16px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
      "#" + idPrefix + "-lesson .le-btn.ghost{background:#fff;color:#2f5b8a}",
      "#" + idPrefix + "-lesson .le-btn.video{background:#a53c48;border-color:#842a34}",
      "#" + idPrefix + "-lesson .le-close{min-width:48px;min-height:48px;border-radius:999px;border:2px solid #8a5b35;background:#fff;color:#4a3320;font:800 20px/1 system-ui,sans-serif;cursor:pointer}",
      "#" + idPrefix + "-lesson .le-visual{background:#e9f3fb;border:2px solid #9abbd6;border-radius:16px;padding:10px 12px;margin:8px 0 12px}",
      "#" + idPrefix + "-lesson .le-visual svg{width:100%;height:auto;max-height:200px;display:block;border-radius:10px}",
      "#" + idPrefix + "-lesson .le-map-cap{font-size:13px;font-weight:700;color:#274463;margin-top:6px;text-align:center}",
      "#" + idPrefix + "-lesson .le-pin{cursor:pointer;transform-box:fill-box;transform-origin:center}",
      "#" + idPrefix + "-lesson .le-pin-pulse{animation:le-pulse 1.8s ease-in-out infinite}",
      "@keyframes le-pulse{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.35);opacity:.45}}",
      "#" + idPrefix + "-lesson .le-sent{border-radius:5px;padding:1px 2px;transition:background .25s ease}",
      "#" + idPrefix + "-lesson .le-sent.le-hl{background:#fff0b3;box-shadow:0 0 0 2px #f2cf66}",
      "@media (prefers-reduced-motion:reduce){#" + idPrefix + "-lesson .le-pin-pulse{animation:none}#" + idPrefix + "-lesson .le-sent{transition:none}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function createEngine(opts) {
    var prefix = (opts && opts.prefix) || "pe";
    var wallet = (opts && opts.wallet) || window.PEWallet;
    var rewards = (opts && Array.isArray(opts.readingPay) && opts.readingPay.length === 3) ? opts.readingPay.slice() : READING_PAY.slice();
    var onComplete = (opts && opts.onComplete) || function () {};
    var onClose = (opts && opts.onClose) || function () {};
    var onOpenVideo = (opts && opts.onOpenVideo) || null;
    var root = null;
    var active = null;
    var closedAt = 0;

    function ensureRoot() {
      injectCss(prefix);
      var id = prefix + "-lesson";
      root = document.getElementById(id);
      if (root) return root;
      root = document.createElement("div");
      root.id = id;
      root.setAttribute("role", "dialog");
      root.setAttribute("aria-modal", "true");
      root.innerHTML = '<div class="le-card"></div>';
      document.body.appendChild(root);
      root.addEventListener("click", function (ev) {
        if (ev.target === root) close();
      });
      return root;
    }

    function cardEl() {
      return ensureRoot().querySelector(".le-card");
    }

    function close() {
      if (!root) return;
      root.classList.remove("show");
      var was = active;
      active = null;
      closedAt = Date.now();
      onClose(was);
    }

    function splitSentences(text) {
      var s = String(text || "");
      var parts = [];
      var cur = "";
      var inQuote = false;
      for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        cur += ch;
        if (ch === '"' || ch === "\u201c" || ch === "\u201d") {
          var wasInQuote = inQuote;
          inQuote = ch === "\u201c" ? true : (ch === "\u201d" ? false : !inQuote);
          if (wasInQuote && !inQuote) {
            var prevCh = i > 0 ? s[i - 1] : "";
            var afterQ = s[i + 1];
            if ((prevCh === "." || prevCh === "!" || prevCh === "?") && (!afterQ || /^\s+[A-Z0-9"\u201c]/.test(s.slice(i + 1)))) {
              parts.push(cur);
              cur = "";
            }
          }
          continue;
        }
        if (!inQuote && (ch === "." || ch === "!" || ch === "?")) {
          var next = s[i + 1];
          if (!next || /\s/.test(next)) {
            if (ch === "." && /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|Gen|Gov|Sen|Rep|Capt|Col|Rev|Vol|No|vs|etc|e\.g|i\.e|a\.m|p\.m|U\.S|U\.K)\.$/i.test(cur)) {
              continue;
            }
            parts.push(cur);
            cur = "";
          }
        }
      }
      if (cur.length) parts.push(cur);
      return parts.length ? parts : [s];
    }

    function passageHtml(text) {
      var parts = splitSentences(text);
      return parts.map(function (seg, i) {
        return '<span class="le-sent" data-sent-idx="' + i + '">' + esc(seg) + '</span>';
      }).join("");
    }

    function highlightSentence(card, queryText) {
      var sents = card.querySelectorAll(".le-passage .le-sent");
      if (!sents || !sents.length) return;
      var stop = { the: 1, and: 1, for: 1, with: 1, that: 1, this: 1, from: 1, are: 1, was: 1, were: 1, into: 1, near: 1, tap: 1 };
      var tokens = String(queryText || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(function (w) { return w.length > 2 && !stop[w]; });
      var bestIdx = -1, bestScore = 0;
      for (var i = 0; i < sents.length; i++) {
        sents[i].classList.remove("le-hl");
        var txt = (sents[i].textContent || "").toLowerCase();
        var sc = 0;
        for (var j = 0; j < tokens.length; j++) {
          if (txt.indexOf(tokens[j]) !== -1) sc++;
        }
        if (sc > bestScore) { bestScore = sc; bestIdx = i; }
      }
      if (bestIdx < 0 || bestScore <= 0) return;
      var target = sents[bestIdx];
      target.classList.add("le-hl");
      if (typeof target.scrollIntoView === "function") {
        var rm = !!(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        target.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "nearest" });
      }
    }

    function headHtml(item) {
      var ico = item.icon ? '<span class="le-icon" aria-hidden="true">' + esc(item.icon) + '</span>' : "";
      return '<div class="le-head">' + ico + '<h2>' + esc(item.title) + '</h2></div>';
    }

    function visualHtml(item) {
      if (!item) return "";
      var hasGeo = !!(item.map || item.visual || /map|north|south|east|west|river|harbor|coast|valley|mountain|route|island|colon(?:y|ies|ial)|fort|bridge|explorer|history/i.test((item.title || "") + " " + (item.fact || "")));
      if (!hasGeo) return "";
      if (item.visual && typeof item.visual === "string") {
        var safeVis = item.visual
          .replace(/<(script|style|iframe|object|embed|link|meta)\b[\s\S]*?(?:<\/\1>|\/?>)/gi, "")
          .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
          .replace(/\b(href|src|xlink:href)\s*=\s*(["'])?\s*(?:javascript|vbscript):[^"'>\s]*\2?/gi, "");
        if (!/^\s*<(?:svg|div|figure|img|p|span)\b/i.test(safeVis)) {
          safeVis = esc(safeVis);
        }
        return '<div class="le-visual">' + safeVis + '</div>';
      }
      var m = item.map && typeof item.map === "object" ? item.map : null;
      var pins = (m && Array.isArray(m.pins) && m.pins.length) ? m.pins : [
        { x: 110, y: 78, label: item.title || "Landmark", note: item.fact || item.guideNote || "Tap pins to inspect this geography stop." },
        { x: 220, y: 58, label: "Ridge / Harbor", note: "High ground and waterways shaped travel routes here." },
        { x: 315, y: 92, label: "Valley Crossing", note: "Settlers and travelers followed rivers to trade and meet." }
      ];
      var routeKey = String(item.id || item.title || "geo").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "geo";
      var routeId = prefix + "-route-" + routeKey;
      var routeD = pins.map(function (p, i) { return (i === 0 ? "M" : "L") + (+p.x || (100 + i * 95)) + "," + (+p.y || 75); }).join(" ");
      // JOH-84 Option B (John approved): the SMIL animateMotion route mover was flaky in Chrome inside the lesson card,
      // so the boat/lantern + halo now always render statically at Stop 1 (same as the Reduce Motion rendering).
      var isBoat = (m && (m.mover === "boat" || m.mover === "lantern"))
        ? m.mover === "boat"
        : /\b(?:harbor|boat|ship|river|coast|sea|island|cove|bay|sail|port|channel|tea\s+party)\b/i.test((item.title || "") + " " + (item.fact || ""));
      var moverIcon = isBoat ? "⛵" : "🏮";
      var firstPin = pins[0] || { x: 110, y: 78 };
      var mx = +firstPin.x || 110, my = +firstPin.y || 78;
      var moverSvg = '<g class="le-route-mover" data-route-id="' + routeId + '" aria-hidden="true">' +
          '<circle cx="' + mx + '" cy="' + my + '" r="10" fill="#fff4c2" opacity="0.55"></circle>' +
          '<text x="' + mx + '" y="' + (my + 5) + '" text-anchor="middle" font-size="15">' + moverIcon + '</text>' +
        '</g>';
      var pinSvg = pins.map(function (p, i) {
        var px = +p.x || (100 + i * 95), py = +p.y || 75;
        var note = esc(p.note || p.label || "");
        var lbl = esc(p.label || ("Stop " + (i + 1)));
        var matchAttr = p.match ? ' data-map-match="' + esc(p.match) + '"' : "";
        return '<g class="le-pin" data-map-note="' + note + '"' + matchAttr + '>' +
          '<circle class="le-pin-pulse" cx="' + px + '" cy="' + py + '" r="13" fill="#ff7aa8" opacity="0.45"></circle>' +
          '<circle cx="' + px + '" cy="' + py + '" r="7" fill="#c7356e" stroke="#fff" stroke-width="2"></circle>' +
          '<text x="' + px + '" y="' + (py - 12) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#1e3550">' + lbl + '</text>' +
          '</g>';
      }).join("");
      var titleCap = esc((m && m.caption) || "Interactive route map — tap a pin to explore");
      return '<div class="le-visual" role="region" aria-label="Interactive geography map">' +
        '<svg viewBox="0 0 420 140" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="le-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#bfe4ff"/><stop offset="100%" stop-color="#87c5ee"/></linearGradient></defs>' +
        '<rect width="420" height="140" fill="url(#le-sea)"/>' +
        '<path d="M0,108 Q85,52 175,78 T340,60 L420,92 L420,140 L0,140 Z" fill="#a8d88e" stroke="#5d9448" stroke-width="2"/>' +
        '<path d="M35,126 Q135,96 230,106 T395,88" fill="none" stroke="#4ba3d9" stroke-width="5" stroke-linecap="round" opacity="0.8"/>' +
        '<path id="' + routeId + '" class="le-route-path" d="' + routeD + '" fill="none" stroke="#c7356e" stroke-width="2.5" stroke-dasharray="6,5"/>' +
        moverSvg +
        pinSvg +
        '<text x="392" y="22" text-anchor="middle" font-size="11" font-weight="800" fill="#1e3550">N ▲</text>' +
        '</svg>' +
        '<div class="le-map-cap" data-map-cap>' + titleCap + '</div>' +
        '</div>';
    }

    function render() {
      if (!active) return;
      var card = cardEl();
      var item = active.item;
      var badge = active.mode === "proof"
        ? "Practice Proof · 0 coins"
        : active.mode === "talk"
          ? "Town Guide"
          : active.phase === "read"
            ? "Reading Stop"
            : "Question " + (Math.min(active.idx + 1, active.questions.length)) + " of " + active.questions.length;
      var videoBtn = (item.videoId && onOpenVideo) ? '<button type="button" class="le-btn video" data-act="video">Watch Video (0 coins)</button>' : "";

      if (active.phase === "talk") {
        card.innerHTML =
          '<div class="le-top"><span class="le-badge">' + esc(badge) + '</span>' +
          '<button type="button" class="le-close" data-act="close" aria-label="Close">×</button></div>' +
          headHtml(item) +
          visualHtml(item) +
          '<div class="le-passage">' + esc(item.message) + '</div>' +
          (item.fact ? '<div class="le-fact"><b>History note:</b> ' + esc(item.fact) + '</div>' : "") +
          '<div class="le-actions">' +
          '<button type="button" class="le-btn" data-act="close">Keep Exploring</button>' +
          '</div>';
      } else if (active.phase === "read") {
        card.innerHTML =
          '<div class="le-top"><span class="le-badge">' + esc(badge) + '</span>' +
          '<button type="button" class="le-close" data-act="close" aria-label="Close">×</button></div>' +
          headHtml(item) +
          visualHtml(item) +
          (item.guideNote ? '<div class="le-fact">' + esc(item.guideNote) + '</div>' : "") +
          '<div class="le-passage">' + passageHtml(item.passage) + '</div>' +
          (item.fact ? '<div class="le-fact"><b>History fact:</b> ' + esc(item.fact) + '</div>' : "") +
          '<div class="le-actions">' +
          '<button type="button" class="le-btn" data-act="start">Start Questions</button>' +
          videoBtn +
          '<button type="button" class="le-btn ghost" data-act="close">Keep Exploring</button>' +
          '</div>';
      } else if (active.phase === "teach") {
        card.innerHTML =
          '<div class="le-top"><span class="le-badge">' + esc(badge) + '</span>' +
          '<button type="button" class="le-close" data-act="close" aria-label="Close">×</button></div>' +
          headHtml(item) +
          '<div class="le-fact">' + esc(item.teach) + '</div>' +
          '<div class="le-actions">' +
          '<button type="button" class="le-btn" data-act="practice">Try Practice (0 coins)</button>' +
          videoBtn +
          '<button type="button" class="le-btn ghost" data-act="close">Close</button>' +
          '</div>';
      } else if (active.phase === "quiz" || active.phase === "practice") {
        var q = active.current;
        var choiceHtml = q.choices.map(function (c, i) {
          var cls = "le-choice";
          if (active.answered) {
            if (i === q.answer) cls += " ok";
            else if (i === active.picked) cls += " no";
          }
          return '<button type="button" class="' + cls + '" data-choice="' + i + '"' + (active.answered ? " disabled" : "") + '>' + esc(c) + '</button>';
        }).join("");
        card.innerHTML =
          '<div class="le-top"><span class="le-badge">' + esc(badge) + '</span>' +
          '<button type="button" class="le-close" data-act="close" aria-label="Close">×</button></div>' +
          headHtml(item) +
          '<div class="le-prompt">' + esc(q.prompt) + '</div>' +
          '<div class="le-choices">' + choiceHtml + '</div>' +
          '<div class="le-msg">' + esc(active.msg || "") + '</div>' +
          '<div class="le-actions">' +
          (active.answered ? '<button type="button" class="le-btn" data-act="next">' + (active.idx + 1 < active.questions.length ? "Next Question" : "Finish") + '</button>' : "") +
          (item.passage && active.mode === "reading" ? '<button type="button" class="le-btn ghost" data-act="reread">Re-read Passage</button>' : "") +
          videoBtn +
          '</div>';
      } else if (active.phase === "done") {
        var rewardNote = active.mode === "proof"
          ? "Practice proof complete! (0 coins for proofs.)"
          : (active.earned > 0
            ? "You earned +" + active.earned + " coins!"
            : "Great review! (Already collected the coins for this reading stop.)");
        var souvHtml = active.bonusNote
          ? '<div class="le-souvenir"><span style="font-size:32px">🪶</span><div>' + esc(active.bonusNote) + '</div></div>'
          : "";
        card.innerHTML =
          '<div class="le-top"><span class="le-badge">' + esc(item.title) + ' · Complete</span>' +
          '<button type="button" class="le-close" data-act="close" aria-label="Close">×</button></div>' +
          headHtml({ icon: active.bonusNote ? "🎉" : "⭐", title: "Well done!" }) +
          '<div class="le-fact">' + esc(rewardNote) + '</div>' +
          souvHtml +
          (item.fact ? '<div class="le-passage">' + esc(item.fact) + '</div>' : "") +
          '<div class="le-actions">' +
          '<button type="button" class="le-btn" data-act="close">Back to Sunridge</button>' +
          videoBtn +
          '</div>';
      }

      bind(card);
    }

    function bind(card) {
      var capEl = card.querySelector("[data-map-cap]");
      if (capEl) {
        card.querySelectorAll("[data-map-note]").forEach(function (pin) {
          pin.onclick = function () {
            var note = pin.getAttribute("data-map-note") || "";
            capEl.textContent = note;
            var match = pin.getAttribute("data-map-match") || note;
            highlightSentence(card, match);
          };
        });
      }
      card.querySelectorAll("[data-act]").forEach(function (el) {
        el.onclick = function () {
          var act = el.getAttribute("data-act");
          if (act === "close") close();
          else if (act === "start") {
            active.phase = "quiz";
            active.idx = 0;
            active.current = mix(active.questions[0]);
            active.answered = false;
            active.picked = -1;
            active.msg = "";
            render();
          } else if (act === "reread") {
            active.phase = "read";
            render();
          } else if (act === "practice") {
            active.phase = "practice";
            active.idx = 0;
            active.current = mix(active.questions[0]);
            active.answered = false;
            active.picked = -1;
            active.msg = "";
            render();
          } else if (act === "next") {
            if (active.idx + 1 < active.questions.length) {
              active.idx++;
              active.current = mix(active.questions[active.idx]);
              active.answered = false;
              active.picked = -1;
              active.msg = "";
              render();
            } else {
              active.phase = "done";
              var extra = onComplete({
                id: active.item.id,
                mode: active.mode,
                earned: active.earned,
                correct: active.correct,
                total: active.questions.length
              });
              if (extra && extra.note) active.bonusNote = extra.note;
              render();
            }
          } else if (act === "video" && active.item.videoId && onOpenVideo) {
            onOpenVideo(active.item.videoId);
          }
        };
      });

      card.querySelectorAll("[data-choice]").forEach(function (el) {
        el.onclick = function () {
          answer(parseInt(el.getAttribute("data-choice"), 10));
        };
      });
    }

    function answer(choiceIdx) {
      if (!active || active.answered || (active.phase !== "quiz" && active.phase !== "practice")) return false;
      active.answered = true;
      active.picked = choiceIdx;
      var ok = choiceIdx === active.current.answer;
      if (ok) {
        active.correct++;
        var pay = 0;
        if (active.mode === "reading" && !active.alreadyPaid) {
          var stepIdx = Math.min(active.idx, rewards.length - 1);
          if (!active.paidSteps[stepIdx]) {
            pay = rewards[stepIdx];
            active.paidSteps[stepIdx] = true;
            if (wallet && typeof wallet.award === "function") wallet.award(pay);
            active.earned += pay;
          }
        }
        active.msg = pay > 0
          ? "Correct! +" + pay + " coins. " + (active.current.teach || "")
          : "Correct! " + (active.current.teach || "");
      } else {
        active.msg = "Good try! " + (active.current.teach || ("The answer is: " + active.current.choices[active.current.answer] + "."));
      }
      render();
      return ok;
    }

    function openReading(item, opts2) {
      ensureRoot();
      active = {
        mode: "reading",
        item: item,
        questions: (item.questions || []).slice(),
        phase: "read",
        idx: 0,
        current: null,
        answered: false,
        picked: -1,
        correct: 0,
        earned: 0,
        paidSteps: {},
        alreadyPaid: !!(opts2 && opts2.alreadyPaid),
        msg: "",
        bonusNote: ""
      };
      root.classList.add("show");
      render();
      return true;
    }

    function openProof(item) {
      ensureRoot();
      active = {
        mode: "proof",
        item: item,
        questions: (item.questions || []).slice(),
        phase: "teach",
        idx: 0,
        current: null,
        answered: false,
        picked: -1,
        correct: 0,
        earned: 0,
        paidSteps: {},
        alreadyPaid: true,
        msg: "",
        bonusNote: ""
      };
      root.classList.add("show");
      render();
      return true;
    }

    function openTalk(item) {
      ensureRoot();
      active = {
        mode: "talk",
        item: item,
        questions: [],
        phase: "talk",
        idx: 0,
        current: null,
        answered: false,
        picked: -1,
        correct: 0,
        earned: 0,
        paidSteps: {},
        alreadyPaid: true,
        msg: "",
        bonusNote: ""
      };
      root.classList.add("show");
      render();
      return true;
    }

    return {
      openReading: openReading,
      openProof: openProof,
      openTalk: openTalk,
      answer: answer,
      close: close,
      recentlyClosed: function (ms) { return Date.now() - closedAt < (ms || 180); },
      isOpen: function () { return !!(root && root.classList.contains("show")); },
      current: function () { return active; },
      answerKey: function () { return active && active.current ? active.current.answer : null; },
      mix: mix,
      wordCount: wordCount,
      readingPay: function () { return rewards.slice(); }
    };
  }

  window.PELessonEngine = {
    create: createEngine,
    READING_PAY: READING_PAY.slice(),
    mix: mix,
    wordCount: wordCount
  };
})();
