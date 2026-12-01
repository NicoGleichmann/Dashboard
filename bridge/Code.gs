/**
 * Dashboard-Brücke – Google Apps Script (läuft kostenlos in DEINEM Google-Konto).
 * Liefert dem Dashboard: Termine (Google Kalender), Aufgaben (Notion), budget.json (Google Drive).
 *
 * KEINE Schlüssel in diese Datei schreiben! Alles kommt aus den Skripteigenschaften
 * (Projekteinstellungen → Skripteigenschaften):
 *   TOKEN               Pflicht. Langes Zufallspasswort (mind. 16 Zeichen), auch in setup.html eintragen.
 *   NOTION_TOKEN        Für Aufgaben: „Internal Integration Secret“ deiner Notion-Integration.
 *   NOTION_DATABASE_ID  Für Aufgaben: ID der Notion-Datenbank (32 Zeichen aus dem Datenbank-Link).
 *   NOTION_DONE_PROP    Optional: Name der Erledigt-Spalte (Checkbox oder Status). Sonst automatisch.
 *   NOTION_DONE_VALUES  Optional: Status-Werte, die „erledigt“ bedeuten, kommagetrennt (Standard: Done,Erledigt,Fertig,Abgeschlossen).
 *   NOTION_DUE_PROP     Optional: Name der Datumsspalte. Sonst erste Datumsspalte.
 *   CALENDAR_IDS        Optional: Kalender-IDs kommagetrennt. Leer = dein Hauptkalender.
 *   BUDGET_FILE_ID      Optional: Drive-Datei-ID der budget.json. Leer = Suche nach Dateiname „budget.json“.
 *
 * Bereitstellen → Neue Bereitstellung → Typ „Web-App“ → Ausführen als: Ich, Zugriff: Jeder.
 * („Jeder“ ist nötig, damit der Browser ohne Google-Login abfragen kann. Ohne gültiges TOKEN gibt es nur einen Fehler.)
 */

var TAGE_VORAUS = 8;

