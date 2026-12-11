import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

/**
 * Trimiterea emailurilor, printr-un server SMTP.
 *
 * Pe producție e Resend (`SMTP_HOST=smtp.resend.com`, utilizator `resend`,
 * parola = cheia API). Local, fără nicio setare, emailurile ajung în căsuța de
 * test a Supabase (Mailpit), deci nimic nu pleacă din greșeală la oameni reali.
 */

let transporter: Transporter | null = null;

function transport(): Transporter {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  if (!host) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Lipsește SMTP_HOST: emailurile nu au pe unde pleca.");
    }
    transporter = nodemailer.createTransport({ host: "127.0.0.1", port: 54325, secure: false });
    return transporter;
  }

  const port = Number(process.env.SMTP_PORT ?? 465);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER ?? "", pass: process.env.SMTP_PASS ?? "" },
  });
  return transporter;
}

/**
 * Expeditorii, după felul emailului. Toți pleacă de pe subdomeniul de email,
 * nu de pe domeniul site-ului, iar fiecare fel are adresa lui, ca oamenii să
 * recunoască din prima de unde vine un mesaj.
 *
 * Newsletterul, când va exista, primește subdomeniul lui: reclamațiile la un
 * newsletter nu au voie să tragă în jos livrarea codurilor de conectare.
 */
export const SENDERS = {
  /** Conectare, coduri, schimbări de cont: tot ce ține de siguranța contului. */
  security: process.env.EMAIL_FROM_SECURITY ?? "Open Brașov Login <security@mail.openbrasov.ro>",
  /** Detaliile sesizărilor trimise, pentru căsuța noastră. */
  reports: process.env.EMAIL_FROM_REPORTS ?? "Open Brașov Sesizări <sesizari@mail.openbrasov.ro>",
} as const;

export async function sendEmail(message: {
  from: keyof typeof SENDERS;
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Poze afișate în text, prin `cid:`. */
  attachments?: { filename: string; content: Buffer; contentType: string; cid: string }[];
  /** Același fir de discuție pentru emailurile despre același lucru. */
  messageId?: string;
  references?: string;
}): Promise<void> {
  const { from, references, ...rest } = message;
  await transport().sendMail({
    from: SENDERS[from],
    ...rest,
    ...(references ? { inReplyTo: references, references } : {}),
  });
}
