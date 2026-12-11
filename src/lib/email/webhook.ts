import { createHmac, timingSafeEqual } from "node:crypto";

/** Cât de veche poate fi o livrare semnată; mai veche e probabil o reluare. */
const MAX_AGE_S = 5 * 60;

/**
 * Semnătura unui webhook Resend (formatul Standard Webhooks): HMAC-SHA256 peste
 * `id.timestamp.corp`, cu cheia din `whsec_…`, în antetul `webhook-signature`
 * (sau `svix-signature`) ca listă `v1,<base64>` despărțită prin spații.
 */
export function isSignedWebhook(
  payload: string,
  headers: { id: string; timestamp: string; signature: string },
  secret: string,
  now = Date.now(),
): boolean {
  const sent = Number(headers.timestamp);
  if (!headers.id || !Number.isFinite(sent) || Math.abs(now / 1000 - sent) > MAX_AGE_S) {
    return false;
  }
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key)
    .update(`${headers.id}.${headers.timestamp}.${payload}`)
    .digest();
  return headers.signature.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
}
