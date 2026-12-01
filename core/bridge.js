/* Brücke zu privaten Live-Daten (Google Kalender, Notion, budget.json aus Google Drive).
   Die Brücke ist ein Google-Apps-Script im EIGENEN Google-Konto (Vorlage: bridge/Code.gs).
   URL und Token stehen ausschließlich im localStorage dieses Geräts – nie im Repo. */
(function () {
  "use strict";
  var DB = window.DB;
  var KEY = "db.bruecke";
  var laufend = null, letzterStart = 0;

  function einstellungen() { return DB.speicher.lesen(KEY) || {}; }
  function demoModus() { return /[?&]demo\b/.test(location.search); }

  DB.bruecke = {
    demo: demoModus,
    einstellungen: einstellungen,
    speichern: function (url, token) { DB.speicher.schreiben(KEY, { url: url, token: token }); },
    loeschen: function () { DB.speicher.entfernen(KEY); },
    /** Gemeinsame Datenquelle für alle Brücken-Module (eine Anfrage für Kalender, Aufgaben, Budget) */
    quelle: function (cfg) {
      return { schluessel: demoModus() ? "bruecke-demo" : "bruecke", sekunden: (cfg.bruecke && cfg.bruecke.aktualisierungSekunden) || 60, laden: DB.bruecke.laden,
        pruefen: function (r) { return !!r && (r.nichtEingerichtet === true || (r.ok === true && typeof r === "object")); } };
    },
    eingerichtet: function () { var e = einstellungen(); return demoModus() || !!(e.url && e.token); },

    /** Holt alle privaten Daten in EINEM Aufruf (spart Apps-Script-Kontingent). */
    laden: function () {
      // Mehrere Module teilen sich eine Anfrage
      if (laufend && Date.now() - letzterStart < 10000) return laufend;
      letzterStart = Date.now();
      if (demoModus()) {
        laufend = DB.holeJSON("data/demo/demo.json").then(demoAufbereiten);
      } else {
        var e = einstellungen();
        if (!e.url || !e.token) return Promise.resolve({ nichtEingerichtet: true });
        var url = e.url + (e.url.indexOf("?") < 0 ? "?" : "&") + "aktion=alles&token=" + encodeURIComponent(e.token);
        laufend = DB.holeJSON(url, 30000).then(function (r) {
          if (!r || r.ok !== true) throw new Error((r && r.fehler && r.fehler.allgemein) || "Ungültige Antwort der Brücke");
          return r;
        });
      }
      return laufend;
    },

    /** Lokal importierte Budget-Datei (Ausweichweg ohne Brücke) */
    budgetImport: function () { return DB.speicher.lesen("db.budget.import"); },
    budgetImportSpeichern: function (obj) { DB.speicher.schreiben("db.budget.import", obj); },
    budgetImportLoeschen: function () { DB.speicher.entfernen("db.budget.import"); }
  };

  /* Demo-Daten (öffentlich, erfunden) relativ zu heute setzen, damit sie immer „aktuell“ aussehen */
  function demoAufbereiten(d) {
    var heute = DB.tagesbeginn(new Date());
    function tagPlus(n) { var x = new Date(heute); x.setDate(x.getDate() + n); return x; }
    function zeit(tag, hhmm) { var x = tagPlus(tag); var p = hhmm.split(":"); x.setHours(+p[0], +p[1]); return x.toISOString(); }
    var kal = d.kalender.map(function (e) {
      return e.ganztag
        ? { titel: e.titel, start: DB.isoDatum(tagPlus(e.tag)), ende: DB.isoDatum(tagPlus(e.tag + 1)), ganztag: true, farbe: e.farbe }
        : { titel: e.titel, start: zeit(e.tag, e.von), ende: zeit(e.tag, e.bis), ganztag: false, farbe: e.farbe };
    });
    var auf = d.aufgaben.map(function (a) {
      return { titel: a.titel, erledigt: a.erledigt, status: a.status || null, faellig: a.faelligTag == null ? null : DB.isoDatum(tagPlus(a.faelligTag)), geaendert: new Date().toISOString() };
    });
    var b = JSON.parse(JSON.stringify(d.budget));
    var monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
    b.konto.verlauf = b.konto.verlauf.map(function (v, i, arr) {
      var m = new Date(monat); m.setMonth(m.getMonth() - (arr.length - 1 - i));
      return { monat: m.getFullYear() + "-" + DB.zweistellig(m.getMonth() + 1), stand: v };
    });
    b.buchungen = b.buchungen.map(function (x) {
      var tag = Math.max(1, Math.min(x.tag, heute.getDate()));
      return { datum: DB.isoDatum(new Date(heute.getFullYear(), heute.getMonth(), tag)), text: x.text, betrag: x.betrag, kategorie: x.kategorie };
    });
    b.stand = new Date().toISOString();
    return { ok: true, zeit: new Date().toISOString(), kalender: kal, aufgaben: auf, budget: b, fehler: {} };
  }
})();
