"use client";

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
 * Adăugarea pozelor, aceeași pe pasul cu pozele și pe verificare: două câmpuri
 * ascunse (galeria și camera din spate), pregătirea fiecărei poze și limita
 * `MAX_PHOTOS`. `inputs` se pune o dată în pagină; butoanele cheamă `openGallery` sau
 * `openCamera`.
 */
export function usePhotoAdder({
  count,
  onAdd,
}: {
  count: number;
  onAdd: (photo: PreparedPhoto) => void;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(0);
  const free = MAX_PHOTOS - count - preparing;

  const add = async (files: FileList | null) => {
    const chosen = Array.from(files ?? []);
    if (chosen.length === 0) return;
    if (chosen.length > free) toast.info(t.report.photosLimit);
    const accepted = chosen.slice(0, Math.max(0, free));

    setPreparing((value) => value + accepted.length);
    for (const file of accepted) {
      try {
        onAdd(await preparePhoto(file));
      } catch (error) {
        toast.error(error instanceof PhotoError ? ERRORS[error.problem] : t.report.photoUnreadable);
      } finally {
        setPreparing((value) => value - 1);
      }
    }
  };

  const inputs = (
    <>
      {[
        { ref: galleryRef, capture: undefined, multiple: MAX_PHOTOS > 1 },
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
    </>
  );

  return {
    inputs,
    preparing,
    free,
    openGallery: () => galleryRef.current?.click(),
    openCamera: () => cameraRef.current?.click(),
  };
}
