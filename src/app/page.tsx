import { CategoryIndex, Journey, Masthead, OpenCode } from "@/components/landing/sections";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { listPublicReports } from "@/lib/reports/queries";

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
        <OpenCode />
      </main>
      <SiteFooter />
    </>
  );
}
