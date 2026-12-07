"use client";

import { AlertCircle, Landmark, MapPin, Pencil, RefreshCw } from "lucide-react";
import { useId } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/messages";
import { TEXT_MAX } from "@/lib/report/details";
import type { ReportPlace, ReportText } from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import { categoryColor, categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { recipients } from "@/lib/reports/routing";
import { cn } from "@/lib/utils";

import { PhotoView } from "./photo-view";
import { PlaceLabel } from "./place-step";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea. Pe ecran lat, două coloane: în stânga ce trimiți (harta și
 * pozele una lângă alta, apoi categoria și locul, fiecare cu „Schimbă") și
 * textul; în dreapta cui pleacă și datele tale. Pe telefon, unul sub altul.
 */
export function ReviewStep({
  photos,
  context,
  place,
  onEditPhotos,
  onEditPlace,
  category,
  text,
  onText,
  onRewrite,
  signature,
}: {
  photos: PreparedPhoto[];
  context: PreparedPhoto | null;
  place: ReportPlace;
  /** Pozele și categoria se schimbă la pasul 1, unde se și aleg. */
  onEditPhotos: () => void;
  onEditPlace: () => void;
  category: ReportCategory;
  /** `null` cât se scrie. */
  text: ReportText | null;
  onText: (value: string) => void;
  onRewrite: () => void;
  /** Numele și domiciliul, sub cui pleacă sesizarea. */
  signature: React.ReactNode;
}) {
  const shown = [
    photos[0] && { photo: photos[0], label: t.report.reviewMainPhoto },
    context && { photo: context, label: t.report.photosContextLabel },
  ].filter(Boolean) as { photo: PreparedPhoto; label: string }[];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-label={t.report.reviewSummary}
            className="border-border bg-card overflow-hidden rounded-2xl border"
          >
            <div
              className={cn(
                "grid h-40 gap-px sm:h-52",
                shown.length > 1 ? "grid-cols-[2fr_1fr_1fr]" : "grid-cols-[3fr_2fr]",
              )}
            >
              <div className="relative">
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
              {shown.map(({ photo, label }) => (
                <div key={photo.id} className="relative">
                  <PhotoView src={photo.url} alt={label} className="rounded-none border-0" />
                  <span className="bg-background/90 absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm backdrop-blur">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <div className="divide-border flex flex-col divide-y px-4 sm:px-5">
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
                label={t.report.reviewCategory}
                action={t.report.reviewChange}
                actionLabel={t.report.reviewChangePhotos}
                onAction={onEditPhotos}
              >
                <p className="font-semibold">{categoryLabel(category)}</p>
              </Row>
              <Row
                icon={
                  <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-xl">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                }
                label={t.report.reviewPlace}
                action={t.report.reviewChange}
                actionLabel={t.report.reviewChangePlace}
                onAction={onEditPlace}
              >
                <PlaceLabel place={place} />
              </Row>
            </div>
          </section>

          <ReportTextField text={text} onText={onText} onRewrite={onRewrite} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Recipients category={category} />
          {signature}
        </div>
      </div>
    </div>
  );
}

/** Un rând din rezumat: semnul, ce s-a ales și butonul care duce înapoi la pasul lui. */
function Row({
  icon,
  label,
  action,
  actionLabel,
  onAction,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  action: string;
  actionLabel: string;
  onAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3.5">
      {icon}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-muted-foreground text-xs font-medium">{label}</span>
        {children}
      </div>
      <Button type="button" variant="outline" size="sm" aria-label={actionLabel} onClick={onAction}>
        <Pencil aria-hidden="true" />
        {action}
      </Button>
    </div>
  );
}

/** Textul sesizării: schelet cât se scrie, apoi un câmp în care omul îl poate modifica. */
function ReportTextField({
  text,
  onText,
  onRewrite,
}: {
  text: ReportText | null;
  onText: (value: string) => void;
  onRewrite: () => void;
}) {
  const title = useId();
  const hint = useId();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold" id={title}>
        {t.report.reviewText}
      </h2>
      {text === null ? (
        <div
          role="status"
          className="border-border flex min-h-48 flex-col gap-3 rounded-xl border p-4"
        >
          <p className="text-primary flex items-center gap-2 text-sm font-medium">
            <span className="relative flex size-2">
              <span className="bg-primary absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden" />
              <span className="bg-primary relative inline-flex size-2 rounded-full" />
            </span>
            {t.report.reviewWriting}
          </p>
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : text.failed ? (
        <div
          role="alert"
          className="border-destructive/25 bg-destructive/5 flex min-h-48 flex-col items-center justify-center gap-3 rounded-xl border p-4 text-sm font-medium"
        >
          <p className="flex items-center gap-2">
            <AlertCircle className="text-destructive size-4 shrink-0" aria-hidden="true" />
            {t.report.reviewTextFailed}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onRewrite}>
            <RefreshCw aria-hidden="true" />
            {t.report.reviewTextRetry}
          </Button>
        </div>
      ) : (
        <>
          <Textarea
            name="text"
            autoComplete="off"
            value={text.value}
            maxLength={TEXT_MAX}
            aria-labelledby={title}
            aria-describedby={hint}
            className="min-h-48 sm:text-base"
            onChange={(event) => onText(event.target.value)}
          />
          <p id={hint} className="text-muted-foreground text-sm">
            {t.report.reviewTextHint}
          </p>
        </>
      )}
    </section>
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
