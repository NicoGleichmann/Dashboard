/* Modul „finnish“: Finnisch-Wort des Tages aus data/finnish.json (offline, wechselt täglich). */
DB.modul("finnish", {
  titel: "Finnisch",
  takt: 300,
  quelle: function (cfg, mcfg) {
    return { schluessel: "finnisch", sekunden: 86400, laden: function () { return DB.holeJSON(mcfg.quelle || "data/finnish.json"); },
      pruefen: function (l) { return Array.isArray(l) && l.length > 0 && typeof l[0].fi === "string"; } };
  },
  zeichne: function (el, liste) {
    if (!liste || !liste.length) return DB.hinweis(el, "Finnisch", "Wortliste leer.");
    var heute = DB.tagesbeginn(new Date());
    var tagNr = Math.floor((heute.getTime() - heute.getTimezoneOffset() * 60e3) / 864e5);
    var w = liste[tagNr % liste.length];
    if (el._fi === w.fi) return;
    el._fi = w.fi;
    DB.leeren(el);
    el.appendChild(DB.kopf("Finnisch · heute"));
    var wort = DB.h("div", { class: "fi-wort", lang: "fi" }, w.fi);
    // Lange Wörter verkleinern, damit sie in die Kachel passen (nie unter 28px)
    var breite = Math.max(10, (el.clientWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)) - 4.5);
    wort.style.fontSize = Math.max(1.75, Math.min(5.75, breite / (w.fi.length * 0.56))).toFixed(2) + "rem";
    el.appendChild(wort);
    el.appendChild(DB.h("div", { class: "fi-de kuerzen" }, w.de));
  }
});
