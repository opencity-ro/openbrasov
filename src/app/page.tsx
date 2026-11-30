import { CategoryIndex, Journey, Masthead } from "@/components/landing/sections";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { listPublicReports } from "@/lib/reports/queries";

/**
 * Pagina e generată o dată și servită din cache, deci se deschide instant. Se
 * regenerează în fundal cel mult o dată pe minut; între timp, harta din browser
 * primește oricum schimbările pe loc, prin abonarea la sesizări.
 */
export const revalidate = 60;

export default function HomePage() {
  // Fără `await`: pagina pleacă imediat, sesizările vin în urma ei.
  const reports = listPublicReports();

  return (
    <>
      <SiteHeader />
      <main id="continut" className="flex-1">
        <Masthead reports={reports} />
        <Journey />
        <CategoryIndex />
      </main>
      <SiteFooter />
    </>
  );
}
