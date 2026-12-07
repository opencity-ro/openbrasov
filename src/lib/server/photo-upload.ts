import "server-only";

/**
 * Poza primită de server, deja pregătită în browser (micșorată, fără date
 * sensibile). Ce declară cererea nu contează: primii octeți spun ce e fișierul.
 */

/** O poză pregătită are câteva sute de KB; limita lasă loc și pentru JPEG. */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export const PHOTO_TYPES = { "image/webp": "webp", "image/jpeg": "jpg" } as const;
export type PhotoType = keyof typeof PHOTO_TYPES;

/** Primii octeți ai fișierului spun ce e, oricum s-ar numi și orice tip ar declara. */
export function isReally(type: PhotoType, bytes: Uint8Array): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
}

/** Poza din câmpul `photo`, dacă e chiar o poză WebP sau JPEG de mărime normală. */
export async function readPhoto(
  value: FormDataEntryValue | null | undefined,
): Promise<{ type: PhotoType; bytes: Uint8Array } | null> {
  if (!(value instanceof File) || value.size === 0 || value.size > MAX_PHOTO_BYTES) return null;
  const type = value.type as PhotoType;
  if (!(type in PHOTO_TYPES)) return null;
  const bytes = new Uint8Array(await value.arrayBuffer());
  return isReally(type, bytes) ? { type, bytes } : null;
}

/** Poza ca adresă `data:`, cum o primește AI-ul. */
export function photoDataUrl({ type, bytes }: { type: PhotoType; bytes: Uint8Array }): string {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}
