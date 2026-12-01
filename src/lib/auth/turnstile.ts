import "server-only";

import { SITE_URL } from "@/lib/site";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Domeniul nostru, cu și fără „www.": singurele pagini de pe care primim dovezi în producție. */
const OUR_HOSTS = (() => {
  const host = new URL(SITE_URL).hostname.replace(/^www\./, "");
  return new Set([host, `www.${host}`]);
})();

/**
 * Verifică la Cloudflare dovada că cererea vine de la un om (Turnstile).
 *
 * Fiecare dovadă e de unică folosință și expiră în 5 minute; Cloudflare o
 * respinge a doua oară. Verificăm și acțiunea, ca o dovadă obținută pe alt
 * formular să nu poată deschide trimiterea codurilor.
 *
 * Fără cheia secretă: local trece (ca dezvoltarea să meargă fără cont
 * Cloudflare), în producție refuză, ca o configurare greșită să nu lase ușa
 * deschisă.
 */
export async function isHuman(token: string, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV !== "production") return true;
    console.error("Lipsește TURNSTILE_SECRET_KEY: conectarea cu email e oprită.");
    return false;
  }
  // Dovezile reale au sub 2048 de caractere; altceva nu merită o cerere.
  if (!token || token.length > 2048) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const result = (await response.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };
    // Local, cheile de test Cloudflare răspund cu alt domeniu; în producție cerem al nostru.
    const fromUs = process.env.NODE_ENV !== "production" || OUR_HOSTS.has(result.hostname ?? "");
    return result.success === true && result.action === "login" && fromUs;
  } catch (error) {
    console.error("Verificarea Turnstile nu a răspuns:", error);
    return false;
  }
}
