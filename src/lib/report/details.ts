import { t } from "@/lib/messages";
import type { ReportCategory } from "@/lib/reports/categories";

/**
 * Detaliile sesizării: ce bifează omul și ce scrie. Aceleași reguli în pagină și
 * pe server, ca nimic din ce trece de pagină să nu fie refuzat mai încolo.
 */

export const DESCRIPTION_MAX = 500;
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
