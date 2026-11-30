/**
 * Capturi de control cu Playwright: `node scripts/shots.mjs [url] [folder]`.
 *
 * Un singur browser, un context pe temă. Scrie primul ecran la lățime de birou
 * și de telefon, plus pagina întreagă, și raportează erorile din consolă.
 */

import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "@playwright/test";

const URL = process.argv[2] ?? "http://localhost:4300/";
const OUT = process.argv[3] ?? join(tmpdir(), "openbrasov-shots");

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const problems = [];

for (const theme of ["dark", "light"]) {
  const context = await browser.newContext({ colorScheme: theme, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`[${theme}] ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`[${theme}] ${error.message}`));

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(URL, { waitUntil: "networkidle" });
    // Intrările țin sub o secundă; lăsăm pagina să se așeze înainte de captură.
    await page.waitForTimeout(1600);

    await page.screenshot({
      path: join(OUT, `${theme}-${viewport.name}-fold.png`),
      clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
    });

    // Blocurile intră la prima trecere prin dreptul lor, deci pagina trebuie
    // parcursă o dată înainte de captura întreagă; altfel ies secțiuni goale.
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.6;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 220));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);
    await page.screenshot({
      path: join(OUT, `${theme}-${viewport.name}-full.png`),
      fullPage: true,
    });
  }

  await context.close();
}

await browser.close();
console.log(`capturi în ${OUT}`);
console.log(problems.length ? problems.slice(0, 10).join("\n") : "consolă curată");
