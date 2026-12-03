import MiniSearch from "minisearch";

import { SEARCH_FILES } from "./files.generated";

/**
 * Căutarea locurilor din zona Brașovului: străzi, locuri cu nume, adrese.
 *
 * Datele vin din `public/search` (construite din OpenStreetMap cu
 * `pnpm search:index`), iar căutarea rulează în browser cu MiniSearch: răspunde
 * pe loc, iartă greșelile de tipar și nu ține cont de diacritice sau de cuvinte
 * ca „strada" și „nr.". Adresele cu număr (fișierul mare) se aduc abia când
 * căutarea conține o cifră.
 */

export type PlaceKind = "street" | "place" | "address";

export type PlaceResult = {
  id: string;
  kind: PlaceKind;
  label: string;
  /** Adresa locului (pentru magazine, școli…), când o știm. */
  address: string | null;
  locality: string | null;
  latitude: number;
  longitude: number;
};

type Near = { latitude: number; longitude: number };

/** Ce intră în index: rezultatul, plus felul locului („farmacie"), folosit doar la căutare. */
type IndexedPlace = PlaceResult & { type: string | null };

const KINDS: PlaceKind[] = ["street", "address", "place"];
/** Numele fișierelor poartă amprenta conținutului; le scrie scriptul care le generează. */
const FILES = SEARCH_FILES;

/** Cuvinte care nu ajută la găsit: felul străzii și „nr.". */
const NOISE = new Set([
  "strada",
  "str",
  "bulevardul",
  "bd",
  "bdul",
  "b-dul",
  "calea",
  "aleea",
  "al",
  "piata",
  "soseaua",
  "sos",
  "intrarea",
  "drumul",
  "nr",
  "numarul",
]);

/** Fără diacritice și majuscule: „Mureșenilor" și „muresenilor" sunt același cuvânt. */
export function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const processTerm = (term: string) => {
  const value = plain(term);
  return NOISE.has(value) ? null : value;
};

type RawFile = {
  localities: string[];
  entries: [number, string, number, number, number, (string | null)?, (string | null)?][];
};

/** Străzile întâi, apoi locurile; adresele câștigă doar când s-a scris un număr. */
const KIND_BOOST: Record<PlaceKind, number> = { street: 1.4, place: 1.1, address: 1 };

function createIndex(file: RawFile, prefix: string) {
  const index = new MiniSearch<IndexedPlace>({
    // Locurile se găsesc și după adresa lor: „lidl grivitei" duce la Lidl-ul de pe Griviței.
    // `squeeze`: numele lipit, fără spații și semne, ca „mc donalds" să găsească „McDonald's".
    fields: ["label", "address", "squeeze", "type"],
    storeFields: ["kind", "label", "address", "type", "locality", "latitude", "longitude"],
    extractField: (document, field) =>
      field === "squeeze"
        ? plain(String(document.label)).replace(/[^a-z0-9]/g, "")
        : (document as unknown as Record<string, string>)[field],
    processTerm,
    searchOptions: {
      // Numele contează cel mai mult; felul locului („farmacie") ajută doar când numele tace.
      boost: { label: 2, type: 0.8 },
      prefix: true,
      // O literă greșită e iertată de la trei litere încolo („omw" → OMV), două de la
      // opt; potrivirile exacte rămân mereu înaintea celor iertate.
      fuzzy: (term) => (term.length >= 8 ? 2 : term.length >= 3 ? 1 : false),
      combineWith: "AND",
      boostDocument: (_id, _term, stored) => KIND_BOOST[(stored?.kind as PlaceKind) ?? "place"],
    },
  });
  index.addAll(
    file.entries.map(([kind, label, latitude, longitude, locality, address, type], position) => ({
      id: `${prefix}${position}`,
      kind: KINDS[kind],
      label,
      type: type ?? null,
      address: address ?? null,
      locality: file.localities[locality] ?? null,
      latitude,
      longitude,
    })),
  );
  return index;
}

/** Cuvintele care descriu felul unui loc („farmacie", „benzinărie"), din index. */
const typeWords = new Set<string>();

/**
 * Adresele cu număr, așezate pe o grilă de circa o sută de metri, ca adresa de
 * lângă pin să se afle verificând doar câteva sute de case, nu treizeci de mii.
 */
type GridAddress = { label: string; latitude: number; longitude: number };
const addressGrid = new Map<string, GridAddress[]>();
const CELL_LAT = 0.001;
const CELL_LNG = 0.0014;
const cellOf = (latitude: number, longitude: number) =>
  `${Math.floor(latitude / CELL_LAT)}|${Math.floor(longitude / CELL_LNG)}`;

const loaded = new Map<keyof typeof FILES, Promise<MiniSearch<IndexedPlace>>>();

