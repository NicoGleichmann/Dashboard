// Erzeugt PNG-Screenshots der Mockups und prüft die Mindest-Schriftgröße (28 px).
// Aufruf: node tools/screenshot-mockups.js [basis-url]   (Standard: http://localhost:8080)
const { chromium } = require("playwright");
const fs = require("fs");
const base = process.argv[2] || "http://localhost:8080";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  fs.mkdirSync("mockups/screenshots", { recursive: true });
  let fail = false;
  for (const v of ["a", "b", "c", "d"]) for (const p of ["heute", "geld"]) {
    await page.goto(`${base}/mockups/${v}-${p}.html`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const res = await page.evaluate(() => {
      let min = 999, where = "", overflow = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode; if (!n.textContent.trim()) continue;
        const el = n.parentElement; const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < min) { min = fs; where = n.textContent.trim().slice(0, 30); }
        const r = el.getBoundingClientRect();
        if (r.right > 1920 - 96 + 1 || r.bottom > 1080 - 54 + 1) overflow.push(n.textContent.trim().slice(0, 20));
      }
      return { min, where, overflow };
    });
    const ok = res.min >= 28 && res.overflow.length === 0;
    if (!ok) fail = true;
    console.log(`${v}-${p}: min ${res.min}px ("${res.where}")${res.overflow.length ? " ÜBERLAUF: " + res.overflow.join(" | ") : ""} ${ok ? "OK" : "FEHLER"}`);
    await page.screenshot({ path: `mockups/screenshots/${v}-${p}.png` });
  }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
