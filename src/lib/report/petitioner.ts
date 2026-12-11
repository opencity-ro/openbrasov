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

const serialize = ({ first, last, home }: Petitioner) =>
  JSON.stringify({ first: first.trim(), last: last.trim(), home: home.trim() });

/**
 * Ce scrie omul, ținut în filă pe loc: dacă pleacă să se conecteze și se
 * întoarce, numele și adresa sunt tot acolo.
 */
export function keepPetitionerInTab(petitioner: Petitioner): void {
  try {
    window.sessionStorage.setItem(KEY, serialize(petitioner));
  } catch {
    // Fără stocare, semnătura rămâne doar în pagină.
  }
}

export function savePetitioner(petitioner: Petitioner, remember: boolean): void {
  try {
    const value = serialize(petitioner);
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
 * Grupurile de consoane cu care poate începe un cuvânt: românești („str”, „spl”),
 * din numele germane, maghiare sau poloneze („sch”, „sz”, „prz”) și câteva din
 * alte limbi („ng”, „zh”). „hf” sau „tk” la început înseamnă litere la întâmplare.
 */
const ONSETS = new Set(
  (
    "bl br cl cr dr fl fr gl gr pl pr tr vr vl ch chr chl gh sc scr scl sp spl spr st str sf sfr " +
    "sl sm sn sv sch schw schm schl schn schr sh sz szcz zs cs gy ny ly ty zb zg zm zn zv zl zr " +
    "hr ps pt ts tz kr kl kn th thr ph phl phr pf wr wh dz dj gn mn ng zh dv brz krz prz trz grz " +
    "cz pst tsk tskh sk sw tw"
  ).split(" "),
);

/** Începuturi rare: într-un cuvânt de patru litere sau mai scurt („sfas”) sunt bătute la întâmplare. */
const RARE_ONSETS = new Set("sf zb zg zm zn zv zl zr pt gn mn dz ps pst tsk".split(" "));

/**
 * Cum se poate termina un cuvânt după ultima vocală, când sunt două consoane
 * sau mai multe: „nt”, „rd”, „sch”, „cs”. „sf” sau „fh” la final nu există.
 */
const CODAS = new Set(
  (
    "nt nd ng nk ns nz nc nn rt rd rg rk rm rn rs rz rf rv rp rb rc rr rl st sk sc sh ss sz sp " +
    "ck ct ch cs cz ks kt ll lt ld lf lk lm ls lz lp lv lb mp mb ms mm mn ft ff fs pt ps pp " +
    "tt ts tz th gh gs gt zs zz dt ds dd bs gg hn hm hl hr ht hs nh ph wn ws wl rh lh"
  ).split(" "),
);

const pairsOf = (cluster: string) =>
  Array.from({ length: cluster.length - 1 }, (_, i) => cluster.slice(i, i + 2));

/** Un grup de consoane din mijloc: un final posibil urmat de un început posibil. */
const splits = (cluster: string) =>
  Array.from({ length: cluster.length + 1 }, (_, i) => [
    cluster.slice(0, i),
    cluster.slice(i),
  ]).some(
    ([end, start]) =>
      (end.length <= 1 || pairsOf(end).every((pair) => CODAS.has(pair))) &&
      (start.length <= 1 || ONSETS.has(start)),
  );

/**
 * Perechi de litere care nu apar în nume: „q” fără „u”, „h” după o consoană care
 * nu face cu ea un sunet („fh”), „x” sau „j” înaintea unei consoane, „vv”, „jj”.
 */
const ODD_PAIRS =
  /q(?!u)|[bfjmqvx]h|h[^aeiouylmnrstdkw]|x[^aeiouyctp]|[^aeiouylnr]x|j[^aeiouydnlc]|w[^aeiouyslrhnkczt]|(vv|jj|qq|xx|hh|ww|yy)/;

/** Rânduri de tastatură, în ambele sensuri: „asdf”, „poiu” sunt degete plimbate, nu nume. */
const KEYBOARD = ["qwertyuiop", "asdfghjkl", "zxcvbnm"].flatMap((row) => [
  row,
  [...row].reverse().join(""),
]);

/** Ce scriu oamenii când nu vor să-și dea numele. */
const PLACEHOLDERS = new Set(
  "test nume prenume anonim anonimus nimeni nimic ceva cineva bla blabla lorem ipsum admin user".split(
    " ",
  ),
);

const plainWord = (word: string) =>
  word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");

/**
 * Seamănă a cuvânt dintr-un nume sau dintr-o adresă? Nu e un dicționar: prinde
 * ce nu scrie un om cu intenție (fără vocale, cinci consoane la rând, un început
 * sau un final imposibil, aceeași literă de trei ori, „asdf”). Un șir scurt care
 * se poate citi („Stan”, „Ion”) trece: fără dicționar nu se poate mai mult.
 */
export function looksLikeWord(word: string): boolean {
  let w = plainWord(word);
  if (!/^[a-z]+$/.test(w)) return false;
  // „McDonald”: prefixul se citește separat.
  if (/^mc[^aeiouy]/.test(w)) w = w.slice(2);
  if (!/[aeiouy]/.test(w)) return false;
  if (/(.)\1\1/.test(w)) return false;
  if (/[^aeiouy]{5,}/.test(w)) return false;
  // „iuy”, „tuy”: un cuvânt scurt cu „y” e aproape mereu tastat la întâmplare.
  if (w.length <= 3 && w.includes("y")) return false;
  const onset = w.match(/^[^aeiouy]+/)?.[0] ?? "";
  if (onset.length >= 2 && !ONSETS.has(onset)) return false;
  if (w.length <= 4 && RARE_ONSETS.has(onset)) return false;
  const coda = w.match(/[^aeiouy]+$/)?.[0] ?? "";
  if (coda.length >= 2 && !pairsOf(coda).every((pair) => CODAS.has(pair))) return false;
  // Grupurile dintre vocale se despart într-un final și un început: „nd|r”, „s|tr”.
  const inner = w.slice(onset.length, w.length - coda.length).match(/[^aeiouy]{3,}/g) ?? [];
  if (!inner.every(splits)) return false;
  if (ODD_PAIRS.test(w)) return false;
  // Doar vocale („aeu”) sau „ii”, „uu” la început.
  if ((w.length >= 3 && !/[^aeiouy]/.test(w)) || /^(ii|uu)/.test(w)) return false;
  for (const row of KEYBOARD) {
    // Cuvântul întreg pe un rând („asd”, „ewq”) sau patru taste vecine oriunde în el.
    if (w.length >= 3 && row.includes(w)) return false;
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
  return parts.every(
    (part) => part.length === 1 || (looksLikeWord(part) && !PLACEHOLDERS.has(plainWord(part))),
  );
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

/** Cuvintele care spun felul locului, nu numele lui. */
const PLACE_KINDS = new Set([
  "strada",
  "bulevardul",
  "calea",
  "aleea",
  "piata",
  "soseaua",
  "intrarea",
  "splaiul",
  "sat",
  "satul",
  "comuna",
]);

/**
 * Pare o adresă? Are un număr (strada și numărul, blocul) sau un cuvânt de
 * adresă („strada”, „sat”), cel puțin un nume real (al străzii, al satului), iar
 * cuvintele ei sunt aproape toate cuvinte reale. „Str. df” nu e o adresă.
 */
export function looksLikeAddress(home: string): boolean {
  const words = (home.match(/\p{L}+/gu) ?? []).filter((word) => word.length >= 3);
  const kind = (word: string) =>
    ADDRESS_WORDS.has(plainWord(word)) || PLACE_KINDS.has(plainWord(word));
  const real = words.filter((word) => kind(word) || looksLikeWord(word)).length;
  if (real < words.length * 0.75) return false;
  if (!words.some((word) => !kind(word) && looksLikeWord(word))) return false;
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
