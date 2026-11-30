/* Watchdog für den Dauerbetrieb:
   - unbehandelte Fehler → Neuladen nach kurzer Wartezeit
   - Hänger (keine Bildaktualisierung, obwohl sichtbar) → Neuladen
   - nächtliches Neuladen zur eingestellten Uhrzeit
   - Schutz vor Neulade-Schleifen (max. N pro Stunde, danach Pause + Hinweis) */
(function () {
  "use strict";
  var DB = window.DB;
  var LOG = "db.neuladen";
  var cfg = { watchdogSekunden: 120, naechtlichUm: "03:30", maxNeuladenProStunde: 4 };
  var letzterFrame = Date.now(), letzterTakt = Date.now(), geplant = null, naechtlich = 0;

  function protokoll() { var l = DB.speicher.lesen(LOG); return Array.isArray(l) ? l : []; }

  function naechsterTermin(hhmm) {
    var p = String(hhmm || "03:30").split(":"), t = new Date();
    t.setHours(+p[0] || 0, +p[1] || 0, 0, 0);
    if (t <= new Date()) t.setDate(t.getDate() + 1);
    return t.getTime();
  }

  var W = DB.watchdog = {
    /** Neuladen mit Schleifenschutz. sofort=true für das geplante nächtliche Neuladen. */
    neuladen: function (grund, verzoegerungMs) {
      if (geplant) return;
      var stunde = Date.now() - 3600e3;
      var log = protokoll().filter(function (e) { return e.zeit > stunde; });
      if (log.length >= cfg.maxNeuladenProStunde) {
        // Zu viele Neustarts in der letzten Stunde: pausieren, Hinweis dauerhaft zeigen,
        // in 15 min erneut prüfen. Das Protokoll wird NICHT geleert → wirklich höchstens N pro Stunde.
        DB.melde && DB.melde("Fehler: " + grund + " – Neustart pausiert (zu viele Neustarts)", true);
        geplant = setTimeout(function () { geplant = null; W.neuladen(grund, 0); }, 15 * 60e3);
        return;
      }
      geplant = setTimeout(function () {
        log.push({ zeit: Date.now(), grund: String(grund).slice(0, 200) });
        DB.speicher.schreiben(LOG, log);
        location.reload();
      }, verzoegerungMs == null ? 10000 : verzoegerungMs);
      DB.melde && DB.melde("Neustart in Kürze (" + grund + ")");
    },
    /** von Modulen/App bei Fehlern aufrufbar */
    fehler: function (err, quelle) {
      var text = (quelle ? quelle + ": " : "") + (err && err.message ? err.message : String(err));
      if (window.console) console.error("[Watchdog]", text, err);
      W.neuladen(text);
    },
    herzschlag: function () { letzterTakt = Date.now(); },
    letzteNeustarts: protokoll,

    start: function (c) {
      for (var k in c) cfg[k] = c[k];
      window.addEventListener("error", function (e) {
        // Fehler in einer Moduldatei betreffen nur deren Kachel → kein Neustart des ganzen Dashboards
        if (e.filename && /\/modules\/[^/]+\.js/.test(e.filename)) {
          if (window.console) console.error("[Modul]", e.message, e.filename);
          DB.melde && DB.melde("Fehler in " + e.filename.split("/").pop() + ": " + e.message, true);
          return;
        }
        W.fehler(e.error || e.message, "Unbehandelter Fehler");
      });
      window.addEventListener("unhandledrejection", function (e) { W.fehler(e.reason, "Unbehandeltes Promise"); });

      (function frame() { letzterFrame = Date.now(); requestAnimationFrame(frame); })();
      naechtlich = naechsterTermin(cfg.naechtlichUm);

      setInterval(function () {
        var jetzt = Date.now(), grenze = cfg.watchdogSekunden * 1000;
        var sichtbar = document.visibilityState === "visible";
        if (sichtbar && jetzt - letzterFrame > grenze) W.neuladen("Darstellung hängt", 0);
        if (jetzt - letzterTakt > grenze) W.neuladen("Takt ausgefallen", 0);
        if (jetzt >= naechtlich) { naechtlich = naechsterTermin(cfg.naechtlichUm); W.neuladen("nächtliches Neuladen", 0); }
      }, 15000);
    }
  };
})();
