import type { MetadataRoute } from "next";

import { t } from "@/lib/messages";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t.brand.name,
    short_name: t.brand.name,
    description: t.brand.tagline,
    id: "/",
    start_url: "/harta",
    // Tot site-ul e al aplicației: instalată pe telefon, deschide și linkurile scanate (codul QR).
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f5",
    theme_color: "#08a045",
    lang: "ro",
    icons: [
      { src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/app-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/app-icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
