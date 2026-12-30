/* Clears stuck walk keys, the joystick, and focus when the page or a screen changes. */
(function () {
  const extras = [];
  let busy = false;
  function reset(reason) {
    if (busy) return;
    busy = true;
    try {
      const PE = window.PrincessExplorer;
      if (PE && PE.keys) {
        for (const k in PE.keys) PE.keys[k] = false;
      }
      const knob = document.getElementById("joy-knob");
      if (knob) knob.style.transform = "";
      const act = document.getElementById("act");
      if (act) act.classList.remove("down");
      extras.forEach((fn) => { try { fn(reason); } catch (err) { /* one map must not block the rest */ } });
      if (reason === "blur" || reason === "pagehide" || reason === "visibilitychange") {
        const ae = document.activeElement;
        if (ae && ae !== document.body && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT")) ae.blur();
      }
    } finally { busy = false; }
  }
  function onReset(fn) { extras.push(fn); }
  window.PEInput = { reset: reset, onReset: onReset };
  ["blur", "pagehide", "contextmenu"].forEach((name) => {
    window.addEventListener(name, () => reset(name));
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset("visibilitychange"); });
  window.addEventListener("pointercancel", () => reset("pointercancel"), true);
  window.addEventListener("touchcancel", () => reset("touchcancel"), true);
  const watch = ["panel", "mg", "learn-layer", "door41", "a35", "v55-lesson", "v56-lesson", "v56-card", "v57-lesson", "v57-play", "sunridge-lesson", "care-activity-card", "grown-panel", "settings", "howto", "v45-panel", "shop", "intro", "v55-map", "v56-map", "v57-map"];
  function onMut(records) {
    const hit = records.some((rec) => rec.target && rec.target.id && watch.indexOf(rec.target.id) >= 0);
    if (hit) reset("overlay");
  }
  const obs = new MutationObserver(onMut);
  function arm() {
    obs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }
  if (document.body) arm();
  else document.addEventListener("DOMContentLoaded", arm);
})();
