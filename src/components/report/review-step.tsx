"use client";

import {
  AlertCircle,
  ImagePlus,
  Landmark,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useId } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/messages";
import type { ReportPlace, ReportText } from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import { categoryColor, categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { recipients } from "@/lib/reports/routing";

import { PhotoView } from "./photo-view";
import { PlaceLabel } from "./place-step";
import { usePhotoAdder } from "./use-photo-adder";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea, în două coloane pe ecran lat: în stânga harta și, sub ea, ce s-a
 * ales (categoria, adresa pinului, poza); în dreapta cui pleacă și textul
 * sesizării. Pe telefon, totul unul sub altul, în aceeași ordine.
 */
export function ReviewStep({
  photos,
  place,
  onAdd,
  onRemove,
  onEditPlace,
  category,
  text,
  onText,
  onRewrite,
}: {
  photos: PreparedPhoto[];
  place: ReportPlace;
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
  onEditPlace: () => void;
  category: ReportCategory;
  /** `null` cât se scrie. */
  text: ReportText | null;
  onText: (value: string) => void;
  onRewrite: () => void;
}) {
  const { inputs, preparing, openGallery } = usePhotoAdder({ count: photos.length, onAdd });
  const photo = photos[0];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>
      {inputs}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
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
            className="border-border bg-card flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
          >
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

            <div className="border-border flex items-center gap-3 border-t pt-4">
              <div className="relative aspect-[4/3] w-24 shrink-0">
                {photo ? (
                  <PhotoView src={photo.url} alt={t.report.photosAlt} className="rounded-xl" />
                ) : (
                  <span
                    className="bg-muted absolute inset-0 grid place-items-center rounded-xl"
                    role={preparing > 0 ? "status" : undefined}
                  >
                    {preparing > 0 ? (
                      <>
                        <Loader2
                          className="text-muted-foreground size-5 animate-spin"
                          aria-hidden="true"
                        />
                        <span className="sr-only">{t.report.photosPreparing}</span>
                      </>
                    ) : (
                      <ImagePlus className="text-muted-foreground size-5" aria-hidden="true" />
                    )}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <p className="text-sm font-medium">
                  {photo ? t.report.reviewPhotoAttached : t.report.reviewPhotoMissing}
                </p>
                {photo ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => onRemove(photo)}
                  >
                    <Trash2 aria-hidden="true" />
                    {t.report.reviewRemovePhoto}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={preparing > 0}
                    onClick={openGallery}
                  >
                    <ImagePlus aria-hidden="true" />
                    {t.report.photoSlot}
                  </Button>
                )}
              </div>
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Recipients category={category} />
          <ReportTextField text={text} onText={onText} onRewrite={onRewrite} />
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

/** Cui pleacă sesizarea și pe ce lege se sprijină: din tabelul nostru, nu de la AI. */
/** Cui pleacă sesizarea: instituțiile, apoi adresele lor de email. */
function Recipients({ category }: { category: ReportCategory }) {
  const list = recipients(category);
  return (
    <section className="border-primary/20 bg-primary/5 flex flex-col gap-3 rounded-2xl border p-4 sm:p-5">
      <h2 className="text-primary flex items-center gap-2 text-sm font-semibold">
        <Landmark className="size-4" aria-hidden="true" />
        {t.report.reviewRecipients}
      </h2>
      <ul className="flex flex-col gap-1">
        {list.map((institution) => (
          <li key={institution.email} className="font-semibold">
            {institution.name}
          </li>
        ))}
      </ul>
      <ul className="border-primary/15 text-muted-foreground flex flex-col gap-0.5 border-t pt-3 text-sm">
        {list.map((institution) => (
          <li key={institution.email} className="break-all">
            {institution.email}
          </li>
        ))}
      </ul>
    </section>
  );
}
