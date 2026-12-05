import type { NextConfig } from "next";

/**
 * Unde au voie să ducă formularele, inclusiv redirecționările de după ele:
 * site-ul, Supabase (autentificarea) și Google (conectarea cu Google).
 */
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

/**
 * Antetele de securitate, pe toate paginile.
 *
 * Fără o politică completă pentru scripturi: ea cere un nonce nou la fiecare
 * cerere, iar paginile n-ar mai putea fi statice. Restul regulilor nu costă
 * nimic și închid atacurile cele mai des întâlnite.
 */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // Locația rămâne pentru butonul „Localizează-mă" de pe hartă.
    value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      `form-action 'self' ${supabaseOrigin} https://accounts.google.com`.trim(),
      // Local, baza de date merge pe http; forțarea https ar opri-o.
      ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // Local, telefonul deschide site-ul pe adresa calculatorului din rețea (pentru codul QR);
  // `100.*` e rețeaua privată de tip Tailscale (100.64.0.0/10).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "100.*.*.*"],
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        /**
         * Glifele hărții se schimbă doar când regenerăm fontul, iar atunci se
         * schimbă și calea. Fără antetul ăsta, fișierele din `public/` sunt
         * revalidate la fiecare încărcare a hărții.
         */
        source: "/map-fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Indexul de căutare poartă amprenta conținutului în nume: date noi, nume nou.
        source: "/search/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
