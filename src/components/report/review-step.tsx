"use client";

import { Landmark, MapPin, Paperclip, Pencil } from "lucide-react";

import { BrasovMap } from "@/components/map/brasov-map";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import type { ReportPlace } from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import { categoryColor, categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { recipients } from "@/lib/reports/routing";

import { PlaceLabel } from "./place-step";
import { SendNote } from "./send-step";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea. Pe ecran lat, două coloane: în stânga harta, lată, cu locul,
 * categoria și pozele atașate lipite dedesubt, apoi cum pleacă; în dreapta cui
 * pleacă, numele și domiciliul. Pe telefon, unul sub altul.
 */
export function ReviewStep({
  photos,
  context,
  place,
  onEditPhotos,
  onEditPlace,
  category,
  signature,
  agreement,
}: {
  photos: PreparedPhoto[];
  context: PreparedPhoto | null;
  place: ReportPlace;
  /** Pozele și categoria se schimbă la pasul 1, unde se și aleg. */
  onEditPhotos: () => void;
  onEditPlace: () => void;
  category: ReportCategory;
  /** Numele și domiciliul, sub cui pleacă sesizarea. */
  signature: React.ReactNode;
  /** Bifa de confirmare: pe ecran lat sub cum pleacă, pe telefon după semnătură. */
  agreement: React.ReactNode;
}) {
  const attached = photos.length + (photos.length > 0 && context ? 1 : 0);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-label={t.report.reviewSummary}
            className="border-border bg-card overflow-hidden rounded-2xl border"
          >
            <div className="relative h-44 sm:h-56">
              <BrasovMap
                className="pointer-events-none absolute inset-0"
                start={{ ...place.point, zoom: PREVIEW_ZOOM }}
                still
              />
              <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full">
                <MapPin
                  className="fill-primary text-background size-9 drop-shadow-md"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </span>
            </div>

            <div className="divide-border border-border flex flex-col divide-y border-t px-4 sm:px-5">
              <Row
                icon={
                  <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-xl">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                }
                action={t.report.reviewChange}
                actionLabel={t.report.reviewChangePlace}
                onAction={onEditPlace}
              >
                <PlaceLabel place={place} />
              </Row>
              <Row
                icon={
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-xl"
                    style={{ backgroundColor: `${categoryColor[category]}26` }}
                  >
                    <span
                      className="size-3 rounded-full"
                      style={{ backgroundColor: categoryColor[category] }}
                    />
                  </span>
                }
                action={t.report.reviewChange}
                actionLabel={t.report.reviewChangePhotos}
                onAction={onEditPhotos}
              >
                <p className="font-semibold">{categoryLabel(category)}</p>
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                  <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
                  {attached === 0
                    ? t.report.reviewNoPhotos
                    : attached === 1
                      ? t.report.reviewOnePhoto
                      : t.report.reviewPhotos.replace("{n}", String(attached))}
                </p>
              </Row>
            </div>
          </section>

          <SendNote />
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:row-span-2">
          <Recipients category={category} />
          {signature}
        </div>

        {agreement}
      </div>
    </div>
  );
}

/** Un rând de sub hartă: semnul, ce s-a ales și butonul care duce înapoi la pasul lui. */
function Row({
  icon,
  action,
  actionLabel,
  onAction,
  children,
}: {
  icon: React.ReactNode;
  action: string;
  actionLabel: string;
  onAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3.5">
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</div>
      <Button type="button" variant="outline" size="sm" aria-label={actionLabel} onClick={onAction}>
        <Pencil aria-hidden="true" />
        {action}
      </Button>
    </div>
  );
}

/** Cui pleacă sesizarea: instituțiile, apoi adresele lor de email. */
function Recipients({ category }: { category: ReportCategory }) {
  const list = recipients(category);
  return (
    <section className="border-primary/20 bg-primary/5 flex flex-col gap-3 rounded-2xl border p-4 sm:p-5">
      <h2 className="text-primary flex items-center gap-2 text-sm font-semibold">
        <Landmark className="size-4" aria-hidden="true" />
        {t.report.reviewRecipients}
      </h2>
      <ul className="divide-primary/15 flex flex-col divide-y">
        {list.map((institution) => (
          <li key={institution.email} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
            <span className="font-semibold">{institution.name}</span>
            <span className="text-muted-foreground text-sm break-all">{institution.email}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
