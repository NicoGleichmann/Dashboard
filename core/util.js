/* Namensraum, Modul-Registry und Hilfsfunktionen.
   Klassische Skripte (kein Build, keine ES-Module), damit auch ältere TV-Browser mitkommen. */
(function () {
  "use strict";
  var DB = (window.DB = window.DB || {});
  DB.module = {};

  /** Modul registrieren. def = { quelle?(ctx,cfg) -> {schluessel, sekunden, laden()}, zeichne(el, daten, kachel, ctx), takt?: Sekunden } */
  DB.modul = function (name, def) { DB.module[name] = def; };

  DB.sprache = "de-DE";
  DB.zeitzone = "Europe/Berlin";

  /** Element-Helfer: DB.h("div", {class:"x"}, "Text", kind, ...) */
  DB.h = function (tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === "class") el.className = attrs[k];
      else if (k === "html") el.innerHTML = attrs[k];
      else if (k === "style") el.style.cssText = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null) el.appendChild(typeof x === "object" ? x : document.createTextNode(String(x))); });
      else el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
    }
    return el;
  };

  /** SVG aus Markup-String (nur eigene, statische Strings – nie Fremddaten einsetzen) */
  DB.svg = function (markup) { var d = document.createElement("div"); d.innerHTML = markup.trim(); return d.firstChild; };

  DB.leeren = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  /* ---- Zeit & Zahlen ---- */
  DB.jetzt = function () { return new Date(); };
  DB.zweistellig = function (n) { return (n < 10 ? "0" : "") + n; };
  DB.uhrzeit = function (d) { return DB.zweistellig(d.getHours()) + ":" + DB.zweistellig(d.getMinutes()); };
  DB.tagesbeginn = function (d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  DB.tageZwischen = function (a, b) { return Math.round((DB.tagesbeginn(b) - DB.tagesbeginn(a)) / 864e5); };
  DB.isoDatum = function (d) { return d.getFullYear() + "-" + DB.zweistellig(d.getMonth() + 1) + "-" + DB.zweistellig(d.getDate()); };
  DB.parseDatum = function (s) { // "YYYY-MM-DD" lokal, sonst ISO
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
    var d = new Date(s); return isNaN(d) ? null : d;
  };
  DB.WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  DB.WT_KURZ = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  DB.MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  DB.MON_KURZ = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
  DB.kalenderwoche = function (d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var tag = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - tag);
    var j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - j) / 864e5 + 1) / 7);
  };
  /** "heute", "morgen", "Fr 4.12." */
  DB.tagLabel = function (d) {
    var diff = DB.tageZwischen(DB.jetzt(), d);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Morgen";
    return DB.WT_KURZ[d.getDay()] + " " + d.getDate() + "." + (d.getMonth() + 1) + ".";
  };

  var euroFmt = null;
  DB.euro = function (n, mitVorzeichen) {
    if (n == null || isNaN(n)) return "–";
    if (!euroFmt) euroFmt = new Intl.NumberFormat(DB.sprache, { maximumFractionDigits: 0 });
    var s = euroFmt.format(Math.abs(Math.round(n))) + " €";
    if (mitVorzeichen) return (n < 0 ? "−" : "+") + s;
    return (n < 0 ? "−" : "") + s;
  };
  DB.prozent = function (n) { return isFinite(n) ? Math.round(n) + " %" : "–"; };

  /**
   * Entfernt so lange Einträge am Ende einer Liste, bis sie oberhalb von `grenze` (px, Bildschirmkoordinate) endet,
   * und hängt dann „+N weitere“ an. `gesamt` = Anzahl aller Einträge (auch der nie angezeigten).
   */
  DB.einpassen = function (liste, grenze, gesamt, klasse) {
    var unten = function () { return liste.getBoundingClientRect().bottom; };
    if (unten() <= grenze + 0.5 && liste.children.length >= gesamt) return;
    var mehr = DB.h(liste.tagName === "UL" ? "li" : "div", { class: klasse || "mehr" });
    liste.appendChild(mehr);
    var setze = function () { mehr.textContent = "+" + (gesamt - (liste.children.length - 1)) + " weitere"; };
    setze();
    while (liste.children.length > 1 && unten() > grenze + 0.5) { liste.removeChild(mehr.previousElementSibling || mehr); if (!mehr.parentNode) break; setze(); }
    if (liste.children.length - 1 >= gesamt) liste.removeChild(mehr);
  };

  /** Kachel-Gerüst: Überschrift + Inhalt */
  DB.kopf = function (text, rechts) {
    return DB.h("div", { class: "k-kopf" }, DB.h("span", { class: "k-titel" }, text), rechts ? DB.h("span", { class: "k-rechts" }, rechts) : null);
  };
  DB.hinweis = function (el, titel, text) {
    DB.leeren(el);
    el.appendChild(DB.kopf(titel));
    el.appendChild(DB.h("div", { class: "k-hinweis" }, text));
  };
})();
