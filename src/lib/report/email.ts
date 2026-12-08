import { t } from "@/lib/messages";
import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { citationText, legalBasis, recipients } from "@/lib/reports/routing";

import { COPY_ADDRESS } from "./reference";

/**
 * Emailul sesizării, așa cum pleacă din contul de mail al omului: adresarea,
 * textul, temeiul legal din tabelul nostru, linkul spre poze, numărul și
 * semnătura cu numele și domiciliul (cerute de lege pentru o petiție). În CC
 * stă adresa noastră de copie, prin care aflăm că emailul a plecat.
 */

export type Petitioner = { first: string; last: string; home: string };

/** Numele întreg, cum apare ca expeditor la finalul emailului. */
export const fullName = ({ first, last }: Petitioner) => `${first.trim()} ${last.trim()}`.trim();

export type ReportEmail = { to: string[]; cc: string[]; subject: string; body: string };

export function composeEmail({
  category,
  text,
  address,
  reference,
  photosUrl,
  petitioner,
}: {
  category: ReportCategory;
  text: string;
  address: string;
  reference: string;
  /** `null` când sesizarea pleacă fără poze. */
  photosUrl: string | null;
  petitioner: Petitioner;
}): ReportEmail {
  const { email } = t.report.send;
  const basis = legalBasis(category).map(citationText).join("; ");
  const subject = (category === "other" ? email.subjectOther : email.subject)
    .replace("{reference}", reference)
    .replace("{category}", categoryLabel(category))
    .replace("{address}", address);
  const body = [
    email.greeting,
    text.trim(),
    email.basis.replace("{basis}", basis),
    [
      photosUrl && email.photos.replace("{url}", photosUrl),
      email.reference.replace("{reference}", reference),
    ]
      .filter(Boolean)
      .join("\n"),
    [
      email.closing,
      fullName(petitioner),
      email.home.replace("{home}", petitioner.home.trim()),
    ].join("\n"),
  ].join("\n\n");
  return {
    to: recipients(category).map((institution) => institution.email),
    cc: [COPY_ADDRESS],
    subject,
    body,
  };
}

export const MAIL_APPS = ["gmail", "outlook", "yahoo", "app"] as const;
export type MailApp = (typeof MAIL_APPS)[number];

const enc = encodeURIComponent;

/** Linkul care deschide emailul gata scris, în aplicația aleasă. */
export function mailLink(app: MailApp, { to, cc, subject, body }: ReportEmail): string {
  const list = to.join(",");
  const copy = enc(cc.join(","));
  switch (app) {
    case "gmail":
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(list)}&cc=${copy}&su=${enc(subject)}&body=${enc(body)}`;
    case "outlook":
      return `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(list)}&cc=${copy}&subject=${enc(subject)}&body=${enc(body)}`;
    case "yahoo":
      return `https://compose.mail.yahoo.com/?to=${enc(list)}&cc=${copy}&subject=${enc(subject)}&body=${enc(body)}`;
    case "app":
      // RFC 6068: rândurile noi ca CRLF; destinatarii rămân necodați, despărțiți prin virgulă,
      // iar CC-ul se codează, ca „+” din adresă să nu fie citit drept spațiu.
      return `mailto:${list}?cc=${copy}&subject=${enc(subject)}&body=${enc(body.replace(/\r?\n/g, "\r\n"))}`;
  }
}
