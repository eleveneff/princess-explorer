/* Versioned save envelope. A bad file never replaces the current save. */
(function () {
  const KEY = "princess-explorer-save-v1";
  const FORMAT = "princess-explorer-save";
  const FORMAT_VERSION = 1;

  function plain(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function summarize(save) {
    const shop = plain(save.shop) ? save.shop : {};
    const owned = plain(shop.owned) ? Object.keys(shop.owned).filter((id) => shop.owned[id]) : [];
    const outfits = plain(shop.equip) ? Object.assign({}, shop.equip) : {};
    const stamps = [];
    ["v55", "v56"].forEach((key) => {
      const book = save[key] && plain(save[key].passport) ? save[key].passport : null;
      if (!book) return;
      Object.keys(book).forEach((id) => { if (book[id]) stamps.push(key + ":" + id); });
    });
    const badges = plain(save.badges) ? Object.keys(save.badges).filter((id) => save.badges[id]) : [];
    return {
      coins: Math.max(0, Math.floor(Number(save.score) || 0)),
      items: owned,
      outfits: outfits,
      stamps: stamps.concat(badges.map((id) => "badge:" + id))
    };
  }

  function checkSave(save) {
    if (!plain(save)) return "That file is not a save.";
    if (Object.prototype.hasOwnProperty.call(save, "__proto__")) return "That file is not a save.";
    if (!Number.isFinite(save.score) || save.score < 0 || save.score > 1000000000) return "That file has no coin count.";
    if (save.shop != null && !plain(save.shop)) return "That file's items are not a list.";
    return "";
  }

  function exportSave(save) {
    const body = {
      format: FORMAT,
      formatVersion: FORMAT_VERSION,
      game: "princess-explorer",
      exportedAt: new Date().toISOString(),
      save: save
    };
    return JSON.stringify(body);
  }

  function readImport(text) {
    let data;
    try { data = JSON.parse(String(text || "").replace(/^\uFEFF/, "")); }
    catch (err) { return { ok: false, error: "That is not a save file." }; }
    let save = data;
    if (plain(data) && (data.format || data.formatVersion || data.save)) {
      if (data.format !== FORMAT) return { ok: false, error: "That file is not a Princess Explorer save." };
      if (!Number.isFinite(data.formatVersion) || data.formatVersion < 1) return { ok: false, error: "That file's version is missing." };
      save = data.save;
    }
    const error = checkSave(save);
    if (error) return { ok: false, error: error };
    return { ok: true, save: save, summary: summarize(save) };
  }

  function commitImport(save) {
    const checked = checkSave(save);
    if (checked) return { ok: false, error: checked };
    let previous = null;
    let had = false;
    try {
      previous = localStorage.getItem(KEY);
      had = previous != null;
    } catch (err) { return { ok: false, error: "The current save could not be read." }; }
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
      const back = JSON.parse(localStorage.getItem(KEY));
      if (checkSave(back)) throw new Error("write");
    } catch (err) {
      try {
        if (had) localStorage.setItem(KEY, previous);
        else localStorage.removeItem(KEY);
      } catch (ignore) { /* keep the last good string if the restore also fails */ }
      return { ok: false, error: "The save was not replaced." };
    }
    return { ok: true };
  }

  window.PESavePort = {
    key: KEY,
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    summarize: summarize,
    exportSave: exportSave,
    readImport: readImport,
    commitImport: commitImport
  };
})();
