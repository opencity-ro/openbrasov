import "server-only";

import { headers } from "next/headers";

/** Adresa IP a cererii, pentru limite. Vercel o pune prima în `x-forwarded-for`. */
export async function requestIp(): Promise<string | null> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headerList.get("x-real-ip") || null;
}
