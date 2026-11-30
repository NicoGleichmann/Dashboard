/* Datenspeicher: holt Daten, legt die letzte erfolgreiche Antwort lokal ab
   und liefert sie bei Netzausfall weiter aus (mit Zeitstempel für den Offline-Hinweis). */
(function () {
  "use strict";
  var DB = window.DB;
  var PREFIX = "db.cache.";

  function lesen(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function schreiben(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* Speicher voll/gesperrt: ignorieren */ } }

  DB.speicher = {
    lesen: lesen,
    schreiben: schreiben,
    entfernen: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    cache: function (schluessel) { return lesen(PREFIX + schluessel); },
    merken: function (schluessel, daten) { schreiben(PREFIX + schluessel, { daten: daten, zeit: Date.now() }); }
  };

  /** fetch mit Zeitlimit, liefert JSON oder wirft */
  DB.holeJSON = function (url, ms) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 15000);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: "no-store", credentials: "omit", redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  };

  /* ---- Status je Datenquelle (für den dezenten Offline-Hinweis) ---- */
  var status = {};
  var hoerer = [];
  DB.status = {
    setzen: function (quelle, ok, zeit) { status[quelle] = { ok: ok, zeit: zeit || null }; hoerer.forEach(function (f) { f(); }); },
    alle: function () { return status; },
    beiAenderung: function (f) { hoerer.push(f); },
    /** Liste der fehlgeschlagenen Quellen [{name, zeit}] */
    fehlgeschlagen: function () { var l = []; for (var k in status) if (!status[k].ok) l.push({ name: k, zeit: status[k].zeit }); return l; },
    /** null wenn alles ok, sonst ältester Stand der fehlgeschlagenen Quellen */
    offlineSeit: function () {
      var min = null, fehler = false;
      for (var k in status) if (!status[k].ok) { fehler = true; if (status[k].zeit && (min === null || status[k].zeit < min)) min = status[k].zeit; }
      return fehler ? { zeit: min } : null;
    }
  };

  /**
   * Datenquelle mit Cache: ruft laden() auf; bei Fehler kommt der letzte Stand aus dem Cache.
   * Ergebnis: { daten, zeit, frisch: bool }
   */
  DB.mitCache = function (schluessel, laden, pruefen) {
    return Promise.resolve().then(laden).then(function (daten) {
      // Unerwartete Antworten nie in den Zwischenspeicher – sonst wäre der letzte gute Stand verloren
      if (pruefen && !pruefen(daten)) throw new Error("Ungültige Daten von " + schluessel);
      DB.speicher.merken(schluessel, daten);
      DB.status.setzen(schluessel, true, Date.now());
      return { daten: daten, zeit: Date.now(), frisch: true };
    }).catch(function (err) {
      var c = DB.speicher.cache(schluessel);
      DB.status.setzen(schluessel, false, c ? c.zeit : null);
      if (c && (!pruefen || pruefen(c.daten))) return { daten: c.daten, zeit: c.zeit, frisch: false, fehler: String(err && err.message || err) };
      throw err;
    });
  };
})();
