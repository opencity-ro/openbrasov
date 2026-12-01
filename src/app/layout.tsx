import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";

import { WelcomeDialog } from "@/components/profile/welcome-dialog";
import { ThemeProvider } from "@/components/site/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { SITE_URL } from "@/lib/site";

import "./globals.css";

/**
 * O singură familie, de la titlu la buton. Outfit e geometrică și variabilă, deci
 * ierarhia o fac greutatea și mărimea, nu schimbarea de literă. `latin-ext` aduce
 * ș, ț, ă, â, î.
 */
const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { type: "website", locale: "ro_RO", siteName: "Open Brașov" },
  title: {
    default: "Open Brașov",
    template: "%s · Open Brașov",
  },
  description:
    "Harta publică a sesizărilor din Brașov: vezi ce s-a raportat în oraș, pe categorii și pe stări, și trimite sesizarea ta instituției care răspunde de ea.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f8" },
    { media: "(prefers-color-scheme: dark)", color: "#14171a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${outfit.variable} antialiased`} suppressHydrationWarning>
      <body className="bg-background text-foreground flex min-h-dvh flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
          <WelcomeDialog />
        </ThemeProvider>
      </body>
    </html>
  );
}
