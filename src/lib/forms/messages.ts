import { t } from "@/lib/messages";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "@/lib/profile/mask";

import { checkCode } from "./code";
import { checkEmail } from "./email";

/**
 * Validatoarele câmpurilor, cu mesajul gata de afișat. Le folosesc și
 * formularele din browser, și acțiunile de pe server, deci omul vede același
 * text oriunde s-ar fi oprit greșeala.
 */

export function emailError(value: string): string | null {
  const result = checkEmail(value);
  return result.ok ? null : t.forms.email[result.reason];
}

export function codeError(value: string): string | null {
  const result = checkCode(value);
  return result.ok ? null : t.forms.code[result.reason];
}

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
  return null;
}
