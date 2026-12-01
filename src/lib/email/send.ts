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

/** Expeditorul: numele platformei și adresa de pe subdomeniul de email. */
const FROM = process.env.EMAIL_FROM ?? "Open Brașov <conectare@mail.openbrasov.ro>";

export async function sendEmail(message: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  await transport().sendMail({ from: FROM, ...message });
}
