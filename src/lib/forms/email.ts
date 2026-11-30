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

/** Domeniile pe care le folosește aproape oricine; greșelile de tipar pe ele sunt cele mai dese. */
const COMMON_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.ro",
  "ymail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
];

/** Câte litere trebuie schimbate ca să ajungi de la un cuvânt la altul. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * „Ai vrut să scrii …?" pentru un domeniu aproape identic cu unul obișnuit.
 * E doar o propunere: un domeniu necunoscut poate fi foarte bine corect.
 */
export function suggestEmail(raw: string): string | null {
  const value = raw.trim();
  const at = value.lastIndexOf("@");
  if (at < 1) return null;

  const domain = value.slice(at + 1).toLowerCase();
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;

  let best: string | null = null;
  let bestDistance = 3;
  for (const candidate of COMMON_DOMAINS) {
    const d = distance(domain, candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }

  return best && bestDistance <= 2 ? `${value.slice(0, at)}@${best}` : null;
}
