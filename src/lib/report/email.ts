import { t } from "@/lib/messages";
import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { recipients } from "@/lib/reports/routing";

import type { GeoPoint } from "./photo";
import { proofAddress } from "./reference";

/**
 * Emailul sesizării, așa cum pleacă din contul de mail al omului: cine scrie
 * (numele și domiciliul, cerute de lege pentru o petiție), textul (care citează
 * deja legile categoriei), cererea de răspuns în termenul legal, apoi pe scurt
 * problema și locul, cu coordonatele și linkul spre hartă, semnătura, linkul spre
 * detaliile sesizării și ID-ul ei. Emailul merge la instituții; în BCC, ascunsă de
 * ele, e adresa de dovadă a sesizării, care o confirmă singură când ajunge copia.
 */

export type Petitioner = { first: string; last: string; home: string };

/** Numele întreg, cum apare ca expeditor la finalul emailului. */
export const fullName = ({ first, last }: Petitioner) => `${first.trim()} ${last.trim()}`.trim();

export type ReportEmail = { to: string[]; bcc: string[]; subject: string; body: string };

/** Coordonatele cu șase zecimale (zece centimetri), cum le citește orice hartă. */
export const coordinates = ({ latitude, longitude }: GeoPoint) =>
  `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

/** Locul exact în Google Maps, prin adresa de căutare documentată de Google. */
export const mapsUrl = ({ latitude, longitude }: GeoPoint) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

export function composeEmail({
  category,
  text,
  address,
  point,
  reference,
  detailsUrl,
  petitioner,
  supports,
}: {
  category: ReportCategory;
  text: string;
  address: string;
  point: GeoPoint;
  reference: string;
  /** Pagina sesizării: locul, data și fotografiile. */
  detailsUrl: string;
  petitioner: Petitioner;
  /** Pagina sesizării inițiale, când aceasta o susține. */
  supports?: string | null;
}): ReportEmail {
  const { email } = t.report.send;
  const name = fullName(petitioner);
  const subject = (category === "other" ? email.subjectOther : email.subject)
    .replace("{category}", categoryLabel(category))
    .replace("{address}", address);
  const body = [
    email.greeting,
    email.intro.replace("{name}", name).replace("{home}", petitioner.home.trim()),
    text.trim(),
    email.answer,
    [
      email.problem.replace("{category}", categoryLabel(category)),
      email.place.replace("{address}", address),
      email.gps.replace("{point}", coordinates(point)),
      email.map.replace("{url}", mapsUrl(point)),
      supports ? email.supports.replace("{url}", supports) : null,
    ]
      .filter(Boolean)
      .join("\n"),
    [email.closing, name].join("\n"),
    [
      "—",
      email.details.replace("{url}", detailsUrl),
      email.footer.replace("{reference}", reference),
    ].join("\n"),
  ].join("\n\n");
  return {
    to: recipients(category).map((institution) => institution.email),
    bcc: [proofAddress(reference)],
    subject,
    body,
  };
}

export const MAIL_APPS = ["gmail", "outlook", "yahoo", "app"] as const;
export type MailApp = (typeof MAIL_APPS)[number];

const enc = encodeURIComponent;

/** Linkul care deschide emailul gata scris, în aplicația aleasă. */
export function mailLink(app: MailApp, { to, bcc, subject, body }: ReportEmail): string {
  const list = to.join(",");
  const copy = enc(bcc.join(","));
  switch (app) {
    case "gmail":
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(list)}&bcc=${copy}&su=${enc(subject)}&body=${enc(body)}`;
    case "outlook":
      return `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(list)}&bcc=${copy}&subject=${enc(subject)}&body=${enc(body)}`;
    case "yahoo":
      return `https://compose.mail.yahoo.com/?to=${enc(list)}&bcc=${copy}&subject=${enc(subject)}&body=${enc(body)}`;
    case "app":
      // RFC 6068: rândurile noi ca CRLF; destinatarii rămân necodați, despărțiți prin virgulă.
      return `mailto:${list}?bcc=${copy}&subject=${enc(subject)}&body=${enc(body.replace(/\r?\n/g, "\r\n"))}`;
  }
}

/**
 * Cât de lung poate fi un link `mailto:` fără grijă. Unele aplicații de mail
 * (Outlook pe Windows, câteva de pe Android) taie linkurile mai lungi, iar
 * sesizarea ar ajunge ruptă, fără semnătură și fără ID.
 */
export const MAILTO_MAX = 2000;

/**
 * Linkul spre aplicația de mail a dispozitivului. Când textul întreg nu încape,
 * corpul are doar `note` (textul se copiază separat), iar `full` e fals.
 */
export function appMailLink(email: ReportEmail, note: string): { href: string; full: boolean } {
  const href = mailLink("app", email);
  if (href.length <= MAILTO_MAX) return { href, full: true };
  return { href: mailLink("app", { ...email, body: note }), full: false };
}
