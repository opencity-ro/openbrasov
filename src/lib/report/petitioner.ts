import type { Petitioner } from "./email";

/**
 * Prenumele, numele și domiciliul omului, pentru finalul emailului. Nu pleacă niciodată
 * spre server: stau în filă cât e sesizarea în lucru și, dacă omul a bifat
 * „Ține minte”, și pe dispozitiv, pentru data viitoare.
 */

/** Aceeași cheie în filă (sessionStorage) și pe dispozitiv (localStorage). */
const KEY = "openbrasov:petent";

export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const HOME_MIN = 5;
export const HOME_MAX = 200;

function read(storage: Storage): Petitioner | null {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? "null") as
      (Partial<Petitioner> & { name?: unknown }) | null;
    if (typeof value?.home !== "string") return null;
    if (typeof value.first === "string" && typeof value.last === "string") {
      return { first: value.first, last: value.last, home: value.home };
    }
    // Forma veche, cu numele întreg într-o singură rubrică.
    if (typeof value.name === "string") {
      const [first = "", ...rest] = value.name.trim().split(/\s+/);
      return { first, last: rest.join(" "), home: value.home };
    }
    return null;
  } catch {
    return null;
  }
}

/** Ce e în filă, altfel ce s-a ținut minte pe dispozitiv; și dacă e ținut minte. */
export function loadPetitioner(): { petitioner: Petitioner | null; remembered: boolean } {
  const device = read(window.localStorage);
  return { petitioner: read(window.sessionStorage) ?? device, remembered: device !== null };
}

export function savePetitioner(petitioner: Petitioner, remember: boolean): void {
  try {
    const value = JSON.stringify({
      first: petitioner.first.trim(),
      last: petitioner.last.trim(),
      home: petitioner.home.trim(),
    });
    window.sessionStorage.setItem(KEY, value);
    if (remember) window.localStorage.setItem(KEY, value);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Fără stocare, semnătura rămâne doar în pagină.
  }
}

/** Sesizarea s-a încheiat: în filă nu mai rămâne nimic; pe dispozitiv, doar dacă a cerut omul. */
export function forgetPetitionerInTab(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nimic de șters.
  }
}

export const petitionerProblem = ({ first, last, home }: Petitioner) => ({
  first: first.trim().length < NAME_MIN ? ("firstNeeded" as const) : null,
  last: last.trim().length < NAME_MIN ? ("lastNeeded" as const) : null,
  home: home.trim().length < HOME_MIN ? ("homeNeeded" as const) : null,
});
