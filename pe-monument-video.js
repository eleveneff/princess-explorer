/* Optional "Watch a video" player adapted from Captain Adventure monument-video.js.
 * Zero coins, never gates a visit, pauses game via window.__videoPause.
 */
(function () {
  "use strict";

  var VIDEOS = {
    washington: { title: "Washington Monument", id: "69V4yS_2J0g" },
    liberty: { title: "Statue of Liberty", id: "H5tncvdWyeU" }
  };

  var root = null;
  var iframe = null;
  var fallback = null;
  var openLink = null;
  var openId = null;

  function speedRate() {
    var api = window.PrincessExplorer;
    var rm = api && api.state && api.state().reduceMotion;
    return rm ? 1 : 1.25;
  }

  function injectCss() {
    if (document.getElementById("pe-video-css")) return;
    var st = document.createElement("style");
    st.id = "pe-video-css";
    st.textContent = [
      "#pe-video-modal{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(16,22,34,.82);padding:18px;font-family:system-ui,sans-serif}",
      "#pe-video-modal.show{display:flex}",
      "#pe-video-modal .pv-box{width:min(820px,96vw);background:#fffaf0;border:4px solid #2f5b8a;border-radius:22px;padding:14px 16px;box-shadow:0 16px 48px rgba(0,0,0,.45)}",
      "#pe-video-modal .pv-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}",
      "#pe-video-modal .pv-title{font:800 20px/1.2 system-ui,sans-serif;color:#1e3550}",
      "#pe-video-modal .pv-close{min-height:64px;min-width:96px;padding:0 22px;border-radius:16px;border:3px solid #2f5b8a;background:#2f5b8a;color:#fff;font:800 18px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
      "#pe-video-modal .pv-frame-wrap{position:relative;width:100%;aspect-ratio:16/9;background:#0e1522;border-radius:14px;overflow:hidden}",
      "#pe-video-modal iframe{width:100%;height:100%;border:0}",
      "#pe-video-modal .pv-fallback{display:none;position:absolute;inset:0;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#fff;background:#162236;text-align:center;padding:18px}",
      "#pe-video-modal .pv-fallback.show{display:flex}",
      "#pe-video-modal .pv-link{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 20px;border-radius:12px;background:#f4c44e;color:#222;font:800 16px/1 system-ui,sans-serif;text-decoration:none}",
      "#pe-video-modal .pv-note{margin-top:8px;font-size:13px;color:#4a5568;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function ensure() {
    if (root) return root;
    injectCss();
    root = document.createElement("div");
    root.id = "pe-video-modal";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.innerHTML =
      '<div class="pv-box">' +
      '<div class="pv-bar"><div class="pv-title"></div>' +
      '<button type="button" class="pv-close">Close</button></div>' +
      '<div class="pv-frame-wrap">' +
      '<iframe allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="Monument video"></iframe>' +
      '<div class="pv-fallback"><div>Video could not load here (offline or blocked).</div>' +
      '<a class="pv-link" target="_blank" rel="noopener noreferrer">Open on YouTube</a></div>' +
      '</div>' +
      '<div class="pv-note"><span>Optional history video · 0 coins</span>' +
      '<span class="pv-rate"></span></div>' +
      '</div>';
    document.body.appendChild(root);

    iframe = root.querySelector("iframe");
    fallback = root.querySelector(".pv-fallback");
    openLink = root.querySelector(".pv-link");
    root.querySelector(".pv-close").addEventListener("click", close);
    root.addEventListener("click", function (ev) {
      if (ev.target === root) close();
    });
    window.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && openId) {
        ev.preventDefault();
        close();
      }
    });
    return root;
  }

  function open(key) {
    var clip = VIDEOS[key];
    if (!clip) return false;
    ensure();
    openId = key;
    window.__videoPause = 1;
    root.querySelector(".pv-title").textContent = clip.title + " (0 coins)";
    root.querySelector(".pv-rate").textContent = "Playback speed preference: " + speedRate() + "x";

    var ytUrl = "https://www.youtube.com/watch?v=" + clip.id;
    openLink.href = ytUrl;

    var origin = (location && location.origin && location.origin !== "null") ? location.origin : "";
    var embedUrl = "https://www.youtube-nocookie.com/embed/" + clip.id + "?rel=0&modestbranding=1&enablejsapi=1" + (origin ? "&origin=" + encodeURIComponent(origin) : "");

    if (navigator.onLine === false || location.protocol === "file:") {
      iframe.src = "about:blank";
      iframe.style.display = "none";
      fallback.classList.add("show");
    } else {
      iframe.style.display = "";
      fallback.classList.remove("show");
      iframe.src = embedUrl;
    }

    root.classList.add("show");
    return true;
  }

  function close() {
    if (!root) return;
    root.classList.remove("show");
    if (iframe) iframe.src = "about:blank";
    openId = null;
    window.__videoPause = 0;
  }

  window.PEMonumentVideo = {
    open: open,
    close: close,
    isOpen: function () { return !!openId; },
    videos: function () { return Object.keys(VIDEOS); },
    get: function (key) { return VIDEOS[key] || null; }
  };
})();
