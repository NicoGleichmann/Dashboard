/* Modul „budget“: Einnahmen, Ausgaben, Kontostand, Sparziele.
   Datenquelle (privat, nie im Repo): budget.json aus Google Drive über die Brücke,
   ersatzweise eine lokal in setup.html importierte Datei. Format: siehe data/budget.beispiel.json.
   Ansichten: kontostand, einnahmen, ausgaben, sparquote, uebrig, verlauf, kategorien, sparziele, buchungen */
(function () {
  /** Beschriftung eines Verlaufspunkts: "Nov" bei {monat}, "21.11." bei {datum} */
  function punktName(v) {
    if (v.datum) { var d = DB.parseDatum(v.datum); return d ? d.getDate() + "." + (d.getMonth() + 1) + "." : "?"; }
    var p = String(v.monat).split("-"); return DB.MON_KURZ[(+p[1] || 1) - 1];
  }
  function auswerten(b) {
    var stand = DB.parseDatum(b.stand) || new Date();
    var jahr = stand.getFullYear(), monat = stand.getMonth();
    var imMonat = (b.buchungen || []).filter(function (x) { var d = DB.parseDatum(x.datum); return d && d.getFullYear() === jahr && d.getMonth() === monat; });
    var ein = 0, aus = 0, nEin = 0, nAus = 0, kat = {};
    imMonat.forEach(function (x) {
      var v = Number(x.betrag) || 0;
      if (v >= 0) { ein += v; nEin++; } else { aus += -v; nAus++; var k = x.kategorie || "Sonstiges"; kat[k] = (kat[k] || 0) - v; }
    });
    var verlauf = (b.konto && b.konto.verlauf) || [];
    var kontostand = b.konto && b.konto.stand != null ? Number(b.konto.stand) : (verlauf.length ? verlauf[verlauf.length - 1].stand : null);
    var vorher = verlauf.length > 1 ? verlauf[verlauf.length - 2].stand : null;
    return {
      stand: stand, monatName: DB.MONATE[monat], monatKurz: DB.MON_KURZ[monat] + ".",
      vormonat: DB.MONATE[(monat + 11) % 12],
      ein: ein, aus: aus, nEin: nEin, nAus: nAus, uebrig: ein - aus,
      quote: ein > 0 ? (ein - aus) / ein * 100 : null,
      kontoTitel: (b.konto && b.konto.titel) || "Kontostand", kontoZusatz: b.konto && b.konto.zusatz,
      vergleich: verlauf.length > 1 ? (verlauf[verlauf.length - 2].datum ? "zum " + punktName(verlauf[verlauf.length - 2]) : "zum " + DB.MONATE[((+String(verlauf[verlauf.length - 2].monat).split("-")[1] || 1) - 1)]) : "",
      kontostand: kontostand, aenderung: vorher ? (kontostand - vorher) / Math.abs(vorher) * 100 : null,
      budget: b.monatsbudget ? Number(b.monatsbudget) : null,
      kategorien: Object.keys(kat).map(function (k) { return { name: k, wert: kat[k] }; }).sort(function (a, c) { return c.wert - a.wert; }),
      verlauf: verlauf, sparziele: b.sparziele || [],
      buchungen: (b.buchungen || []).slice().sort(function (a, c) { return String(c.datum).localeCompare(String(a.datum)); })
    };
  }

  function wertKachel(el, titel, wert, klasse, zusatz, zusatzKlasse) {
    el.appendChild(DB.kopf(titel));
    el.appendChild(DB.h("div", { class: "bu-wert kuerzen " + (klasse || "") }, wert));
    if (zusatz) el.appendChild(DB.h("div", { class: "bu-zusatz kuerzen " + (zusatzKlasse || "") }, zusatz));
  }
  function balken(anteil, klasse) { var i = DB.h("i"); i.style.width = Math.max(0, Math.min(100, anteil * 100)) + "%"; return DB.h("div", { class: "spur " + (klasse || "") }, i); }

  function diagramm(el, verlauf) {
    // Zeichenfläche in Referenz-Pixeln (1920er-Basis), damit Schrift ≥ 28px bleibt
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    var W = Math.max(300, Math.round(el.clientWidth / rem) - 72), H = Math.max(200, Math.round(el.clientHeight / rem) - 130);
    var werte = verlauf.map(function (v) { return Number(v.stand); });
    var min = Math.min.apply(null, werte), max = Math.max.apply(null, werte);
    var spanne = (max - min) || 1; min -= spanne * 0.15; max += spanne * 0.15;
    var oben = 20, unten = H - 60, links = 20, rechts = W - 20;
    var pts = werte.map(function (v, i) {
      return [links + (werte.length === 1 ? 0 : i * (rechts - links) / (werte.length - 1)), unten - (v - min) / (max - min) * (unten - oben)];
    });
    var pfad = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) {
      var mx = (pts[i - 1][0] + pts[i][0]) / 2;
      pfad += " C" + mx.toFixed(1) + " " + pts[i - 1][1].toFixed(1) + " " + mx.toFixed(1) + " " + pts[i][1].toFixed(1) + " " + pts[i][0].toFixed(1) + " " + pts[i][1].toFixed(1);
    }
    var letzte = pts[pts.length - 1];
    var linien = "";
    for (var g = 0; g < 4; g++) { var y = oben + g * (unten - oben) / 3; linien += '<line x1="0" y1="' + y.toFixed(1) + '" x2="' + W + '" y2="' + y.toFixed(1) + '"/>'; }
    var beschr = verlauf.map(function (v, i) {
      var name = punktName(v);
      var anker = i === 0 ? "start" : i === verlauf.length - 1 ? "end" : "middle";
      return '<text x="' + pts[i][0].toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + anker + '">' + name + "</text>";
    }).join("");
    return DB.svg('<svg class="bu-diagramm" viewBox="0 0 ' + W + " " + H + '" width="100%" aria-hidden="true">' +
      '<defs><linearGradient id="buFlaeche" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a3d" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="buLinie"><stop offset="0" stop-color="#ff6a1f"/><stop offset="1" stop-color="#ffb04d"/></linearGradient></defs>' +
      '<g stroke="rgba(255,255,255,.07)" stroke-width="2">' + linien + "</g>" +
      '<path d="' + pfad + " L" + letzte[0].toFixed(1) + " " + unten + " L" + pts[0][0].toFixed(1) + " " + unten + 'Z" fill="url(#buFlaeche)"/>' +
      '<path d="' + pfad + '" fill="none" stroke="url(#buLinie)" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="' + letzte[0].toFixed(1) + '" cy="' + letzte[1].toFixed(1) + '" r="11" fill="#0d0b0a" stroke="#ffb04d" stroke-width="5"/>' +
      '<g font-family="Inter, sans-serif" font-size="28" fill="#a89d94">' + beschr + "</g></svg>");
  }

  DB.modul("budget", {
    titel: "Budget",
    quelle: function (cfg) { return DB.bruecke.quelle(cfg); },
    zeichne: function (el, daten, kachel) {
      var b = (daten && daten.budget) || DB.bruecke.budgetImport();
      var v = kachel.ansicht || "uebrig";
      DB.leeren(el);
      if (!b) {
        var TITEL = { kontostand: "Kontostand", einnahmen: "Einnahmen", ausgaben: "Ausgaben", sparquote: "Sparquote", uebrig: "Budget",
          verlauf: "Kontoverlauf", kategorien: "Kategorien", sparziele: "Sparziele", buchungen: "Letzte Buchungen" };
        return DB.hinweis(el, TITEL[v] || "Budget", v === "verlauf" ? "Noch keine Budgetdaten. budget.json in Google Drive ablegen oder über setup.html (Taste E) importieren." :
          v === "uebrig" || v === "kontostand" ? "Keine Daten – Taste E" : "–");
      }
      var a = auswerten(b);
      switch (v) {
        case "kontostand":
          el.classList.add("bu-karte");
          wertKachel(el, a.kontoTitel, DB.euro(a.kontostand), "", a.kontoZusatz ? a.kontoZusatz :
            a.aenderung == null ? "Stand " + DB.tagLabel(a.stand) :
            (a.aenderung >= 0 ? "↑ " : "↓ ") + DB.prozent(Math.abs(a.aenderung)) + " " + a.vergleich, "akzent");
          break;
        case "einnahmen":
          wertKachel(el, "Einnahmen " + a.monatKurz, DB.euro(a.ein, true), "plus", a.nEin + (a.nEin === 1 ? " Buchung" : " Buchungen"));
          break;
        case "ausgaben":
          wertKachel(el, "Ausgaben " + a.monatKurz, DB.euro(-a.aus, true), "minus", a.budget ? DB.prozent(a.aus / a.budget * 100) + " vom Budget" : a.nAus + " Buchungen");
          break;
        case "sparquote":
          // Bei mehr Ausgaben als Einnahmen ist eine Prozentzahl wie −521 % sinnlos → klar „negativ“ zeigen
          if (a.quote != null && a.quote < 0) wertKachel(el, "Sparquote", "negativ", "minus", DB.euro(a.uebrig) + " im " + a.monatName);
          else wertKachel(el, "Sparquote", a.quote == null ? "–" : DB.prozent(a.quote), "", DB.euro(a.uebrig) + " übrig");
          break;
        case "uebrig":
          wertKachel(el, a.uebrig < 0 ? "Minus im " + a.monatName : "Übrig im " + a.monatName, DB.euro(a.uebrig), a.uebrig < 0 ? "minus" : "gold",
            DB.euro(a.ein) + " rein · " + DB.euro(a.aus) + " raus");
          break;
        case "verlauf":
          el.appendChild(DB.kopf(a.kontoTitel === "Kontostand" ? "Kontoverlauf" : a.kontoTitel, a.verlauf.length ? punktName(a.verlauf[0]) + " – " + punktName(a.verlauf[a.verlauf.length - 1]) : ""));
          if (a.verlauf.length) {
            var feld = DB.h("div", { class: "bu-diagramm-feld" });
            el.appendChild(feld);
            requestAnimationFrame(function () { feld.appendChild(diagramm(el, a.verlauf)); });
          } else el.appendChild(DB.h("div", { class: "k-hinweis" }, "Kein Verlauf in budget.json."));
          break;
        case "kategorien":
          el.appendChild(DB.kopf("Kategorien", a.monatKurz));
          var ul = DB.h("ul", { class: "bu-kat" });
          var maxW = a.kategorien.length ? a.kategorien[0].wert : 1;
          a.kategorien.slice(0, 5).forEach(function (k) {
            ul.appendChild(DB.h("li", null, DB.h("div", { class: "bu-zeile" }, DB.h("span", { class: "kuerzen" }, k.name), DB.h("span", null, DB.euro(k.wert))), balken(k.wert / maxW)));
          });
          if (!a.kategorien.length) ul.appendChild(DB.h("li", { class: "k-hinweis" }, "Noch keine Ausgaben im " + a.monatName + "."));
          el.appendChild(ul);
          break;
        case "sparziele":
          el.appendChild(DB.kopf("Sparziele"));
          a.sparziele.slice(0, 3).forEach(function (z) {
            var q = z.ziel ? z.ist / z.ziel : 0;
            el.appendChild(DB.h("div", { class: "bu-ziel" }, DB.h("div", { class: "bu-zeile" }, DB.h("span", { class: "kuerzen" }, z.name), DB.h("span", null, DB.prozent(q * 100))), balken(q, "dick")));
          });
          if (!a.sparziele.length) el.appendChild(DB.h("div", { class: "k-hinweis" }, "Keine Sparziele."));
          break;
        case "buchungen":
          el.appendChild(DB.kopf("Letzte Buchungen"));
          var bl = DB.h("ul", { class: "bu-buchungen" });
          a.buchungen.slice(0, 3).forEach(function (x) {
            var n = Number(x.betrag) || 0;
            bl.appendChild(DB.h("li", null, DB.h("span", { class: "kuerzen" }, x.text || x.kategorie || "–"), DB.h("span", { class: n >= 0 ? "plus" : "minus" }, DB.euro(n, true))));
          });
          el.appendChild(bl);
          break;
        default:
          DB.hinweis(el, "Budget", "Unbekannte Ansicht: " + v);
      }
    }
  });
})();
