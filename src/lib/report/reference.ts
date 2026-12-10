/**
 * ID-ul public al unei sesizări și linkul spre pagina ei, comune serverului și
 * browserului.
 *
 * ID-ul e `{nr. de ordine}-{8 litere mari și cifre}` (`1-K7M2QX9A`): ordinea îl
 * face ușor de citit la telefon, restul îl face imposibil de ghicit. Fără
 * caracterele care se confundă (0/O, 1/I/L). Linkul paginii mai adaugă un cod
 * de 6 caractere mici, după aceeași regulă.
 */

export const PIN_LENGTH = 8;
/**
 * Adresa din BCC-ul emailului de sesizare, unică pe sesizare. Copia care ajunge
 * la ea dovedește că emailul a plecat și confirmă sesizarea singură. Domeniul
 * primește emailuri prin Resend.
 */
export const proofAddress = (reference: string) =>
  `sesizare-${reference.toLowerCase()}@openbrasov.ro`;

/** ID-ul sesizării din adresa de dovadă, simplă sau ca „Nume <adresă>”. */
export function referenceFromProof(address: string): string | null {
  const match = /(?:^|[<\s])sesizare-([^@\s<>]+)@openbrasov\.ro(?:$|[>\s])/i.exec(address.trim());
  const parsed = match && parseReference(match[1]);
  return parsed ? `${parsed.number}-${parsed.pin}` : null;
}

export const PIN_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 6;
export const CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function formatReference(number: number, pin: string): string {
  return `${number}-${pin}`;
}

/** Acceptă și literele mici: un ID dictat sau copiat greșit tot se găsește. */
export function parseReference(value: string): { number: number; pin: string } | null {
  const match = /^([1-9][0-9]{0,15})-([2-9A-HJKMNP-Z]{8})$/.exec(value.trim().toUpperCase());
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
