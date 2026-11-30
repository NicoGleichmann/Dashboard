# Dashboard auf dem Fernseher öffnen – Kurzanleitung

**Adresse:** `https://nicogleichmann.github.io/Dashboard/` (nachdem GitHub Pages aktiviert ist, siehe README → Deployment).
Beim **allerersten Öffnen muss das Gerät online sein**. Danach startet das Dashboard auch ohne Internet und zeigt die zuletzt geladenen Daten mit dem Hinweis „Offline · Stand …“.

## 1. Laptop per HDMI (zum Testen empfohlen)
1. Laptop per HDMI an den Fernseher anschließen. Windows: `Win + P` → *Nur zweiter Bildschirm*; Mac: Systemeinstellungen → Displays.
2. Chrome oder Edge öffnen → Adresse eingeben.
3. Einmal **E** drücken → Brücken-URL und Token eintragen → *Speichern* → *Verbindung testen* → *Zum Dashboard*.
4. **F11** schaltet auf Vollbild. Noch besser: Chrome-Menü → *Streamen, speichern und teilen* → *Seite als App installieren*. Dann startet das Dashboard wie eine eigene App.
5. Energieoptionen des Laptops: *Bildschirm ausschalten* im Netzbetrieb auf **Nie** stellen. Das Dashboard hält den Bildschirm zwar selbst wach, aber nur, solange das Fenster sichtbar ist.

## 2. Smart-TV-Browser
1. Browser-App des Fernsehers öffnen → Adresse eingeben.
2. Einrichtung über `…/setup.html`. Die lange URL tippt sich mit der Fernbedienung mühsam. Einfacher: am Laptop in `setup.html` auf *Einrichtungslink kopieren* klicken, den Link an dich selbst schicken und am TV öffnen. **Der Link enthält dein Token, also nicht öffentlich teilen.**
3. Im TV-Menü **Auto-Aus, Eco-Modus und Bildschirmschoner abschalten**. Das kann die Webseite nicht übernehmen.

## 3. Fire-TV-Stick / Android-TV-Stick
- Empfohlen ist die App **Fully Kiosk Browser**: Start-URL eintragen, *Keep Screen On* einschalten, *Reload on Error/Idle* einschalten. Sie bringt einen eigenen Watchdog mit.

## 4. Raspberry Pi (dauerhafte Lösung)
Raspberry Pi OS mit Desktop, dann in `~/.config/autostart/dashboard.desktop`:
```
[Desktop Entry]
Type=Application
Name=Dashboard
Exec=chromium-browser --kiosk --noerrdialogs --disable-infobars --check-for-update-interval=31536000 https://nicogleichmann.github.io/Dashboard/
```
Bildschirmschoner abschalten: `sudo raspi-config` → *Display Options* → *Screen Blanking* → *No*.

## Bedienung
- **→ / ←** Seite wechseln · **Leertaste** Rotation anhalten · **E** Einrichtung
- Unten links steht ein dezenter Status, z. B. „Offline · Stand 14:36“, „Nicht erreichbar: Wetter · Stand 14:36“ oder „Private Daten: setup.html“. Kacheln mit altem Stand zeigen oben rechts „Stand 14:36“.
- Bei Fehlern lädt sich das Dashboard selbst neu (höchstens 4-mal pro Stunde) und zusätzlich jede Nacht um 03:30. Ein Fehler in einem einzelnen Modul betrifft nur dessen Kachel.
- Die Uhrzeit kommt vom Gerät: Zeitzone dort auf Deutschland/Berlin stellen.
