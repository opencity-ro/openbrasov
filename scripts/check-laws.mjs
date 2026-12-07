/**
 * Verifică dacă s-a modificat vreuna din legile citate în sesizări:
 * `node scripts/check-laws.mjs`.
 *
 * Fiecare lege din `src/lib/reports/laws.json` are o pagină pe legislatie.just.ro
 * care arată data ultimei forme consolidate. Dacă data de pe portal diferă de cea
 * salvată la noi, legea a fost modificată și articolele citate trebuie recitite.
 * Scrie câte un rând pe lege schimbată (`lege<TAB>data noastră<TAB>data de pe
 * portal<TAB>link`); nimic, dacă totul e la zi. Rulează săptămânal din GitHub
 * Actions, care deschide câte un issue pentru fiecare rând.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PORTAL = "https://legislatie.just.ro/Public/DetaliiDocument/";

/** Prima dată din „istoric consolidări” e ultima formă consolidată. */
export function latestConsolidation(html) {
  return html.match(/istoric consolid(?:ări|ari)[\s\S]*?(\d{2}\.\d{2}\.\d{4})/)?.[1] ?? null;
}

async function main() {
  const laws = JSON.parse(
    await readFile(join(process.cwd(), "src", "lib", "reports", "laws.json"), "utf8"),
  );
  for (const [name, { doc, consolidated }] of Object.entries(laws)) {
    const url = PORTAL + doc;
    let latest;
    try {
      // Fără User-Agent, portalul răspunde 403.
      const response = await fetch(url, { headers: { "User-Agent": "openbrasov-laws-check" } });
      if (!response.ok) throw new Error(String(response.status));
      latest = latestConsolidation(await response.text()) ?? "data negăsită";
    } catch (error) {
      latest = `eroare ${error.message}`;
    }
    if (latest !== consolidated) console.log([name, consolidated, latest, url].join("\t"));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
