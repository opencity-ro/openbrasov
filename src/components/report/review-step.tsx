"use client";

import {
  AlertCircle,
  ImagePlus,
  Landmark,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  Scale,
  Trash2,
} from "lucide-react";
import { useId, useState } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/messages";
import type { ReportPlace, ReportText } from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import type { ReportCategory } from "@/lib/reports/categories";
import { citationText, legalBasis, recipients } from "@/lib/reports/routing";
import { cn } from "@/lib/utils";

import { PhotoView } from "./photo-view";
import { PlaceLabel } from "./place-step";
import { usePhotoAdder } from "./use-photo-adder";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea: textul sesizării și cui pleacă, apoi locul pe o hartă mică (apăsată, te duce înapoi la
 * alegerea locului), adresa, apoi poza. Pe poză, un clic (pe telefon) sau
 * trecerea cu mouse-ul (pe calculator) arată ce poți face cu ea: s-o ștergi și
 * să alegi alta.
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
  // Poza deschisă cu un clic, pe telefon; pe calculator ajunge trecerea cu mouse-ul.
  const [open, setOpen] = useState(false);
  const photo = photos[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>
      {inputs}

      {/*
        Pe calculator, textul și cui pleacă stau în stânga, iar locul și poza,
        mai mici, într-o coloană în dreapta. Pe telefon, totul unul sub altul.
      */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <ReportTextField text={text} onText={onText} onRewrite={onRewrite} />
          <Routing category={category} />
        </div>

        <div className="grid content-start gap-6 sm:grid-cols-2 lg:grid-cols-1">
          <section className="flex min-h-0 flex-col gap-3">
            <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPlace}</h2>
            <div className="border-border bg-card flex flex-1 flex-col overflow-hidden rounded-2xl border">
              <button
                type="button"
                onClick={onEditPlace}
                aria-label={t.report.reviewChangePlace}
                className="group focus-visible:ring-ring/50 relative block aspect-[16/10] w-full outline-none focus-visible:ring-3 focus-visible:ring-inset"
              >
                <BrasovMap
                  className="pointer-events-none absolute inset-0"
                  start={{ ...place.point, zoom: PREVIEW_ZOOM }}
                  still
                />
                <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full">
                  <MapPin
                    className="fill-primary text-background size-10 drop-shadow-md"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </span>
                <span className="bg-background/90 text-foreground border-border absolute right-3 bottom-3 z-10 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur transition-transform group-hover:scale-105">
                  <Pencil className="size-3.5" aria-hidden="true" />
                  {t.report.reviewChangePlace}
                </span>
              </button>
              <div className="border-border flex items-start gap-2 border-t p-4">
                <MapPin className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <PlaceLabel place={place} inline />
              </div>
            </div>
          </section>

          <section className="flex min-h-0 flex-col gap-3">
            <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPhotos}</h2>
            <div className="group relative aspect-[4/3]">
              {photo ? (
                <>
                  <button
                    type="button"
                    onClick={() => setOpen(!open)}
                    aria-expanded={open}
                    aria-label={t.report.photosAlt}
                    className="focus-visible:ring-ring/50 absolute inset-0 rounded-2xl outline-none focus-visible:ring-3"
                  >
                    <PhotoView src={photo.url} alt="" />
                  </button>
                  <div
                    className={cn(
                      "absolute inset-0 flex items-center justify-center rounded-2xl bg-black/55 p-3 backdrop-blur-[2px] transition-opacity duration-150",
                      open
                        ? "opacity-100"
                        : "pointer-events-none opacity-0 pointer-fine:group-hover:pointer-events-auto pointer-fine:group-hover:opacity-100",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      // Pe poză, butonul are fundal plin, ca să se citească pe orice imagine.
                      className="text-destructive hover:text-destructive bg-background dark:bg-background hover:bg-muted dark:hover:bg-muted text-sm"
                      onClick={() => {
                        setOpen(false);
                        onRemove(photo);
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      {t.report.reviewRemovePhoto}
                    </Button>
                  </div>
                </>
              ) : preparing > 0 ? (
                <div
                  className="bg-muted absolute inset-0 grid place-items-center rounded-2xl"
                  role="status"
                >
                  <Loader2
                    className="text-muted-foreground size-6 animate-spin"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{t.report.photosPreparing}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openGallery}
                  className="border-border bg-muted/30 hover:border-primary/60 hover:bg-primary/5 focus-visible:ring-ring/50 absolute inset-0 flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed transition-colors outline-none focus-visible:ring-3"
                >
                  <span className="bg-primary/10 text-primary grid size-11 place-items-center rounded-full">
                    <ImagePlus className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold">{t.report.photoSlot}</span>
                </button>
              )}
            </div>
          </section>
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
function Routing({ category }: { category: ReportCategory }) {
  return (
    <section className="border-border bg-muted/40 flex flex-col gap-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full">
          <Landmark className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-sm font-semibold">{t.report.reviewRecipients}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {recipients(category).map((institution) => (
              <li key={institution.email} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{institution.name}</span>
                <span className="text-muted-foreground break-all">{institution.email}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-border border-t" />

      <div className="flex items-start gap-3">
        <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full">
          <Scale className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-sm font-semibold">{t.report.reviewBasis}</h2>
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {legalBasis(category).map((citation) => (
              <li key={citationText(citation)} className="flex flex-col">
                <span className="font-medium">{citationText(citation)}</span>
                <span className="text-muted-foreground">{citation.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
