/* Modul „clock“: Uhrzeit, Begrüßung, Datum, Kalenderwoche. Aktualisiert nur geänderten Text (kein Flackern). */
DB.modul("clock", {
  titel: "Uhr",
  takt: 1,
  zeichne: function (el) {
    var d = new Date();
    var h = d.getHours();
    var gruss = h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : h < 22 ? "Guten Abend" : "Gute Nacht";
    var werte = {
      gruss: gruss,
      zeit: DB.uhrzeit(d),
      tag: DB.WOCHENTAGE[d.getDay()] + " · KW " + DB.kalenderwoche(d),
      datum: d.getDate() + ". " + DB.MONATE[d.getMonth()]
    };
    if (!el._uhr) {
      DB.leeren(el);
      el._uhr = {};
      el.appendChild(el._uhr.gruss = DB.h("div", { class: "uhr-gruss k-titel" }));
      el.appendChild(DB.h("div", { class: "uhr-datum" }, el._uhr.tag = DB.h("div"), el._uhr.datum = DB.h("div")));
      el.appendChild(el._uhr.zeit = DB.h("div", { class: "uhr-zeit" }));
      el.appendChild(DB.svg('<svg class="uhr-welle" viewBox="0 0 300 70" aria-hidden="true"><defs><linearGradient id="uhrVerlauf"><stop offset="0" stop-color="#ff6a1f" stop-opacity=".2"/><stop offset="1" stop-color="#ffb04d"/></linearGradient></defs><path d="M0 55 C30 48 50 62 80 50 S130 18 160 32 S210 55 235 25 S275 8 300 14" fill="none" stroke="url(#uhrVerlauf)" stroke-width="4"/></svg>'));
    }
    for (var k in werte) if (el._uhr[k].textContent !== werte[k]) el._uhr[k].textContent = werte[k];
  }
});
