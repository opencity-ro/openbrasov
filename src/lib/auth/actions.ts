"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  CODE_TTL_MINUTES,
  consumeCode,
  issueCode,
  magicTokenHash,
  withdrawCode,
} from "@/lib/auth/login-code";
import { safeNext } from "@/lib/auth/next";
import { isHuman } from "@/lib/auth/turnstile";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { loginEmail } from "@/lib/email/login-email";
import { sendEmail } from "@/lib/email/send";
import { checkCode } from "@/lib/forms/code";
import { checkEmail } from "@/lib/forms/email";
import { codeError, emailError } from "@/lib/forms/messages";
import { t } from "@/lib/messages";
import { claimDeviceReports } from "@/lib/report/device";
import { requestIp } from "@/lib/server/request-ip";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  /** `verified`: codul a fost bun și sesiunea e deschisă; formularul te duce mai departe. */
  status: "idle" | "sent" | "error" | "verified";
  /** Câmpul la care se referă eroarea, ca formularul s-o arate sub el. */
  field?: "email" | "code";
  message?: string;
  email?: string;
  /** Momentul trimiterii, ca formularul să știe când poate cere alt cod. */
  sentAt?: number;
};

/**
 * Adresa la care se întoarce linkul din email.
 *
 * Nu o luăm orbește din cererea primită: antetul `Host` îl scrie cine face
 * cererea, deci un link ar putea fi îndreptat spre alt site. Acceptăm doar
 * domeniul nostru, adresa unei previzualizări de pe Vercel și, în dezvoltare,
 * serverul local; orice altceva cade pe domeniul nostru.
 */
async function authOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "https";
  const requested = host ? `${protocol}://${host}` : null;

  const allowed = new Set([new URL(SITE_URL).origin]);
  if (process.env.VERCEL_URL) allowed.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) allowed.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  if (process.env.NODE_ENV !== "production") allowed.add("http://localhost:4300");

  return requested && allowed.has(requested) ? requested : new URL(SITE_URL).origin;
}

/** Trimite emailul cu codul și linkul. Aceeași acțiune servește și „Solicită un cod nou". */
export async function sendMagicLink(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const raw = String(formData.get("email") ?? "");
  const checked = checkEmail(raw);
  if (!checked.ok) {
    return { status: "error", field: "email", message: emailError(raw) ?? undefined, email: raw };
  }
  const email = checked.value;

  // Întâi dovada că e un om: fără ea nu pleacă niciun email și nu se scrie nimic.
  const ip = await requestIp();
  if (!(await isHuman(String(formData.get(TURNSTILE_FIELD) ?? ""), ip))) {
    return { status: "error", field: "email", message: t.auth.botCheckFailed, email };
  }

  let issuedId: string | null = null;
  try {
    const issued = await issueCode(email, ip);
    if (!issued.ok) {
      const message = issued.reason === "tooSoon" ? t.auth.tooSoon : t.auth.rateLimited;
      return { status: "error", field: "email", message, email };
    }
    issuedId = issued.id;

    const origin = await authOrigin();
    const tokenHash = await magicTokenHash(email, `${origin}/auth/callback`);
    const link = `${origin}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=email`;

    await sendEmail({
      from: "security",
      to: email,
      ...loginEmail({ code: issued.code, link, minutes: CODE_TTL_MINUTES, origin }),
    });
  } catch (error) {
    console.error("Emailul de conectare nu a putut fi trimis:", error);
    if (issuedId) await withdrawCode(issuedId).catch(() => {});
    return { status: "error", field: "email", message: t.auth.sendFailed, email };
  }

  return { status: "sent", email, sentAt: Date.now() };
}

/** Conectarea cu codul din email, în locul linkului. */
export async function verifyEmailCode(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = checkEmail(String(formData.get("email") ?? ""));
  const raw = String(formData.get("code") ?? "");
  const code = checkCode(raw);
  const sentAt = Number(formData.get("sentAt")) || undefined;

  if (!email.ok) return { status: "error", field: "email", message: t.forms.email.invalid };
  if (!code.ok) {
    return {
      status: "sent",
      field: "code",
      message: codeError(raw) ?? undefined,
      email: email.value,
      sentAt,
    };
  }

  const fail = (message: string): AuthState => ({
    status: "sent",
    field: "code",
    message,
    email: email.value,
    sentAt,
  });

  try {
    const result = await consumeCode(email.value, code.value);
    if (!result.ok)
      return fail(result.reason === "locked" ? t.forms.code.locked : t.forms.code.wrong);

    // Codul e bun: Supabase deschide sesiunea cu un token de unică folosință.
    const tokenHash = await magicTokenHash(email.value, `${await authOrigin()}/auth/callback`);
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (error) return fail(t.forms.code.wrong);
    if (data.user) await claimDeviceReports(data.user.id);
  } catch (error) {
    console.error("Conectarea cu codul a eșuat:", error);
    return fail(t.auth.sendFailed);
  }

  // Fără redirecționare de pe server: formularul șterge întâi starea ținută minte
  // în filă, apoi duce omul pe hartă.
  return { status: "verified" };
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await authOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data.url) {
    redirect("/autentificare?eroare=google");
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