function doGet(e) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty("TOKEN");
  var antwort;
  if (!token || token.length < 16) {
    antwort = { ok: false, fehler: { allgemein: "TOKEN in den Skripteigenschaften fehlt oder ist zu kurz" } };
  } else if (!e || !e.parameter || e.parameter.token !== token) {
    Utilities.sleep(500); // bremst Ratespiele
    antwort = { ok: false, fehler: { allgemein: "Token falsch" } };
  } else {
    antwort = { ok: true, zeit: new Date().toISOString(), kalender: null, aufgaben: null, budget: null, fehler: {} };
    try { antwort.kalender = termine(p); } catch (err) { antwort.fehler.kalender = String(err.message || err); }
    try { antwort.aufgaben = aufgaben(p); } catch (err) { antwort.fehler.aufgaben = String(err.message || err); }
    try { antwort.budget = budget(p); } catch (err) { antwort.fehler.budget = String(err.message || err); }
  }
  return ContentService.createTextOutput(JSON.stringify(antwort)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Google Kalender ---------- */
function termine(p) {
  var ids = (p.getProperty("CALENDAR_IDS") || "").split(",").map(function (s) { return s.trim(); }).filter(String);
  var kalender = ids.length ? ids.map(function (id) { return CalendarApp.getCalendarById(id); }).filter(Boolean) : [CalendarApp.getDefaultCalendar()];
  var tz = Session.getScriptTimeZone();
  var start = new Date(); start.setHours(0, 0, 0, 0);
  var ende = new Date(start.getTime() + TAGE_VORAUS * 864e5);
  var liste = [];
  kalender.forEach(function (kal) {
    var farbe = kal.getColor();
    kal.getEvents(start, ende).forEach(function (ev) {
      var ganztag = ev.isAllDayEvent();
      liste.push({
        titel: ev.getTitle(),
        start: ganztag ? Utilities.formatDate(ev.getAllDayStartDate(), tz, "yyyy-MM-dd") : ev.getStartTime().toISOString(),
        ende: ganztag ? Utilities.formatDate(ev.getAllDayEndDate(), tz, "yyyy-MM-dd") : ev.getEndTime().toISOString(),
        ganztag: ganztag,
        farbe: farbe
      });
    });
  });
  return liste;
}

/* ---------- Notion ---------- */
function aufgaben(p) {
  var key = p.getProperty("NOTION_TOKEN"), db = (p.getProperty("NOTION_DATABASE_ID") || "").replace(/-/g, "");
  if (!key || !db) return null; // nicht eingerichtet
  var erledigtWerte = (p.getProperty("NOTION_DONE_VALUES") || "Done,Erledigt,Fertig,Abgeschlossen,Complete,Completed")
    .split(",").map(function (s) { return s.trim().toLowerCase(); });
  var heute = new Date(); heute.setHours(0, 0, 0, 0);
  var kopf = { Authorization: "Bearer " + key, "Notion-Version": "2022-06-28" };

  // Schema lesen, um schon bei Notion zu filtern: nur offene + heute erledigte Aufgaben
  // (sonst würden bei vielen alten, erledigten Einträgen neue Aufgaben abgeschnitten)
  var filter = null;
  var s = UrlFetchApp.fetch("https://api.notion.com/v1/databases/" + db, { headers: kopf, muteHttpExceptions: true });
  if (s.getResponseCode() !== 200) throw new Error("Notion " + s.getResponseCode() + ": " + JSON.parse(s.getContentText()).message +
    " – ist die Datenbank mit der Verbindung geteilt (••• → Verbindungen)?");
  var schema = JSON.parse(s.getContentText()).properties, gewuenscht = p.getProperty("NOTION_DONE_PROP"), doneProp = null;
  Object.keys(schema).forEach(function (n) {
    var t = schema[n].type;
    if (!doneProp && (gewuenscht ? n === gewuenscht : (t === "status" || t === "checkbox"))) doneProp = { name: n, typ: t, def: schema[n] };
  });
  var heuteGeaendert = { timestamp: "last_edited_time", last_edited_time: { on_or_after: heute.toISOString() } };
  if (doneProp && doneProp.typ === "checkbox") {
    filter = { or: [{ property: doneProp.name, checkbox: { equals: false } }, heuteGeaendert] };
  } else if (doneProp && doneProp.typ === "status") {
    var fertigOptionen = doneProp.def.status.options.map(function (o) { return o.name; })
      .filter(function (n) { return erledigtWerte.indexOf(n.toLowerCase()) >= 0; });
    if (fertigOptionen.length) filter = { or: [
      { and: fertigOptionen.map(function (n) { return { property: doneProp.name, status: { does_not_equal: n } }; }) },
      heuteGeaendert] };
  }

  var ergebnisse = [], cursor = null;
  for (var seite = 0; seite < 5; seite++) {
    var body = { page_size: 100, sorts: [{ timestamp: "created_time", direction: "ascending" }] };
    if (filter) body.filter = filter;
    if (cursor) body.start_cursor = cursor;
    var r = UrlFetchApp.fetch("https://api.notion.com/v1/databases/" + db + "/query", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: kopf,
      payload: JSON.stringify(body)
    });
    if (r.getResponseCode() !== 200) throw new Error("Notion " + r.getResponseCode() + ": " + JSON.parse(r.getContentText()).message);
    var j = JSON.parse(r.getContentText());
    ergebnisse = ergebnisse.concat(j.results);
    if (!j.has_more) break;
    cursor = j.next_cursor;
  }
  var donePropName = p.getProperty("NOTION_DONE_PROP"), duePropName = p.getProperty("NOTION_DUE_PROP");
  var liste = [];
  ergebnisse.forEach(function (seite) {
    var props = seite.properties, titel = "", erledigt = false, faellig = null, status = null;
    Object.keys(props).forEach(function (name) {
      var pr = props[name];
      if (pr.type === "title") titel = pr.title.map(function (t) { return t.plain_text; }).join("");
      var istDone = donePropName ? name === donePropName : (pr.type === "checkbox" || pr.type === "status");
      if (istDone && pr.type === "checkbox") erledigt = erledigt || pr.checkbox;
      if (istDone && pr.type === "status" && pr.status) status = pr.status.name;
      if (istDone && pr.type === "status" && pr.status) erledigt = erledigt || erledigtWerte.indexOf(String(pr.status.name).toLowerCase()) >= 0;
      var istDue = duePropName ? name === duePropName : pr.type === "date";
      if (istDue && pr.type === "date" && pr.date && !faellig) faellig = pr.date.start.slice(0, 10);
    });
    // Erledigte nur zeigen, wenn heute abgehakt (damit man das Abhaken „live“ sieht)
    if (erledigt && new Date(seite.last_edited_time) < heute) return;
    liste.push({ titel: titel, erledigt: erledigt, faellig: faellig, status: status, geaendert: seite.last_edited_time });
  });
  return liste;
}

/* ---------- budget.json aus Google Drive ---------- */
function budget(p) {
  var id = p.getProperty("BUDGET_FILE_ID"), datei = null;
  if (id) datei = DriveApp.getFileById(id);
  else { var it = DriveApp.getFilesByName("budget.json"); if (it.hasNext()) datei = it.next(); }
  if (!datei) return null;
  return JSON.parse(datei.getBlob().getDataAsString("UTF-8"));
}

/* Zum Testen im Editor: Funktion „test“ auswählen → Ausführen → Protokoll ansehen. */
function test() {
  var t = PropertiesService.getScriptProperties().getProperty("TOKEN");
  Logger.log(doGet({ parameter: { token: t } }).getContent());
}
