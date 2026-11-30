import type { Metadata } from "next";
import { Suspense } from "react";

import { MapSkeleton } from "@/components/map/map-skeleton";
import { ReportsMap } from "@/components/map/reports-map";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";
import { listPublicReports } from "@/lib/reports/queries";

export const metadata: Metadata = {
  title: t.map.title,
  description: t.map.emptyBody,
};

/**
 * Pagina e generată o dată și servită din cache, deci se deschide instant. Se
 * regenerează în fundal cel mult o dată pe minut; între timp, harta din browser
 * primește oricum schimbările pe loc, prin abonarea la sesizări.
 */
export const revalidate = 60;

export default function MapPage() {
  // Fără `await`: pagina pleacă spre browser imediat, iar sesizările vin în urma
  // ei, pe aceeași conexiune, când răspunde baza.
  const reports = listPublicReports();

  return (
    <>
      <SiteHeader />
      <main id="continut" className="relative flex-1">
        <h1 className="sr-only">{t.map.title}</h1>
        {/* Filtrele se citesc din adresă, iar asta cere o graniță de așteptare. */}
        <Suspense fallback={<MapSkeleton />}>
          <ReportsMap reports={reports} />
        </Suspense>
      </main>
    </>
  );
}
