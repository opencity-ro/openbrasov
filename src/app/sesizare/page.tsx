import type { Metadata } from "next";

import { ReportBackdrop } from "@/components/report/report-backdrop";
import { ReportWizard } from "@/components/report/report-wizard";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.report.pageTitle,
  robots: { index: false },
};

/**
 * Sesizarea nouă. Pe ecran lat, un card peste harta încețoșată. Pagina e statică; tot ce face omul (acordul, pozele, locul)
 * se întâmplă în browser. Fără subsol: pe telefon, butoanele stau jos, la deget.
 */
export default function NewReportPage() {
  return (
    <>
      <SiteHeader />
      <div className="relative isolate">
        <ReportBackdrop />
        <main
          id="continut"
          className="mx-auto flex min-h-[calc(100dvh-4rem-1px)] w-full max-w-2xl flex-col px-4 pt-6 sm:max-w-5xl sm:justify-center sm:px-6 sm:py-6"
        >
          {/*
            Pe ecran lat, sesizarea stă pe un card deasupra hărții, centrat, de
            aceeași înălțime la fiecare pas: cât ecranul laptopului, cel mult 44 rem.
            Ce e vizual în pas (poza, harta) umple ce rămâne. Pe telefon cardul ține
            tot ecranul, cu butoanele jos.
          */}
          <div className="sm:bg-card sm:border-border flex flex-1 flex-col sm:min-h-[clamp(34rem,calc(100dvh-7rem-1px),44rem)] sm:flex-none sm:rounded-3xl sm:border sm:p-8 sm:shadow-xl">
            <ReportWizard />
          </div>
        </main>
      </div>
    </>
  );
}
