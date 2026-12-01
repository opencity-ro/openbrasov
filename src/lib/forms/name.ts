import { t } from "@/lib/messages";
import { isBannedName } from "@/lib/profile/banned-names";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "@/lib/profile/mask";

/*
 * Regulile numelui afișat, separat de celelalte validatoare: lista de cuvinte
 * interzise e mare și ajunge în browser doar pe paginile care cer un nume.
 */

/** Numele afișat, cu spațiile strânse cum le salvează și serverul. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function nameError(value: string): string | null {
  const name = normalizeName(value);
  if (!name) return t.forms.name.empty;
  const length = Array.from(name).length;
  if (length < DISPLAY_NAME_MIN) return t.forms.name.tooShort;
  if (length > DISPLAY_NAME_MAX) return t.forms.name.tooLong;
  // Litere din orice limbă (cu diacritice), cifre, spațiu, „_" și „-".
  if (!/^[\p{L}\p{M}\d _-]+$/u.test(name)) return t.forms.name.invalidChars;
  if (isBannedName(name)) return t.forms.name.notAllowed;
  return null;
}
