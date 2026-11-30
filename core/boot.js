/* Start-Wächter: läuft vor allem anderen. Wenn das Dashboard nach 45 s nicht bereit ist
   (z. B. Skript defekt oder Netz beim Start weg und noch kein Cache), wird neu geladen –
   höchstens 4-mal pro Stunde, damit keine Schleife entsteht. */
(function () {
  "use strict";
  setTimeout(function () {
    if (window.DB && window.DB.bereit) return;
    var log = [];
    try { log = JSON.parse(localStorage.getItem("db.neuladen") || "[]"); } catch (e) {}
    var stunde = Date.now() - 3600e3;
    log = log.filter(function (e) { return e && e.zeit > stunde; });
    if (log.length >= 4) return;
    log.push({ zeit: Date.now(), grund: "Start nicht abgeschlossen" });
    try { localStorage.setItem("db.neuladen", JSON.stringify(log)); } catch (e) {}
    location.reload();
  }, 45000);
})();