function load(name: keyof typeof FILES) {
  let promise = loaded.get(name);
  if (!promise) {
    promise = fetch(FILES[name])
      .then((response) => {
        if (!response.ok) throw new Error(`Indexul ${name} nu s-a încărcat`);
        return response.json() as Promise<RawFile>;
      })
      .then((file) => {
        for (const entry of file.entries) {
          for (const word of plain(entry[6] ?? "").split(/\s+/)) if (word) typeWords.add(word);
          if (name === "addresses") {
            const [, label, latitude, longitude] = entry;
            const key = cellOf(latitude, longitude);
            const cell = addressGrid.get(key) ?? [];
            cell.push({ label, latitude, longitude });
            addressGrid.set(key, cell);
          }
        }
        return createIndex(file, name[0]);
      });
    // O încărcare eșuată nu rămâne ținută minte: următoarea căutare încearcă din nou.
    promise.catch(() => loaded.delete(name));
    loaded.set(name, promise);
  }
  return promise;
}

/** Pornește descărcarea străzilor și a locurilor dinainte, ca prima căutare să fie instant. */
export function preloadPlaces() {
  void load("places").catch(() => {});
}

/** Adresele cu număr, aduse dinainte pe pasul cu harta: ele dau adresa pe loc. */
export function preloadAddresses() {
  void load("addresses").catch(() => {});
}

/**
 * Casa cu număr cea mai apropiată de punct, dacă e chiar lângă (implicit 20 m).
 * Răspunde din indexul local, deci pe loc; e o primă adresă cât timp serverul o
 * calculează pe cea completă (cu cartierul).
 */
export async function nearestAddress(point: Near, maxMetres = 20): Promise<string | null> {
  await load("addresses");
  const row = Math.floor(point.latitude / CELL_LAT);
  const column = Math.floor(point.longitude / CELL_LNG);
  let best: string | null = null;
  let bestKm = maxMetres / 1000;
  for (let dRow = -1; dRow <= 1; dRow++) {
    for (let dColumn = -1; dColumn <= 1; dColumn++) {
      for (const item of addressGrid.get(`${row + dRow}|${column + dColumn}`) ?? []) {
        const distance = kmBetween(point, item);
        if (distance < bestKm) {
          best = item.label;
          bestKm = distance;
        }
      }
    }
  }
  return best;
}

/** Câte rezultate arătăm: destule ca să alegi, puține cât să încapă pe telefon. */
const LIMIT = 7;

/** Cât de departe de locul de referință („gara" din „omv gara") mai căutăm. */
const CONTEXT_KM = 2.5;

/** Distanța aproximativă în km, destul de bună la scara unui oraș. */
function kmBetween(a: Near, b: Near): number {
  const x = (b.longitude - a.longitude) * Math.cos((a.latitude * Math.PI) / 180) * 111.32;
  const y = (b.latitude - a.latitude) * 110.57;
  return Math.hypot(x, y);
}

/**
 * Cât contează apropierea: un Lidl de lângă pin bate unul de la zece kilometri,
 * dar o potrivire mult mai bună de nume tot câștigă.
 */
const nearness = (km: number) => 1 + 6 / (1 + km);

/**
 * Locurile care se potrivesc cu ce s-a scris, cele mai bune primele. Cu `near`
 * (centrul hărții), la potriviri asemănătoare câștigă cele mai apropiate.
 */
