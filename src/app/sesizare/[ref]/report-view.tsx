import { MapPin } from "lucide-react";

import { BrasovMap } from "@/components/map/brasov-map";
import { t } from "@/lib/messages";
import { categoryColor, categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { cn } from "@/lib/utils";

/**
 * Sesizarea pe o pagină: ce problemă e, unde și când, pozele și locul pe hartă.
 * Fără numele omului. O folosesc și pagina din linkul emailului, și cea publică.
 */

export type ReportViewData = {
  reference: string;
  category: ReportCategory;
  address: string;
  latitude: number;
  longitude: number;
  created_at: string;
  photos: string[];
};

const MAP_ZOOM = 16;

export function ReportView({ report }: { report: ReportViewData }) {
  const page = t.report.publicPage;
  const label = categoryLabel(report.category);
  const date = new Date(report.created_at).toLocaleString("ro-RO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Bucharest",
  });
  const [main, context] = report.photos;

  return (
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
        {/* Linkuri semnate sau servite de ruta pozelor: nu trec prin optimizarea de imagini. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-[70vh] w-full object-contain" />
      </a>
    </figure>
  );
}
