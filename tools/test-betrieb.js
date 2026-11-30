// Funktionstests: Offline-Start (Service Worker + zwischengespeicherte Daten), Watchdog-Neuladen, Seitenwechsel.
// Aufruf: node tools/test-betrieb.js [basis-url]
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:8080";
let fehler = 0;
const pruefe = (name, ok, info) => { console.log((ok ? "OK    " : "FEHLER") + " " + name + (info ? " – " + info : "")); if (!ok) fehler++; };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.goto(base + "/index.html?demo", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.DB && DB.bereit);
  await page.waitForFunction(() => navigator.serviceWorker.controller || new Promise(r => navigator.serviceWorker.addEventListener("controllerchange", r)), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000);
  pruefe("Service Worker aktiv", await page.evaluate(() => !!navigator.serviceWorker.controller));

  // Seitenwechsel automatisch: Intervall auf 2 s verkürzen geht nur über config – hier per Taste + Zeitablauf prüfen
  const s0 = await page.evaluate(() => DB.seite.aktiv());
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
  const s1 = await page.evaluate(() => DB.seite.aktiv());
  pruefe("Seitenwechsel per Taste", s0 !== s1, s0 + " → " + s1);

  // Offline-Start
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.DB && DB.bereit, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const off = await page.evaluate(() => ({
    bereit: !!(window.DB && DB.bereit),
    status: document.querySelector(".fuss-status") && document.querySelector(".fuss-status").textContent,
    wetter: document.querySelector(".m-weather .wetter-temp") && document.querySelector(".m-weather .wetter-temp").textContent,
    termine: document.querySelectorAll(".kal-termin").length
  }));
  pruefe("Offline-Start lädt App", off.bereit);
  pruefe("Offline: Wetter aus Zwischenspeicher", !!off.wetter, off.wetter);
  pruefe("Offline: Termine aus Zwischenspeicher", off.termine > 0, off.termine + " Termine");
  pruefe("Offline-Hinweis sichtbar", /Offline/.test(off.status || ""), off.status);
  await ctx.setOffline(false);

  // Watchdog: unbehandelter Fehler → Neuladen (Wartezeit 10 s)
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => window.DB && DB.bereit);
  await page.evaluate(() => { window.__markierung = 1; setTimeout(() => { throw new Error("Testfehler"); }, 0); });
  await page.waitForTimeout(12500);
  const neu = await page.evaluate(() => window.__markierung === undefined);
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("db.neuladen") || "[]").slice(-1)[0]);
  pruefe("Watchdog lädt nach Fehler neu", neu, log && log.grund);

  await browser.close();
  process.exit(fehler ? 1 : 0);
})();
