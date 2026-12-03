import type { Metadata } from "next";

import { ReportWizard } from "@/components/report/report-wizard";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.report.pageTitle,
  robots: { index: false },
};

/**
 * Sesizarea nouă. Pagina e statică; tot ce face omul (acordul, pozele, locul)
 * se întâmplă în browser. Fără subsol: pe telefon, butoanele stau jos, la deget.
 */
export default function NewReportPage() {
  return (
    <>
      <SiteHeader />
      <main
        id="continut"
        className="mx-auto flex min-h-[calc(100dvh-4rem-1px)] w-full max-w-2xl flex-col px-4 pt-6 sm:px-6 sm:py-8"
      >
        <ReportWizard />
      </main>
    </>
  );
}
