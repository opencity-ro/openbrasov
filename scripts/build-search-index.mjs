/**
 * Construiește indexul de căutare al locurilor din zona Brașovului:
 * `pnpm search:index`.
 *
 * Căutarea pe măsură ce scrii nu are voie să folosească serverul public de
 * căutare OpenStreetMap (regulile lui o interzic), iar alternativele publice sunt
 * doar pentru teste. Așa că luăm datele o singură dată, de aici, și căutăm în
 * browser: răspunsul vine pe loc, fără nicio cerere și fără nicio limită.
 *
 * Ce intră: străzile cu nume (bucățile unei străzi se unesc într-o singură
 * intrare), adresele cu număr și locurile cu nume (școli, parcuri, magazine).
 * Datele sunt © contribuitorii OpenStreetMap, licența ODbL.
 *
 * Rulează când vrem date proaspete; rezultatul se versionează.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** Serverele publice Overpass; dacă primul e ocupat, încercăm următorul. */
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
/** Zona metropolitană, ca în `BRASOV_BOUNDS`: sud, vest, nord, est. */
const BBOX = "45.5,25.35,45.78,25.85";
const OUT_DIR = join(process.cwd(), "public", "search");
/**
 * Două fișiere: străzile și locurile (mici, se încarcă de cum deschizi căutarea)
 * și adresele cu număr (mari, se încarcă abia când scrii o cifră).
 */
const VERSION = 1;
const PLACES_FILE = `brasov-v${VERSION}-places.json`;
const ADDRESSES_FILE = `brasov-v${VERSION}-addresses.json`;

/** Două bucăți cu același nume, mai departe de atât, sunt străzi diferite (Brașov / Săcele). */
const SAME_STREET_KM = 1.5;
/** Cât de departe căutăm o adresă cu localitate, ca să știm unde e o stradă sau un loc. */
const LOCALITY_KM = 2;

const KIND = { street: 0, address: 1, place: 2 };

const query = `[out:json][timeout:180];
(
  way["highway"]["name"](${BBOX});
  nwr["addr:housenumber"]["addr:street"](${BBOX});
  nwr["name"]["amenity"](${BBOX});
  nwr["name"]["leisure"](${BBOX});
  nwr["name"]["shop"](${BBOX});
  nwr["name"]["tourism"](${BBOX});
  nwr["name"]["historic"](${BBOX});
  nwr["name"]["natural"="peak"](${BBOX});
);
out center tags;`;

function point(element) {
  if (element.type === "node") return [element.lat, element.lon];
  return element.center ? [element.center.lat, element.center.lon] : null;
}

/** Distanța în km între două puncte [lat, lng], suficient de exactă la scara unui oraș. */
function km([lat1, lng1], [lat2, lng2]) {
  const x = (lng2 - lng1) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180)) * 111.32;
  const y = (lat2 - lat1) * 110.57;
  return Math.hypot(x, y);
}

const round = (value) => Math.round(value * 1e5) / 1e5;

async function main() {
  let elements = null;
  for (const url of OVERPASS_URLS) {
    console.log(`Cer datele de la ${new URL(url).host}…`);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "User-Agent": "OpenBrasov search index build" },
        body: new URLSearchParams({ data: query }),
      });
      if (!response.ok) throw new Error(`răspuns ${response.status}`);
      ({ elements } = await response.json());
      break;
    } catch (error) {
      console.warn(`  nu a mers (${error.message}), încerc următorul server`);
    }
  }
  if (!elements) throw new Error("Niciun server Overpass n-a răspuns.");

  const streets = new Map();
  const addresses = [];
  const places = [];
  const cities = [];

  for (const element of elements) {
    const tags = element.tags ?? {};
    const at = point(element);
    if (!at) continue;

    if (tags["addr:city"]) cities.push({ at, city: tags["addr:city"] });

    if (tags["addr:housenumber"] && tags["addr:street"]) {
      addresses.push({ label: `${tags["addr:street"]}, nr. ${tags["addr:housenumber"]}`, at });
    }
    if (element.type === "way" && tags.highway && tags.name) {
      const list = streets.get(tags.name) ?? [];
      list.push(at);
      streets.set(tags.name, list);
      continue;
    }
    if (tags.name && !tags.highway) places.push({ label: tags.name, at });
  }

  // Bucățile aceleiași străzi se adună în grupuri: o bucată intră într-un grup
  // dacă e aproape de oricare dintre bucățile lui.
  const streetEntries = [];
  for (const [name, pieces] of streets) {
    const groups = [];
    for (const at of pieces) {
      const near = groups.filter((group) => group.some((other) => km(at, other) < SAME_STREET_KM));
      const merged = near.flat();
      merged.push(at);
      for (const group of near) groups.splice(groups.indexOf(group), 1);
      groups.push(merged);
    }
    for (const group of groups) {
      // Punctul reprezentativ: bucata cea mai apropiată de mijlocul grupului.
      const mean = [
        group.reduce((sum, [lat]) => sum + lat, 0) / group.length,
        group.reduce((sum, [, lng]) => sum + lng, 0) / group.length,
      ];
      const at = group.reduce((best, item) => (km(item, mean) < km(best, mean) ? item : best));
      streetEntries.push({ label: name, at });
    }
  }

  // Localitatea fiecărei intrări: a celei mai apropiate adrese care o are scrisă.
  const localityNames = [];
  const localityOf = (at) => {
    let best = null;
    let bestKm = LOCALITY_KM;
    for (const item of cities) {
      const distance = km(at, item.at);
      if (distance < bestKm) {
        best = item.city;
        bestKm = distance;
      }
    }
    if (!best) return -1;
    let index = localityNames.indexOf(best);
    if (index === -1) index = localityNames.push(best) - 1;
    return index;
  };

  const seen = new Set();
  const entries = [];
  const add = (kind, { label, at }) => {
    const key = `${kind}|${label}|${round(at[0])}|${round(at[1])}`;
    if (seen.has(key)) return;
    seen.add(key);
    entries.push([kind, label, round(at[0]), round(at[1]), localityOf(at)]);
  };

  streetEntries.forEach((entry) => add(KIND.street, entry));
  places.forEach((entry) => add(KIND.place, entry));
  addresses.forEach((entry) => add(KIND.address, entry));

  await mkdir(OUT_DIR, { recursive: true });
  const write = (file, list) =>
    writeFile(join(OUT_DIR, file), JSON.stringify({ localities: localityNames, entries: list }));
  const isAddress = (entry) => entry[0] === KIND.address;
  await write(
    PLACES_FILE,
    entries.filter((entry) => !isAddress(entry)),
  );
  await write(ADDRESSES_FILE, entries.filter(isAddress));
  console.log(
    `${streetEntries.length} străzi, ${places.length} locuri, ${addresses.length} adrese → public/search/${PLACES_FILE}, ${ADDRESSES_FILE}`,
  );
}

await main();
