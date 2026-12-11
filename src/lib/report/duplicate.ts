import type { ReportCategory } from "@/lib/reports/categories";

/**
 * „Există deja o sesizare aici?” Întâi baza caută sesizări confirmate, încă
 * nerezolvate, din ultimele `SINCE_DAYS` zile, din aceeași categorie sau dintr-una
 * înrudită, pe o rază care ține de categorie (o groapă e un punct, un maidan cu
 * gunoaie e o zonă). Apoi AI-ul compară poza, bifele și descrierea și spune dacă e
 * aceeași problemă. Fără AI, rămâne doar regula strictă de aici (`clearlySame`):
 * mai bine scapă un duplicat decât să încurce omul cu o fereastră greșită.
 */

export const SINCE_DAYS = 60;

/** Categoriile care pot descrie aceeași problemă, alese de oameni diferiți. */
const RELATED: ReportCategory[][] = [
  ["illegal_parking_road", "illegal_parking_sidewalk"],
  ["illegal_dumping", "waste_collection", "unsanitary_land"],
  ["crosswalk_marking", "road_marking"],
  ["green_space", "park"],
  ["pothole", "roadworks"],
];

export function relatedCategories(category: ReportCategory): ReportCategory[] {
  return RELATED.find((group) => group.includes(category)) ?? [category];
}

/** Probleme întinse pe o zonă: două sesizări la zeci de metri pot fi aceeași. */
const AREA: ReportCategory[] = [
  "illegal_dumping",
  "waste_collection",
  "unsanitary_land",
  "green_space",
  "park",
  "roadworks",
  "snow_ice",
  "noise",
  "air_quality",
  "stray_animal",
  "wildlife",
  "rodents",
  "insects",
  "public_space_occupation",
  "illegal_construction",
  "illegal_street_vending",
  "commercial_space",
  "unsafe_building",
  "heritage",
];

/** Cât de departe poate fi aceeași problemă, în metri. */
export function radiusFor(category: ReportCategory): number {
  return AREA.includes(category) ? 60 : 25;
}

/** Fără AI: doar aceeași categorie, aproape lipită, cu bifele în mare parte la fel. */
export const STRICT_METERS = 15;

export type Candidate = {
  category: ReportCategory;
  distance: number;
  checks: readonly string[];
};

/** Cât de mult se suprapun bifele: 1 = la fel, 0 = nimic comun (sau niciuna). */
export function checksOverlap(a: readonly string[], b: readonly string[]): number {
  const longer = Math.max(a.length, b.length);
  if (longer === 0) return 0;
  return a.filter((check) => b.includes(check)).length / longer;
}

/** Regula strictă, pentru când AI-ul nu e disponibil. */
export function clearlySame(
  report: { category: ReportCategory; checks: readonly string[] },
  candidate: Candidate,
): boolean {
  return (
    candidate.category === report.category &&
    candidate.distance <= STRICT_METERS &&
    checksOverlap(report.checks, candidate.checks) >= 0.5
  );
}

/** Ordinea în care se compară: aceeași categorie, apoi bifele comune, apoi cea mai aproape. */
export function rankCandidates<T extends Candidate>(
  report: { category: ReportCategory; checks: readonly string[] },
  candidates: T[],
): T[] {
  const score = (candidate: T) =>
    (candidate.category === report.category ? 2 : 0) +
    checksOverlap(report.checks, candidate.checks) -
    candidate.distance / 100;
  return [...candidates].sort((a, b) => score(b) - score(a));
}

/** Ce vede omul în fereastră despre sesizarea existentă. */
export type DuplicateMatch = {
  reference: string;
  category: ReportCategory;
  address: string;
  createdAt: string;
  latitude: number;
  longitude: number;
  /** Câți au susținut-o deja, fără cel care a creat-o. */
  supporters: number;
};
