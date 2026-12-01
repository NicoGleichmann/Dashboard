# Schreibtisch-Dashboard

Dashboard für einen Fernseher im Querformat (1920×1080), gebaut aus reinem HTML, CSS und JavaScript: kein Framework, kein Build-Schritt, keine CDNs, keine Tracker.
Es wechselt automatisch zwischen drei Seiten (alle 30 s):

| Seite | Inhalt |
|---|---|
| **Heute** | Uhr, Wetter Bad Salzungen, Abi-Countdown, Termine (Google Kalender, live), Aufgaben (Notion, live), Finnisch-Wort des Tages, Restbudget des Monats |
| **Geld** | Kontostand, Einnahmen, Ausgaben, Sparquote, Kontoverlauf, Kategorien, Sparziele, letzte Buchungen |
| **Woche** | 7-Tage-Wetter, Wochenkalender, offene Aufgaben nach Fälligkeit |

![Heute](docs/screenshots/heute.png)

Screenshots aller Seiten (mit Demo-Daten): `docs/screenshots/`. Die Anleitung für den Fernseher steht in **[docs/ANLEITUNG-TV.md](docs/ANLEITUNG-TV.md)**.

---

## Schnellstart (Laptop)

```bash
python3 -m http.server 8080        # im Repo-Ordner
```
- `http://localhost:8080/?demo` öffnet das Dashboard mit erfundenen Demo-Daten.
- `http://localhost:8080/` öffnet es mit echten Daten (vorher die Brücke einrichten, siehe unten).
- **F11** schaltet auf Vollbild.
- Tasten: **→ / ←** Seite wechseln, **Leertaste** Rotation anhalten, **E** öffnet die Einrichtung.

> Direkt als Datei öffnen (`file://…`) funktioniert nicht, weil Browser dort Service Worker und das Nachladen von Dateien sperren.

## Repo-Struktur

```
index.html              Einstieg (Content-Security-Policy erlaubt nur eigene Dateien + Open-Meteo + Google-Apps-Script)
setup.html              Einrichtung je Gerät (Brücken-URL/Token, Budget-Import) – speichert nur lokal
config.json             Seiten, Raster, Module, Intervall, Ort, Abi-Datum – nur öffentliche Werte
sw.js                   Service Worker (Offline-Start)
manifest.webmanifest    als App installierbar, Vollbild
core/
  boot.js               Start-Wächter (lädt neu, wenn der Start hängt)
  util.js               Modul-Registry, Hilfsfunktionen
  store.js              letzte Daten zwischenspeichern, Offline-Status
  bridge.js             Zugriff auf die private Brücke (+ Demo-Modus)
  watchdog.js           Neuladen bei Fehler/Hänger, nächtliches Neuladen, Schleifenschutz
  wakelock.js           Bildschirm wach halten (Wake Lock + Video-Ausweichweg)
  app.js                Aufbau, Datenquellen, Seiten-Rotation, Einbrennschutz
  setup.js              Logik der Einrichtungsseite
modules/                ein Modul pro Datei: clock, weather, countdown, finnish, calendar, tasks, budget
styles/                 base.css (Skalierung/Layout), theme-bento.css (Farben, Variante B), setup.css
assets/                 Schriften (Inter, JetBrains Mono, Fraunces – SIL OFL), Icon, Wachhalte-Video
data/                   finnish.json, budget.beispiel.json (Vorlage), demo/demo.json (erfunden)
bridge/Code.gs          Google-Apps-Script-Vorlage für Kalender, Notion, Budget (ohne Schlüssel)
tools/                  check.js (Lesbarkeit), test-betrieb.js (Offline/Watchdog), secret-check.sh
mockups/, preview.html  Design-Vorschau aus Schritt 1 (Varianten A–D)
.github/workflows/      GitHub-Pages-Deployment mit vorgeschaltetem Secret-Check
```

## Konfiguration (`config.json`)

