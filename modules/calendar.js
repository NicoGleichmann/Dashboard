/* Modul „calendar“: Live-Termine aus Google Kalender über die eigene Brücke (bridge/Code.gs).
   Ansichten: "demnaechst" (nächste Termine) und "woche" (7 Spalten ab heute). */
(function () {
  function termine(daten) {
    return (daten.kalender || []).map(function (e) {
      return { titel: e.titel || "(ohne Titel)", start: DB.parseDatum(e.start), ende: DB.parseDatum(e.ende), ganztag: !!e.ganztag, farbe: e.farbe };
    }).filter(function (e) { return e.start; }).sort(function (a, b) { return a.start - b.start || (b.ganztag - a.ganztag); });
  }
  function punkt(farbe) { var p = DB.h("span", { class: "kal-punkt" }); if (farbe && /^#[0-9a-f]{3,8}$/i.test(farbe)) p.style.background = farbe; return p; }

  DB.modul("calendar", {
    titel: "Termine",
    takt: 60,
    quelle: function (cfg) { return DB.bruecke.quelle(cfg); },
    zeichne: function (el, daten, kachel) {
      if (!daten || daten.nichtEingerichtet) return DB.hinweis(el, "Termine", kachel.ansicht === "woche" ? "Noch nicht verbunden. Einrichtung über setup.html (Taste E)." : "Nicht verbunden – Taste E");
      if (daten.fehler && daten.fehler.kalender && !daten.kalender) return DB.hinweis(el, "Termine", "Kalender-Fehler: " + daten.fehler.kalender);
      var jetzt = new Date(), alle = termine(daten);
      DB.leeren(el);

      if (kachel.ansicht === "woche") {
        var raster = DB.h("div", { class: "kal-woche" });
        for (var i = 0; i < 7; i++) {
          var tag = DB.tagesbeginn(jetzt); tag.setDate(tag.getDate() + i);
          var ende = new Date(tag); ende.setDate(ende.getDate() + 1);
          var amTag = alle.filter(function (e) { return e.start < ende && (e.ende || e.start) > tag && !(e.ganztag && e.ende && e.ende <= tag); });
          var spalte = DB.h("div", { class: "kw-spalte" + (i === 0 ? " heute" : "") },
            DB.h("div", { class: "kw-kopf" }, (i === 0 ? "Heute" : DB.WT_KURZ[tag.getDay()]) + " " + tag.getDate() + "."));
          var termineEl = DB.h("div", { class: "kw-termine" });
          amTag.forEach(function (e) {
            termineEl.appendChild(DB.h("div", { class: "kw-termin" },
              DB.h("div", { class: "kw-zeit" }, e.ganztag ? "ganztags" : DB.uhrzeit(e.start)),
              DB.h("div", { class: "kw-titel" }, e.titel)));
          });
          if (!amTag.length) termineEl.appendChild(DB.h("div", { class: "kw-leer" }, "frei"));
          termineEl._anzahl = amTag.length;
          spalte.appendChild(termineEl);
          raster.appendChild(spalte);
        }
        el.appendChild(DB.kopf("Diese Woche", "Google Kalender"));
        el.appendChild(raster);
        var grenze = el.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(el).paddingBottom) || 0);
        raster.querySelectorAll(".kw-termine").forEach(function (t) { if (t._anzahl) DB.einpassen(t, grenze, t._anzahl, "kw-mehr"); });
        return;
      }

      // "demnaechst": laufende + kommende Termine, nach Tagen gruppiert, höchstens 6 Zeilen
      el.appendChild(DB.kopf("Termine", "Google Kalender"));
      var liste = DB.h("ul", { class: "kal-liste" });
      var kommend = alle.filter(function (e) { return (e.ende || e.start) > jetzt; });
      var zeilen = 0, MAX = 6, letzterTag = null;
      var heuteKey = DB.isoDatum(jetzt);
      if (!kommend.length || DB.isoDatum(kommend[0].start < jetzt ? jetzt : kommend[0].start) !== heuteKey) {
        liste.appendChild(DB.h("li", { class: "kal-leer" }, "Heute keine Termine mehr")); zeilen++;
        letzterTag = heuteKey;
      }
      for (var j = 0; j < kommend.length && zeilen < MAX; j++) {
        var e = kommend[j];
        var tagKey = DB.isoDatum(e.start < jetzt ? jetzt : e.start);
        if (tagKey !== letzterTag) {
          if (letzterTag !== null || tagKey !== heuteKey) {
            if (zeilen >= MAX - 1) break;
            liste.appendChild(DB.h("li", { class: "kal-tag" }, DB.tagLabel(DB.parseDatum(tagKey)))); zeilen++;
          }
          letzterTag = tagKey;
        }
        var laeuft = e.start <= jetzt && (e.ende || e.start) > jetzt;
        liste.appendChild(DB.h("li", { class: "kal-termin" + (laeuft ? " laeuft" : "") },
          DB.h("span", { class: "kal-zeit" }, e.ganztag ? "ganzt." : laeuft ? "jetzt" : DB.uhrzeit(e.start)),
          DB.h("span", { class: "kal-titel kuerzen" }, e.titel),
          punkt(e.farbe)));
        zeilen++;
      }
      el.appendChild(liste);
    }
  });
})();
