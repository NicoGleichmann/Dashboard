/* Modul „tasks“: Live-Aufgaben aus einer Notion-Datenbank über die eigene Brücke.
   Ansichten: "liste" (Standard, mit Haken und Fortschritt) und "faellig" (offene nach Fälligkeit). */
(function () {
  var HAKEN = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M4 11l5 5 9-10" stroke="#1a120c" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  DB.modul("tasks", {
    titel: "Aufgaben",
    takt: 300,
    quelle: function (cfg) { return DB.bruecke.quelle(cfg); },
    zeichne: function (el, daten, kachel) {
      if (!daten || daten.nichtEingerichtet) return DB.hinweis(el, "Aufgaben", "Nicht verbunden – Taste E");
      if (daten.fehler && daten.fehler.aufgaben && !daten.aufgaben) return DB.hinweis(el, "Aufgaben", "Notion-Fehler: " + daten.fehler.aufgaben);
      var alle = (daten.aufgaben || []).map(function (a) { return { titel: a.titel || "(ohne Titel)", erledigt: !!a.erledigt, faellig: DB.parseDatum(a.faellig), status: a.status || "" }; });
      var heute = DB.tagesbeginn(new Date());
      DB.leeren(el);

      if (kachel.ansicht === "faellig") {
        var offen = alle.filter(function (a) { return !a.erledigt; }).sort(function (a, b) {
          if (!a.faellig) return 1; if (!b.faellig) return -1; return a.faellig - b.faellig;
        });
        el.appendChild(DB.kopf("Offene Aufgaben", String(offen.length)));
        var ul = DB.h("ul", { class: "auf-faellig" });
        offen.forEach(function (a) {
          var diff = a.faellig ? DB.tageZwischen(heute, a.faellig) : null;
          var label = diff == null ? "" : diff < 0 ? "überfällig" : DB.tagLabel(a.faellig);
          ul.appendChild(DB.h("li", { class: diff != null && diff < 0 ? "ueberfaellig" : diff === 0 ? "heute" : "" },
            DB.h("span", null, a.titel), DB.h("span", { class: "auf-datum" }, label)));
        });
        if (!offen.length) ul.appendChild(DB.h("li", { class: "auf-mehr" }, "Alles erledigt."));
        el.appendChild(ul);
        var kr = el.getBoundingClientRect(), pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
        if (offen.length) DB.einpassen(ul, kr.bottom - pad, offen.length, "auf-mehr");
        return;
      }

      // Heute-Ansicht wie in Notion „☀️ Heute“: fällig heute oder überfällig, Status „Heute“/„Aktiv“, oder heute erledigt.
      // Künftige und undatierte Aufgaben stehen auf der Woche-Seite. Hat keine Aufgabe ein Datum, wird alles gezeigt.
      if (alle.some(function (a) { return a.faellig; })) {
        alle = alle.filter(function (a) {
          if (a.erledigt) return !a.faellig || a.faellig <= heute;
          return (a.faellig && a.faellig <= heute) || /^(heute|aktiv)$/i.test(a.status);
        });
      }
      var fertig = alle.filter(function (a) { return a.erledigt; }).length;
      // Reihenfolge der Quelle beibehalten (Abhaken bleibt an seinem Platz); Erledigte nur entfernen, wenn Platz fehlt
      if (alle.length > 5) alle = alle.filter(function (a) { return !a.erledigt; }).concat(alle.filter(function (a) { return a.erledigt; }));
      el.appendChild(DB.kopf("Aufgaben", "Notion"));
      var liste = DB.h("ul", { class: "auf-liste" });
      alle.forEach(function (a) {
        var chk = DB.h("i", { class: "auf-chk" + (a.erledigt ? " an" : "") });
        if (a.erledigt) chk.appendChild(DB.svg(HAKEN));
        liste.appendChild(DB.h("li", { class: a.erledigt ? "erledigt" : /^aktiv$/i.test(a.status) ? "aktiv" : "" }, chk, DB.h("span", { class: "auf-titel" }, a.titel)));
      });
      if (!alle.length) liste.appendChild(DB.h("li", { class: "auf-mehr" }, "Keine Aufgaben für heute."));
      el.appendChild(liste);
      var quote = alle.length ? fertig / alle.length : 0;
      var balken = DB.h("i"); balken.style.width = Math.round(quote * 100) + "%";
      var fort = DB.h("div", { class: "auf-fortschritt" }, DB.h("span", null, fertig + " von " + alle.length + " erledigt"), DB.h("div", { class: "spur" }, balken));
      el.appendChild(fort);
      if (alle.length) DB.einpassen(liste, fort.getBoundingClientRect().top - 8, alle.length, "auf-mehr");
    }
  });
})();
