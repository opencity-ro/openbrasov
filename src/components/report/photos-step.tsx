"use client";

import { Camera, ImagePlus, Loader2, ShieldCheck, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { MAX_PHOTOS, type PreparedPhoto } from "@/lib/report/photo";

import { PhoneQr } from "./phone-qr";
import { PhotoRow } from "./photo-row";
import { PhotoView } from "./photo-view";
import { usePhotoAdder } from "./use-photo-adder";

/**
 * Poza sesizării: un singur loc, cu poza sau gol, iar dedesubt cele două
 * feluri de a o adăuga: camera, deschisă direct (doar pe telefon), și galeria.
 * Poza se pregătește pe loc (optimizată, fără date sensibile); cât lucrează,
 * locul ei arată un indicator.
 */
export function PhotosStep({
  photos,
  context,
  onAdd,
  onRemove,
  onReplace,
  onContext,
  category,
}: {
  photos: PreparedPhoto[];
  context: PreparedPhoto | null;
  onContext: (photo: PreparedPhoto | null) => void;
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
  onReplace: (photo: PreparedPhoto) => void;
  /** Categoria, propusă din poză; apare sub ea după ce poza e pusă. */
  category: React.ReactNode;
}) {
  const { inputs, preparing, free, openGallery, openCamera } = usePhotoAdder({
    count: photos.length,
    onAdd,
  });

  const photo = photos[0];
  // Același loc, gol sau cu poza: pe telefon lat cât ecranul, pe calculator cât
  // rămâne din card, dar niciodată mai mic decât o poză bine vizibilă; poza de
  // context de dedesubt nu ia din el, pasul se derulează în card.
  const slot = "relative aspect-[4/3] sm:aspect-auto sm:min-h-[22rem] sm:flex-1";

  return (
    // Pe calculator, codul QR stă în dreapta pozei, ca un al doilea drum până la ea.
    <div className="flex flex-1 flex-col gap-6 pointer-fine:lg:grid pointer-fine:lg:grid-cols-[minmax(0,1fr)_15rem] pointer-fine:lg:gap-8">
      <div className="flex flex-1 flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-heading text-3xl font-bold">{t.report.photosTitle}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.photosHint}</p>
        </div>

        {inputs}

        <div className={slot}>
          {photo ? (
            <>
              <PhotoView src={photo.url} alt={t.report.photosAlt} />
              <button
                type="button"
                onClick={() => onRemove(photo)}
                aria-label={t.report.photosRemove}
                className="focus-visible:ring-ring/50 absolute -top-2 -right-2 z-10 grid size-9 place-items-center rounded-full outline-none focus-visible:ring-3"
              >
                <span className="bg-foreground text-background grid size-7 place-items-center rounded-full shadow-md">
                  <X className="size-4" strokeWidth={2.5} aria-hidden="true" />
                </span>
              </button>
            </>
          ) : preparing > 0 ? (
            <div
              className="bg-muted absolute inset-0 grid place-items-center rounded-2xl"
              role="status"
            >
              <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden="true" />
              <span className="sr-only">{t.report.photosPreparing}</span>
            </div>
          ) : (
            // Locul gol deschide galeria. Pe calculator e singurul drum (în afară de
            // cod), deci se poate atinge și din tastatură.
            <button
              type="button"
              onClick={openGallery}
              className="border-border bg-muted/30 hover:border-primary/60 hover:bg-primary/5 focus-visible:ring-ring/50 group absolute inset-0 flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed transition-colors outline-none focus-visible:ring-3"
            >
              <span className="bg-primary/10 text-primary grid size-11 place-items-center rounded-full transition-transform group-hover:scale-105">
                <ImagePlus className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold">{t.report.photoSlot}</span>
            </button>
          )}
        </div>

        {/* Pe telefon, camera și galeria la deget; pe calculator ajunge caseta de sus. */}
        {free > 0 && (
          <div className="flex gap-2 pointer-fine:hidden">
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="flex-1 text-sm sm:flex-none"
              onClick={openCamera}
            >
              <Camera aria-hidden="true" />
              {t.report.photosCamera}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="flex-1 text-sm sm:flex-none"
              onClick={openGallery}
            >
              <ImagePlus aria-hidden="true" />
              {t.report.photosGallery}
            </Button>
          </div>
        )}

        {photo && category}

        {/* A doua poză arată locul de mai departe; categoria se alege doar din prima. */}
        <div className="border-border rounded-2xl border p-3">
          <PhotoRow
            photo={context}
            title={t.report.photosContextTitle}
            hint={t.report.photosContextHint}
            onAdd={onContext}
            onRemove={() => onContext(null)}
          />
        </div>

        <p className="bg-muted/50 text-muted-foreground flex gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-relaxed">
          <ShieldCheck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-foreground font-semibold">
              {t.report.photosPrivacyTitle}.
            </strong>{" "}
            {t.report.photosPrivacyBody}
          </span>
        </p>
      </div>

      <div className="hidden pointer-fine:block pointer-fine:lg:self-center">
        {/* Poza de pe telefon o înlocuiește pe cea de acum, deci codul primește mereu. */}
        <PhoneQr free={MAX_PHOTOS} onAdd={onReplace} />
      </div>
    </div>
  );
}
