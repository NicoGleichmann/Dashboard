/* Bildschirm wach halten.
   1. Screen Wake Lock API (Chrome/Edge/Safari ab 16.4, nur über HTTPS oder localhost)
   2. Ausweichweg: unsichtbares, stummes Endlos-Video (hilft auf vielen TV-/Stick-Browsern)
   Hinweis: Den Bildschirmschoner des Betriebssystems bzw. Fernsehers kann eine Webseite nicht in jedem Fall verhindern. */
(function () {
  "use strict";
  var DB = window.DB;
  var sperre = null, video = null;
  DB.wach = { art: "keine" };

  function melden(art) { DB.wach.art = art; DB.status && DB.statusAnzeigen && DB.statusAnzeigen(); }

  function videoStarten() {
    if (!video) {
      video = document.createElement("video");
      video.setAttribute("muted", ""); video.muted = true;
      video.setAttribute("playsinline", ""); video.loop = true;
      video.setAttribute("aria-hidden", "true");
      video.style.cssText = "position:fixed;width:1px;height:1px;opacity:0.01;pointer-events:none;left:0;bottom:0";
      var s1 = document.createElement("source"); s1.src = "assets/media/keepawake.webm"; s1.type = "video/webm";
      var s2 = document.createElement("source"); s2.src = "assets/media/keepawake.mp4"; s2.type = "video/mp4";
      video.appendChild(s1); video.appendChild(s2);
      document.body.appendChild(video);
    }
    var p = video.play();
    if (p && p.then) p.then(function () { if (DB.wach.art !== "wakelock") melden("video"); }).catch(function () { if (DB.wach.art !== "wakelock") melden("keine"); });
  }

  function anfordern() {
    if (document.visibilityState !== "visible") return;
    if ("wakeLock" in navigator && window.isSecureContext) {
      navigator.wakeLock.request("screen").then(function (s) {
        sperre = s; melden("wakelock");
        s.addEventListener("release", function () { sperre = null; if (DB.wach.art === "wakelock") melden("keine"); });
      }).catch(function () { videoStarten(); });
    } else {
      videoStarten();
    }
  }

  DB.wachhalten = function () {
    anfordern();
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && !sperre) anfordern(); });
    // Manche Browser erlauben es erst nach einer Bedienung (Klick/Taste/Fernbedienung)
    ["click", "keydown", "touchstart"].forEach(function (ev) { document.addEventListener(ev, function () { if (!sperre) anfordern(); }, { passive: true }); });
    // Regelmäßig prüfen, falls das System die Sperre still entzogen hat
    setInterval(function () { if (!sperre) anfordern(); }, 60000);
  };
})();
