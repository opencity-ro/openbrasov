import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";

import { fingerprint } from "@/lib/auth/login-code";
import { createAdminClient } from "@/lib/supabase/admin";

import { PHONE_LINK_MINUTES } from "./phone";

/**
 * Linkul de pe codul QR, fără nimic ținut în bază: o parte aleatorie de 128 de
 * biți, momentul în care expiră și semnătura serverului peste amândouă. Nimeni
 * nu poate face unul valabil sau prelungi unul vechi fără cheia serverului.
 */

const sign = (id: string, expiresAt: number) =>
  fingerprint("phone-link", `${id}.${expiresAt}`).slice(0, 32);

export function createPhoneLink(): { token: string; expiresAt: number } {
  const id = randomBytes(16).toString("base64url");
  const expiresAt = Date.now() + PHONE_LINK_MINUTES * 60_000;
  return { token: `${id}.${expiresAt}.${sign(id, expiresAt)}`, expiresAt };
}

/**
 * Linkul, dacă e al nostru și încă bun. `graceMs`: cât mai e primit după ce a
 * expirat, ca o poză trimisă în ultima clipă să mai poată fi luată de calculator.
 */
export function readPhoneLink(
  token: string,
  graceMs = 0,
): { id: string; expiresAt: number } | null {
  const [id, rawExpiry, signature, ...rest] = token.split(".");
  if (rest.length > 0 || !id || !/^[\w-]{22}$/.test(id) || !rawExpiry || !signature) return null;

  const expiresAt = Number(rawExpiry);
  if (!Number.isSafeInteger(expiresAt) || expiresAt + graceMs < Date.now()) return null;

  const expected = Buffer.from(sign(id, expiresAt));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return { id, expiresAt };
}

/** Amprenta linkului în evidența încărcărilor: partea lui secretă nu ajunge în bază. */
export const phoneLinkKey = (id: string) => fingerprint("phone-upload", id);

/** Câte poze au plecat deja prin link. */
export async function phoneLinkUploads(id: string): Promise<number> {
  const { count } = await createAdminClient()
    .from("phone_photo_uploads")
    .select("id", { count: "exact", head: true })
    .eq("link_hash", phoneLinkKey(id));
  return count ?? 0;
}
