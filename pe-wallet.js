/* Neutral thin wallet wrapper for Princess Explorer kingdoms.
 * Keeps kingdoms from mutating PE.state().score directly.
 */
(function () {
  "use strict";

  function PE() {
    return window.PrincessExplorer || null;
  }

  function state() {
    var api = PE();
    return api && api.state ? api.state() : null;
  }

  function getCoins() {
    var s = state();
    if (!s) return 0;
    var n = Math.max(0, Math.floor(+s.score || 0));
    if (s.score !== n) s.score = n;
    return n;
  }

  function persist() {
    var api = PE();
    if (api && typeof api.save === "function") api.save();
  }

  function hud() {
    var api = PE();
    if (api && typeof api.renderHUD === "function") api.renderHUD();
  }

  function cue(name) {
    if (window.PESfx && typeof window.PESfx.play === "function") {
      try { window.PESfx.play(name); } catch (_) { /* benign: optional audio playback may fail before user gesture */ }
    }
  }

  function canSpend(amount) {
    var cost = Math.max(0, Math.floor(+amount || 0));
    return getCoins() >= cost;
  }

  function spend(amount) {
    var s = state();
    var cost = Math.max(0, Math.floor(+amount || 0));
    if (!s) return { ok: false, balance: 0, spent: 0 };
    var cur = getCoins();
    if (cost === 0) return { ok: true, balance: cur, spent: 0 };
    if (cur < cost) return { ok: false, balance: cur, spent: 0 };
    s.score = cur - cost;
    persist();
    hud();
    cue("click");
    return { ok: true, balance: s.score, spent: cost };
  }

  function award(amount) {
    var s = state();
    var gain = Math.max(0, Math.floor(+amount || 0));
    if (!s) return { ok: false, balance: 0, awarded: 0 };
    var cur = getCoins();
    if (gain === 0) return { ok: true, balance: cur, awarded: 0 };
    s.score = cur + gain;
    persist();
    hud();
    cue("coin");
    return { ok: true, balance: s.score, awarded: gain };
  }

  window.PEWallet = {
    getCoins: getCoins,
    canSpend: canSpend,
    spend: spend,
    award: award,
    persist: persist,
    hud: hud,
    cue: cue
  };
})();
