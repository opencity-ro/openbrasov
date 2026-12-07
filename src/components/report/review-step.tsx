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

import { PhotoRow } from "./photo-row";
import { PlaceLabel } from "./place-step";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea, în două coloane pe ecran lat: în stânga harta și, sub ea, ce s-a
 * ales (categoria, adresa pinului, poza); în dreapta cui pleacă și textul
 * sesizării. Pe telefon, totul unul sub altul, în aceeași ordine.
 */
export function ReviewStep({
  photos,
  context,
  place,
  onAdd,
  onRemove,
  onContext,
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
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
  onContext: (photo: PreparedPhoto | null) => void;
  onEditPlace: () => void;
  category: ReportCategory;
  /** `null` cât se scrie. */
  text: ReportText | null;
  onText: (value: string) => void;
  onRewrite: () => void;
  /** Semnătura (numele și domiciliul), sub cui pleacă sesizarea. */
  signature: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>

      {/*
        Pe calculator, două coloane: în stânga harta, ce s-a ales și textul; în
        dreapta cui pleacă și semnătura, lângă butoanele de trimitere. Pe
        telefon, unul sub altul, în aceeași ordine.
      */}
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <div className="border-border relative h-48 overflow-hidden rounded-2xl border sm:h-60">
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

          <section
            aria-label={t.report.reviewSummary}
            className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-2xl border p-4 sm:p-5"
          >
            <div className="flex items-start gap-3">
              <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full">
                <MapPin className="size-4" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
                <PlaceLabel place={place} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={onEditPlace}
                >
                  <Pencil aria-hidden="true" />
                  {t.report.reviewChangePlace}
                </Button>
              </div>
            </div>

            <p className="flex items-center gap-3 font-semibold">
              <span
                className="grid size-8 shrink-0 place-items-center rounded-full"
                style={{ backgroundColor: `${categoryColor[category]}26` }}
              >
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: categoryColor[category] }}
                />
              </span>
              {categoryLabel(category)}
            </p>

            <div className="border-border grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-3">
              <PhotoRow
                stacked
                photo={photos[0] ?? null}
                title={t.report.reviewMainPhoto}
                onAdd={onAdd}
                onRemove={onRemove}
              />
              {context && (
                <PhotoRow
                  stacked
                  photo={context}
                  title={t.report.photosContextLabel}
                  onAdd={onContext}
                  onRemove={() => onContext(null)}
                />
              )}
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-muted-foreground text-sm font-medium" id={title}>
          {t.report.reviewText}
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={text === null}
          onClick={onRewrite}
        >
          <RefreshCw aria-hidden="true" />
          {t.report.reviewTextRetry}
        </Button>
      </div>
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
        <p
          role="alert"
          className="border-destructive/25 bg-destructive/5 flex min-h-48 items-center justify-center gap-2 rounded-xl border p-4 text-sm font-medium"
        >
          <AlertCircle className="text-destructive size-4 shrink-0" aria-hidden="true" />
          {t.report.reviewTextFailed}
        </p>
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