- `rotation.sekunden`: Anzeigedauer pro Seite. Pro Seite überschreibbar mit `"sekunden": 60`.
- `neuladen.naechtlichUm`: tägliches Neuladen (Standard 03:30). `watchdogSekunden`: Grenze für die Hänger-Erkennung.
- `module.countdown.datum`: Abi-Datum. **Bitte prüfen**, eingetragen ist der 03.05.2027 als Annahme.
- `ort`: Koordinaten für das Wetter.
- `seiten[].kacheln[]`: welches Modul (`modul`) mit welcher Ansicht (`ansicht`) an welcher Stelle im Raster sitzt (`bereich` = CSS `grid-area`: Zeile-Start / Spalte-Start / Zeile-Ende / Spalte-Ende).

### Neues Modul ergänzen
1. Datei `modules/meinmodul.js` anlegen:
   ```js
   DB.modul("meinmodul", {
     titel: "Mein Modul",
     takt: 60,                                      // optional: alle 60 s neu zeichnen
     quelle: function (cfg, mcfg) {                 // optional: Datenquelle (wird automatisch zwischengespeichert)
       return { schluessel: "meinmodul", sekunden: 600, laden: function () { return DB.holeJSON("https://…"); } };
     },
     zeichne: function (el, daten, kachel, ctx) { DB.leeren(el); el.appendChild(DB.kopf("Mein Modul")); /* … */ }
   });
   ```
2. In `config.json` eine Kachel `{ "modul": "meinmodul", "bereich": "…" }` eintragen. Das Modul wird automatisch geladen.
3. Bei einer neuen externen Datenquelle deren Host in die Content-Security-Policy in `index.html` (`connect-src`) aufnehmen.
4. Die Datei in die Liste `DATEIEN` in `sw.js` aufnehmen und `VERSION` erhöhen, damit sie offline verfügbar ist.
5. `node tools/check.js` ausführen: prüft, ob alle Schriften ≥ 28 px sind und nichts überläuft.

## Private Daten: Brücke einrichten (einmalig, ca. 15 min)

Google Kalender und Notion lassen sich aus einer reinen Webseite nicht sicher abfragen: CORS blockiert den Zugriff, und ein Notion-Key im Browser wäre öffentlich. Deshalb läuft eine kleine **Brücke als Google Apps Script in deinem eigenen Google-Konto**. Sie ist kostenlos und braucht keinen fremden Server.

1. **Notion vorbereiten**
   - <https://www.notion.so/my-integrations> → *Neue Integration* (intern) → **Secret kopieren**.
   - Die Aufgaben-Datenbank in Notion öffnen → `•••` → *Verbindungen* → die Integration hinzufügen.
   - Datenbank-ID: die 32 Zeichen im Datenbank-Link vor `?v=`.
   - Die Datenbank braucht eine Titelspalte, eine **Checkbox** oder einen **Status** für „erledigt“ und optional eine Datumsspalte für „fällig“. Die Spalten werden automatisch erkannt.
2. **Budget**: Deine `budget.json` (Format wie `data/budget.beispiel.json`) in Google Drive hochladen, Dateiname exakt `budget.json`.
3. **Apps Script**: <https://script.google.com> → *Neues Projekt* → Inhalt von `bridge/Code.gs` einfügen → speichern.
4. *Projekteinstellungen* → **Skripteigenschaften** hinzufügen:
   - `TOKEN`: ein langes Zufallspasswort, mindestens 16 Zeichen, z. B. aus dem Passwortmanager.
   - `NOTION_TOKEN`: das Secret aus Schritt 1.
   - `NOTION_DATABASE_ID`: die ID aus Schritt 1.
   - optional: `CALENDAR_IDS`, `NOTION_DONE_PROP`, `NOTION_DUE_PROP`, `BUDGET_FILE_ID` (siehe Kopf von `Code.gs`).
   - Hat die Datenbank **mehrere Datumsspalten**, unbedingt `NOTION_DUE_PROP` setzen (z. B. `Tag`), sonst wird irgendeine genommen. Gleiches gilt für `NOTION_DONE_PROP` (z. B. `Status`) bei mehreren Status- oder Checkbox-Spalten.

