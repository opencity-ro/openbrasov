import { t } from "@/lib/messages";
import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";

/**
 * Detaliile sesizării: ce bifează omul și ce scrie. Aceleași reguli în pagină și
 * pe server, ca nimic din ce trece de pagină să nu fie refuzat mai încolo.
 */

export const DESCRIPTION_MAX = 500;
/** Textul sesizării, cum îl poate modifica omul înainte de trimitere (cât ține baza). */
export const TEXT_MIN = 10;
export const TEXT_MAX = 4000;
/** Sub atât, o descriere nu spune nimic despre problemă. */
export const DESCRIPTION_MIN = 10;
/** De la atât în sus, categoria propusă de AI se ia ca sigură. */
export const SURE_CONFIDENCE = 0.6;

/** Ce poate bifa omul la o categorie. */
export function detailOptions(category: ReportCategory): readonly string[] {
  return t.report.details[category] ?? [];
}

/** Doar bifele care chiar există la categoria aleasă, o singură dată fiecare. */
export function knownDetails(category: ReportCategory, details: readonly string[]): string[] {
  const options = detailOptions(category);
  return options.filter((option) => details.includes(option));
}

/**
 * Ce mai lipsește ca detaliile să fie gata. „Altceva" n-are bife, deci cere o
 * descriere; la fel orice categorie aleasă fără AI sigur pe ea, dacă n-are nicio bifă.
 */
export function detailsProblem({
  category,
  details,
  description,
  sure,
}: {
  category: ReportCategory;
  details: readonly string[];
  description: string;
  sure: boolean;
}): "description" | "detailsOrDescription" | "tooLong" | null {
  const length = description.trim().length;
  if (length > DESCRIPTION_MAX) return "tooLong";
  if (category === "other" && length < DESCRIPTION_MIN) return "description";
  if (!sure && details.length === 0 && length < DESCRIPTION_MIN) return "detailsOrDescription";
  return null;
}

/** Fără diacritice și cu litere mici, ca „urat” să găsească „urât”. */
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Cuvintele mici dintr-o căutare („de”, „pe”, „la”) nu spun nimic despre categorie. */
const SMALL = new Set([
  "de",
  "la",
  "pe",
  "in",
  "si",
  "cu",
  "un",
  "o",
  "e",
  "nu",
  "ca",
  "din",
  "mai",
]);

const words = (text: string) => plain(text).match(/[a-z0-9]+/g) ?? [];

/** Toate cuvintele după care se găsește o categorie: numele, cuvintele-cheie și bifele ei. */
const vocabulary = new Map<ReportCategory, string[]>();
function vocabularyOf(category: ReportCategory): string[] {
  let list = vocabulary.get(category);
  if (!list) {
    list = words(
      [
        categoryLabel(category),
        t.report.categoryKeywords[category],
        ...detailOptions(category),
      ].join(" "),
    );
    vocabulary.set(category, list);
  }
  return list;
}

/**
 * Cât de bine se potrivește o căutare cu o categorie, între 0 (deloc) și 1:
 * partea din cuvintele căutate care se regăsesc la ea. Un cuvânt se regăsește
 * după început („gro” → „groapă”) sau după rădăcină („gropi” → „groapă”), ca
 * „miros urât” să ducă la gunoi și canalizare, iar „drum” la gropi și marcaje.
 * „Altceva” rămâne mereu în listă, la coadă, ca o căutare fără rezultat să aibă
 * totuși unde ajunge.
 */
export function categoryMatch(category: ReportCategory, search: string): number {
  const asked = words(search).filter((word) => !SMALL.has(word));
  if (asked.length === 0) return 1;
  const known = vocabularyOf(category);
  const found = asked.filter((word) =>
    known.some(
      (item) => item.startsWith(word) || (word.length >= 4 && item.startsWith(word.slice(0, 4))),
    ),
  );
  const score = found.length / asked.length;
  return category === "other" ? Math.max(score, LAST) : score;
}

/** Cel mai mic scor peste zero: ține „Altceva” în listă, sub tot ce s-a găsit. */
const LAST = 0.001;

/**
 * Cum s-a ales categoria, pentru echipa: de AI din poză, propusă de AI și
 * schimbată de om, AI-ul n-a putut alege (deci a ales omul), sau fără AI deloc
 * (nicio poză).
 */
export const CATEGORY_SOURCES = ["ai", "ai_changed", "ai_failed", "manual"] as const;
export type CategorySource = (typeof CATEGORY_SOURCES)[number];

export function categorySource(
  category: ReportCategory,
  guess: { category: ReportCategory | null } | null,
): { categorySource: CategorySource; aiCategory: ReportCategory | null } {
  if (!guess) return { categorySource: "manual", aiCategory: null };
  if (!guess.category) return { categorySource: "ai_failed", aiCategory: null };
  if (guess.category === category) return { categorySource: "ai", aiCategory: null };
  return { categorySource: "ai_changed", aiCategory: guess.category };
}

/** Ce trimite pagina pentru echipă, odată cu sesizarea (fără domiciliu). */
export type ReportNotice = {
  categorySource: CategorySource;
  aiCategory: ReportCategory | null;
  checks: string[];
  description: string;
  textAuthor: "ai" | "template";
  originalText: string;
  /** Cât au durat categoria din poză și scrierea textului, în milisecunde. */
  categoryMs: number | null;
  textMs: number | null;
};
