import { t } from "@/lib/messages";
import { isBannedName } from "@/lib/profile/banned-names";
import { looksLikeName } from "@/lib/report/petitioner";

/*
 * Regulile numelui din cont: prenumele și numele reale, verificate la fel ca
 * semnătura unei sesizări, plus lista de cuvinte interzise. Stau separat de
 * celelalte validatoare: lista e mare și ajunge în browser doar unde se cere un nume.
 */

/** Cât poate avea o parte; împreună încap în limita de 60 a numelui afișat din bază. */
export const NAME_PART_MAX = 30;

/** Numele, cu spațiile strânse cum le salvează și serverul. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** Ce nu e în regulă cu prenumele sau cu numele, ori `null`. */
export function namePartError(value: string, part: "first" | "last"): string | null {
  const name = normalizeName(value);
  const messages = t.forms.name;
  if (!name) return part === "first" ? messages.firstEmpty : messages.lastEmpty;
  if (Array.from(name).length > NAME_PART_MAX) return messages.tooLong;
  if (isBannedName(name)) return messages.notAllowed;
  if (Array.from(name).length < 2 || !looksLikeName(name)) {
    return part === "first" ? messages.firstInvalid : messages.lastInvalid;
  }
  return null;
}

/** Prenumele și numele împreună: o pereche ca „Open Brasov” e interzisă chiar dacă părțile nu sunt. */
export function fullNameError(first: string, last: string): string | null {
  return isBannedName(`${normalizeName(first)} ${normalizeName(last)}`)
    ? t.forms.name.notAllowed
    : null;
}
