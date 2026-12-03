"use client";

import { ImagePlus, Loader2, MapPin, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import type { ReportPlace } from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import { cn } from "@/lib/utils";

import { PlaceLabel } from "./place-step";
import { usePhotoAdder } from "./use-photo-adder";

/** Cât de aproape arată harta locul ales: destul cât să se vadă strada și vecinii. */
const PREVIEW_ZOOM = 16.5;

/**
 * Verificarea, de sus în jos: locul pe o hartă mică (apăsată, te duce înapoi la
 * alegerea locului), adresa, apoi pozele. Pe o poză, un clic (pe telefon) sau
 * trecerea cu mouse-ul (pe calculator) arată ce poți face cu ea: s-o ștergi sau
 * să mai adaugi una, cât timp sunt mai puțin de două.
 */
export function ReviewStep({
  photos,
  place,
  onAdd,
  onRemove,
  onEditPlace,
}: {
  photos: PreparedPhoto[];
  place: ReportPlace;
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
  onEditPlace: () => void;
}) {
  const { inputs, preparing, free, openGallery } = usePhotoAdder({ count: photos.length, onAdd });
  // Poza deschisă cu un clic, pe telefon; pe calculator ajunge trecerea cu mouse-ul.
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>
      {inputs}

      <section className="flex flex-col gap-3">
        <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPlace}</h2>
        <div className="border-border bg-card overflow-hidden rounded-2xl border">
          <button
            type="button"
            onClick={onEditPlace}
            aria-label={t.report.reviewChangePlace}
            className="group focus-visible:ring-ring/50 relative block aspect-[2/1] w-full outline-none focus-visible:ring-3 focus-visible:ring-inset sm:aspect-[4/1]"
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

      <section className="flex flex-col gap-3">
        <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPhotos}</h2>
        {/*
          Pe ecran lat, pozele cresc cât încape până la butoane: înălțimea ecranului
          minus restul paginii, între 14 și 28 rem. Pe ecran mic e loc de scroll.
        */}
        <ul className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
          {photos.map((photo, index) => {
            const active = open === photo.id;
            return (
              <li
                key={photo.id}
                className="group relative aspect-square sm:size-[clamp(14rem,calc(100dvh-44rem),28rem)]"
              >
                <button
                  type="button"
                  onClick={() => setOpen(active ? null : photo.id)}
                  aria-expanded={active}
                  aria-label={t.report.photosAlt.replace("{n}", String(index + 1))}
                  className="focus-visible:ring-ring/50 block size-full rounded-2xl outline-none focus-visible:ring-3"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
                  <img
                    src={photo.url}
                    alt=""
                    className="border-border size-full rounded-2xl border object-cover"
                  />
                </button>
                <div
                  className={cn(
                    "absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-black/55 p-3 backdrop-blur-[2px] transition-opacity duration-150",
                    active
                      ? "opacity-100"
                      : "pointer-events-none opacity-0 pointer-fine:group-hover:pointer-events-auto pointer-fine:group-hover:opacity-100",
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="text-destructive hover:text-destructive bg-background dark:bg-background hover:bg-muted dark:hover:bg-muted w-full max-w-40 text-sm"
                    onClick={() => {
                      setOpen(null);
                      onRemove(photo);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    {t.report.reviewRemovePhoto}
                  </Button>
                  {free > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      // Pe o poză, butoanele au fundal plin, ca să se citească pe orice imagine.
                      className="bg-background dark:bg-background hover:bg-muted dark:hover:bg-muted w-full max-w-40 text-sm"
                      onClick={() => {
                        setOpen(null);
                        openGallery();
                      }}
                    >
                      <ImagePlus aria-hidden="true" />
                      {t.report.reviewAddPhoto}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}

          {Array.from({ length: preparing }, (_, index) => (
            <li
              key={`preparing-${index}`}
              className="bg-muted grid aspect-square place-items-center rounded-2xl sm:size-[clamp(14rem,calc(100dvh-44rem),28rem)]"
              role="status"
            >
              <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden="true" />
              <span className="sr-only">{t.report.photosPreparing}</span>
            </li>
          ))}

          {photos.length === 0 && preparing === 0 && (
            <li className="aspect-square sm:size-[clamp(14rem,calc(100dvh-44rem),28rem)]">
              <button
                type="button"
                onClick={openGallery}
                className="border-border bg-muted/30 hover:border-primary/60 hover:bg-primary/5 group/add flex size-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed transition-colors"
              >
                <span className="bg-primary/10 text-primary grid size-12 place-items-center rounded-full">
                  <ImagePlus className="size-6" aria-hidden="true" />
                </span>
                <span className="text-muted-foreground text-sm font-medium">
                  {t.report.photosGallery}
                </span>
              </button>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
