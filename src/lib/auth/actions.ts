"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { checkCode } from "@/lib/forms/code";
import { checkEmail } from "@/lib/forms/email";
import { codeError, emailError } from "@/lib/forms/messages";
import { t } from "@/lib/messages";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  status: "idle" | "sent" | "error";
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

/** Trimite emailul cu codul și linkul. Aceeași acțiune servește și „Trimite alt cod". */
export async function sendMagicLink(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const raw = String(formData.get("email") ?? "");
  const checked = checkEmail(raw);
  if (!checked.ok) {
    return { status: "error", field: "email", message: emailError(raw) ?? undefined, email: raw };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: checked.value,
    options: { emailRedirectTo: `${await authOrigin()}/auth/callback` },
  });

  if (error) {
    // Limitarea e singura eroare pe care omul o poate rezolva singur, așteptând.
    const message = error.status === 429 ? t.auth.rateLimited : t.auth.sendFailed;
    return { status: "error", field: "email", message, email: checked.value };
  }

  return { status: "sent", email: checked.value, sentAt: Date.now() };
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

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.value,
    token: code.value,
    type: "email",
  });

  if (error) {
    const message = error.status === 429 ? t.auth.rateLimited : t.forms.code.wrong;
    return { status: "sent", field: "code", message, email: email.value, sentAt };
  }

  redirect("/harta");
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await authOrigin()}/auth/callback`,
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
