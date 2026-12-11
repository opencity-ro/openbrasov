/**
 * Verificările textului scris de AI, înainte să ajungă la om. Un text care nu
 * trece se mai cere o dată; dacă nici a doua oară nu trece, sesizarea primește
 * textul din șablon. Nimic din ce nu a spus omul nu are voie să intre în sesizare.
 */

/** Fără diacritice și cu litere mici, ca „Țeavă” și „teava” să se potrivească. */
function plain(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Literele românești corecte: unele modele scriu ş și ţ cu sedilă, nu cu virgulă. */
export function fixDiacritics(text: string): string {
  return text.replace(/ş/g, "ș").replace(/ţ/g, "ț").replace(/Ş/g, "Ș").replace(/Ţ/g, "Ț");
}

/** Cuvinte care apar oricum în text (de exemplu în adresă) și n-ar dovedi nimic. */
const COMMON = new Set(["langa", "pentru", "dintre", "acolo", "foarte", "fiecare", "aceeasi"]);

/**
 * Detaliul bifat apare în text? Cel puțin unul dintre cuvintele lui de
 * conținut (de peste patru litere) trebuie regăsit, după rădăcină, ca
 * „Țeavă spartă” să se potrivească și cu „o țeavă s-a spart”.
 */
export function mentions(text: string, detail: string): boolean {
  const words = plain(text).match(/[a-z]+/g) ?? [];
  const roots = (plain(detail).match(/[a-z]+/g) ?? [])
    .filter((word) => word.length > 4 && !COMMON.has(word))
    .map((word) => word.slice(0, 4));
  return roots.length === 0 || roots.some((root) => words.some((word) => word.startsWith(root)));
}

/** Ce nu are ce căuta în paragraful despre problemă: adresări, cereri, legi, telefoane. */
const FORBIDDEN =
  /subsemnat|stimat|vă rog|vă solicit|solicităm|\blegea?\b|\bart\.|\bO\.?U?\.?G\.?\b|ordonanț|petiți|cu stimă|\d{6,}|@/i;

/**
 * Ce e greșit în text, față de ce a dat omul; listă goală dacă e bun. Cifrele
 * noi (o dimensiune, o dată) sunt invenții: orice cifră din text trebuie să
 * fie și în ce a scris sau a ales omul, ori în adresă.
 */
export function textProblems(
  text: string,
  { details, description, address }: { details: string[]; description: string; address: string },
): string[] {
  const problems: string[] = [];
  if (text.length < 30) problems.push("prea scurt");
  if (text.length > 400 + description.length * 1.5) problems.push("prea lung");
  if (FORBIDDEN.test(text)) problems.push(`interzis: ${text.match(FORBIDDEN)?.[0]}`);
  for (const detail of details) if (!mentions(text, detail)) problems.push(`lipsește: ${detail}`);
  const known = new Set(`${address} ${description} ${details.join(" ")}`.match(/\d+/g) ?? []);
  for (const number of text.match(/\d+/g) ?? []) {
    // „ora 21” devine des „ora 21:00”; minutele zero nu spun nimic nou.
    if (!known.has(number) && number !== "00") problems.push(`cifră nouă: ${number}`);
  }
  return problems;
}
