import type { ReportCategory } from "./categories";
import laws from "./laws.json";

/**
 * Unde ajunge o sesizare și pe ce lege se sprijină.
 *
 * Temeiul legal nu îl scrie AI-ul: vine de aici, verificat pe textul consolidat
 * de pe legislatie.just.ro. Legile citate stau în `laws.json`, cu data ultimei
 * forme consolidate, iar `scripts/check-laws.mjs` anunță săptămânal când una se
 * modifică, ca articolele de mai jos să fie recitite.
 */

export type LawId = keyof typeof laws;

export type Citation = {
  law: LawId;
  /** Exact cum apare în text: „art. 72 alin. (7)”. */
  article: string;
  /** Ce spune, pe scurt. */
  note: string;
};

export const INSTITUTIONS = {
  primaria: {
    name: "Primăria Municipiului Brașov",
    email: "contact@brasovcity.ro",
    // Primăria cere petițiile pe platforma ei, cu cont; emailul rămâne valabil
    // prin OG 27/2002 art. 2, iar omul o poate depune și acolo.
    platform: "https://www.brasovcity.ro/interactioneaza-cu-primaria",
  },
  politia_locala: {
    name: "Poliția Locală Brașov",
    email: "dispecerat@politialocalabrasov.ro",
    phone: "0268 954",
  },
  apa: {
    name: "Compania Apa Brașov",
    email: "clienti@apabrasov.ro",
    phone: "0268 926",
  },
  rat: {
    name: "RAT Brașov",
    email: "ratbv@ratbv.ro",
  },
  garda_mediu: {
    name: "Garda Națională de Mediu – Comisariatul Județean Brașov",
    email: "cjbrasov@gnm.ro",
  },
  mediu: {
    name: "Direcția Județeană de Mediu Brașov",
    email: "office@djmbv.anmap.gov.ro",
  },
  consumatori: {
    name: "Comisariatul Județean pentru Protecția Consumatorilor Brașov",
    email: "secretariat.brasov@anpc.ro",
  },
} as const;

export type InstitutionId = keyof typeof INSTITUTIONS;

type Route = {
  /** Destinatarii, primul e cel principal. */
  to: InstitutionId[];
  basis: Citation[];
  /** Pericol pe loc: întâi se sună, abia apoi se scrie. */
  emergency?: "112";
};

const cite = (law: LawId, article: string, note: string): Citation => ({ law, article, note });

/** În fiecare sesizare. */
const GENERAL = [cite("OG 27/2002", "art. 8 alin. (1)", "răspuns în cel mult 30 de zile")];

/** Doar când scrie Primăriei, care cere petițiile pe platforma ei. */
export const EMAIL_PETITION = cite(
  "OG 27/2002",
  "art. 2",
  "sesizarea trimisă prin poștă electronică este petiție",
);

const ROADS = cite(
  "OUG 195/2002",
  "art. 128 alin. (1) lit. b)",
  "echipamente de siguranța circulației",
);
const SIGNS = cite(
  "OUG 195/2002",
  "art. 5 alin. (1)",
  "administratorul drumului instalează și întreține semnalizarea",
);
const SIDEWALK = cite(
  "OUG 195/2002",
  "art. 72 alin. (7)",
  "trotuarul nu se ocupă cu vehicule imobilizate",
);
const PARKING = cite(
  "Legea 155/2010",
  "art. 7 lit. h)",
  "poliția locală sancționează oprirea și staționarea",
);
const CLEANING = cite("Legea 155/2010", "art. 9 lit. f)", "poliția locală verifică salubrizarea");
const PESTS = cite("Legea 101/2006", "art. 2 alin. (3) lit. m)", "deratizarea și dezinsecția");
const PUBLIC_ORDER = cite(
  "Legea 155/2010",
  "art. 6 lit. i)",
  "poliția locală constată faptele contra ordinii publice",
);

