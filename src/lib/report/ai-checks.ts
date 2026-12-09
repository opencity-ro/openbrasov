import { formalDetail } from "./letter";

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

/** Ce nu are ce căuta în partea scrisă de AI: deschideri, adrese, cereri, legi, telefoane. */
const FORBIDDEN =
  /subsemnat|stimat|aduc la cuno|la adresa|vă rog|vă solicit|solicităm|\blegea?\b|\bart\.|\bO\.?U?\.?G\.?\b|ordonanț|petiți|cu stimă|\d{6,}|@/i;

/** Cuvinte englezești care scapă uneori modelului în mijlocul unei fraze românești. */
const FOREIGN =
  /\b(the|and|with|of|is|vicinity|nearby|area|street|road|however|which|this|that|please)\b/i;

/**
 * Ce e greșit la fapte și la efect, față de ce a dat omul; listă goală dacă e
 * bun. Cifrele noi (o dimensiune, o dată) sunt invenții: orice cifră din fapte
 * trebuie să fie și în ce a scris sau a ales omul, iar efectul nu are cifre.
 */
export function textProblems(
  { facts, effect }: { facts: string; effect: string },
  { details, description }: { details: string[]; description: string },
): string[] {
  const problems: string[] = [];
  if (facts.length > 400 + description.length * 1.5) problems.push("fapte prea lungi");
  if (effect.length < 30) problems.push("efect lipsă sau prea scurt");
  if (effect.length > 300) problems.push("efect prea lung");
  for (const [name, text] of [
    ["fapte", facts],
    ["efect", effect],
  ]) {
    const found = text.match(FORBIDDEN)?.[0];
    if (found) problems.push(`interzis în ${name}: ${found}`);
  }
  for (const detail of details) {
    if (!mentions(facts, detail) && !mentions(facts, formalDetail(detail))) {
      problems.push(`lipsește: ${detail}`);
    }
  }
  const known = new Set(`${description} ${details.join(" ")}`.match(/\d+/g) ?? []);
  for (const number of facts.match(/\d+/g) ?? []) {
    // „ora 21” devine des „ora 21:00”; minutele zero nu spun nimic nou.
    if (!known.has(number) && number !== "00") problems.push(`cifră nouă: ${number}`);
  }
  if (/\d/.test(effect)) problems.push("cifră în efect");
  const foreign = `${facts} ${effect}`.match(FOREIGN)?.[0];
  if (foreign) problems.push(`cuvânt străin: ${foreign}`);
  return problems;
}
