"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { t } from "@/lib/messages";
import { MAX_PHOTOS, PhotoError, preparePhoto, type PreparedPhoto } from "@/lib/report/photo";

const ERRORS = {
  notImage: t.report.photoNotImage,
  tooLarge: t.report.photoTooLarge,
  unreadable: t.report.photoUnreadable,
} as const;

/**
 * Pozele sesizării: trei locuri, fiecare cu poza lui sau cu butonul de adăugat.
 * Un singur câmp de fișiere deschide pe telefon și camera, și galeria. Pozele se
 * pregătesc pe loc (micșorate, fără date ascunse); cât lucrează, locul lor
 * arată un indicator.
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
  const inputRef = useRef<HTMLInputElement>(null);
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

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void add(event.target.files);
          // Aceeași poză aleasă din nou trebuie să declanșeze din nou schimbarea.
          event.target.value = "";
        }}
      />

      <ul className="grid grid-cols-3 gap-3">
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

        {free > 0 && (
          <li className="aspect-square">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="border-border text-muted-foreground hover:border-primary hover:text-primary focus-visible:ring-ring/50 flex size-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-sm font-medium transition-colors outline-none focus-visible:ring-3"
            >
              <ImagePlus className="size-6" aria-hidden="true" />
              {photos.length === 0 ? t.report.photosAdd : t.report.photosAddMore}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
