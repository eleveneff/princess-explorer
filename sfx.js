/* Short CC0 cues. Kenney Interface Sounds. Nothing plays while sound is off. */
(function () {
  const files = {
    right: "assets/sfx/right.ogg",
    wrong: "assets/sfx/wrong.ogg",
    coin: "assets/sfx/coin.ogg",
    hit: "assets/sfx/hit.ogg",
    door: "assets/sfx/door.ogg"
  };
  const clips = {};
  function muted() {
    const btn = document.getElementById("sound");
    if (btn && /off/i.test(btn.textContent || "")) return true;
    try {
      const PE = window.PrincessExplorer;
      const state = PE && PE.state && PE.state();
      if (state && state.sound === false) return true;
    } catch (err) { /* the save is not ready yet */ }
    return false;
  }
  let lastPlay = 0;
  let unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      const warm = new Audio();
      const pending = warm.play();
      if (pending && pending.catch) pending.catch(function () { /* benign: browser autoplay policy */ });
    } catch (err) { /* a later tap can retry */ }
  }
  document.addEventListener("pointerdown", unlock, true);
  function play(name) {
    if (muted() || !files[name]) return false;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - lastPlay < 90) return false;
    lastPlay = now;
    try {
      let clip = clips[name];
      if (!clip) {
        clip = new Audio(files[name]);
        clip.preload = "auto";
        clips[name] = clip;
      }
      clip.currentTime = 0;
      const pending = clip.play();
      if (pending && pending.catch) pending.catch(function () { /* benign: browser autoplay policy */ });
      return true;
    } catch (err) {
      return false;
    }
  }
  window.PESfx = { play: play, muted: muted, files: files };
  window.sportPill = function (label, icon, color) {
    let el = document.getElementById("sport-pill");
    if (!el) {
      el = document.createElement("div");
      el.id = "sport-pill";
      document.body.appendChild(el);
    }
    if (!label) {
      el.classList.remove("show");
      el.textContent = "";
      return;
    }
    el.style.background = color || "#1f8f4e";
    el.innerHTML = '<span class="ico"></span><span></span>';
    el.querySelector(".ico").textContent = icon || "";
    el.querySelector("span:last-child").textContent = label;
    el.classList.add("show");
  };
})();
