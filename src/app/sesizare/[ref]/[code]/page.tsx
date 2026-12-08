import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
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
} from "@/lib/report/submission";
import { categoryColor, categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

/**
 * Pagina din linkul emailului: pozele sesizării la mărime completă, ce problemă
 * e, unde și când. Fără numele omului (e deja în email). Se deschide doar cu
 * numărul și codul exacte și nu apare în motoarele de căutare.
 */

type Params = { params: Promise<{ ref: string; code: string }> };

/** Cât rămâne valabil linkul unei poze afișate; pagina se deschide din nou oricând. */
const SIGNED_SECONDS = 3600;
const MAP_ZOOM = 16;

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
    admin.from("reports").select("sent_at").eq("id", link.reportId).maybeSingle(),
  ]);
  if (!report) return null;
  const expired =
    !state?.sent_at &&
    Date.now() - new Date(report.created_at).getTime() > UNSENT_KEEP_DAYS * 86_400_000;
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
    photos: (signed ?? []).map((item) => item.signedUrl).filter(Boolean),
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

  const page = t.report.publicPage;
  const label = categoryLabel(report.category);
  const date = new Date(report.created_at).toLocaleString("ro-RO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Bucharest",
  });
  const [main, context] = report.photos;

  return (
    <>
      <SiteHeader />
      <main
        id="continut"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10"
      >
        <h1 className="font-heading text-3xl font-bold tabular-nums">
          {page.title.replace("{reference}", report.reference)}
        </h1>

        <dl className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-sm">{page.category}</dt>
            <dd className="flex items-center gap-2 font-semibold">
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: categoryColor[report.category] }}
                aria-hidden="true"
              />
              {label}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-sm">{page.place}</dt>
            <dd className="font-semibold">{report.address}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-sm">{page.date}</dt>
            <dd className="font-semibold">{date}</dd>
          </div>
        </dl>

        <div className="grid gap-4 lg:grid-cols-3">
          {main && (
            <Photo
              src={main}
              title={page.mainPhoto}
              alt={page.photoAlt.replace("{category}", label).replace("{address}", report.address)}
              className={context ? "lg:col-span-2" : "lg:col-span-3"}
            />
          )}
          {context && (
            <Photo
              src={context}
              title={page.contextPhoto}
              alt={page.contextAlt.replace("{address}", report.address)}
            />
          )}
        </div>

        <section
          aria-label={page.mapLabel}
          className="border-border relative h-72 overflow-hidden rounded-2xl border sm:h-96"
        >
          <BrasovMap
            className="pointer-events-none absolute inset-0"
            start={{ latitude: report.latitude, longitude: report.longitude, zoom: MAP_ZOOM }}
            still
          />
          <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full">
            <MapPin
              className="fill-primary text-background size-9 drop-shadow-md"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Photo({
  src,
  title,
  alt,
  className,
}: {
  src: string;
  title: string;
  alt: string;
  className?: string;
}) {
  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      <figcaption className="text-muted-foreground text-sm font-medium">{title}</figcaption>
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="border-border bg-muted block overflow-hidden rounded-2xl border"
      >
        {/* Linkul semnat expiră într-o oră: nu trece prin optimizarea de imagini. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-[70vh] w-full object-contain" />
      </a>
    </figure>
  );
}