export async function searchPlaces(query: string, near?: Near | null): Promise<PlaceResult[]> {
  const text = query.trim();
  if (plain(text).replace(/[^a-z0-9]/g, "").length < 2) return [];

  const withNumber = /\d/.test(text);
  const indexes = await Promise.all([load("places"), ...(withNumber ? [load("addresses")] : [])]);

  const toResult = (hit: Record<string, unknown>): PlaceResult & { score: number } => {
    const result: PlaceResult = {
      id: String(hit.id),
      kind: hit.kind as PlaceKind,
      label: hit.label as string,
      address: (hit.address as string | null) ?? null,
      locality: (hit.locality as string | null) ?? null,
      latitude: hit.latitude as number,
      longitude: hit.longitude as number,
    };
    let score = hit.score as number;
    // Cu număr în căutare, adresele trec în față: omul a cerut o casă anume.
    if (withNumber && result.kind === "address") score *= 3;
    if (near) score *= nearness(kmBetween(near, result));
    return { ...result, score };
  };

  // Același loc nu apare de două ori (un magazin trecut și ca punct, și ca clădire),
  // dar două magazine cu același nume, în locuri diferite, apar amândouă.
  const seen = new Set<string>();
  // Pe lângă căutarea obișnuită, una pe numele lipit: prinde „mc donalds", „kauf land".
  // „farmacie", „benzinarie", „supermarket": omul caută un fel de loc, nu un nume.
  // Atunci contează doar felul, iar cel mai apropiat câștigă.
  const words = plain(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const category = words.length > 0 && words.every((word) => typeWords.has(word));

  const search = (part: string) =>
    indexes.flatMap((index) => [
      ...index.search(part),
      ...(part.includes(" ")
        ? index.search(plain(part).replace(/[^a-z0-9]/g, ""), { fields: ["squeeze"] })
        : []),
    ]);

  const hits = category
    ? indexes.flatMap((index) =>
        index
          .search(text, { fields: ["type"], fuzzy: false, prefix: false })
          .map((hit) => ({ ...hit, score: 1 })),
      )
    : search(text);

  // Căutarea în context: „omv gara", „lidl tractorul", „farmacie piata sfatului".
  // O parte din cuvinte spune ce cauți, restul unde; reperul vine din index (cele
  // mai bune trei potriviri, ca „coresi" să fie și mall-ul, nu doar strada), iar
  // ce cauți se ordonează după cât de aproape e de reper.
  const primary = hits.map(toResult).sort((a, b) => b.score - a.score);
  const anchored = new Map<
    string,
    PlaceResult & { score: number; what: string[]; forward: boolean }
  >();
  if (!withNumber && words.length >= 2) {
    for (let split = 1; split < words.length; split++) {
      // Ordinea obișnuită e „ce, unde" („omv gara"); invers contează puțin mai puțin.
      for (const [what, where, order] of [
        [words.slice(0, split), words.slice(split), 1.25],
        [words.slice(split), words.slice(0, split), 1],
      ] as const) {
        const anchors = search(where.join(" "))
          .map(toResult)
          .sort((a, b) => b.score - a.score)
          .slice(0, 3);
        if (anchors.length === 0) continue;
        const whatText = what.join(" ");
        const whatHits = what.every((word) => typeWords.has(word))
          ? indexes.flatMap((index) =>
              index.search(whatText, { fields: ["type"], fuzzy: false, prefix: false }),
            )
          : search(whatText);
        // Cât de bine se potrivește numele, față de cea mai bună potrivire: o literă
        // iertată („tara" pentru „gara") cântărește mult mai puțin decât numele exact.
        const best = Math.max(...whatHits.map((hit) => hit.score as number), 0);
        for (const hit of whatHits) {
          const result = toResult(hit);
          if (anchors.some((anchor) => anchor.id === result.id)) continue;
          const km = Math.min(...anchors.map((anchor) => kmBetween(anchor, result)));
          if (km > CONTEXT_KM) continue;
          const quality = ((hit.score as number) / best) ** 2;
          // O potrivire mult mai slabă decât cea mai bună e doar zgomot („Garanti" pentru „gara").
          if (quality < 0.3) continue;
          const score = quality * nearness(km) * order;
          const previous = anchored.get(result.id);
          if (!previous || previous.score < score)
            anchored.set(result.id, { ...result, score, what: [...what], forward: order > 1 });
        }
      }
    }
  }

  // Când rezultatul obișnuit cel mai bun nu conține ce cauți (la „omw gara" ar fi
  // gara însăși), cele de lângă reper trec în față; altfel vin după el.
  const contextual = [...anchored.values()].sort((a, b) => b.score - a.score);
  const top = primary[0];
  // Felul locului contează și el: „gara bartolomeu" e împlinit de gara numită „Bartolomeu".
  const topHit = top ? hits.find((hit) => String(hit.id) === top.id) : undefined;
  const topType = String((topHit as Record<string, unknown> | undefined)?.type ?? "");
  const topWords = top
    ? plain(`${top.label} ${top.address ?? ""} ${topType}`).split(/[^a-z0-9]+/)
    : [];
  // Fiecare rezultat din context își verifică propriul „ce": dacă primul rezultat
  // obișnuit nu-l conține, rezultatul din context trece înaintea lui.
  const lacks = (what: string[]) =>
    !what.every((word) =>
      // Primele două litere ajung: „omw" scris greșit tot e „omv".
      topWords.some((token) => token.startsWith(word.slice(0, 2))),
    );
  // Peste orice alt scor, ca rezultatele care urcă să stea chiar în față.
  const lead = Math.max(top?.score ?? 0, ...contextual.map((item) => item.score)) + 1;
  // Ordinea inversă („gara omv" citit ca „gara lângă omv") urcă doar dacă cea
  // obișnuită n-a găsit nimic.
  const anyForward = contextual.some((item) => item.forward);
  const ranked = [
    ...contextual.map(({ what, forward, ...result }) => ({
      ...result,
      score: (lacks(what) && (forward || !anyForward) ? lead : 0) + result.score,
    })),
    ...primary,
  ];

  return ranked
    .sort((a, b) => b.score - a.score)
    .filter((hit) => {
      // O adresă e unică după text și localitate; un loc, după nume și poziție.
      const key =
        hit.kind === "address"
          ? `a|${plain(hit.label)}|${hit.locality}`
          : `${hit.kind}|${plain(hit.label)}|${Math.round(hit.latitude / 0.003)}|${Math.round(hit.longitude / 0.004)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMIT)
    .map((hit) => {
      const { score, ...result } = hit;
      void score;
      return result;
    });
}
