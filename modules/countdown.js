/* Modul „countdown“: Tage bis zu einem Datum (z. B. Abitur), mit Fortschrittsring. Einstellungen in config.json → module.countdown */
DB.modul("countdown", {
  titel: "Countdown",
  takt: 60,
  zeichne: function (el, _d, kachel, ctx) {
    var m = Object.assign({}, ctx.modulCfg, kachel.einstellungen || {});
    var ziel = DB.parseDatum(m.datum), start = DB.parseDatum(m.start) || new Date(ziel.getFullYear() - 2, 8, 1);
    var heute = DB.tagesbeginn(new Date());
    var rest = DB.tageZwischen(heute, ziel);
    var anteil = Math.min(1, Math.max(0, (heute - start) / (ziel - start)));
    var schluessel = rest + "|" + Math.round(anteil * 1000);
    if (el._cd === schluessel) return;
    el._cd = schluessel;
    var U = 2 * Math.PI * 80;
    DB.leeren(el);
    var ring = DB.h("div", { class: "cd-ring" },
      DB.svg('<svg viewBox="0 0 190 190" aria-hidden="true"><defs><linearGradient id="cdVerlauf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6a1f"/><stop offset="1" stop-color="#ffcf7a"/></linearGradient></defs>' +
        '<circle cx="95" cy="95" r="80" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="14"/>' +
        '<circle cx="95" cy="95" r="80" fill="none" stroke="url(#cdVerlauf)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + U.toFixed(1) + '" stroke-dashoffset="' + (U * (1 - anteil)).toFixed(1) + '" transform="rotate(-90 95 95)"/></svg>'),
      DB.h("b", null, rest > 0 ? String(rest) : "✓"));
    el.appendChild(ring);
    el.appendChild(DB.h("div", { class: "cd-text" }, rest > 1 ? m.titel : rest === 1 ? "Morgen ist es so weit" : rest === 0 ? "Heute ist der Tag!" : "Geschafft"));
  }
});
