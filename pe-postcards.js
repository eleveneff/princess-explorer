/* JOH-59: Princess Explorer lightweight 9-item Postcard & Sticker-Book Tracker.
   3 collectibles per zone across Frostmere, Blossomvale, and Coral Cove.
   Persisted in localStorage; celebrates completion with a crown reward.
   Respects prefers-reduced-motion and window.__videoPause. */
(function () {
  "use strict";
  const STORAGE_KEY = "pe_postcards_v1";

  const ZONES = [
    { id: "frostmere", name: "Frostmere", accent: "#7eb6f2", bg: "#eef6ff", text: "#1d3a5c" },
    { id: "blossomvale", name: "Blossomvale", accent: "#e7a0b8", bg: "#fff4f8", text: "#5a3040" },
    { id: "cove", name: "Coral Cove", accent: "#2f9fd4", bg: "#ecfbff", text: "#14344a" }
  ];

  const ITEMS = [
    { id: "fm_aurora", zone: "frostmere", icon: "🌌", title: "Aurora Ribbon", hint: "Near Aurora's cabin" },
    { id: "fm_penguin", zone: "frostmere", icon: "🐧", title: "Ice Penguin", hint: "By the frozen cove" },
    { id: "fm_snowflake", zone: "frostmere", icon: "❄️", title: "Crystal Snowflake", hint: "Near the Aurora Gate" },
    { id: "bv_honey", zone: "blossomvale", icon: "🍯", title: "Honeybee Jar", hint: "By the garden pond" },
    { id: "bv_blossom", zone: "blossomvale", icon: "🌸", title: "Petal Postcard", hint: "At the flower bed" },
    { id: "bv_bunny", zone: "blossomvale", icon: "🐰", title: "Clover Bunny", hint: "Near the cozy burrow" },
    { id: "cc_shell", zone: "cove", icon: "🐚", title: "Pearl Conch", hint: "At the shell garden" },
    { id: "cc_compass", zone: "cove", icon: "🧭", title: "Brass Compass", hint: "By the compass rose" },
    { id: "cc_tide", zone: "cove", icon: "⭐", title: "Starfish Stamp", hint: "At the tide pools" }
  ];

  const ITEM_BY_ID = Object.create(null);
  for (let i = 0; i < ITEMS.length; i++) ITEM_BY_ID[ITEMS[i].id] = ITEMS[i];

  function motionPaused() {
    if (typeof window === "undefined") return true;
    if (window.__videoPause || window.__reduceMotion || window.__peReducedMotion) return true;
    try {
      const pe = window.PrincessExplorer;
      if (pe && pe.reduceMotion) return true;
      const st = pe && pe.state && pe.state();
      if (st && (st.reduceMotion === true || st.reducedMotion === true)) return true;
    } catch (_) { /* ignore */ }
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    } catch (_) { /* ignore */ }
    return false;
  }

  function isAudioMuted() {
    if (typeof window === "undefined") return true;
    try {
      if (window.PESfx && typeof window.PESfx.muted === "function" && window.PESfx.muted()) return true;
    } catch (_) { /* ignore */ }
    try {
      if (typeof document !== "undefined") {
        const btn = document.getElementById("sound");
        if (btn && /off/i.test(btn.textContent || "")) return true;
      }
    } catch (_) { /* ignore */ }
    try {
      const pe = window.PrincessExplorer;
      const st = pe && pe.state && pe.state();
      if (st && st.sound === false) return true;
    } catch (_) { /* ignore */ }
    return false;
  }

  function loadState() {
    const empty = { collected: {}, crownShown: 0 };
    if (typeof localStorage === "undefined") return empty;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return empty;
      const cleaned = {};
      if (parsed.collected && typeof parsed.collected === "object") {
        for (let i = 0; i < ITEMS.length; i++) {
          const id = ITEMS[i].id;
          if (parsed.collected[id]) cleaned[id] = 1;
        }
      }
      return { collected: cleaned, crownShown: parsed.crownShown ? 1 : 0 };
    } catch (_) {
      return empty;
    }
  }

  function saveState(st) {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        collected: st.collected,
        crownShown: st.crownShown ? 1 : 0
      }));
    } catch (_) { /* storage full or restricted */ }
  }

  let state = loadState();
  let toastTimer = 0;
  let crownTimer = 0;
  let crownAutoCloseTimer = 0;
  let sparkleTimer = 0;
  let crownAudioTimer = 0;
  let crownAudioCtx = null;
  let disposed = false;
  const listeners = [];
  let exitObs = null;
  let bodyObs = null;

  function track(target, type, fn, opts) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, opts);
    listeners.push([target, type, fn, opts]);
  }

  function stats() {
    const ids = [];
    for (let i = 0; i < ITEMS.length; i++) {
      if (state.collected[ITEMS[i].id]) ids.push(ITEMS[i].id);
    }
    const total = ITEMS.length;
    const count = ids.length;
    return { count, total, complete: count === total, ids, crownClaimed: !!state.crownShown };
  }

  function has(id) {
    return !!state.collected[id];
  }

  function ensureUI() {
    if (disposed || typeof document === "undefined" || !document.body) return;
    if (document.getElementById("pe-postcards-css")) return;

    const style = document.createElement("style");
    style.id = "pe-postcards-css";
    style.textContent = [
      "#pe-postcards-btn{position:fixed;top:12px;right:198px;z-index:20;height:48px;padding:0 14px;border-radius:999px;border:3px solid #f0b840;background:#fffaf0;color:#4f3518;font:700 15px/1 Trebuchet MS,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 0 rgba(0,0,0,.14);cursor:pointer;box-sizing:border-box}",
      "#pe-postcards-btn.done{background:#fff3c4;border-color:#d89010}",
      "#pe-postcards-btn.pe-sparkle{animation:pePostcardBtnPop .55s ease-out both}",
      "#pe-postcards-btn.pe-sparkle::after{content:\"✨\";position:absolute;top:-10px;right:-6px;font-size:18px;line-height:1;pointer-events:none;animation:pePostcardSparkle .7s ease-out both}",
      "@keyframes pePostcardBtnPop{0%{transform:scale(1);box-shadow:0 3px 0 rgba(0,0,0,.14),0 0 0 0 rgba(255,210,77,.85)}40%{transform:scale(1.1);box-shadow:0 3px 0 rgba(0,0,0,.14),0 0 0 10px rgba(255,210,77,0)}100%{transform:scale(1);box-shadow:0 3px 0 rgba(0,0,0,.14),0 0 0 0 rgba(255,210,77,0)}}",
      "@keyframes pePostcardSparkle{0%{transform:scale(.4) translateY(6px) rotate(-20deg);opacity:0}35%{transform:scale(1.25) translateY(-4px) rotate(12deg);opacity:1}100%{transform:scale(.85) translateY(-14px) rotate(28deg);opacity:0}}",
      "body.a35 #pe-postcards-btn{display:none!important}",
      /* Clear #castle-exit-btn.show (index.html:8036, right:210px + ~253.5px wide = ~463.5px) with ~24.5px gap on 1194x834 & 1440x900; 488px overlapped #quest-btn by 2.5px at 1194x834, 480px keeps >=5px on both sides */
      "@media (min-width:1101px){body:has(#castle-exit-btn.show) #pe-postcards-btn,body.pe-has-exit #pe-postcards-btn{right:480px}}",
      "@media (max-width:480px){#pe-postcards-btn{top:auto;bottom:210px;left:8px;right:auto;min-height:44px;height:44px;padding:0 10px;font-size:13px;border-width:2px;white-space:nowrap}}",
      "#pe-postcards-modal{position:fixed;inset:0;z-index:55;background:rgba(44,28,54,.42);display:none;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}",
      "#pe-postcards-modal.show{display:flex}",
      "#pe-postcards-modal .book{width:min(760px,95vw);max-height:min(88vh,640px);overflow:auto;background:#fff9ee;border:6px solid #d9a036;border-radius:20px;padding:14px 16px;color:#3d2b1f;font-family:Trebuchet MS,sans-serif;box-sizing:border-box}",
      "#pe-postcards-modal header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}",
      "#pe-postcards-modal h2{margin:0;font-size:22px}",
      "#pe-postcards-modal .close{min-height:40px;padding:0 14px;border-radius:12px;border:3px solid #a06b22;background:#fff;font:700 15px Trebuchet MS,sans-serif;color:#3d2b1f;cursor:pointer}",
      "#pe-postcards-modal .progress{font-weight:700;font-size:14px;margin-bottom:10px}",
      "#pe-postcards-modal .bar{height:12px;border-radius:999px;background:#efe0c2;overflow:hidden;border:2px solid #d9a036;margin-bottom:12px}",
      "#pe-postcards-modal .fill{height:100%;background:linear-gradient(90deg,#f5b942,#ff7ac8);width:0%}",
      "#pe-postcards-modal .zone{border:3px solid var(--za);background:var(--zb);color:var(--zt);border-radius:14px;padding:10px;margin-bottom:10px}",
      "#pe-postcards-modal .zone h3{margin:0 0 8px;font-size:16px;display:flex;justify-content:space-between}",
      "#pe-postcards-modal .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
      "@media (max-width:520px){#pe-postcards-modal .grid{grid-template-columns:1fr}}",
      "#pe-postcards-modal .card{background:rgba(255,255,255,.78);border:2px dashed var(--za);border-radius:12px;padding:8px;text-align:center;font-size:13px;opacity:.76}",
      "#pe-postcards-modal .card.got{border-style:solid;background:#fff;opacity:1;box-shadow:0 2px 0 rgba(0,0,0,.08)}",
      "#pe-postcards-modal .ico{font-size:28px;line-height:1.1;margin-bottom:4px}",
      "#pe-postcards-modal .ttl{font-weight:700;font-size:14px}",
      "#pe-postcards-modal .hint{font-size:12px;opacity:.82;margin-top:2px}",
      "#pe-postcards-toast{position:fixed;left:50%;top:72px;transform:translateX(-50%);z-index:56;background:#fffaf0;border:3px solid #f0b840;border-radius:999px;padding:8px 16px;font:700 15px Trebuchet MS,sans-serif;color:#4f3518;display:none;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.16);max-width:calc(100vw - 24px);text-align:center}",
      "#pe-postcards-toast.show{display:block}",
      "#pe-postcards-crown{position:fixed;inset:0;z-index:60;background:rgba(44,24,60,.52);display:none;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}",
      "#pe-postcards-crown.show{display:flex}",
      "#pe-postcards-crown .panel{background:#fff8e1;border:6px solid #e0a820;border-radius:22px;padding:20px 24px;max-width:min(360px,calc(100vw - 32px));box-sizing:border-box;text-align:center;color:#4f3518;font-family:Trebuchet MS,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.28)}",
      "#pe-postcards-crown .ribbon{display:inline-block;margin-bottom:8px;padding:3px 12px;border-radius:999px;background:#ffd966;border:2px solid #c98f18;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#4f3518}",
      "#pe-postcards-crown .big{font-size:56px;line-height:1.1;margin-bottom:6px}",
      "#pe-postcards-crown.motion .panel{animation:peCrownPanelIn .35s ease-out both}",
      "#pe-postcards-crown.motion .big{animation:peCrownPop .65s ease-out both}",
      "@keyframes peCrownPanelIn{0%{transform:scale(.92) translateY(10px);opacity:0}100%{transform:scale(1) translateY(0);opacity:1}}",
      "@keyframes peCrownPop{0%{transform:scale(.6) rotate(-10deg);opacity:.2}70%{transform:scale(1.12) rotate(4deg);opacity:1}100%{transform:scale(1) rotate(0deg);opacity:1}}",
      "#pe-postcards-crown button{margin-top:12px;min-height:44px;padding:0 18px;border-radius:12px;border:3px solid #a06b22;background:#ffd966;color:#3d2b1f;font:700 16px Trebuchet MS,sans-serif;cursor:pointer}",
      "@media (prefers-reduced-motion:reduce){#pe-postcards-btn.pe-sparkle,#pe-postcards-btn.pe-sparkle::after,#pe-postcards-crown.motion .panel,#pe-postcards-crown.motion .big{animation:none!important}}"
    ].join("");
    document.head.appendChild(style);

    const btn = document.createElement("button");
    btn.id = "pe-postcards-btn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Open postcard sticker book");
    document.body.appendChild(btn);
    track(btn, "click", () => toggle());

    const modal = document.createElement("div");
    modal.id = "pe-postcards-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Postcard Sticker Book");
    const book = document.createElement("div");
    book.className = "book";
    const hdr = document.createElement("header");
    const h2 = document.createElement("h2");
    h2.textContent = "Postcard Sticker Book";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close";
    closeBtn.id = "pe-postcards-x";
    closeBtn.textContent = "Close";
    hdr.appendChild(h2);
    hdr.appendChild(closeBtn);
    const progDiv = document.createElement("div");
    progDiv.className = "progress";
    progDiv.id = "pe-postcards-prog";
    const barDiv = document.createElement("div");
    barDiv.className = "bar";
    const fillDiv = document.createElement("div");
    fillDiv.className = "fill";
    fillDiv.id = "pe-postcards-fill";
    barDiv.appendChild(fillDiv);
    const zonesDiv = document.createElement("div");
    zonesDiv.id = "pe-postcards-zones";
    book.appendChild(hdr);
    book.appendChild(progDiv);
    book.appendChild(barDiv);
    book.appendChild(zonesDiv);
    modal.appendChild(book);
    document.body.appendChild(modal);
    track(modal, "click", (ev) => {
      if (ev.target === modal || (ev.target && ev.target.id === "pe-postcards-x")) close();
    });

    const toast = document.createElement("div");
    toast.id = "pe-postcards-toast";
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);

    const crown = document.createElement("div");
    crown.id = "pe-postcards-crown";
    crown.setAttribute("role", "dialog");
    crown.setAttribute("aria-label", "Royal Explorer Crown Unlocked");
    const panel = document.createElement("div");
    panel.className = "panel";
    const ribbon = document.createElement("div");
    ribbon.className = "ribbon";
    ribbon.textContent = "9/9 Postcards Complete";
    const big = document.createElement("div");
    big.className = "big";
    big.setAttribute("aria-hidden", "true");
    big.textContent = "👑";
    const cTitle = document.createElement("h2");
    cTitle.textContent = "Royal Explorer Crown!";
    const cBody = document.createElement("p");
    cBody.textContent = "You collected all 9 postcards across Frostmere, Blossomvale, and Coral Cove!";
    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.id = "pe-postcards-crown-ok";
    okBtn.textContent = "Yay!";
    panel.appendChild(ribbon);
    panel.appendChild(big);
    panel.appendChild(cTitle);
    panel.appendChild(cBody);
    panel.appendChild(okBtn);
    crown.appendChild(panel);
    document.body.appendChild(crown);
    track(crown, "click", (ev) => {
      if (ev.target === crown || (ev.target && ev.target.id === "pe-postcards-crown-ok")) {
        hideCrown();
      }
    });

    watchExitBtn();
    render();
  }

  function syncExitClass(btn) {
    if (typeof document === "undefined" || !document.body) return;
    document.body.classList.toggle("pe-has-exit", !!(btn && btn.classList && btn.classList.contains("show")));
  }

  function watchExitBtn() {
    if (disposed || typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const attach = (btn) => {
      syncExitClass(btn);
      if (exitObs) exitObs.disconnect();
      exitObs = new MutationObserver(() => syncExitClass(btn));
      exitObs.observe(btn, { attributes: true, attributeFilter: ["class"] });
    };
    const existing = document.getElementById("castle-exit-btn");
    if (existing) {
      attach(existing);
      return;
    }
    if (bodyObs || !document.body) return;
    bodyObs = new MutationObserver(() => {
      const btn = document.getElementById("castle-exit-btn");
      if (btn) {
        bodyObs.disconnect();
        bodyObs = null;
        attach(btn);
      }
    });
    bodyObs.observe(document.body, { childList: true });
  }

  function render() {
    if (typeof document === "undefined") return;
    const s = stats();
    const btn = document.getElementById("pe-postcards-btn");
    if (btn) {
      btn.textContent = (s.complete ? "👑 " : "📮 ") + "Book " + s.count + "/" + s.total;
      btn.classList.toggle("done", s.complete);
    }
    const prog = document.getElementById("pe-postcards-prog");
    if (prog) {
      prog.textContent = s.complete
        ? "All 9 postcards collected! Royal Explorer Crown earned."
        : s.count + " of " + s.total + " postcards collected across 3 kingdoms";
    }
    const fill = document.getElementById("pe-postcards-fill");
    if (fill) {
      fill.style.width = Math.round((s.count / s.total) * 100) + "%";
      fill.style.transition = motionPaused() ? "none" : "width .35s ease";
    }
    const zonesEl = document.getElementById("pe-postcards-zones");
    if (zonesEl) {
      zonesEl.textContent = "";
      ZONES.forEach((z) => {
        const zItems = ITEMS.filter((it) => it.zone === z.id);
        const zGot = zItems.filter((it) => state.collected[it.id]).length;
        const section = document.createElement("section");
        section.className = "zone";
        if (section.style && section.style.setProperty) {
          section.style.setProperty("--za", z.accent);
          section.style.setProperty("--zb", z.bg);
          section.style.setProperty("--zt", z.text);
        }
        const h3 = document.createElement("h3");
        const zName = document.createElement("span");
        zName.textContent = z.name;
        const zCount = document.createElement("span");
        zCount.textContent = zGot + "/" + zItems.length;
        h3.appendChild(zName);
        h3.appendChild(zCount);
        const grid = document.createElement("div");
        grid.className = "grid";
        zItems.forEach((it) => {
          const got = !!state.collected[it.id];
          const card = document.createElement("div");
          card.className = "card" + (got ? " got" : "");
          card.setAttribute("data-postcard", it.id);
          const ico = document.createElement("div");
          ico.className = "ico";
          ico.setAttribute("aria-hidden", "true");
          ico.textContent = got ? it.icon : "❔";
          const ttl = document.createElement("div");
          ttl.className = "ttl";
          ttl.textContent = it.title;
          const hint = document.createElement("div");
          hint.className = "hint";
          hint.textContent = got ? "Collected!" : it.hint;
          card.appendChild(ico);
          card.appendChild(ttl);
          card.appendChild(hint);
          grid.appendChild(card);
        });
        section.appendChild(h3);
        section.appendChild(grid);
        zonesEl.appendChild(section);
      });
    }
  }

  function showToast(msg) {
    if (typeof document === "undefined") return;
    const el = document.getElementById("pe-postcards-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), motionPaused() ? 1600 : 2600);
  }

  function triggerBtnSparkle() {
    if (disposed || motionPaused() || typeof document === "undefined") return false;
    const btn = document.getElementById("pe-postcards-btn");
    if (!btn || !btn.classList) return false;
    clearTimeout(sparkleTimer);
    btn.classList.remove("pe-sparkle");
    try { void btn.offsetWidth; } catch (_) { /* ignore */ }
    btn.classList.add("pe-sparkle");
    sparkleTimer = setTimeout(() => {
      sparkleTimer = 0;
      if (btn && btn.classList) btn.classList.remove("pe-sparkle");
    }, 750);
    return true;
  }

  function closeCrownAudio() {
    clearTimeout(crownAudioTimer);
    crownAudioTimer = 0;
    if (crownAudioCtx) {
      const ctx = crownAudioCtx;
      crownAudioCtx = null;
      try {
        if (typeof ctx.close === "function" && ctx.state !== "closed") {
          const p = ctx.close();
          if (p && typeof p.catch === "function") p.catch(() => { /* ignore */ });
        }
      } catch (_) { /* ignore */ }
    }
  }

  function playCrownChime() {
    if (disposed || isAudioMuted() || typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (typeof AudioCtx !== "function") return false;
    try {
      closeCrownAudio();
      const ctx = new AudioCtx();
      crownAudioCtx = ctx;
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        const p = ctx.resume();
        if (p && typeof p.catch === "function") p.catch(() => { /* ignore */ });
      }
      const now = typeof ctx.currentTime === "number" ? ctx.currentTime : 0;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = now + i * 0.11;
        osc.type = i === notes.length - 1 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(notes[i], t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.075, t0 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.38);
      }
      crownAudioTimer = setTimeout(closeCrownAudio, 1200);
      return true;
    } catch (_) {
      closeCrownAudio();
      return false;
    }
  }

  function hideCrown() {
    clearTimeout(crownTimer);
    crownTimer = 0;
    clearTimeout(crownAutoCloseTimer);
    crownAutoCloseTimer = 0;
    if (typeof document === "undefined") return;
    const el = document.getElementById("pe-postcards-crown");
    if (el && el.classList) {
      el.classList.remove("show");
      el.classList.remove("motion");
    }
  }

  function showCrown() {
    if (disposed || typeof document === "undefined") return;
    const el = document.getElementById("pe-postcards-crown");
    if (!el) return;
    const paused = motionPaused();
    el.classList.toggle("motion", !paused);
    el.classList.add("show");
    clearTimeout(crownTimer);
    clearTimeout(crownAutoCloseTimer);
    if (!paused) {
      crownTimer = setTimeout(() => {
        crownTimer = 0;
        el.classList.remove("motion");
      }, 800);
    }
    crownAutoCloseTimer = setTimeout(() => {
      hideCrown();
    }, 6500);
    playCrownChime();
  }

  function collect(id) {
    const item = ITEM_BY_ID[id];
    if (!item) return { ok: false, reason: "unknown_id", ...stats() };
    if (state.collected[id]) return { ok: true, already: true, ...stats() };
    state.collected[id] = 1;
    const s = stats();
    let unlockedCrown = false;
    if (s.complete && !state.crownShown) {
      state.crownShown = 1;
      unlockedCrown = true;
    }
    saveState(state);
    render();
    triggerBtnSparkle();
    showToast("Postcard found: " + item.icon + " " + item.title + " (" + s.count + "/" + s.total + ")");
    if (unlockedCrown) showCrown();
    return { ok: true, already: false, unlockedCrown, item: { ...item }, ...stats() };
  }

  function open() {
    ensureUI();
    render();
    const m = document.getElementById("pe-postcards-modal");
    if (m) m.classList.add("show");
  }

  function close() {
    if (typeof document === "undefined") return;
    const m = document.getElementById("pe-postcards-modal");
    if (m) m.classList.remove("show");
  }

  function toggle() {
    if (typeof document === "undefined") return;
    const m = document.getElementById("pe-postcards-modal");
    if (m && m.classList.contains("show")) close();
    else open();
  }

  function reset() {
    state = { collected: {}, crownShown: 0 };
    saveState(state);
    clearTimeout(sparkleTimer);
    sparkleTimer = 0;
    if (typeof document !== "undefined") {
      const btn = document.getElementById("pe-postcards-btn");
      if (btn && btn.classList) btn.classList.remove("pe-sparkle");
    }
    hideCrown();
    closeCrownAudio();
    render();
    return stats();
  }

  function dispose() {
    disposed = true;
    clearTimeout(toastTimer);
    toastTimer = 0;
    clearTimeout(crownTimer);
    crownTimer = 0;
    clearTimeout(crownAutoCloseTimer);
    crownAutoCloseTimer = 0;
    clearTimeout(sparkleTimer);
    sparkleTimer = 0;
    closeCrownAudio();
    for (let i = 0; i < listeners.length; i++) {
      const [t, type, fn, opts] = listeners[i];
      try { t.removeEventListener(type, fn, opts); } catch (_) { /* ignore */ }
    }
    listeners.length = 0;
    if (exitObs) { exitObs.disconnect(); exitObs = null; }
    if (bodyObs) { bodyObs.disconnect(); bodyObs = null; }
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.remove("pe-has-exit");
    }
    if (typeof document !== "undefined") {
      ["pe-postcards-css", "pe-postcards-btn", "pe-postcards-modal", "pe-postcards-toast", "pe-postcards-crown"].forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    }
  }

  const api = {
    version: "1.0.0",
    storageKey: STORAGE_KEY,
    zones: ZONES.map((z) => ({ ...z })),
    items: ITEMS.map((it) => ({ ...it })),
    get: stats,
    collected: stats,
    has,
    collect,
    open,
    close,
    toggle,
    reset,
    crownClaimed: () => !!state.crownShown,
    dispose
  };

  if (typeof window !== "undefined") {
    const pe = window.PrincessExplorer || (window.PrincessExplorer = {});
    pe.postcards = api;
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") {
        track(document, "DOMContentLoaded", ensureUI, { once: true });
      } else {
        ensureUI();
      }
    }
  }
})();
