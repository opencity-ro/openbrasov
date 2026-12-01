import { t } from "@/lib/messages";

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

/** Confirmarea ștergerii contului: adresa contului, fără spații și fără să conteze majusculele. */
export function deleteConfirmError(typed: string, email: string): string | null {
  const value = typed.trim().toLowerCase();
  if (!value) return t.profilePage.deleteConfirmEmpty;
  if (value !== email.trim().toLowerCase()) return t.profilePage.deleteConfirmMismatch;
  return null;
}
