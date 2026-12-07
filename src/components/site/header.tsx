import Link from "next/link";

import { Wordmark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { HeaderAccount } from "@/components/site/user-menu";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";

/**
 * Antetul, gândit întâi pentru telefon: numele stă mereu pe un rând, iar în
 * dreapta rămân doar Harta, tema și meniul (pe ecran lat, contul în locul lui).
 */
export function SiteHeader() {
  return (
    <header className="border-border bg-background/90 sticky top-0 z-20 border-b backdrop-blur">
      {/*
       * Prima oprire a tastaturii pe orice pagină. Fără ea, cine navighează cu
       * Tab trece prin tot antetul înainte să ajungă la ce a venit să citească,
       * pe fiecare pagină, de fiecare dată.
       */}
      <a
        href="#continut"
        className="bg-primary text-primary-foreground focus-visible:ring-ring/50 sr-only rounded-lg px-4 py-2 text-sm font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-30 focus-visible:ring-3"
      >
        {t.nav.skip}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 max-[359px]:px-3 sm:px-6">
        {/*
         * `flex`, nu linkul obișnuit (în linie): un link în linie rezervă sub semn
         * loc pentru literele cu coadă, iar semnul și numele urcă deasupra mijlocului.
         */}
        <Link href="/" aria-label={t.brand.name} className="flex min-w-0 shrink-0 items-center">
          <Wordmark />
        </Link>
        <nav className="flex shrink-0 items-center text-[0.9375rem] font-semibold sm:gap-1">
          <Button asChild variant="ghost" size="xl" className="px-3">
            <Link href="/harta">{t.nav.map}</Link>
          </Button>
          <ThemeToggle />
          <HeaderAccount />
        </nav>
      </div>
    </header>
  );
}
