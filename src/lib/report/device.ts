import "server-only";

import { randomBytes } from "node:crypto";

import { cookies } from "next/headers";

import { fingerprint } from "@/lib/auth/login-code";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Dispozitivul: o cheie aleatorie în cookie, făcută la prima sesizare, cu sau
 * fără cont. În bază ajunge doar amprenta ei, lângă fiecare sesizare plecată de
 * pe dispozitiv. La conectare, sesizările fără autor de pe dispozitiv trec în
 * contul cu care te-ai conectat.
 */

export const DEVICE_COOKIE = "ob_dispozitiv";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** 24 de semne din 62: peste 140 de biți, imposibil de ghicit. */
const LENGTH = 24;
/** Cât ține browserul un cookie, cel mult: 400 de zile. */
const MAX_AGE = 400 * 86_400;

/** Doar litere mari, mici și cifre. Octeții de peste 247 se aruncă, ca toate semnele să fie la fel de probabile. */
export function newDeviceId(): string {
  let id = "";
  while (id.length < LENGTH) {
    for (const byte of randomBytes(32)) {
      if (byte < 248 && id.length < LENGTH) id += ALPHABET[byte % ALPHABET.length];
    }
  }
  return id;
}

export const isDeviceId = (value: string) => /^[A-Za-z0-9]{24}$/.test(value);

export const deviceHash = (id: string) => fingerprint("device", id);

/**
 * Amprenta dispozitivului. Cu `create`, face cheia dacă lipsește; asta scrie un
 * cookie, deci merge doar într-o rută sau într-o acțiune de server.
 */
export async function currentDevice(create = false): Promise<string | null> {
  const store = await cookies();
  const saved = store.get(DEVICE_COOKIE)?.value;
  if (saved && isDeviceId(saved)) return deviceHash(saved);
  if (!create) return null;
  const id = newDeviceId();
  store.set(DEVICE_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return deviceHash(id);
}

/**
 * Sesizările fără autor plecate de pe acest dispozitiv trec în contul `userId`.
 * O greșeală aici nu oprește conectarea: se încearcă din nou la următoarea.
 */
export async function claimDeviceReports(userId: string): Promise<void> {
  try {
    const device = await currentDevice();
    if (!device) return;
    const admin = createAdminClient();
    const { data } = await admin
      .from("report_links")
      .select("report_id")
      .eq("device_hash", device)
      .returns<{ report_id: string }[]>();
    const ids = (data ?? []).map((row) => row.report_id);
    if (ids.length === 0) return;
    await admin.from("reports").update({ author_id: userId }).in("id", ids).is("author_id", null);
  } catch (error) {
    console.error("Sesizările dispozitivului nu au putut fi legate de cont:", error);
  }
}
