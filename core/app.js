/* Start des Dashboards: config.json laden, Module nachladen, Seiten aufbauen, rotieren. */
(function () {
  "use strict";
  var DB = window.DB;
  var cfg = null;
  var quellen = {};      // schluessel -> { laden, sekunden, kacheln:[], ergebnis }
  var kacheln = [];      // { el, modul, def, kachel, quelle, letzterTakt }
  var seiten = [], aktiv = 0, pausiert = false, seitWechsel = Date.now();
  var fussStatus, fussPager, fussMeldung, meldungTimer;

  /* ---------- Hilfen ---------- */
  function skriptLaden(src) {
    return new Promise(function (ok, fehler) {
      var s = document.createElement("script");
      s.src = src; s.async = false;
      s.onload = ok; s.onerror = function () { fehler(new Error("Modul fehlt: " + src)); };
      document.head.appendChild(s);
    });
  }

  DB.melde = function (text) {
    if (!fussMeldung) return;
    fussMeldung.textContent = text;
    clearTimeout(meldungTimer);
    meldungTimer = setTimeout(function () { fussMeldung.textContent = ""; }, 20000);
  };

  DB.statusAnzeigen = function () {
    if (!fussStatus) return;
    var teile = [];
    var off = DB.status.offlineSeit();
    if (!navigator.onLine || off) {
      teile.push(off && off.zeit ? "Offline · Stand " + DB.uhrzeit(new Date(off.zeit)) : "Offline");
      document.documentElement.classList.add("ist-offline");
    } else document.documentElement.classList.remove("ist-offline");
    if (DB.bruecke.demo()) teile.push("Demo-Daten");
    else if (!DB.bruecke.eingerichtet() && !DB.bruecke.budgetImport()) teile.push("Private Daten: setup.html");
    if (DB.wach && DB.wach.art === "keine") teile.push("Bildschirm-Sperre aus – einmal klicken");
    fussStatus.textContent = teile.join(" · ");
  };

  /* ---------- Darstellung einer Kachel ---------- */
  function zeichnen(k) {
    var q = k.quelle ? quellen[k.quelle] : null;
    var erg = q ? q.ergebnis : null;
    if (q && !erg) return; // noch keine Daten – Ladeanzeige bleibt
    try {
      k.def.zeichne(k.el, erg ? erg.daten : null, k.kachel, {
        cfg: cfg, modulCfg: (cfg.module && cfg.module[k.modul]) || {},
        stand: erg ? erg.zeit : null, frisch: erg ? erg.frisch : true
      });
      k.el.classList.toggle("ist-veraltet", !!(erg && !erg.frisch));
    } catch (e) {
      DB.hinweis(k.el, k.modul, "Anzeigefehler: " + e.message);
      DB.watchdog.fehler(e, "Modul " + k.modul);
    }
  }

  function quelleAktualisieren(name) {
    var q = quellen[name];
    return DB.mitCache(name, q.laden).then(function (erg) {
      q.ergebnis = erg;
    }).catch(function (e) {
      q.ergebnis = null;
      q.kacheln.forEach(function (k) { DB.hinweis(k.el, k.def.titel || k.modul, "Keine Daten – " + (navigator.onLine ? "Quelle nicht erreichbar" : "offline") + "."); });
    }).then(function () {
      q.kacheln.forEach(zeichnen);
      DB.statusAnzeigen();
    });
  }

  /* ---------- Seiten ---------- */
  function seiteZeigen(i) {
    if (!seiten.length) return;
    aktiv = (i + seiten.length) % seiten.length;
    seiten.forEach(function (s, j) { s.el.classList.toggle("aktiv", j === aktiv); s.el.setAttribute("aria-hidden", j === aktiv ? "false" : "true"); });
    DB.leeren(fussPager);
    seiten.forEach(function (s, j) { fussPager.appendChild(DB.h("i", { class: j === aktiv ? "an" : "" })); });
    fussPager.appendChild(DB.h("span", { class: "pager-titel" }, seiten[aktiv].titel + (pausiert ? " · angehalten" : "")));
    seitWechsel = Date.now();
    document.documentElement.setAttribute("data-seite", seiten[aktiv].id);
  }
  DB.seite = { zeigen: function (i) { seiteZeigen(i); }, aktiv: function () { return seiten[aktiv] && seiten[aktiv].id; }, anzahl: function () { return seiten.length; } };

  function aufbauen() {
    var buehne = document.getElementById("buehne");
    var container = DB.h("div", { class: "seiten" });
    buehne.insertBefore(container, buehne.firstChild);

    (cfg.seiten || []).forEach(function (s) {
      var el = DB.h("section", { class: "seite", "data-id": s.id, "aria-label": s.titel });
      el.style.gridTemplateColumns = (s.raster && s.raster.spalten) || "1fr 1fr 1fr 1fr";
      el.style.gridTemplateRows = (s.raster && s.raster.zeilen) || "1fr 1fr 1fr";
      (s.kacheln || []).forEach(function (kd) {
        var kel = DB.h("div", { class: "kachel m-" + kd.modul + (kd.ansicht ? " a-" + kd.ansicht : "") }, DB.h("div", { class: "k-hinweis" }, "Lädt …"));
        kel.style.gridArea = kd.bereich;
        el.appendChild(kel);
        var def = DB.module[kd.modul];
        if (!def) { DB.hinweis(kel, kd.modul, "Modul nicht gefunden (modules/" + kd.modul + ".js)."); return; }
        var k = { el: kel, modul: kd.modul, def: def, kachel: kd, quelle: null, letzterTakt: 0 };
        if (def.quelle) {
          var q = def.quelle(cfg, (cfg.module && cfg.module[kd.modul]) || {});
          if (!quellen[q.schluessel]) quellen[q.schluessel] = { laden: q.laden, sekunden: q.sekunden || 300, kacheln: [], ergebnis: null };
          quellen[q.schluessel].kacheln.push(k);
          k.quelle = q.schluessel;
        }
        kacheln.push(k);
      });
      container.appendChild(el);
      seiten.push({ id: s.id, titel: s.titel, el: el, sekunden: s.sekunden });
    });
  }

  function takt() {
    DB.watchdog.herzschlag();
    var jetzt = Date.now();
    kacheln.forEach(function (k) {
      if (k.def.takt && jetzt - k.letzterTakt >= k.def.takt * 1000) { k.letzterTakt = jetzt; zeichnen(k); }
    });
    var s = seiten[aktiv];
    var dauer = ((s && s.sekunden) || cfg.rotation.sekunden || 30) * 1000;
    if (!pausiert && seiten.length > 1 && jetzt - seitWechsel >= dauer) seiteZeigen(aktiv + 1);
  }

  function einbrennschutz() {
    var e = cfg.einbrennschutz; if (!e || !e.minuten) return;
    var buehne = document.getElementById("buehne");
    setInterval(function () {
      var px = e.pixel || 4;
      buehne.style.transform = "translate(" + Math.round((Math.random() * 2 - 1) * px) + "px," + Math.round((Math.random() * 2 - 1) * px) + "px)";
    }, e.minuten * 60e3);
  }

  function tasten() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "PageDown") seiteZeigen(aktiv + 1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") seiteZeigen(aktiv - 1);
      else if (e.key === " " || e.key === "Enter" || e.key === "MediaPlayPause") { pausiert = !pausiert; seiteZeigen(aktiv); }
      else if (e.key === "e" || e.key === "E") location.href = "setup.html";
      else return;
      e.preventDefault();
    });
  }

  /* ---------- Start ---------- */
  function start() {
    var buehne = document.getElementById("buehne");
    var fuss = DB.h("footer", { class: "fuss" },
      fussStatus = DB.h("span", { class: "fuss-status" }),
      fussPager = DB.h("span", { class: "pager" }),
      fussMeldung = DB.h("span", { class: "fuss-meldung" }));
    buehne.appendChild(fuss);

    DB.mitCache("config", function () { return DB.holeJSON("config.json", 8000); })
      .then(function (erg) {
        cfg = erg.daten;
        cfg.rotation = cfg.rotation || { sekunden: 30 };
        if (cfg.sprache) DB.sprache = cfg.sprache;
        document.documentElement.style.setProperty("--uebergang", (cfg.rotation.uebergangMs || 700) + "ms");
        DB.watchdog.start(cfg.neuladen || {});
        var namen = {};
        (cfg.seiten || []).forEach(function (s) { (s.kacheln || []).forEach(function (k) { namen[k.modul] = true; }); });
        return Promise.all(Object.keys(namen).map(function (n) {
          return skriptLaden("modules/" + n + ".js").catch(function (e) { console.error(e); });
        }));
      })
      .then(function () {
        aufbauen();
        seiteZeigen(0);
        Object.keys(quellen).forEach(function (name) {
          var q = quellen[name];
          quelleAktualisieren(name);
          setInterval(function () { quelleAktualisieren(name); }, q.sekunden * 1000);
        });
        kacheln.forEach(function (k) { if (!k.quelle) zeichnen(k); });
        setInterval(takt, 1000);
        window.addEventListener("online", function () { Object.keys(quellen).forEach(quelleAktualisieren); });
        window.addEventListener("offline", DB.statusAnzeigen);
        tasten();
        einbrennschutz();
        DB.wachhalten();
        DB.statusAnzeigen();
        DB.bereit = true;
      })
      .catch(function (e) {
        DB.melde("Start fehlgeschlagen: " + e.message);
        DB.watchdog.start({});
        DB.watchdog.fehler(e, "Start");
      });

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(function (e) { console.warn("Service Worker:", e); });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
