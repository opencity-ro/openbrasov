import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";
import { loadSharedReport } from "@/lib/report/shared-report";
import { categoryLabel } from "@/lib/reports/categories";

import { ReportView } from "./report-view";

/**
 * Pagina pe care omul o dă mai departe după ce sesizarea s-a confirmat: aceleași
 * date ca pe hartă, cu pozele, și un card de previzualizare pentru rețele.
 */

type Params = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { ref } = await params;
  const report = await loadSharedReport(ref);
  if (!report) return { title: t.report.publicPage.title.replace("{reference}", ref) };
  const title = `${categoryLabel(report.category)} · ${report.address}`;
  const description = t.report.publicPage.shareDescription;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "article", title, description, locale: "ro_RO" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharedReportPage({ params }: Params) {
  const { ref } = await params;
  const report = await loadSharedReport(ref);
  if (!report) notFound();

  return (
    <>
      <SiteHeader />
      <ReportView report={report} />
      <SiteFooter />
    </>
  );
}
