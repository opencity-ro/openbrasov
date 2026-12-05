"use client";

import { Camera, ImagePlus, Loader2, ShieldCheck, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import type { PreparedPhoto } from "@/lib/report/photo";
import { cn } from "@/lib/utils";

import { PhoneQr } from "./phone-qr";
import { usePhotoAdder } from "./use-photo-adder";

/**
 * Poza sesizării: un singur loc, cu poza sau gol, iar dedesubt cele două
 * feluri de a o adăuga: camera, deschisă direct (doar pe telefon), și galeria.
 * Poza se pregătește pe loc (optimizată, fără date sensibile); cât lucrează,
 * locul ei arată un indicator.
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

  // Același loc, gol sau cu poza: pe telefon lat cât ecranul, pe calculator o
  // casetă joasă, ca tot pasul să încapă pe ecranul unui laptop fără derulare.
  const slot = "aspect-[4/3] sm:aspect-auto sm:h-44";

  return (
    // Pe calculator, codul QR stă în dreapta pozei, ca un al doilea drum până la ea.
    <div className="flex flex-col gap-6 pointer-fine:lg:grid pointer-fine:lg:grid-cols-[minmax(0,1fr)_15rem] pointer-fine:lg:items-center pointer-fine:lg:gap-8">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-heading text-3xl font-bold">{t.report.photosTitle}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.photosHint}</p>
        </div>

        {inputs}

        <ul className="grid gap-3">
          {photos.map((photo) => (
            <li key={photo.id} className={cn("relative", slot)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
              <img
                src={photo.url}
                alt={t.report.photosAlt}
                className="border-border size-full rounded-2xl border object-cover"
              />
              <button
                type="button"
                onClick={() => onRemove(photo)}
                aria-label={t.report.photosRemove}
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
              className={cn("bg-muted grid place-items-center rounded-2xl", slot)}
              role="status"
            >
              <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden="true" />
              <span className="sr-only">{t.report.photosPreparing}</span>
            </li>
          ))}

          {Array.from({ length: Math.max(0, free) }, (_, index) => (
            <li key={`empty-${index}`} className={slot}>
              {/*
                Locul gol deschide galeria. Pe calculator e singurul drum (în afară
                de cod), deci se poate atinge și din tastatură.
              */}
              <button
                type="button"
                onClick={openGallery}
                className="border-border bg-muted/30 hover:border-primary/60 hover:bg-primary/5 focus-visible:ring-ring/50 group flex size-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed transition-colors outline-none focus-visible:ring-3"
              >
                <span className="bg-primary/10 text-primary grid size-11 place-items-center rounded-full transition-transform group-hover:scale-105">
                  <ImagePlus className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold">{t.report.photoSlot}</span>
              </button>
            </li>
          ))}
        </ul>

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

      <PhoneQr free={free} onAdd={onAdd} />
    </div>
  );
}
