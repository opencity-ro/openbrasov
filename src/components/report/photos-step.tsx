"use client";

import { Camera, ImagePlus, Loader2, ShieldCheck, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { MAX_PHOTOS, PhotoError, preparePhoto, type PreparedPhoto } from "@/lib/report/photo";

const ERRORS = {
  notImage: t.report.photoNotImage,
  tooLarge: t.report.photoTooLarge,
  unreadable: t.report.photoUnreadable,
} as const;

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
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(0);

  const free = MAX_PHOTOS - photos.length - preparing;

  const add = async (files: FileList | null) => {
    const chosen = Array.from(files ?? []);
    if (chosen.length === 0) return;
    if (chosen.length > free) toast.info(t.report.photosLimit);
    const accepted = chosen.slice(0, Math.max(0, free));

    setPreparing((count) => count + accepted.length);
    for (const file of accepted) {
      try {
        onAdd(await preparePhoto(file));
      } catch (error) {
        toast.error(error instanceof PhotoError ? ERRORS[error.problem] : t.report.photoUnreadable);
      } finally {
        setPreparing((count) => count - 1);
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{t.report.photosTitle}</h1>
        <p className="text-muted-foreground leading-relaxed">{t.report.photosHint}</p>
      </div>

      {/* Două câmpuri ascunse: unul deschide galeria, celălalt direct camera din spate. */}
      {[
        { ref: galleryRef, capture: undefined, multiple: true },
        { ref: cameraRef, capture: "environment" as const, multiple: false },
      ].map(({ ref, capture, multiple }) => (
        <input
          key={capture ?? "gallery"}
          ref={ref}
          type="file"
          accept="image/*"
          capture={capture}
          multiple={multiple}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            void add(event.target.files);
            // Aceeași poză aleasă din nou trebuie să declanșeze din nou schimbarea.
            event.target.value = "";
          }}
        />
      ))}

      <ul className="grid grid-cols-2 gap-3">
        {photos.map((photo, index) => (
          <li key={photo.id} className="relative aspect-square">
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
            className="bg-muted grid aspect-square place-items-center rounded-2xl"
            role="status"
          >
            <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">{t.report.photosPreparing}</span>
          </li>
        ))}

        {Array.from({ length: Math.max(0, free) }, (_, index) => (
          <li key={`empty-${index}`} className="aspect-square">
            {/* Locul gol deschide galeria: e cea mai mare țintă de pe ecran. */}
            <button
              type="button"
              tabIndex={-1}
              onClick={() => galleryRef.current?.click()}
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
            className="hidden flex-1 text-sm pointer-coarse:inline-flex"
            onClick={() => cameraRef.current?.click()}
          >
            <Camera aria-hidden="true" />
            {t.report.photosCamera}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="flex-1 text-sm"
            onClick={() => galleryRef.current?.click()}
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
  );
}
