/**
 * Codul de conectare din email: cifre, atâtea câte trimite Supabase.
 *
 * Spațiile și liniuțele se scot din oficiu, fiindcă oamenii lipesc codul așa cum
 * îl copiază („123 456"). Orice altă literă rămâne o greșeală care se spune.
 */

export const CODE_LENGTH = 6;

export type CodeProblem = "empty" | "notDigits" | "tooShort" | "tooLong";

export type CodeCheck = { ok: true; value: string } | { ok: false; reason: CodeProblem };

/** Ce se păstrează din ce a scris omul: fără spații și liniuțe. */
export function normalizeCode(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function checkCode(raw: string): CodeCheck {
  const value = normalizeCode(raw);
  if (!value) return { ok: false, reason: "empty" };
  if (!/^\d+$/.test(value)) return { ok: false, reason: "notDigits" };
  if (value.length < CODE_LENGTH) return { ok: false, reason: "tooShort" };
  if (value.length > CODE_LENGTH) return { ok: false, reason: "tooLong" };
  return { ok: true, value };
}
