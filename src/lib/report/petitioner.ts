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

/**
 * Grupurile de consoane cu care poate începe un cuvânt: românești („str”, „spl”)
 * și din numele germane sau maghiare des întâlnite în Brașov („sch”, „sz”, „gy”).
 * „hf” sau „tk” la început înseamnă litere bătute la întâmplare.
 */
const ONSETS = new Set(
  (
    "bl br cl cr dr fl fr gl gr pl pr tr vr vl ch chr chl gh sc scr scl sp spl spr st str sf sfr " +
    "sl sm sn sv sch schw schm schl schn schr sh sz szcz zs cs gy ny ly ty zb zg zm zn zv zl zr " +
    "hr ps pt ts tz kr kl kn th thr ph wr wh dz dj gn mn"
  ).split(" "),
);

/** Rânduri de tastatură: „asdf”, „qwer” sunt degete plimbate, nu nume. */
const KEYBOARD = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const plainWord = (word: string) =>
  word.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ß/g, "ss");

/**
 * Seamănă a cuvânt dintr-un nume sau dintr-o adresă? Nu e un dicționar: prinde
 * doar ce nu poate fi scris de un om cu intenție (fără vocale, cinci consoane la
 * rând, un început imposibil, aceeași literă de trei ori, „asdf”).
 */
export function looksLikeWord(word: string): boolean {
  const w = plainWord(word);
  if (!/^[a-z]+$/.test(w)) return false;
  if (!/[aeiouy]/.test(w)) return false;
  if (/(.)\1\1/.test(w)) return false;
  if (/[^aeiouy]{5,}/.test(w)) return false;
  // „iuy”, „tuy”: un cuvânt scurt cu „y” e aproape mereu tastat la întâmplare.
  if (w.length <= 3 && w.includes("y")) return false;
  const onset = w.match(/^[^aeiouy]+/)?.[0] ?? "";
  if (onset.length >= 2 && !ONSETS.has(onset)) return false;
  for (const row of KEYBOARD) {
    for (let i = 0; i + 4 <= row.length; i++) if (w.includes(row.slice(i, i + 4))) return false;
  }
  return true;
}

/**
 * Prenume sau nume: doar litere, cu cratimă, apostrof sau spațiu între părți
 * („Ana-Maria”, „O'Neil”); o inițială cu punct („C.”) e voie.
 */
export function looksLikeName(name: string): boolean {
  const value = name.trim();
  if (!/^[\p{L}][\p{L}' .-]*$/u.test(value)) return false;
  const parts = value.split(/[\s'-]+/).map((part) => part.replace(/\.$/, ""));
  return parts.every((part) => part.length === 1 || looksLikeWord(part));
}

/** Prescurtările din adrese, care n-au vocale sau sunt prea scurte ca să fie judecate. */
const ADDRESS_WORDS = new Set([
  "str",
  "nr",
  "bl",
  "sc",
  "et",
  "ap",
  "bd",
  "bdul",
  "jud",
  "sos",
  "cal",
  "spl",
  "mun",
  "com",
  "ste",
]);

/**
 * Pare o adresă? Are un număr (strada și numărul, blocul) sau un cuvânt de
 * adresă („strada”, „sat”), iar cuvintele ei sunt aproape toate cuvinte reale.
 */
export function looksLikeAddress(home: string): boolean {
  const words = (home.match(/\p{L}+/gu) ?? []).filter((word) => word.length >= 3);
  const real = words.filter(
    (word) => ADDRESS_WORDS.has(plainWord(word)) || looksLikeWord(word),
  ).length;
  if (real === 0 || real < words.length * 0.75) return false;
  const named =
    /\b(str|strada|bd|bdul|bulevardul|calea|aleea|piata|sos|soseaua|intrarea|splaiul|sat|satul|comuna|nr)\b/.test(
      plainWord(home),
    );
  return /\d/.test(home) || named;
}

export const petitionerProblem = ({ first, last, home }: Petitioner) => ({
  first:
    first.trim().length < NAME_MIN
      ? ("firstNeeded" as const)
      : looksLikeName(first)
        ? null
        : ("firstInvalid" as const),
  last:
    last.trim().length < NAME_MIN
      ? ("lastNeeded" as const)
      : looksLikeName(last)
        ? null
        : ("lastInvalid" as const),
  home:
    home.trim().length < HOME_MIN
      ? ("homeNeeded" as const)
      : looksLikeAddress(home)
        ? null
        : ("homeInvalid" as const),
});
