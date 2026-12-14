import type { ReportCategory } from "@/lib/reports/categories";

import type { DuplicateMatch } from "./duplicate";
import type { GeoPoint, PreparedPhoto } from "./photo";

/**
 * Sesizarea în lucru, ținută minte în fila curentă: pasul, pozele, detaliile, problema, locul și textul. Un
 * refresh te lasă exact unde erai, cu tot ce ai pus.
 *
 * Stă în `sessionStorage`: dispare când închizi fila sau după 24 de ore și nu ajunge nicăieri în
 * afara browserului. Pozele, deja micșorate (zeci sau sute de KB), încap ca
 * text. Fiecare acces e prins în `try`: fără stocare (fereastră privată, spațiu
 * plin), sesizarea merge mai departe, doar că un refresh o ia de la capăt.
 */

export const REPORT_STEPS = ["photos", "place", "details", "review", "send"] as const;
export type ReportStep = (typeof REPORT_STEPS)[number];

/** Locul ales: punctul de sub pin și, dacă e unul, numele locului de acolo. */
export type ReportPlace = { point: GeoPoint; spot: string | null };

/** Ce a propus AI-ul din prima poză, ca să nu-l mai întrebăm la fiecare refresh. */
export type CategoryGuess = {
  photoId: string;
  category: ReportCategory | null;
  confidence: number;
  /** Cât a durat răspunsul, în milisecunde. */
  ms?: number;
};

/**
 * Ce e problema: categoria (propusă din poză sau aleasă de om), bifele și
 * descrierea. `picked` spune că omul a ales singur categoria, deci propunerea
 * AI-ului nu i-o mai schimbă.
 */
export type ReportDetails = {
  category: ReportCategory | null;
  picked: boolean;
  guess: CategoryGuess | null;
  checks: string[];
  description: string;
  /** Ce a găsit verificarea „există deja o sesizare aici” și ce a ales omul. */
  duplicate?: DuplicateCheck;
};

/**
 * Verificarea de duplicate, pentru categoria, bifele, descrierea și locul din
 * `source`; la orice schimbare a lor se face din nou.
 */
export type DuplicateCheck = {
  source: string;
  match: DuplicateMatch | null;
  answer: "support" | "separate" | null;
};

/**
 * Textul sesizării și din ce a fost scris, ca să se scrie din nou doar când
 * s-a schimbat ceva din ce intră în el.
 */
export type ReportText = {
  value: string;
  source: string;
  failed?: boolean;
  /** Textul l-a scris AI-ul (altfel șablonul). */
  ai?: boolean;
  /** Textul cum a venit, înainte de orice modificare a omului. */
  original?: string;
  /** Cât a durat scrierea lui, în milisecunde. */
  ms?: number;
};

export const EMPTY_DETAILS: ReportDetails = {
  category: null,
  picked: false,
  guess: null,
  checks: [],
  description: "",
};

/**
 * Sesizarea creată la noi, după „Pregătește emailul”: numărul, codul linkului de
 * poze, dovada pentru confirmare și adresa folosită. De aici nu mai schimbi nimic.
 */
export type SentReport = {
  reference: string;
  code: string;
  token: string;
  address: string;
  confirmed: boolean;
  /** Sesizarea are poze (lipsește la cele mai vechi, care aveau mereu). */
  photos?: boolean;
  /** Nota dată textului scris de AI, 1–5, după ce a ajuns la server. */
  rating?: number;
};

export type ReportDraft = {
  step: ReportStep;
  photos: PreparedPhoto[];
  /** Poza de context: locul de mai departe; nu intră la alegerea categoriei. */
  context: PreparedPhoto | null;
  place: ReportPlace | null;
  details: ReportDetails;
  /** Textul sesizării, scris la pasul 3 și poate modificat de om. */
  problem: ReportText | null;
  sent: SentReport | null;
};

