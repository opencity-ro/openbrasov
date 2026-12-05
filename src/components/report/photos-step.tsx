"use client";

import { Camera, ImagePlus, Loader2, ShieldCheck, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import type { PreparedPhoto } from "@/lib/report/photo";

import { PhoneQr } from "./phone-qr";
import { usePhotoAdder } from "./use-photo-adder";

/**
 * Pozele sesizării: două locuri, cu poza lor sau goale, iar dedesubt cele două
 * feluri de a adăuga: camera, deschisă direct (doar pe telefon), și galeria.
 * Pozele se pregătesc pe loc (optimizate, fără date sensibile); cât lucrează,
 * locul lor arată un indicator.
 */
export function PhotosStep({
  photos,
  onAdd,
  onRemove,
}: {
  photos: PreparedPhoto[];
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
}) {
  const { inputs, preparing, free, openGallery, openCamera } = usePhotoAdder({
    count: photos.length,
    onAdd,
  });

  return (
    // Pe calculator, codul QR stă în dreapta pozelor, ca un al doilea drum până la ele.
    <div className="flex flex-col gap-6 pointer-fine:lg:grid pointer-fine:lg:grid-cols-[minmax(0,1fr)_16rem] pointer-fine:lg:items-center pointer-fine:lg:gap-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold">{t.report.photosTitle}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.photosHint}</p>
        </div>

        {inputs}

        <ul className="grid grid-cols-2 gap-3">
          {photos.map((photo, index) => (
            <li key={photo.id} className="relative aspect-square sm:aspect-[4/3]">
              {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
              <img
                src={photo.url}
                alt={t.report.photosAlt.replace("{n}", String(index + 1))}
                className="border-border size-full rounded-2xl border object-cover"
              />
              <button
                type="button"
                onClick={() => onRemove(photo)}
                aria-label={t.report.photosRemove.replace("{n}", String(index + 1))}
                className="focus-visible:ring-ring/50 absolute -top-2 -right-2 grid size-9 place-items-center rounded-full outline-none focus-visible:ring-3"
              >
                <span className="bg-foreground text-background grid size-7 place-items-center rounded-full shadow-md">
                  <X className="size-4" strokeWidth={2.5} aria-hidden="true" />
                </span>
              </button>
            </li>
          ))}

          {Array.from({ length: preparing }, (_, index) => (
            <li
              key={`preparing-${index}`}
              className="bg-muted grid aspect-square place-items-center rounded-2xl sm:aspect-[4/3]"
              role="status"
            >
              <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden="true" />
              <span className="sr-only">{t.report.photosPreparing}</span>
            </li>
          ))}

          {Array.from({ length: Math.max(0, free) }, (_, index) => (
            <li key={`empty-${index}`} className="aspect-square sm:aspect-[4/3]">
              {/* Locul gol deschide galeria: e cea mai mare țintă de pe ecran. */}
              <button
                type="button"
                tabIndex={-1}
                onClick={openGallery}
                className="border-border bg-muted/30 hover:border-primary/60 hover:bg-primary/5 group flex size-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed transition-colors"
              >
                <span className="bg-primary/10 text-primary grid size-12 place-items-center rounded-full transition-transform group-hover:scale-105">
                  <ImagePlus className="size-6" aria-hidden="true" />
                </span>
                <span className="text-muted-foreground text-sm font-medium">
                  {t.report.photoSlot.replace("{n}", String(photos.length + preparing + index + 1))}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {free > 0 && (
          <div className="flex gap-2">
            {/* Camera directă are rost doar pe telefon; pe calculator rămâne galeria. */}
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="hidden flex-1 text-sm sm:flex-none pointer-coarse:inline-flex"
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

        <div className="bg-muted/50 flex gap-3 rounded-2xl p-4">
          <ShieldCheck className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">{t.report.photosPrivacyTitle}</p>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {t.report.photosPrivacyBody}
            </p>
          </div>
        </div>
      </div>

      <PhoneQr free={free} onAdd={onAdd} />
    </div>
  );
}
