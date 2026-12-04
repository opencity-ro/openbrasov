import "server-only";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { CODE_ALPHABET, CODE_LENGTH } from "@/lib/forms/code";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Codurile de conectare: generare, limite, verificare.
 *
 * Supabase trimite doar coduri din cifre, iar noi vrem cifre și litere, deci
 * codul e al nostru: îl generăm, îl verificăm și îl trimitem noi. Supabase
 * rămâne cel care deschide sesiunea, abia după ce codul a fost confirmat aici.
 */

/** Cât e bun un cod. */
export const CODE_TTL_MINUTES = 10;

/** Câte încercări greșite suportă un cod înainte să se anuleze. */
const MAX_ATTEMPTS = 5;

/** Limitele de cereri: pe adresă și pe rețea, într-o fereastră de o oră. */
const LIMITS = {
  /** Între două coduri pentru aceeași adresă. */
  resendAfterSeconds: 60,
  perEmailPerHour: 5,
  perIpPerHour: 15,
};

/** Cât păstrăm evidența cererilor; după atât, rândurile se șterg. */
const RETENTION_HOURS = 24;

function secret(): string {
  const value = process.env.LOGIN_CODE_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!value) throw new Error("Lipsește LOGIN_CODE_SECRET (sau SUPABASE_SERVICE_ROLE_KEY).");
  return value;
}

/** Amprenta unei valori, cu cheia serverului: fără cheie, nu se poate reface. */
export function fingerprint(kind: string, value: string): string {
  return createHmac("sha256", secret()).update(`${kind}:${value}`).digest("hex");
}

/** Un cod nou, din generatorul criptografic al sistemului. */
export function generateCode(): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

export type IssueResult =
  | { ok: true; id: string; code: string; expiresAt: Date }
  | { ok: false; reason: "tooSoon" | "rateLimited" };

/**
 * Pregătește un cod nou pentru o adresă, dacă limitele o permit. Codul vechi
 * al aceleiași adrese nu mai e valabil din clipa în care pleacă unul nou.
 */
export async function issueCode(email: string, ip: string | null): Promise<IssueResult> {
  const admin = createAdminClient();
  const now = Date.now();
  const hourAgo = new Date(now - 3600_000).toISOString();
  const ipHash = ip ? fingerprint("ip", ip) : null;

  // Curățenie: evidența mai veche de o zi nu mai servește la nimic.
  await admin
    .from("login_codes")
    .delete()
    .lt("created_at", new Date(now - RETENTION_HOURS * 3600_000).toISOString());

  const { data: recent } = await admin
    .from("login_codes")
    .select("created_at")
    .eq("email", email)
    .gte("created_at", hourAgo)
    .order("created_at", { ascending: false });

  const last = recent?.[0] ? new Date(recent[0].created_at).getTime() : 0;
  if (now - last < LIMITS.resendAfterSeconds * 1000) return { ok: false, reason: "tooSoon" };
  if ((recent?.length ?? 0) >= LIMITS.perEmailPerHour) return { ok: false, reason: "rateLimited" };

  if (ipHash) {
    const { count } = await admin
      .from("login_codes")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", hourAgo);
    if ((count ?? 0) >= LIMITS.perIpPerHour) return { ok: false, reason: "rateLimited" };
  }

  // Un singur cod valabil pe adresă: cele de dinainte expiră acum.
  await admin
    .from("login_codes")
    .update({ expires_at: new Date(now).toISOString() })
    .eq("email", email)
    .is("used_at", null)
    .gt("expires_at", new Date(now).toISOString());

  const code = generateCode();
  const expiresAt = new Date(now + CODE_TTL_MINUTES * 60_000);
  const { data: row, error } = await admin
    .from("login_codes")
    .insert({
      email,
      code_hash: fingerprint(`code:${email}`, code),
      ip_hash: ipHash,
      expires_at: expiresAt.toISOString(),
    })
    .select("id")
    .single();
  if (error || !row) throw new Error(`Codul nu a putut fi salvat: ${error?.message}`);

  return { ok: true, id: row.id, code, expiresAt };
}

/**
 * Anulează un cod care n-a mai plecat. Un email eșuat nu are voie să conteze la
 * limite: altfel omul ar aștepta un minut după un cod pe care nu l-a primit.
 */
export async function withdrawCode(id: string): Promise<void> {
  await createAdminClient().from("login_codes").delete().eq("id", id);
}

export type CheckResult = { ok: true } | { ok: false; reason: "wrong" | "locked" };

/**
 * Verifică un cod. O încercare greșită se numără înainte de comparație, deci
 * nici două cereri trimise deodată nu primesc mai multe încercări decât limita.
 */
export async function consumeCode(email: string, code: string): Promise<CheckResult> {
  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { data: row } = await admin
    .from("login_codes")
    .select("id, code_hash, attempts")
    .eq("email", email)
    .is("used_at", null)
    .gt("expires_at", now)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row) return { ok: false, reason: "wrong" };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };

  await admin
    .from("login_codes")
    .update({ attempts: row.attempts + 1 })
    .eq("id", row.id);

  const expected = Buffer.from(row.code_hash, "hex");
  const actual = Buffer.from(fingerprint(`code:${email}`, code), "hex");
  const matches = expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!matches) {
    return { ok: false, reason: row.attempts + 1 >= MAX_ATTEMPTS ? "locked" : "wrong" };
  }

  await admin.from("login_codes").update({ used_at: now }).eq("id", row.id);
  return { ok: true };
}

/**
 * Un token de conectare de unică folosință, de la Supabase, pentru o adresă.
 * Dacă adresa nu are încă un cont, contul se creează acum: așa a mers și
 * conectarea prin link, care face cont la prima folosire.
 */
export async function magicTokenHash(email: string, redirectTo: string): Promise<string> {
  const admin = createAdminClient();
  const generate = () =>
    admin.auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo } });

  let { data, error } = await generate();
  if (error) {
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (createError && !/already|registered|exists/i.test(createError.message)) {
      throw new Error(`Contul nu a putut fi creat: ${createError.message}`);
    }
    ({ data, error } = await generate());
  }

  const hash = data?.properties?.hashed_token;
  if (error || !hash)
    throw new Error(`Linkul nu a putut fi generat: ${error?.message ?? "fără token"}`);
  return hash;
}
