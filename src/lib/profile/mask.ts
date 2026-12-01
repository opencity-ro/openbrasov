/**
 * Numele afișat, așa cum apare public: copia exactă a funcției
 * `public.mask_display_name` din baza de date. Există ca profilul să arate pe loc,
 * la fiecare literă tastată, cum te va vedea lumea pe hartă.
 *
 * Literele se numără ca în Postgres (`char_length`), pe caractere, nu pe unități
 * UTF-16, altfel un „Ș" ar fi socotit diferit decât îl socotește baza.
 */
export function maskDisplayName(name: string | null): string | null {
  if (!name) return null;

  const letters = Array.from(name);
  if (letters.length <= 2) return `${letters[0]}***`;

  const head = letters.slice(0, 2).join("").toLowerCase();
  return head + "*".repeat(Math.min(letters.length - 2, 5));
}

/**
 * Limitele numelui afișat. Maximul e cel din constrângerea `display_name_length`;
 * minimul e mai strict decât al bazei (2), ca numele vechi să rămână valide.
 */
export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 60;
