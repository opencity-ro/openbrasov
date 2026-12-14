import { formalDetail } from "./letter";

/**
 * Verificările textului scris de AI, înainte să ajungă la om. Un text care nu
 * trece se mai cere o dată; dacă nici a doua oară nu trece, sesizarea primește
 * textul din șablon. Nimic din ce nu a spus omul nu are voie să intre în sesizare.
 */

/** Fără diacritice și cu litere mici, ca „Țeavă” și „teava” să se potrivească. */
export function plain(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Literele românești corecte: unele modele scriu ş și ţ cu sedilă, nu cu virgulă. */
export function fixDiacritics(text: string): string {
  return text.replace(/ş/g, "ș").replace(/ţ/g, "ț").replace(/Ş/g, "Ș").replace(/Ţ/g, "Ț");
}

/** Cuvinte care apar oricum în text (de exemplu în adresă) și n-ar dovedi nimic. */
const COMMON = new Set(["langa", "pentru", "dintre", "acolo", "foarte", "fiecare", "aceeasi"]);

/**
 * Detaliul bifat apare în text? Cuvintele lui de conținut (de peste patru
 * litere) trebuie regăsite după rădăcină, ca „Țeavă spartă” să se potrivească
 * și cu „o țeavă s-a spart”. La un detaliu de trei cuvinte sau mai lung poate
 * lipsi unul, reformulat; la unul scurt, ca „Groapă adâncă”, nu: „adâncă” e
 * exact informația pe care omul a bifat-o.
 */
export function mentions(text: string, detail: string): boolean {
  const words = plain(text).match(/[a-z]+/g) ?? [];
  const roots = (plain(detail).match(/[a-z]+/g) ?? [])
    .filter((word) => word.length > 4 && !COMMON.has(word))
    // Rădăcina scurtă prinde și formele cu vocala schimbată („groapă”, „gropi”).
    .map((word) => word.slice(0, word.length > 6 ? 4 : 3));
  const missing = roots.filter((root) => !words.some((word) => word.startsWith(root))).length;
  return missing <= Math.floor(roots.length / 3);
}

/** Ce nu are ce căuta în partea scrisă de AI: deschideri, adrese, cereri, legi, telefoane. */
const FORBIDDEN =
  /subsemnat|stimat|aduc la cuno|la adresa|vă rog|vă solicit|solicităm|\blegea?\b|\bart\.|\bO\.?U?\.?G\.?\b|ordonanț|petiți|cu stimă|\d{6,}|@/i;

/**
 * Formulări care nu spun nimic: locul e deja în deschidere, iar cererea în
 * ultimul paragraf. „A fost identificat” ascunde ce anume e acolo.
 */
const FILLER =
  /\b(zona|spațiul|segmentul|locul|perimetrul|terenul|porțiunea)( \p{L}+)? respectiv\p{L}*|\p{L}+(ul|ului|a|ei) respectiv\p{L}*|se constată prezența|se (află|găsește|găsesc) în zonă|la locația menționată|a fost (identificat|observat|semnalat)\p{L}*|necesită (o )?intervenți\p{L}*|se impune intervenți\p{L}*|trebuie luate măsuri/iu;

/**
 * Ce identifică un vehicul, dar nu ajută instituția: marca, modelul, culoarea,
 * numărul. Instituția vede vehiculul la fața locului și în poză.
 */
const IDENTITY =
  /\bculoa(?!rea (roșie|verde|galbenă))|\b(kia|dacia|logan|sandero|duster|bmw|audi|volkswagen|vw|golf|passat|mercedes|ford|opel|renault|skoda|toyota|hyundai|peugeot|fiat|honda|volvo|tesla|nissan|mazda|citro[eë]n|seat|suzuki|porsche|lexus|jeep|mitsubishi)\b/i;
/** Un număr de înmatriculare („BV 12 ABC"); cu litere mari, ca „de 20 ani" să nu pară unul. */
const PLATE = /\b[A-Z]{1,2}[ -]?\d{2,3}[ -]?[A-Z]{3}\b/;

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
  if (effect.length > 380) problems.push("efect prea lung");
  for (const [name, text] of [
    ["fapte", facts],
    ["efect", effect],
  ]) {
    const found = text.match(FORBIDDEN)?.[0];
    if (found) problems.push(`interzis în ${name}: ${found}`);
    const empty = text.match(FILLER)?.[0];
    if (empty) problems.push(`formulare goală în ${name}: ${empty}`);
  }
  // Efectul spune urmarea, nu faptele încă o dată: cinci cuvinte la rând, aceleași
  // în fapte și în efect, sunt aceeași frază spusă de două ori.
  const words = (text: string) => plain(text).match(/[a-z]+/g) ?? [];
  const runs = (list: string[]) => list.slice(0, -4).map((_, i) => list.slice(i, i + 5).join(" "));
  const told = new Set(runs(words(facts)));
  const repeated = runs(words(effect)).find((run) => told.has(run));
  if (repeated) problems.push(`efectul repetă faptele: „${repeated}”`);
  for (const detail of details) {
    const text = `${facts} ${effect}`;
    if (!mentions(text, detail) && !mentions(text, formalDetail(detail))) {
      problems.push(`lipsește: ${detail}`);
    }
  }
  const known = new Set(`${description} ${details.join(" ")}`.match(/\d+/g) ?? []);
  for (const number of facts.match(/\d+/g) ?? []) {
    // „ora 21” devine des „ora 21:00”; minutele zero nu spun nimic nou.
    if (!known.has(number) && number !== "00") problems.push(`cifră nouă: ${number}`);
  }
  if (/\d/.test(effect)) problems.push("cifră în efect");
  const identity =
    `${facts} ${effect}`.match(IDENTITY)?.[0] ?? `${facts} ${effect}`.match(PLATE)?.[0];
  if (identity) problems.push(`fără legătură cu problema: ${identity}`);
  // Culoarea unui desen sau a unei inscripții nu ajută; „semaforul rămâne pe roșu" rămâne voie.
  const paint = facts.match(
    /\b(text|inscrip\p{L}*|graffiti|desen\p{L}*)\b[^.]{0,30}?\b(roș\p{L}*|negr\p{L}*|neagr\p{L}*|albastr\p{L}*|galben\p{L}*|verzi|verde|alb|albe|albă)\b/iu,
  )?.[2];
  if (paint) problems.push(`fără legătură cu problema: ${paint}`);
  // „Aproximativ” schimbă ce a spus omul: „de 2 săptămâni” nu e „de circa 2 săptămâni”.
  const hedge = facts.match(/\b(aproximativ|circa|în jur de)\b/i)?.[0];
  if (hedge && !/aprox|circa|vreo|\bcam\b|in jur/.test(plain(description))) {
    problems.push(`adăugat de la tine: ${hedge}`);
  }
  // „Accesul este blocat, fiind nevoiți să..." leagă gerunziul de alt subiect decât cel al frazei.
  const dangling = `${facts} ${effect}`.match(/,\s*fiind (nevoi|obliga|forța|siliț)\p{L}*/iu)?.[0];
  if (dangling) {
    problems.push(
      `gerunziu legat greșit („${dangling.slice(1).trim()}”): scrie cine e obligat, într-o propoziție proprie`,
    );
  }
  // Ce se vede în spatele problemei, în poză, nu ajută instituția.
  const scenery = facts.match(/în fundal|zon[aă] cu vegeta\p{L}*|lângă apă/iu)?.[0];
  if (scenery) problems.push(`împrejurimi fără legătură cu problema: ${scenery}`);
  const foreign = `${facts} ${effect}`.match(FOREIGN)?.[0];
  if (foreign) problems.push(`cuvânt străin: ${foreign}`);
  return problems;
}
