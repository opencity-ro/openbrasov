import type { GeoPoint, PreparedPhoto } from "./photo";

/**
 * Sesizarea în lucru, ținută minte în fila curentă: pasul, pozele și locul. Un
 * refresh te lasă exact unde erai, cu tot ce ai pus.
 *
 * Stă în `sessionStorage`: dispare când închizi fila și nu ajunge nicăieri în
 * afara browserului. Pozele, deja micșorate (zeci sau sute de KB), încap ca
 * text. Fiecare acces e prins în `try`: fără stocare (fereastră privată, spațiu
 * plin), sesizarea merge mai departe, doar că un refresh o ia de la capăt.
 */

export const REPORT_STEPS = ["photos", "place", "review"] as const;
export type ReportStep = (typeof REPORT_STEPS)[number];

/** Locul ales: punctul de sub pin și, dacă e unul, numele locului de acolo. */
export type ReportPlace = { point: GeoPoint; spot: string | null };

export type ReportDraft = { step: ReportStep; photos: PreparedPhoto[]; place: ReportPlace | null };

type StoredPhoto = Omit<PreparedPhoto, "blob" | "url"> & { data: string };
type StoredDraft = { step: ReportStep; photos: StoredPhoto[]; place: ReportPlace | null };

const KEY = "openbrasov:sesizare";

/** Pozele transformate o dată, ținute minte: altfel fiecare salvare le-ar recodifica. */
const encoded = new Map<string, string>();

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function saveDraft(draft: ReportDraft): Promise<void> {
  try {
    const photos = await Promise.all(
      draft.photos.map(async ({ id, blob, width, height, location }) => {
        let data = encoded.get(id);
        if (!data) {
          data = await toDataUrl(blob);
          encoded.set(id, data);
        }
        return { id, width, height, location, data };
      }),
    );
    const stored: StoredDraft = { step: draft.step, photos, place: draft.place };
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

    const photos = await Promise.all(
      stored.photos.map(async ({ data, ...photo }) => {
        const blob = await fetch(data).then((response) => response.blob());
        encoded.set(photo.id, data);
        return { ...photo, blob, url: URL.createObjectURL(blob) };
      }),
    );
    // Fără poze sau fără loc, pașii de după nu au ce arăta: te întorci unde lipsește ceva.
    const step: ReportStep =
      photos.length === 0
        ? "photos"
        : stored.step === "review" && !stored.place
          ? "place"
          : stored.step;
    return { step, photos, place: stored.place };
  } catch {
    return null;
  }
}

export function clearDraft() {
  encoded.clear();
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nimic de șters.
  }
}