**Welche Aufgaben wo erscheinen:** Auf **Heute** stehen Aufgaben, die heute fällig oder überfällig sind, solche mit Status „Heute“ oder „Aktiv“ und heute erledigte (durchgestrichen). „Aktiv“ wird hervorgehoben. Auf **Woche** stehen alle offenen Aufgaben nach Fälligkeit.
5. Im Editor die Funktion **`test`** ausführen, die Berechtigungen bestätigen (Kalender, Drive, externe Anfragen) und im Protokoll die Antwort prüfen.
6. *Bereitstellen* → *Neue Bereitstellung* → Typ **Web-App** → *Ausführen als*: **Ich**, *Zugriff*: **Jeder** → die URL (`…/exec`) kopieren.
7. Im Dashboard **E** drücken oder `setup.html` öffnen → URL und Token eintragen → *Speichern* → *Verbindung testen*.

Nach Änderungen am Script: *Bereitstellungen verwalten* → Stift → *Version: Neue Version*. Die URL bleibt dabei gleich.

**Aktualisierung:** Das Dashboard fragt die Brücke alle 60 s ab. Was du in Notion abhakst oder im Kalender einträgst, erscheint also spätestens nach etwa einer Minute.

### Budget pflegen
Format: `data/budget.beispiel.json`. Wichtige Felder: `stand` (bestimmt den angezeigten Monat), `monatsbudget`, `konto.titel` (z. B. „Gesamtvermögen“), `konto.zusatz` (Text unter dem Betrag), `konto.verlauf` (Punkte mit `monat` oder `datum`), `buchungen` (positiv = Einnahme, negativ = Ausgabe; interne Umbuchungen weglassen), `sparziele` (`ist`/`ziel`).

Du nennst mir die Änderungen, ich erzeuge dir eine neue `budget.json`. Die lädst du in Google Drive über die alte Datei: *Rechtsklick → Dateiinformationen → Versionen verwalten → Neue Version hochladen*. So bleibt die Datei-ID gleich. Ohne Brücke geht es auch über `setup.html` → *Budget-Datei lokal importieren*; die Daten liegen dann nur auf diesem einen Gerät.

## Datenschutz und Sicherheit

- **Im Repo und auf GitHub Pages liegen keine privaten Daten**: keine Kalender-Links, Tokens, Budget-Zahlen oder Aufgaben. `budget.json` steht in `.gitignore`.
- Brücken-URL und Token stehen nur im `localStorage` des jeweiligen Geräts, der Notion-Key nur in den Skripteigenschaften deines Google-Kontos.
- Die zuletzt geladenen privaten Daten werden für den Offline-Betrieb im `localStorage` des Geräts zwischengespeichert. `setup.html` → *Entfernen* löscht sie.
- `tools/secret-check.sh` sucht nach Tokens, Apps-Script-URLs, privaten iCal-Links und eingecheckten `budget.json`. Er läuft vor jedem Deployment; schlägt er an, wird nichts veröffentlicht.
- Externe Anfragen gehen nur an `api.open-meteo.com` und `script.google.com` bzw. `script.googleusercontent.com`, erzwungen durch die Content-Security-Policy.
- **Wer die Brücken-URL *und* das Token kennt, kann deine Termine, Aufgaben und dein Budget lesen.** Den Einrichtungslink aus `setup.html` deshalb nie öffentlich teilen. Bei Verdacht das `TOKEN` in den Skripteigenschaften ändern.

## Deployment (GitHub Pages)

Der Workflow `.github/workflows/pages.yml` veröffentlicht bei jedem Push nur die App-Dateien, ohne Mockups, Tools und Brücke. **Einmalig von dir zu erledigen:**
1. Repo-*Settings* → *Pages* → *Source*: **GitHub Actions**.
2. Das Repo ist derzeit **privat**. GitHub Pages für private Repos braucht GitHub Pro. Alternative: das Repo auf **öffentlich** stellen. Das ist unbedenklich, weil keine privaten Daten enthalten sind; vorher zur Sicherheit `bash tools/secret-check.sh` ausführen.
3. Danach ist das Dashboard unter `https://nicogleichmann.github.io/Dashboard/` erreichbar (genaue Adresse unter *Settings → Pages*).

