import type { AddressKind } from "@/lib/geo/address";
import { t } from "@/lib/messages";
import type { ReportCategory } from "@/lib/reports/categories";

/**
 * Textul sesizării, mereu în trei paragrafe, ca o scrisoare către o instituție:
 *
 * 1. ce e problema și unde, apoi ce se vede la fața locului;
 * 2. ce efect are și ce lege o acoperă (din tabelul nostru, niciodată de la AI);
 * 3. ce cerem instituției.
 *
 * Partea despre problemă (faptele și efectul) o scrie AI-ul; fără el, o scrie
 * `templateProblem` din bife și descriere, în același stil. Restul e mereu la fel.
 */

const letter = t.report.letter;

/** Detaliile bifate, scrise ca într-o scrisoare: cu litere mici, formal. */
export function formalDetail(detail: string): string {
  const formal = (t.report.formalDetails as Record<string, string>)[detail];
  return formal ?? detail.charAt(0).toLowerCase() + detail.slice(1);
}

/**
 * Pare scrisă de un om? Un șir de litere bătute la întâmplare nu are ce căuta
 * într-o sesizare: cuvintele fără vocale sau cu patru consoane la rând nu
 * există în română.
 */
export function looksLikeText(text: string): boolean {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length === 0) return false;
  const odd = words.filter(
    (word) =>
      word.length > 2 &&
      (!/[aeiouăâîy]/.test(word) || /[^aeiouăâîy]{4,}/.test(word) || word.length > 18),
  );
  return odd.length / words.length < 0.3;
}

/**
 * Descrierea omului, ca propoziție: cu majusculă și punct, fără telefoane și
 * adrese de email (datele lui de contact nu au ce căuta în textul sesizării).
 */
function sentence(text: string): string {
  const clean = text
    .replace(/\S+@\S+/g, "")
    .replace(/\+?\d[\d\s.-]{7,}\d/g, "")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";
  const capital = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.!?…]$/.test(capital) ? capital : `${capital}.`;
}

/** Partea despre problemă: ce se constată la fața locului și ce efect are. */
export type Problem = { facts: string; effect: string };

/**
 * Faptele și efectul fără AI: bifele, descrierea (dacă seamănă a text) și
 * efectul obișnuit al categoriei.
 */
export function templateProblem(
  category: ReportCategory,
  details: readonly string[],
  description: string,
): Problem {
  const facts = [
    details.length > 0 && letter.checks.replace("{checks}", details.map(formalDetail).join(", ")),
    looksLikeText(description) &&
      (details.length > 0
        ? letter.description.replace("{description}", sentence(description))
        : sentence(description)),
  ].filter(Boolean);
  return { facts: facts.join(" "), effect: letter.effect[category] };
}

export type LetterPlace = {
  /** Adresa găsită pentru punct, cum o arată pagina. */
  label: string;
  kind: AddressKind;
  /** Numele locului ales pe hartă, dacă e unul. */
  spot: string | null;
  point: { latitude: number; longitude: number };
};

/** Unde e problema, în propoziția de deschidere. Un cod de loc nu spune nimic unui funcționar. */
function where({ label, kind, point, spot }: LetterPlace): string {
  const near = spot && !label.includes(spot) ? `, ${letter.near.replace("{spot}", spot)}` : "";
  // „Lângă …" vine și la o stradă, când punctul nu e chiar pe ea: nu e o adresă.
  if (label.startsWith("Lângă "))
    return letter.landmark.replace("{label}", `l${label.slice(1)}`) + near;
  if (kind === "street") return letter.street.replace("{label}", label) + near;
  if (kind === "landmark") return letter.landmark.replace("{label}", label) + near;
  const area = label.includes(", ") ? label.slice(label.indexOf(", ") + 2) : "Brașov";
  return (
    letter.area
      .replace("{area}", area)
      .replace("{point}", `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`) + near
  );
}

/** Prima literă mică, ca faptele să continue fraza de deschidere; o siglă rămâne cum e. */
const continuing = (text: string) =>
  /^\p{Lu}(?!\p{Lu})/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/**
 * Legea categoriei. La animale sălbatice, OUG 81/2021 e doar despre urs: o
 * cităm când omul a bifat „Urs”; la orice alt animal, legea vânătorii.
 */
const lawFor = (category: ReportCategory, details: readonly string[]) =>
  category === "wildlife" && details.includes("Urs")
    ? letter.law.wildlife_bear
    : letter.law[category];

/**
 * Sesizarea întreagă, în trei paragrafe. Cu `lead`, faptele (scrise de AI ca
 * să înceapă cu lucrul văzut: „Un autoturism este parcat...") intră chiar în
 * prima frază, după loc. Altfel, deschiderea numește problema după categorie,
 * iar faptele vin după ea.
 */
export function composeLetter(
  category: ReportCategory,
  place: LetterPlace,
  { facts, effect }: Problem,
  lead = false,
  details: readonly string[] = [],
): string {
  const clean = (text: string) => text.replace(/\s+/g, " ").trim();
  const shown = clean(facts);
  const opening =
    lead && shown
      ? letter.openingFacts.replace("{place}", where(place)).replace("{facts}", continuing(shown))
      : [
          letter.opening.replace("{what}", letter.what[category]).replace("{place}", where(place)),
          shown,
        ]
          .filter(Boolean)
          .join(" ");
  return [
    opening,
    [clean(effect), lawFor(category, details)].filter(Boolean).join(" "),
    letter.request.replace("{request}", t.report.requests[category]),
  ].join("\n\n");
}