type StoredPhoto = Omit<PreparedPhoto, "blob" | "url"> & { data: string };
type StoredDraft = {
  step: ReportStep;
  photos: StoredPhoto[];
  context?: StoredPhoto | null;
  place: ReportPlace | null;
  details?: ReportDetails;
  problem?: ReportText | null;
  sent?: SentReport | null;
  /** Când a fost începută, în milisecunde. */
  started: number;
};

const KEY = "openbrasov:sesizare";

/** O ciornă mai veche de o zi nu se mai reia: locul și pozele s-au schimbat, probabil. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Când a început ciorna din filă; rămâne același la fiecare salvare. */
let started: number | null = null;

/** Pozele transformate o dată, ținute minte: altfel fiecare salvare le-ar recodifica. */
const encoded = new Map<string, string>();

export function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function store({ id, blob, width, height, location }: PreparedPhoto): Promise<StoredPhoto> {
  let data = encoded.get(id);
  if (!data) {
    data = await toDataUrl(blob);
    encoded.set(id, data);
  }
  return { id, width, height, location, data };
}

async function restore({ data, ...photo }: StoredPhoto): Promise<PreparedPhoto> {
  const blob = await fetch(data).then((response) => response.blob());
  encoded.set(photo.id, data);
  return { ...photo, blob, url: URL.createObjectURL(blob) };
}

export async function saveDraft(draft: ReportDraft): Promise<void> {
  try {
    const photos = await Promise.all(draft.photos.map(store));
    const context = draft.context && (await store(draft.context));
    started ??= Date.now();
    const { step, place, details, problem, sent } = draft;
    const stored: StoredDraft = {
      step,
      photos,
      context,
      place,
      details,
      problem,
      sent,
      started,
    };
    window.sessionStorage.setItem(KEY, JSON.stringify(stored));
  } catch {
    // Fără stocare, sesizarea rămâne doar în pagină.
  }
}

export async function loadDraft(): Promise<ReportDraft | null> {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredDraft;
    if (!REPORT_STEPS.includes(stored.step)) return null;
    if (!(Date.now() - stored.started < MAX_AGE_MS)) {
      clearDraft();
      return null;
    }
    started = stored.started;

    const photos = await Promise.all(stored.photos.map(restore));
    const context = stored.context ? await restore(stored.context) : null;
    const details = stored.details ?? EMPTY_DETAILS;
    const problem = stored.problem ?? null;
    // Fără categorie, problemă sau loc, pașii de după nu au ce arăta: te întorci unde lipsește ceva.
    const after = (step: ReportStep) =>
      REPORT_STEPS.indexOf(stored.step) > REPORT_STEPS.indexOf(step);
    const sent = stored.sent ?? null;
    const step: ReportStep = sent
      ? "send"
      : after("photos") && !details.category
        ? "photos"
        : after("place") && !stored.place
          ? "place"
          : after("details") && !problem
            ? "details"
            : stored.step;
    return {
      step,
      photos,
      context,
      place: stored.place,
      details,
      problem,
      sent,
    };
  } catch {
    return null;
  }
}

/** Câte milisecunde au trecut de când a început sesizarea din filă. */
export function draftAge(): number | null {
  return started === null ? null : Date.now() - started;
}

export function clearDraft() {
  encoded.clear();
  started = null;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nimic de șters.
  }
}

const KEEP_KEY = "openbrasov:sesizare:inapoi";

/** Omul pleacă să se conecteze: la întoarcere, ecranul sesizării confirmate rămâne o dată. */
export function keepConfirmedOnce() {
  try {
    window.sessionStorage.setItem(KEEP_KEY, "1");
  } catch {
    // Fără sessionStorage, la întoarcere începe o sesizare nouă.
  }
}

/** Citește semnul lăsat de `keepConfirmedOnce` și îl șterge. */
export function takeKeepConfirmed(): boolean {
  try {
    const keep = window.sessionStorage.getItem(KEEP_KEY) === "1";
    window.sessionStorage.removeItem(KEEP_KEY);
    return keep;
  } catch {
    return false;
  }
}
