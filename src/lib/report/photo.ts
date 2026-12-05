/**
 * Pozele unei sesizări, pregătite pe telefon înainte să plece.
 *
 * Un telefon scoate poze de 3-5 MB, cu date ascunse în ele: locul exact, ora,
 * modelul telefonului. Aici fiecare poză se redesenează pe o pânză, la cel mult
 * 1600 de pixeli pe latura lungă: iese de 10-20 de ori mai mică, tot clară pe
 * orice ecran, iar desenarea din nou lasă în urmă toate datele ascunse. Locul
 * din poză îl citim înainte, doar ca propunere pentru hartă; nu pleacă nicăieri.
 */

/** O sesizare are o singură poză: cea în care problema se vede cel mai bine. */
export const MAX_PHOTOS = 1;

/** Latura lungă a pozei trimise, în pixeli. */
export const PHOTO_MAX_SIDE = 1600;

/** Peste atât, fișierul nu e o poză de telefon; nici nu încercăm să-l deschidem. */
const MAX_INPUT_BYTES = 40 * 1024 * 1024;

const QUALITY = 0.82;

export type GeoPoint = { latitude: number; longitude: number };

export type PreparedPhoto = {
  id: string;
  blob: Blob;
  /** Adresa locală a pozei, pentru previzualizare; se eliberează la ștergere. */
  url: string;
  width: number;
  height: number;
  /** Locul salvat de telefon în poză, dacă există. */
  location: GeoPoint | null;
};

export type PhotoProblem = "notImage" | "tooLarge" | "unreadable";

export class PhotoError extends Error {
  constructor(readonly problem: PhotoProblem) {
    super(problem);
  }
}

/** Dimensiunile la care încape poza în latura maximă, fără s-o mărim vreodată. */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Locul din datele pozei. Orice problemă la citire înseamnă doar „fără loc". */
async function readLocation(file: File): Promise<GeoPoint | null> {
  try {
    const { default: exifr } = await import("exifr/dist/lite.esm.mjs");
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      return { latitude: gps.latitude, longitude: gps.longitude };
    }
  } catch {
    // Poză fără date de loc sau într-un format pe care cititorul nu-l știe.
  }
  return null;
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!file.type.startsWith("image/")) throw new PhotoError("notImage");
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError("tooLarge");

  const location = await readLocation(file);

  // `from-image` întoarce poza așa cum a fost ținut telefonul.
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // De obicei HEIC pe un calculator care nu-l știe deschide.
    throw new PhotoError("unreadable");
  }

  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // WebP e cel mai mic; unde browserul nu-l poate scrie, iese PNG, deci trecem pe JPEG.
  let blob = await encode(canvas, "image/webp");
  if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg");
  if (!blob) throw new PhotoError("unreadable");

  return {
    // `crypto.randomUUID` lipsește pe http (de ex. adresa locală din rețea); `getRandomValues` merge oriunde.
    id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
    blob,
    url: URL.createObjectURL(blob),
    width,
    height,
    location,
  };
}
