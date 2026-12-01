/**
 * Verificarea unei adrese de email, cu motivul exact când ceva nu e în regulă.
 *
 * Un singur „adresa nu pare corectă" nu ajută pe nimeni: cine n-a scris nimic
 * trebuie să afle că lipsește adresa, iar cine a uitat „.com" trebuie să afle
 * exact asta. Aceeași funcție rulează în browser, la tastare, și pe server, la
 * trimitere, deci mesajele sunt mereu aceleași.
 */

export type EmailProblem =
  | "empty"
  | "spaces"
  | "missingAt"
  | "multipleAt"
  | "missingName"
  | "missingDomain"
  | "incompleteDomain"
  | "invalid";

export type EmailCheck = { ok: true; value: string } | { ok: false; reason: EmailProblem };

/** Partea dinainte de @: literele și semnele pe care le acceptă practic orice furnizor. */
const LOCAL_PART = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;

/** O etichetă de domeniu: litere, cifre și cratimă, dar nu la margini. */
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function checkEmail(raw: string): EmailCheck {
  const value = raw.trim();
  if (!value) return { ok: false, reason: "empty" };
  if (/\s/.test(value)) return { ok: false, reason: "spaces" };

  const parts = value.split("@");
  if (parts.length === 1) return { ok: false, reason: "missingAt" };
  if (parts.length > 2) return { ok: false, reason: "multipleAt" };

  const [local, rawDomain] = parts;
  if (!local) return { ok: false, reason: "missingName" };
  if (!rawDomain) return { ok: false, reason: "missingDomain" };

  const domain = rawDomain.toLowerCase();
  const labels = domain.split(".");
  const last = labels[labels.length - 1];
  if (labels.length < 2 || !last) return { ok: false, reason: "incompleteDomain" };

  const tldOk = /^[a-z]{2,63}$/.test(last);
  if (
    !LOCAL_PART.test(local) ||
    local.length > 64 ||
    !tldOk ||
    !labels.every((l) => LABEL.test(l))
  ) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, value: `${local}@${domain}` };
}
