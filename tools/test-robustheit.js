// Regressionstests zu den Abnahme-Mängeln: kaputte Antworten, defekte Module, Schleifenschutz, überfüllte Listen.
// Aufruf: node tools/test-robustheit.js [basis-url]
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:8080";
let fehler = 0;
const pruefe = (n, ok, i) => { console.log((ok ? "OK    " : "FEHLER") + " " + n + (i ? " – " + i : "")); if (!ok) fehler++; };
const bereit = p => p.waitForFunction(() => window.DB && DB.bereit, null, { timeout: 20000 });
(async () => {
  const browser = await chromium.launch();

  // M1: kaputte Wetterantwort darf den guten Cache nicht überschreiben und keinen Neustart auslösen
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.goto(base + "/index.html?demo", { waitUntil: "networkidle" }); await bereit(p); await p.waitForTimeout(1500);
    await p.route("**/api.open-meteo.com/**", r => r.fulfill({ status: 200, contentType: "application/json", body: '{"error":true}' }));
    await p.reload({ waitUntil: "networkidle" }); await bereit(p); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ cache: JSON.parse(localStorage.getItem("db.cache.wetter")).daten, temp: (document.querySelector(".m-weather .wetter-temp") || {}).textContent, status: document.querySelector(".fuss-status").textContent, neustarts: JSON.parse(localStorage.getItem("db.neuladen") || "[]").length }));
    pruefe("M1 Cache bleibt gültig", !!(r.cache && r.cache.current), JSON.stringify(r.cache).slice(0, 40));
    pruefe("M1 Wetter aus altem Stand angezeigt", !!r.temp, r.temp);
    pruefe("M4 Status nennt Quelle statt 'Offline'", /Nicht erreichbar: Wetter/.test(r.status) && !/^Offline/.test(r.status), r.status);
    pruefe("M1 kein Neustart", r.neustarts === 0, r.neustarts + " Neustarts");
    await ctx.close();
  }

  // M3: werfendes Modul + Modul mit Syntaxfehler → nur Kachel betroffen, kein Neustart
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.route("**/config.json", async r => {
      const c = await (await r.fetch()).json();
      c.seiten[0].kacheln[5] = { modul: "wirft", bereich: "2 / 4 / 3 / 5" };
      c.seiten[0].kacheln[6] = { modul: "kaputt", bereich: "3 / 4 / 4 / 5" };
      r.fulfill({ contentType: "application/json", body: JSON.stringify(c) });
    });
    await p.route("**/modules/wirft.js", r => r.fulfill({ contentType: "text/javascript", body: 'DB.modul("wirft",{zeichne:function(){throw new Error("kaputt beim Zeichnen")}})' }));
    await p.route("**/modules/kaputt.js", r => r.fulfill({ contentType: "text/javascript", body: 'DB.modul("kaputt",{ zeichne: function( {' }));
    await p.goto(base + "/index.html?demo", { waitUntil: "networkidle" }); await bereit(p);
    await p.evaluate(() => window.__mark = 1);
    await p.waitForTimeout(13000);
    const r = await p.evaluate(() => ({ mark: window.__mark, texte: [...document.querySelectorAll(".m-wirft, .m-kaputt")].map(e => e.textContent), uhr: !!document.querySelector(".uhr-zeit") }));
    pruefe("M3 kein Neustart bei Modulfehlern", r.mark === 1);
    pruefe("M3 Fehler in Kachel sichtbar", r.texte.length === 2 && /Anzeigefehler/.test(r.texte[0]) && /fehlerhaft/.test(r.texte[1]), r.texte.join(" | "));
    pruefe("M3 Rest läuft weiter", r.uhr);
    await ctx.close();
  }

  // M2: Schleifenschutz – 4 Neustarts in der letzten Stunde → kein weiterer, Hinweis bleibt stehen
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.goto(base + "/index.html?demo", { waitUntil: "networkidle" }); await bereit(p);
    await p.evaluate(() => { const t = Date.now(); localStorage.setItem("db.neuladen", JSON.stringify([1, 2, 3, 4].map(i => ({ zeit: t - i * 60e3, grund: "x" })))); window.__mark = 1; setTimeout(() => { throw new Error("Dauerfehler"); }); });
    await p.waitForTimeout(31000);
    const r = await p.evaluate(() => ({ mark: window.__mark, meldung: document.querySelector(".fuss-meldung").textContent }));
    pruefe("M2 keine 5. Neuladung pro Stunde", r.mark === 1);
    pruefe("M2 Pausenhinweis bleibt > 20 s stehen", /pausiert/.test(r.meldung), r.meldung);
    await ctx.close();
  }

  // M5/M6: viele Termine/Aufgaben → nichts ragt aus der Kachel, „+N weitere“ sichtbar
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.route("**/data/demo/demo.json", async r => {
      const d = await (await r.fetch()).json();
      for (let i = 0; i < 6; i++) d.kalender.push({ titel: "Sehr langer Terminname Nummer " + i, tag: 2, von: "1" + i + ":00", bis: "1" + i + ":30" });
      for (let i = 0; i < 6; i++) d.aufgaben.push({ titel: "Eine ziemlich lange Aufgabe mit Beschreibung " + i, erledigt: false, faelligTag: i % 2 ? 0 : 3 });
      r.fulfill({ contentType: "application/json", body: JSON.stringify(d) });
    });
    await p.goto(base + "/index.html?demo", { waitUntil: "networkidle" }); await bereit(p); await p.waitForTimeout(1500);
    for (const i of [0, 2]) {
      await p.evaluate(i => DB.seite.zeigen(i), i); await p.waitForTimeout(900);
      const r = await p.evaluate(() => {
        const raus = [];
        document.querySelectorAll(".seite.aktiv .kachel").forEach(k => { const kr = k.getBoundingClientRect(); k.querySelectorAll("li, .kw-termin, .kw-mehr").forEach(e => { const er = e.getBoundingClientRect(); if (er.bottom > kr.bottom - 10) raus.push(e.textContent.slice(0, 20)); }); });
        return { raus, mehr: [...document.querySelectorAll(".seite.aktiv .auf-mehr, .seite.aktiv .kw-mehr")].map(e => e.textContent) };
      });
      pruefe(`M5/M6 Seite ${i}: nichts abgeschnitten`, r.raus.length === 0, r.raus.join(" | "));
      pruefe(`M5/M6 Seite ${i}: „+N weitere“ angezeigt`, r.mehr.length > 0, r.mehr.join(", "));
      await p.screenshot({ path: `/tmp/claude-0/-home-user-Dashboard/70aa55df-6072-55ed-9db7-5fa0e205b0eb/scratchpad/voll-${i}.png` });
    }
    await ctx.close();
  }
  await browser.close();
  process.exit(fehler ? 1 : 0);
})();