export const CATEGORY_ROUTES: Record<ReportCategory, Route> = {
  pothole: {
    to: ["primaria"],
    basis: [
      cite("OG 43/1997", "art. 22", "drumurile locale sunt administrate de consiliul local"),
      cite(
        "OUG 195/2002",
        "art. 128 alin. (1) lit. a)",
        "drumurile se mențin în stare tehnică bună",
      ),
    ],
  },
  sidewalk: {
    to: ["primaria"],
    basis: [
      cite(
        "OG 43/1997",
        "art. 38 alin. (1)",
        "localitatea întreține trotuarele și căile pietonale",
      ),
    ],
  },
  snow_ice: {
    to: ["primaria", "politia_locala"],
    basis: [
      cite(
        "Legea 101/2006",
        "art. 2 alin. (3) lit. l)",
        "curățarea zăpezii și menținerea căilor publice în funcțiune pe polei sau îngheț",
      ),
      CLEANING,
    ],
  },
  roadworks: {
    to: ["primaria", "politia_locala"],
    basis: [
      cite(
        "OUG 195/2002",
        "art. 5 alin. (2)",
        "lucrările de pe drum se semnalizează și obstacolele se înlătură",
      ),
      cite(
        "Legea 155/2010",
        "art. 8 lit. b)",
        "poliția locală controlează autorizația lucrărilor de pe carosabil și trotuar",
      ),
    ],
  },
  street_lighting: {
    to: ["primaria"],
    basis: [
      cite("Legea 230/2006", "art. 8 alin. (1)", "iluminatul public ține de autoritățile locale"),
    ],
  },
  water_or_heating: {
    to: ["apa", "primaria"],
    basis: [
      cite("Legea 241/2006", "art. 7 alin. (1) lit. f)", "continuitatea alimentării cu apă"),
      cite(
        "Legea 241/2006",
        "art. 3 lit. c)",
        "gurile de scurgere a apelor pluviale se curăță și funcționează",
      ),
      cite(
        "Legea 325/2006",
        "art. 8 alin. (2) lit. a)",
        "autoritățile locale asigură continuitatea alimentării cu energie termică",
      ),
    ],
  },
  green_space: {
    to: ["primaria"],
    basis: [
      cite("Legea 24/2007", "art. 12 alin. (1)", "administratorul întreține spațiul verde"),
      cite(
        "Legea 24/2007",
        "art. 12 alin. (3)",
        "siguranța trecătorilor față de arborii care se rup sau cad",
      ),
    ],
  },
  park: {
    to: ["primaria"],
    basis: [
      cite("Legea 24/2007", "art. 12 alin. (1)", "administratorul întreține parcul"),
      cite(
        "Legea 24/2007",
        "art. 13 alin. (1)",
        "administratorul protejează dotările și mobilierul",
      ),
      cite(
        "OUG 57/2019",
        "art. 129 alin. (7) lit. j)",
        "consiliul local asigură parcurile publice",
      ),
    ],
  },
  illegal_parking_road: {
    to: ["politia_locala"],
    basis: [
      cite("Regulamentul OUG 195/2002", "art. 142", "locurile unde oprirea este interzisă"),
      cite("Regulamentul OUG 195/2002", "art. 143", "locurile unde staționarea este interzisă"),
      PARKING,
    ],
  },
  illegal_parking_sidewalk: {
    to: ["politia_locala"],
    basis: [
      SIDEWALK,
      cite("Regulamentul OUG 195/2002", "art. 142 lit. n)", "oprirea pe trotuar este interzisă"),
      cite(
        "Regulamentul OUG 195/2002",
        "art. 143 lit. a)",
        "staționarea este interzisă unde e interzisă oprirea",
      ),
      PARKING,
    ],
  },
  bollards: {
    to: ["primaria"],
    basis: [ROADS, SIDEWALK],
  },
  illegal_scooter_parking: {
    to: ["politia_locala"],
    basis: [
      SIDEWALK,
      cite(
        "Legea 155/2010",
        "art. 7 lit. j)",
        "poliția locală sancționează conducătorii de trotinete",
      ),
    ],
  },
  abandoned_vehicle: {
    to: ["politia_locala", "primaria"],
    basis: [
      cite("Legea 421/2002", "art. 2 lit. b)", "ce înseamnă vehicul abandonat"),
      cite("Legea 421/2002", "art. 3", "somația și ridicarea vehiculului"),
    ],
  },
  crosswalk_marking: {
    to: ["primaria"],
    basis: [
      SIGNS,
      cite(
        "OUG 195/2002",
        "art. 128 alin. (1) lit. a)",
        "autoritățile locale asigură iluminarea drumurilor",
      ),
    ],
  },
  road_marking: {
    to: ["primaria"],
    basis: [SIGNS, ROADS],
  },
  traffic_light: {
    to: ["primaria", "politia_locala"],
    basis: [
      cite(
        "OUG 195/2002",
        "art. 5 alin. (1^1) lit. a)",
        "semnalizarea se întreține și se verifică",
      ),
      cite("Legea 155/2010", "art. 7 lit. b)", "poliția locală sesizează semafoarele defecte"),
    ],
  },
  speed_bump_request: {
    to: ["primaria"],
    basis: [
      cite(
        "OUG 195/2002",
        "art. 5 alin. (1^2)",
        "administratorul aplică dispozitive de calmare a traficului, cu avizul poliției",
      ),
      ROADS,
    ],
  },
  illegal_dumping: {
    to: ["politia_locala", "primaria"],
    basis: [
      cite("OUG 92/2021", "art. 20 alin. (3)", "abandonarea deșeurilor este interzisă"),
      cite(
        "Legea 155/2010",
        "art. 9 lit. a)",
        "poliția locală controlează ridicarea, transportul și depozitarea deșeurilor",
      ),
    ],
  },
  waste_collection: {
    to: ["primaria", "politia_locala"],
    basis: [
      cite("Legea 101/2006", "art. 2 alin. (3) lit. a)", "colectarea deșeurilor"),
      cite(
        "Legea 155/2010",
        "art. 9 lit. h)",
        "poliția locală verifică ridicarea deșeurilor conform graficelor",
      ),
    ],
  },
  unsanitary_land: {
    to: ["politia_locala", "primaria"],
    basis: [
      cite(
        "Legea 155/2010",
        "art. 9 lit. i)",
        "poliția locală soluționează sesizările privind gospodărirea localității",
      ),
      cite("Codul fiscal", "art. 489 alin. (5)", "impozit majorat pentru terenurile neîngrijite"),
    ],
  },
  vandalism: {
    to: ["politia_locala"],
    basis: [
      cite("Legea 61/1991", "art. 2 pct. 14", "deteriorarea bunurilor de folosință comună"),
      PUBLIC_ORDER,
      cite("Legea 155/2010", "art. 8 lit. c)", "poliția locală verifică regulile de afișaj"),
    ],
  },
  illegal_street_vending: {
    to: ["politia_locala"],
    basis: [
      cite("OG 99/2000", "art. 6 alin. (2)", "comerțul în spații publice cere acordul primăriei"),
      cite("Legea 155/2010", "art. 10 lit. a)", "poliția locală controlează comerțul stradal"),
    ],
  },
  commercial_space: {
    to: ["politia_locala", "consumatori"],
    basis: [
      cite("OG 99/2000", "art. 6 alin. (2)", "acordul de funcționare emis de primărie"),
      cite("Legea 155/2010", "art. 10 lit. h)", "poliția locală verifică regulile de comerț"),
      cite("OG 21/1992", "art. 3 lit. a) și b)", "drepturile consumatorului"),
    ],
  },
  public_space_occupation: {
    to: ["politia_locala", "primaria"],
    basis: [
      cite("OG 43/1997", "art. 46 alin. (1)", "amplasarea pe drum cere acord și autorizație"),
      PUBLIC_ORDER,
    ],
  },
  illegal_construction: {
    to: ["politia_locala", "primaria"],
    basis: [
      cite(
        "Legea 50/1991",
        "art. 26 alin. (1) lit. a)",
        "construcția fără autorizație este contravenție",
      ),
      cite("Legea 50/1991", "art. 27 alin. (1)", "primarul urmărește disciplina în construcții"),
      cite(
        "Legea 155/2010",
        "art. 8 lit. a)",
        "poliția locală controlează lucrările de construcții",
      ),
    ],
  },
  air_quality: {
    to: ["garda_mediu", "primaria", "mediu"],
    basis: [
      cite(
        "Legea 104/2011",
        "art. 22 lit. a)",
        "primarul asigură respectarea legii la nivel local",
      ),
    ],
  },
  stray_animal: {
    to: ["primaria", "politia_locala"],
    basis: [
      cite("OUG 155/2001", "art. 1 alin. (1)", "serviciul pentru gestionarea câinilor fără stăpân"),
      cite(
        "Legea 155/2010",
        "art. 6 lit. e)",
        "poliția locală sancționează și sesizează serviciul pentru câini",
      ),
    ],
  },
  wildlife: {
    to: ["primaria"],
    emergency: "112",
    basis: [
      cite("OUG 81/2021", "art. 2 alin. (3) și (4)", "echipa de intervenție condusă de primar"),
      cite(
        "Legea 407/2006",
        "art. 34 alin. (1)",
        "în localitate, gestionarul fondului cinegetic intervine la cererea consiliului local",
      ),
      cite("Legea 407/2006", "art. 23 alin. (1) lit. x)", "hrănirea urșilor este interzisă"),
    ],
  },
  rodents: { to: ["primaria"], basis: [PESTS, CLEANING] },
  insects: { to: ["primaria"], basis: [PESTS, CLEANING] },
  public_transport: {
    to: ["rat", "primaria"],
    basis: [
      cite(
        "Legea 92/2007",
        "art. 35 alin. (2) lit. f)",
        "călătorul sesizează deficiențele transportului",
      ),
    ],
  },
  signage: {
    to: ["primaria"],
    basis: [
      SIGNS,
      cite("OUG 195/2002", "art. 33 alin. (1)", "semnalizarea revine administratorului drumului"),
    ],
  },
  noise: {
    to: ["politia_locala"],
    basis: [
      cite("Legea 61/1991", "art. 2 pct. 25–27", "tulburarea liniștii publice"),
      PUBLIC_ORDER,
    ],
  },
  accessibility: {
    to: ["primaria"],
    basis: [cite("Legea 448/2006", "art. 62 alin. (1)", "străzi, stații și clădiri accesibile")],
  },
  unsafe_building: {
    to: ["primaria"],
    basis: [
      cite(
        "Legea 153/2011",
        "art. 1 alin. (1)",
        "deținătorul repară fațada care pune în pericol trecătorii",
      ),
      cite("Legea 153/2011", "art. 1 alin. (3)", "primăria îl notifică dacă nu o face"),
      cite("Codul fiscal", "art. 489 alin. (5)", "impozit majorat pentru clădirile neîngrijite"),
    ],
  },
  heritage: {
    to: ["primaria"],
    basis: [
      cite("Legea 422/2001", "art. 36 alin. (1) lit. b)", "proprietarul întreține monumentul"),
      cite("Legea 422/2001", "art. 47 lit. e)", "primarul asigură paza și protecția monumentelor"),
      cite("Codul fiscal", "art. 489 alin. (5)", "impozit majorat pentru clădirile neîngrijite"),
    ],
  },
  other: {
    to: ["primaria"],
    basis: [cite("OUG 57/2019", "art. 129 alin. (1)", "atribuțiile consiliului local")],
  },
};

export function recipients(category: ReportCategory) {
  return CATEGORY_ROUTES[category].to.map((id) => INSTITUTIONS[id]);
}

/** Tot temeiul unei sesizări, în ordinea în care intră în text. */
export function legalBasis(category: ReportCategory): Citation[] {
  const route = CATEGORY_ROUTES[category];
  return [...GENERAL, ...(route.to.includes("primaria") ? [EMAIL_PETITION] : []), ...route.basis];
}

export function citationText({ law, article }: Citation): string {
  return `${law}, ${article}`;
}
