import MiniSearch from "minisearch";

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
  locality: string | null;
  latitude: number;
  longitude: number;
};

const KINDS: PlaceKind[] = ["street", "address", "place"];
const FILES = {
  places: "/search/brasov-v1-places.json",
  addresses: "/search/brasov-v1-addresses.json",
} as const;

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

type RawFile = { localities: string[]; entries: [number, string, number, number, number][] };

/** Străzile întâi, apoi locurile; adresele câștigă doar când s-a scris un număr. */
const KIND_BOOST: Record<PlaceKind, number> = { street: 1.4, place: 1.1, address: 1 };

function createIndex(file: RawFile, prefix: string) {
  const index = new MiniSearch<PlaceResult>({
    fields: ["label"],
    storeFields: ["kind", "label", "locality", "latitude", "longitude"],
    processTerm,
    searchOptions: {
      prefix: true,
      // Toleranța crește cu lungimea cuvântului: „scoal" nu trebuie să găsească „scala".
      fuzzy: (term) => (term.length >= 5 ? 0.25 : term.length >= 4 ? 1 : false),
      combineWith: "AND",
      boostDocument: (_id, _term, stored) => KIND_BOOST[(stored?.kind as PlaceKind) ?? "place"],
    },
  });
  index.addAll(
    file.entries.map(([kind, label, latitude, longitude, locality], position) => ({
      id: `${prefix}${position}`,
      kind: KINDS[kind],
      label,
      locality: file.localities[locality] ?? null,
      latitude,
      longitude,
    })),
  );
  return index;
}

const loaded = new Map<keyof typeof FILES, Promise<MiniSearch<PlaceResult>>>();

function load(name: keyof typeof FILES) {
  let promise = loaded.get(name);
  if (!promise) {
    promise = fetch(FILES[name])
      .then((response) => {
        if (!response.ok) throw new Error(`Indexul ${name} nu s-a încărcat`);
        return response.json() as Promise<RawFile>;
      })
      .then((file) => createIndex(file, name[0]));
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

/** Câte rezultate arătăm: destule ca să alegi, puține cât să încapă pe telefon. */
const LIMIT = 6;

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const text = query.trim();
  if (plain(text).replace(/[^a-z0-9]/g, "").length < 2) return [];

  const withNumber = /\d/.test(text);
  const indexes = await Promise.all([load("places"), ...(withNumber ? [load("addresses")] : [])]);

  const toResult = (hit: Record<string, unknown>): PlaceResult & { score: number } => ({
    id: String(hit.id),
    kind: hit.kind as PlaceKind,
    label: hit.label as string,
    locality: (hit.locality as string | null) ?? null,
    latitude: hit.latitude as number,
    longitude: hit.longitude as number,
    // Cu număr în căutare, adresele trec în față: omul a cerut o casă anume.
    score: (hit.score as number) * (withNumber && hit.kind === "address" ? 3 : 1),
  });

  const seen = new Set<string>();
  return indexes
    .flatMap((index) => index.search(text).map(toResult))
    .sort((a, b) => b.score - a.score)
    .filter((hit) => {
      // Același nume în aceeași localitate apare o singură dată.
      const key = `${hit.kind}|${plain(hit.label)}|${hit.locality}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMIT)
    .map(({ id, kind, label, locality, latitude, longitude }) => ({
      id,
      kind,
      label,
      locality,
      latitude,
      longitude,
    }));
}
