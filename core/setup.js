/* Einrichtungsseite: Brücken-Zugang und Budget-Import nur lokal speichern. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function status(id, text, ok) { var el = $(id); el.textContent = text; el.className = "status " + (ok === true ? "ok" : ok === false ? "fehler" : ""); }

  // Vorbelegen: gespeicherte Werte oder Einrichtungslink (#url=…&token=… – der Teil nach # wird nie an einen Server gesendet)
  var e = DB.bruecke.einstellungen();
  var hash = new URLSearchParams(location.hash.slice(1));
  $("url").value = hash.get("url") || e.url || "";
  $("token").value = hash.get("token") || e.token || "";
  if (hash.get("url")) { status("bruecke-status", "Werte aus Einrichtungslink übernommen – bitte „Speichern“ drücken."); history.replaceState(null, "", location.pathname); }
  else if (e.url) status("bruecke-status", "Brücke ist eingerichtet.", true);

  function gueltigeUrl(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u); }

  $("speichern").onclick = function () {
    var u = $("url").value.trim(), t = $("token").value.trim();
    if (!gueltigeUrl(u)) return status("bruecke-status", "Die URL muss so aussehen: https://script.google.com/macros/s/…/exec", false);
    if (t.length < 16) return status("bruecke-status", "Token zu kurz (mindestens 16 Zeichen).", false);
    DB.bruecke.speichern(u, t);
    DB.speicher.entfernen("db.cache.bruecke");
    status("bruecke-status", "Gespeichert. Jetzt „Verbindung testen“.", true);
  };

  $("testen").onclick = function () {
    var u = $("url").value.trim(), t = $("token").value.trim();
    if (!gueltigeUrl(u)) return status("bruecke-status", "Bitte zuerst eine gültige URL eintragen.", false);
    status("bruecke-status", "Teste …");
    DB.holeJSON(u + "?aktion=alles&token=" + encodeURIComponent(t), 30000).then(function (r) {
      if (!r || r.ok !== true) throw new Error((r && r.fehler && r.fehler.allgemein) || "unbekannte Antwort");
      var f = r.fehler || {};
      var teile = [
        "Termine: " + (r.kalender ? r.kalender.length : "Fehler – " + (f.kalender || "?")),
        "Aufgaben: " + (r.aufgaben ? r.aufgaben.length : "Fehler – " + (f.aufgaben || "nicht eingerichtet")),
        "Budget: " + (r.budget ? "ok" : (f.budget || "keine Datei"))
      ];
      status("bruecke-status", "Verbunden. " + teile.join(" · "), true);
    }).catch(function (err) { status("bruecke-status", "Keine Verbindung: " + err.message, false); });
  };

  $("link").onclick = function () {
    var u = $("url").value.trim(), t = $("token").value.trim();
    if (!gueltigeUrl(u) || !t) return status("bruecke-status", "Erst URL und Token eintragen.", false);
    var link = location.origin + location.pathname + "#url=" + encodeURIComponent(u) + "&token=" + encodeURIComponent(t);
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
      status("bruecke-status", "Link kopiert. Achtung: Er enthält dein Token – nur an dich selbst schicken, nirgends veröffentlichen.", true);
    }).catch(function () { window.prompt("Einrichtungslink (enthält dein Token!):", link); });
  };

  $("entfernen").onclick = function () {
    DB.bruecke.loeschen(); DB.speicher.entfernen("db.cache.bruecke");
    $("url").value = ""; $("token").value = "";
    status("bruecke-status", "Brücke und zwischengespeicherte private Daten entfernt.", true);
  };

  function budgetAnzeigen() {
    var b = DB.bruecke.budgetImport();
    status("budget-status", b ? "Importiert: Stand " + (b.stand || "unbekannt") + ", " + (b.buchungen || []).length + " Buchungen." : "Kein lokaler Import.", b ? true : undefined);
  }
  $("datei").onchange = function (ev) {
    var f = ev.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var b = JSON.parse(r.result);
        if (!b || typeof b !== "object" || !Array.isArray(b.buchungen)) throw new Error("Feld „buchungen“ (Liste) fehlt");
        DB.bruecke.budgetImportSpeichern(b);
        budgetAnzeigen();
      } catch (err) { status("budget-status", "Datei ungültig: " + err.message, false); }
      ev.target.value = "";
    };
    r.readAsText(f);
  };
  $("budget-entfernen").onclick = function () { DB.bruecke.budgetImportLoeschen(); budgetAnzeigen(); };

  $("cache").onclick = function () {
    Object.keys(localStorage).filter(function (k) { return k.indexOf("db.cache.") === 0; }).forEach(function (k) { localStorage.removeItem(k); });
    alert("Zwischenspeicher gelöscht.");
  };

  var liste = $("neustarts");
  var log = DB.speicher.lesen("db.neuladen") || [];
  if (!log.length) liste.appendChild(DB.h("li", null, "keine"));
  log.slice(-10).reverse().forEach(function (x) { liste.appendChild(DB.h("li", null, new Date(x.zeit).toLocaleString("de-DE") + " – " + x.grund)); });
  budgetAnzeigen();
})();
