import "server-only";

import { randomInt, timingSafeEqual } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { fingerprint } from "@/lib/auth/login-code";
import type { PhotoType } from "@/lib/server/photo-upload";

import { CODE_ALPHABET, CODE_LENGTH, parseReference, PIN_ALPHABET, PIN_LENGTH } from "./reference";

/**
 * Sesizarea trimisă: creată ascunsă când omul își pregătește emailul, arătată
 * pe hartă după ce confirmă că l-a trimis. Ce nu se confirmă în 7 zile se șterge.
 */

export const REPORT_PHOTOS_BUCKET = "poze-sesizari";
export const UNSENT_KEEP_DAYS = 7;
/** Cât mai stă o sesizare anulată, în caz că emailul plecase totuși. */
export const CANCELLED_KEEP_DAYS = 2;

// Local (`pnpm dev`) limitele sunt mai largi, ca sesizările să se poată testa pe rând.
const DEV = process.env.NODE_ENV === "development";
const PER_IP_PER_HOUR = DEV ? 30 : 5;
const PER_IP_PER_DAY = DEV ? 100 : 20;

export type PhotoKind = "principala" | "context";
export const photoPath = (reportId: string, kind: PhotoKind) => `${reportId}/${kind}`;

export function newPin(): string {
  return Array.from(
    { length: PIN_LENGTH },
    () => PIN_ALPHABET[randomInt(PIN_ALPHABET.length)],
  ).join("");
}

export function newCode(): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** Dovada că browserul care confirmă e cel care a creat sesizarea; nu stă nicăieri în bază. */
export const ownerToken = (reportId: string) => fingerprint("report-owner", reportId).slice(0, 32);

export function sameSecret(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Încă o sesizare de pe rețeaua asta, dacă n-a trecut de limite. */
export async function mayCreate(admin: SupabaseClient, ipHash: string): Promise<boolean> {
  const since = (ms: number) => new Date(Date.now() - ms).toISOString();
  const count = async (from: string) => {
    const { count, error } = await admin
      .from("report_links")
      .select("report_id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", from);
    return error ? Infinity : (count ?? 0);
  };
  const [hour, day] = await Promise.all([count(since(3600_000)), count(since(86_400_000))]);
  return hour < PER_IP_PER_HOUR && day < PER_IP_PER_DAY;
}

/**
 * Curățenia, la fiecare sesizare nouă: amprentele IP mai vechi de o zi (limitele
 * nu privesc mai departe) și sesizările neconfirmate mai vechi de 7 zile, cu tot cu poze.
 */
export async function removeExpired(admin: SupabaseClient): Promise<void> {
  await admin
    .from("report_links")
    .update({ ip_hash: null })
    .not("ip_hash", "is", null)
    .lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  // ponytail: cel mult 50 la o trecere; o trecere are loc la fiecare sesizare nouă.
  const { data } = await admin
    .from("reports")
    .select("id")
    .is("sent_at", null)
    .or(`created_at.lt.${ago(UNSENT_KEEP_DAYS)},cancelled_at.lt.${ago(CANCELLED_KEEP_DAYS)}`)
    .limit(50);
  const ids = (data ?? []).map((row: { id: string }) => row.id);
  if (ids.length === 0) return;
  await admin.storage
    .from(REPORT_PHOTOS_BUCKET)
    .remove(ids.flatMap((id) => [photoPath(id, "principala"), photoPath(id, "context")]));
  await admin.from("reports").delete().in("id", ids);
}

export type ReportLink = {
  reportId: string;
  number: number;
  pin: string;
  code: string;
  photoType: PhotoType | null;
  contextType: PhotoType | null;
};

/** Sesizarea cu numărul dat, dacă pinul se potrivește și n-a expirat. */
export async function findByReference(
  admin: SupabaseClient,
  reference: string,
): Promise<ReportLink | null> {
  const parsed = parseReference(reference);
  if (!parsed) return null;
  const { data } = await admin
    .from("report_links")
    .select("report_id, number, pin, code, photo_type, context_type")
    .eq("number", parsed.number)
    .maybeSingle();
  if (!data || !sameSecret(data.pin, parsed.pin)) return null;
  return {
    reportId: data.report_id,
    number: data.number,
    pin: data.pin,
    code: data.code,
    photoType: data.photo_type,
    contextType: data.context_type,
  };
}

/**
 * Sesizarea iese pe hartă, când ajunge copia din BCC. A doua copie nu
 * mai schimbă nimic.
 */
export async function markSent(admin: SupabaseClient, reportId: string): Promise<boolean> {
  const { error } = await admin
    .from("reports")
    .update({ sent_at: new Date().toISOString(), cancelled_at: null })
    .eq("id", reportId)
    .is("sent_at", null);
  return !error;
}
