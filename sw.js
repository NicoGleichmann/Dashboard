/* Service Worker: macht das Dashboard offline-fähig.
   - Eigene Dateien: Netz zuerst (damit Updates ankommen), bei Ausfall aus dem Cache.
   - Fremde Anfragen (Open-Meteo, Brücke) werden NICHT angefasst; deren letzte Daten
     hält das Dashboard selbst im localStorage vor (core/store.js).
   Nach Änderungen an der Dateiliste VERSION erhöhen. */
var VERSION = "dashboard-v2";
var DATEIEN = [
  "./", "index.html", "setup.html", "config.json", "manifest.webmanifest",
  "styles/base.css", "styles/theme-bento.css", "styles/setup.css",
  "core/boot.js", "core/util.js", "core/store.js", "core/bridge.js", "core/watchdog.js", "core/wakelock.js", "core/app.js", "core/setup.js",
  "modules/clock.js", "modules/weather.js", "modules/countdown.js", "modules/finnish.js", "modules/calendar.js", "modules/tasks.js", "modules/budget.js",
  "data/finnish.json", "data/demo/demo.json",
  "assets/icon.svg", "assets/fonts/inter.woff2", "assets/fonts/jetbrains-mono.woff2",
  "assets/media/keepawake.webm", "assets/media/keepawake.mp4"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    // einzeln, damit eine fehlende Datei nicht die ganze Installation abbricht
    return Promise.all(DATEIEN.map(function (d) { return c.add(new Request(d, { cache: "reload" })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function mitZeitlimit(promise, ms) {
  return new Promise(function (ok, fehler) {
    var t = setTimeout(function () { fehler(new Error("Zeitlimit")); }, ms);
    promise.then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); fehler(err); });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Datenquellen nicht anfassen
  if (req.headers.get("range")) return;            // Video-Teilanfragen direkt durchreichen

  e.respondWith(
    mitZeitlimit(fetch(req), 5000).then(function (antwort) {
      if (antwort && antwort.ok && antwort.type === "basic") {
        var kopie = antwort.clone();
        caches.open(VERSION).then(function (c) { c.put(req, kopie); });
      }
      return antwort;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        if (r) return r;
        if (req.mode === "navigate") return caches.match("index.html");
        return new Response("Offline", { status: 503, statusText: "Offline" });
      });
    })
  );
});
