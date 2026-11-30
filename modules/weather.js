/* Modul „weather“: Wetter von Open-Meteo (kostenlos, ohne API-Key).
   Ansichten: "jetzt" (aktuell + heute) und "woche" (7 Tage). */
(function () {
  var TEXT = {
    0: "Klar", 1: "Überwiegend klar", 2: "Teils bewölkt", 3: "Bedeckt", 45: "Nebel", 48: "Reifnebel",
    51: "Leichter Niesel", 53: "Niesel", 55: "Starker Niesel", 56: "Gefrierender Niesel", 57: "Gefrierender Niesel",
    61: "Leichter Regen", 63: "Regen", 65: "Starker Regen", 66: "Gefrierender Regen", 67: "Gefrierender Regen",
    71: "Leichter Schnee", 73: "Schnee", 75: "Starker Schnee", 77: "Schneegriesel",
    80: "Regenschauer", 81: "Regenschauer", 82: "Starke Schauer", 85: "Schneeschauer", 86: "Schneeschauer",
    95: "Gewitter", 96: "Gewitter, Hagel", 99: "Gewitter, Hagel"
  };
  function art(code, tag) {
    if (code === 0 || code === 1) return tag ? "sonne" : "mond";
    if (code === 2) return tag ? "sonnewolke" : "wolke";
    if (code === 3) return "wolke";
    if (code === 45 || code === 48) return "nebel";
    if (code >= 71 && code <= 77 || code === 85 || code === 86) return "schnee";
    if (code >= 95) return "gewitter";
    return "regen";
  }
  var WOLKE = '<path d="M28 78h60a18 18 0 0 0 0-36 26 26 0 0 0-50 6A15 15 0 0 0 28 78z" fill="#15110e" stroke="#e9ddcf" stroke-width="5" stroke-linejoin="round"/>';
  var ICON = {
    sonne: '<circle cx="60" cy="45" r="20" fill="none" stroke="#ffb04d" stroke-width="5"/><g stroke="#ffb04d" stroke-width="5" stroke-linecap="round"><path d="M60 10v8M60 72v8M25 45h8M87 45h8M35 20l6 6M79 64l6 6M85 20l-6 6M41 64l-6 6"/></g>',
    mond: '<path d="M70 18a28 28 0 1 0 22 42 24 24 0 0 1-22-42z" fill="none" stroke="#ffd08a" stroke-width="5" stroke-linejoin="round"/>',
    sonnewolke: '<circle cx="78" cy="30" r="18" fill="none" stroke="#ffb04d" stroke-width="5"/>' + WOLKE,
    wolke: WOLKE,
    regen: WOLKE.replace('h60', 'h60') + '<g stroke="#ff9a4d" stroke-width="5" stroke-linecap="round"><path d="M40 86l-4 8M60 86l-4 8M80 86l-4 8"/></g>',
    schnee: WOLKE + '<g fill="#f3eee9"><circle cx="40" cy="90" r="4"/><circle cx="60" cy="94" r="4"/><circle cx="80" cy="90" r="4"/></g>',
    gewitter: WOLKE + '<path d="M62 80l-10 14h12l-8 12" fill="none" stroke="#ffb04d" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>',
    nebel: '<g stroke="#e9ddcf" stroke-width="5" stroke-linecap="round"><path d="M20 40h80M30 56h70M20 72h80M34 88h56"/></g>'
  };
  function icon(code, tag, cls) { return DB.svg('<svg class="' + cls + '" viewBox="0 0 120 110" aria-hidden="true">' + ICON[art(code, tag)] + "</svg>"); }
  function grad(n) { return n == null ? "–" : (Math.round(n) < 0 ? "−" : "") + Math.abs(Math.round(n)) + "°"; }

  DB.modul("weather", {
    titel: "Wetter",
    quelle: function (cfg, mcfg) {
      var o = cfg.ort;
      var url = "https://api.open-meteo.com/v1/forecast?latitude=" + o.lat + "&longitude=" + o.lon +
        "&current=temperature_2m,weather_code,is_day,wind_speed_10m" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
        "&timezone=" + encodeURIComponent(cfg.zeitzone || "Europe/Berlin") + "&forecast_days=7";
      return { schluessel: "wetter", sekunden: (mcfg.aktualisierungMinuten || 15) * 60, laden: function () { return DB.holeJSON(url); },
        pruefen: function (d) { return !!(d && d.current && d.daily && Array.isArray(d.daily.time) && d.daily.time.length && Array.isArray(d.daily.temperature_2m_max)); } };
    },
    zeichne: function (el, d, kachel, ctx) {
      DB.leeren(el);
      var ort = ctx.cfg.ort.name, c = d.current, t = d.daily;
      if (kachel.ansicht === "woche") {
        var reihe = DB.h("div", { class: "wetter-woche" });
        for (var i = 0; i < t.time.length && i < 7; i++) {
          var tag = DB.parseDatum(t.time[i]);
          reihe.appendChild(DB.h("div", { class: "ww-tag" + (i === 0 ? " heute" : "") },
            DB.h("div", { class: "ww-name" }, i === 0 ? "Heute" : DB.WT_KURZ[tag.getDay()]),
            icon(t.weather_code[i], true, "ww-icon"),
            DB.h("div", { class: "ww-temp" }, grad(t.temperature_2m_max[i]), DB.h("span", null, " / " + grad(t.temperature_2m_min[i]))),
            DB.h("div", { class: "ww-regen" }, t.precipitation_probability_max[i] == null ? "" : t.precipitation_probability_max[i] + " %")));
        }
        el.appendChild(reihe);
        return;
      }
      el.appendChild(DB.kopf(ort));
      el.appendChild(icon(c.weather_code, c.is_day === 1, "wetter-icon"));
      el.appendChild(DB.h("div", { class: "wetter-temp" }, grad(c.temperature_2m)));
      el.appendChild(DB.h("div", { class: "wetter-text kuerzen" }, (TEXT[c.weather_code] || "–") + " · " + grad(t.temperature_2m_max[0]) + " / " + grad(t.temperature_2m_min[0])));
      el.appendChild(DB.h("div", { class: "wetter-zusatz kuerzen" }, "Regenrisiko " + (t.precipitation_probability_max[0] == null ? "–" : t.precipitation_probability_max[0] + " %")));
    }
  });
})();
