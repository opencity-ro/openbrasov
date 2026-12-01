/**
 * Codul de conectare din email: 6 caractere, cifre și litere mari.
 *
 * Alfabetul lasă deoparte caracterele care se confundă la citit (0 și O, 1 și I),
 * deci un cod copiat de pe telefon pe calculator nu se scrie greșit. Literele
 * mici se acceptă și se transformă în mari; spațiile și liniuțele se scot,
 * fiindcă oamenii lipesc codul așa cum îl copiază („ABC-234").
 */

export const CODE_LENGTH = 6;

/** Caracterele din care se compune codul: 32, fără 0, O, 1 și I. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Ce primesc căsuțele, ca expresie pentru `input-otp`: litere și cifre, orice mărime. */
export const CODE_PATTERN = /^[A-Za-z0-9]+$/.source;

/** Tastatura de pe telefon: cea obișnuită, fiindcă în cod sunt și litere. */
export const CODE_INPUT_MODE = "text";

export type CodeProblem = "empty" | "invalidChars" | "tooShort" | "tooLong";

export type CodeCheck = { ok: true; value: string } | { ok: false; reason: CodeProblem };

/**
 * Ce se păstrează din ce a scris sau a lipit omul: fără spații, taburi și orice
 * fel de liniuță (‐ – —), cu litere mari.
 */
export function normalizeCode(raw: string): string {
  return raw.replace(/[\s\-‐-―−]/g, "").toUpperCase();
}

export function checkCode(raw: string): CodeCheck {
  const value = normalizeCode(raw);
  if (!value) return { ok: false, reason: "empty" };
  if (![...value].every((char) => CODE_ALPHABET.includes(char))) {
    return { ok: false, reason: "invalidChars" };
  }
  if (value.length < CODE_LENGTH) return { ok: false, reason: "tooShort" };
  if (value.length > CODE_LENGTH) return { ok: false, reason: "tooLong" };
  return { ok: true, value };
}
