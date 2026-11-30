// Prüft das Dashboard im Browser (Demo-Daten): Schriftgröße ≥ 28px bei 1920×1080,
// kein Text außerhalb seiner Kachel oder des 5-%-Rands, keine JS-Fehler. Macht Screenshots.
// Aufruf: node tools/check.js [basis-url]  (Standard http://localhost:8080)
const { chromium } = require("playwright");
const fs = require("fs");
const base = process.argv[2] || "http://localhost:8080";
(async () => {
  const browser = await chromium.launch();
  let fehler = 0;
  for (const [w, h] of [[1920, 1080], [1280, 720], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errs = [];
    page.on("pageerror", e => errs.push(e.message));
    page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    await page.goto(`${base}/index.html?demo`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.DB && DB.bereit);
    await page.waitForTimeout(1500);
    const n = await page.evaluate(() => DB.seite.anzahl());
    for (let i = 0; i < n; i++) {
      await page.evaluate(i => DB.seite.zeigen(i), i);
      await page.waitForTimeout(1000);
      const r = await page.evaluate(() => {
        const skala = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // 1 bei 1920×1080
        const seite = document.querySelector(".seite.aktiv");
        const buehne = document.getElementById("buehne").getBoundingClientRect();
        const sicher = { l: buehne.left + 96 * skala, r: buehne.right - 96 * skala, t: buehne.top + 54 * skala, b: buehne.bottom - 54 * skala };
        let min = 999, minText = "", probleme = [];
        const els = [...seite.querySelectorAll("*"), ...document.querySelectorAll(".fuss *")];
        for (const el of els) {
          const eigenerText = [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
          if (!eigenerText) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize) / skala;
          if (fs < min) { min = fs; minText = el.textContent.trim().slice(0, 30); }
          const rr = el.getBoundingClientRect();
          const k = el.closest(".kachel");
          if (k) { const kr = k.getBoundingClientRect(); if (rr.bottom > kr.bottom + 1 || rr.right > kr.right + 1) probleme.push("aus Kachel: " + el.textContent.trim().slice(0, 25)); }
          if (rr.left < sicher.l - 1 || rr.right > sicher.r + 1 || rr.top < sicher.t - 1 || rr.bottom > sicher.b + 1) probleme.push("im Rand: " + el.textContent.trim().slice(0, 25));
        }
        // SVG-Text (Diagramm-Beschriftung)
        for (const t of seite.querySelectorAll("svg text")) {
          const hoehe = t.getBoundingClientRect().height / skala;
          if (hoehe && hoehe < 28 * 0.9) probleme.push("SVG-Text klein: " + t.textContent + " " + hoehe.toFixed(1));
        }
        return { id: DB.seite.aktiv(), min, minText, probleme };
      });
      const ok = r.min >= 27.9 && r.probleme.length === 0;
      if (!ok) fehler++;
      console.log(`${w}x${h} ${r.id}: min ${r.min.toFixed(1)}px ("${r.minText}") ${r.probleme.length ? r.probleme.join(" | ") : ""} ${ok ? "OK" : "FEHLER"}`);
      if (w === 1920) { fs.mkdirSync("docs/screenshots", { recursive: true }); await page.screenshot({ path: `docs/screenshots/${r.id}.png` }); }
    }
    if (errs.length) { fehler++; console.log("JS-Fehler:", errs.join(" | ")); }
    await page.close();
  }
  await browser.close();
  process.exit(fehler ? 1 : 0);
})();
