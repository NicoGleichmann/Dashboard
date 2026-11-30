# Plan – Schreibtisch-Dashboard (Schritt 1, zur Freigabe)

## Ergebnisse aus dem Interview
| Thema | Entscheidung |
|---|---|
| Zuspielgerät | offen → normale Webseite, läuft in jedem aktuellen Browser; Test zuerst auf dem Laptop im Vollbild (F11) |
| Seiten | rotierend, Intervall in `config.json` (Vorschlag: 30 s) |
| Budget | manuell gepflegt: private Datei `budget.json`, die ich dir auf Ansage aktualisiere; Import lokal im Browser |
| Termine | **live** aus Google Kalender |
| Aufgaben | **live** aus Notion (Abhaken in Notion → erscheint nach ≤ 60 s auf dem Dashboard) |
| Finnisch | Wort des Tages, statische Liste im Repo |

## Seiten (Rotation)
1. **Heute** – Uhr + Datum, Wetter, nächste Termine, Notion-Aufgaben mit Fortschritt, Abi-Countdown, Finnisch-Wort, Mini-Budget
2. **Geld** – Kontostand, Einnahmen/Ausgaben/Sparquote des Monats, Kontoverlauf, Kategorien, Sparziele, letzte Buchungen
3. **Woche** – 7-Tage-Wetter, Wochenkalender, offene Aufgaben nach Fälligkeit

## Dateistruktur
```
/index.html              Einstieg, Seiten-Rotation, Layout-Raster
/config.json             Seiten, Module, Intervall, Ort, Abi-Datum (nur öffentliche Werte!)
/sw.js                   Service Worker (Offline-Cache für App + letzte Daten)
/manifest.webmanifest    Installierbar / Vollbild
/core/
  app.js                 lädt config.json, startet Module, rotiert Seiten
  store.js               Cache der letzten Daten (IndexedDB) + „Offline seit …“-Hinweis
  watchdog.js            Fehler-/Hänger-Erkennung → Neuladen; nächtliches Neuladen
  wakelock.js            Screen Wake Lock + Fallback (unsichtbares Video) für Browser ohne API
  setup.js               lokale Einrichtungsseite (Bridge-URL, Budget-Import) – Werte nur im Browser
/modules/
  clock.js  weather.js  calendar.js  tasks.js  countdown.js  finnish.js  budget.js
/styles/                 Basis + gewählte Variante, Schriften lokal
/assets/fonts/           Inter, JetBrains Mono, Fraunces (OFL, lokal)
/data/finnish.json       Wortliste (öffentlich)
/bridge/Code.gs          Google-Apps-Script-Vorlage (ohne Schlüssel) – läuft in DEINEM Google-Konto
/preview.html, /mockups/ Design-Vorschau (Schritt 1)
```

## Datenquellen
| Modul | Quelle | Key nötig? | Wo liegt Privates? |
|---|---|---|---|
| Wetter | Open-Meteo (Bad Salzungen, 50.81 N / 10.23 O) | nein | – |
| Termine | Google Kalender über **Apps-Script-Brücke** in deinem Konto | nein (läuft als du) | Brücken-URL + Token nur im localStorage des Geräts |
| Aufgaben | Notion-Datenbank über dieselbe Brücke | Notion-Integration-Token | nur in den Script-Eigenschaften deines Google-Kontos |
| Budget | `budget.json` (privat), Import per Datei oder über die Brücke aus Google Drive | nein | nie im Repo (`.gitignore`) |
| Countdown, Finnisch, Uhr | lokal | nein | – |

**Warum eine Brücke?** Google Kalender und Notion lassen sich aus einer reinen Webseite nicht direkt abfragen (CORS bzw. Key im Browser wäre öffentlich). Das Apps Script läuft kostenlos in deinem Google-Konto, holt beides und liefert nur das, was das Dashboard braucht. Kein fremder Server, kein Key im Repo.

**Offen zur Entscheidung (Budget):** Variante 1 – Datei-Import am Gerät (einfach, aber Laptop und späteres TV-Gerät getrennt). Variante 2 – `budget.json` liegt in deinem Google Drive und kommt über die Brücke (alle Geräte synchron). **Empfehlung: Variante 2**, weil die Brücke für Kalender/Notion ohnehin nötig ist.

## Stabilität
- Watchdog: globale Fehler + „Herzschlag“-Prüfung alle 60 s → Neuladen (mit Sperre gegen Neulade-Schleifen)
- Nächtliches Neuladen (03:30, konfigurierbar)
- Wake Lock mit automatischem Neu-Anfordern nach Tab-Wechsel
- Offline: App aus Service-Worker-Cache, Daten aus IndexedDB, dezenter Hinweis „Offline – Stand 14:36“

## Design-Varianten
Siehe `preview.html` bzw. `mockups/screenshots/*.png` (A Minimal, B Bento, C Terminal/Neon, D Editorial). Alle Texte ≥ 28 px, 5 % Rand, automatisch geprüft mit `tools/screenshot-mockups.js`.