## Tests

```bash
python3 -m http.server 8080 &
node tools/check.js          # Lesbarkeit: alle Texte ≥ 28 px bei 1920×1080, nichts ragt aus Kachel/Rand (auch 1280×720, 1440×900)
node tools/test-betrieb.js   # Service Worker, Offline-Start mit Zwischenspeicher, Offline-Hinweis, Watchdog-Neuladen, Seitenwechsel
node tools/test-robustheit.js # kaputte Antworten, defekte Module, Schleifenschutz, überfüllte Listen
bash tools/secret-check.sh   # keine Secrets im Repo
```
(Die Tests brauchen Node und Playwright mit Chromium.)

## Bekannte Grenzen

- **Echter Fernseher nicht getestet.** Getestet wurde nur in Chromium (Desktop) bei 1920×1080, 1280×720 und 1440×900.
- **Wake Lock** funktioniert nur über HTTPS oder localhost und nur in Browsern, die die API kennen (Chrome/Edge, Safari ab 16.4). Andernfalls läuft ein unsichtbares Video als Ersatz, was aber nicht jeder TV-Browser respektiert. Den Ruhemodus oder Auto-Aus des **Fernsehers selbst** kann keine Webseite verhindern; das musst du im TV-Menü abschalten.
- **„Live“ heißt bis zu 60 s Verzögerung.** Apps Script kann nicht pushen, das Dashboard fragt regelmäßig ab. Aufgaben hakst du in Notion ab, nicht am Fernseher.
- **Ein vollständig eingefrorener Browser** (Hauptthread hängt komplett) lässt sich aus der Seite heraus nicht neu starten. Dafür braucht es einen Kiosk-Browser mit eigenem Watchdog (z. B. Fully Kiosk auf Fire TV oder einen systemd-Neustart auf dem Raspberry Pi).
- **Apps-Script-Kontingente:** Bei 60 s Abfrage und 6 h pro Tag sind es ca. 360 Aufrufe pro Gerät und Tag, deutlich unter den Google-Limits. Mehrere Geräte gleichzeitig multiplizieren das.
- **Notion-API:** Es wird die Version `2022-06-28` verwendet. Datenbanken mit mehreren Datenquellen (neue Notion-Funktion) werden damit eventuell nicht vollständig gelesen.
- **Ältere Smart-TV-Browser** (vor ca. 2018) können am modernen JavaScript (`Promise`, `fetch`, CSS `min()`/`clamp()`) scheitern.
- **Ersteinrichtung pro Gerät:** URL und Token müssen auf jedem Gerät einmal eingegeben werden. Auf dem TV hilft der *Einrichtungslink* (enthält das Token, nur privat weitergeben).
- **Zeitzone:** Uhr, Datum und nächtliches Neuladen richten sich nach der **Uhrzeit des Geräts**. `config.zeitzone` gilt nur für die Wetterabfrage. Am Gerät also die Zeitzone Europe/Berlin einstellen.
- **Token in der Adresse:** Das Token geht als URL-Parameter an Google (Apps Script kann bei einfachen Abrufen keine eigenen Header lesen). Es kann daher in Googles Server-Protokollen stehen; andere sehen es nicht (HTTPS).
- **Neue Module offline:** Was nicht in der Liste von `sw.js` steht, ist erst nach dem ersten Online-Abruf offline verfügbar.
- Das **Abi-Datum** (03.05.2027) ist eine Annahme und muss in `config.json` angepasst werden.
- Das Monatsbudget bezieht sich auf den Monat des Feldes `stand` in `budget.json`. Ist die Datei veraltet, zeigt die Geld-Seite den alten Monat.
