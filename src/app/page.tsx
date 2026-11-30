import { CategoryIndex, Journey, Masthead, OpenCode } from "@/components/landing/sections";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { listPublicReports } from "@/lib/reports/queries";

export default async function HomePage() {
  const reports = await listPublicReports();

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
