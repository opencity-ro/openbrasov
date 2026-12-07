/**
 * Numărul public al unei sesizări și linkul spre pozele ei, comune serverului
 * și browserului.
 *
 * Numărul e `{nr. de ordine}-{8 cifre aleatorii}` (`1-48763893`): ordinea îl
 * face ușor de citit la telefon, cifrele îl fac imposibil de ghicit. Linkul de
 * poze mai adaugă un cod de 6 caractere, fără litere care se confundă (0/o, 1/l/i).
 */

export const PIN_LENGTH = 8;
export const CODE_LENGTH = 6;
export const CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function formatReference(number: number, pin: string): string {
  return `${number}-${pin}`;
}

export function parseReference(value: string): { number: number; pin: string } | null {
  const match = /^([1-9][0-9]{0,15})-([0-9]{8})$/.exec(value);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isSafeInteger(number) ? { number, pin: match[2] } : null;
}

export function isPhotoCode(value: string): boolean {
  return value.length === CODE_LENGTH && [...value].every((char) => CODE_ALPHABET.includes(char));
}

/** Pagina cu pozele, cum apare în email: `/sesizare/1-48763893/k7m2qx`. */
export function photosPath(reference: string, code: string): string {
  return `/sesizare/${reference}/${code}`;
}
