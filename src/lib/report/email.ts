import { t } from "@/lib/messages";
import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { citationText, legalBasis, recipients } from "@/lib/reports/routing";

import type { GeoPoint } from "./photo";
import { COPY_ADDRESS } from "./reference";

/**
 * Emailul sesizării, așa cum pleacă din contul de mail al omului: cine scrie
 * (numele și domiciliul, cerute de lege pentru o petiție), ce problemă e și unde,
 * cu coordonatele și linkul spre hartă, textul, temeiul legal din tabelul nostru,
 * linkul spre detaliile sesizării și numărul ei. În BCC stă adresa noastră de
 * copie, prin care aflăm că emailul a plecat; instituția nu o vede.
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
  photos,
  petitioner,
}: {
  category: ReportCategory;
  text: string;
  address: string;
  point: GeoPoint;
  reference: string;
  /** Pagina sesizării: locul, data și fotografiile. */
  detailsUrl: string;
  photos: boolean;
  petitioner: Petitioner;
}): ReportEmail {
  const { email } = t.report.send;
  const basis = legalBasis(category).map(citationText).join("; ");
  const name = fullName(petitioner);
  const subject = (category === "other" ? email.subjectOther : email.subject)
    .replace("{reference}", reference)
    .replace("{category}", categoryLabel(category))
    .replace("{address}", address);
  const body = [
    email.greeting,
    email.intro.replace("{name}", name).replace("{home}", petitioner.home.trim()),
    [
      email.problem.replace("{category}", categoryLabel(category)),
      email.place.replace("{address}", address),
      email.gps.replace("{point}", coordinates(point)),
      email.map.replace("{url}", mapsUrl(point)),
    ].join("\n"),
    text.trim(),
    email.basis.replace("{basis}", basis),
    (photos ? email.details : email.detailsNoPhotos).replace("{url}", detailsUrl),
    [email.closing, name].join("\n"),
    ["—", email.footer.replace("{reference}", reference)].join("\n"),
  ].join("\n\n");
  return {
    to: recipients(category).map((institution) => institution.email),
    bcc: [COPY_ADDRESS],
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
      // RFC 6068: rândurile noi ca CRLF; destinatarii rămân necodați, despărțiți prin virgulă,
      // iar BCC-ul se codează, ca „+” din adresă să nu fie citit drept spațiu.
      return `mailto:${list}?bcc=${copy}&subject=${enc(subject)}&body=${enc(body.replace(/\r?\n/g, "\r\n"))}`;
  }
}
