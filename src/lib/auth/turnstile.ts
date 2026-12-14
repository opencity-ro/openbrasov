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
/**
 * Testele E2E din CI: build de producție pe mașina GitHub, cu cheile de test
 * Cloudflare. Pe Vercel `VERCEL` e mereu setat, deci acolo nu se aplică.
 */
const ciTestRun = () => process.env.CI === "true" && !process.env.VERCEL;

export async function isHuman(
  token: string,
  ip: string | null,
  action: "login" | "report" = "login",
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV !== "production") return true;
    console.error("Lipsește TURNSTILE_SECRET_KEY: conectarea cu email și trimiterea sunt oprite.");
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
      metadata?: { result_with_testing_key?: boolean };
    };
    if (result.success !== true) return false;

    // Cheile de test Cloudflare (folosite local și în testele E2E) nu întorc
    // acțiunea și răspund cu alt domeniu. Le acceptăm doar în afara producției:
    // acolo ar însemna o configurare greșită, care ar lăsa ușa deschisă oricui.
    if (result.metadata?.result_with_testing_key) {
      return process.env.NODE_ENV !== "production" || ciTestRun();
    }

    // Cu cheile reale: dovada trebuie să vină de pe formularul cerut și, în
    // producție, de pe domeniul nostru.
    const fromUs = process.env.NODE_ENV !== "production" || OUR_HOSTS.has(result.hostname ?? "");
    return result.action === action && fromUs;
  } catch (error) {
    console.error("Verificarea Turnstile nu a răspuns:", error);
    return false;
  }
}
