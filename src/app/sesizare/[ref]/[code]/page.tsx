import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";
import { formatReference, isPhotoCode } from "@/lib/report/reference";
import {
  findByReference,
  photoPath,
  REPORT_PHOTOS_BUCKET,
  sameSecret,
  UNSENT_KEEP_DAYS,
  CANCELLED_KEEP_DAYS,
} from "@/lib/report/submission";
import { type ReportCategory } from "@/lib/reports/categories";
import { createAdminClient } from "@/lib/supabase/admin";

import { ReportView } from "../report-view";

/**
 * Pagina din linkul emailului: pozele sesizării la mărime completă, ce problemă
 * e, unde și când. Fără numele omului (e deja în email). Se deschide doar cu
 * numărul și codul exacte și nu apare în motoarele de căutare.
 */

type Params = { params: Promise<{ ref: string; code: string }> };

/** Cât rămâne valabil linkul unei poze afișate; pagina se deschide din nou oricând. */
const SIGNED_SECONDS = 3600;

const load = cache(async (ref: string, code: string) => {
  if (!isPhotoCode(code)) return null;
  const admin = createAdminClient();
  const link = await findByReference(admin, ref);
  if (!link || !sameSecret(link.code, code)) return null;

  const [{ data: report }, { data: state }] = await Promise.all([
    // Cu cheia serverului, vederea arată și sesizările încă neconfirmate.
    admin
      .from("public_reports")
      .select("category, address, latitude, longitude, created_at")
      .eq("id", link.reportId)
      .maybeSingle<{
        category: ReportCategory;
        address: string;
        latitude: number;
        longitude: number;
        created_at: string;
      }>(),
    admin
      .from("reports")
      .select("sent_at, cancelled_at")
      .eq("id", link.reportId)
      .maybeSingle<{ sent_at: string | null; cancelled_at: string | null }>(),
  ]);
  if (!report) return null;
  const older = (date: string, days: number) =>
    Date.now() - new Date(date).getTime() > days * 86_400_000;
  const expired =
    !state?.sent_at &&
    (older(report.created_at, UNSENT_KEEP_DAYS) ||
      (state?.cancelled_at != null && older(state.cancelled_at, CANCELLED_KEEP_DAYS)));
  if (expired) return null;

  const paths = [
    ...(link.photoType ? [photoPath(link.reportId, "principala")] : []),
    ...(link.contextType ? [photoPath(link.reportId, "context")] : []),
  ];
  const { data: signed } = await admin.storage
    .from(REPORT_PHOTOS_BUCKET)
    .createSignedUrls(paths, SIGNED_SECONDS);
  return {
    ...report,
    reference: formatReference(link.number, link.pin),
    photos: (signed ?? [])
      .map((item) => item.signedUrl)
      .filter((url): url is string => Boolean(url)),
  };
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { ref } = await params;
  return {
    title: t.report.publicPage.title.replace("{reference}", ref),
    description: t.report.publicPage.description,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function ReportPhotosPage({ params }: Params) {
  const { ref, code } = await params;
  const report = await load(ref, code);
  if (!report) notFound();

  return (
    <>
      <SiteHeader />
      <ReportView report={report} />
      <SiteFooter />
    </>
  );
}
