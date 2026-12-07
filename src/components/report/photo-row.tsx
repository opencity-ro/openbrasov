"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import type { PreparedPhoto } from "@/lib/report/photo";

import { PhotoView } from "./photo-view";
import { usePhotoAdder } from "./use-photo-adder";

/**
 * O poză pe un rând: miniatura în stânga, iar în dreapta ce e și butonul care
 * o șterge sau, dacă lipsește, o alege din galerie.
 */
export function PhotoRow({
  photo,
  title,
  hint,
  onAdd,
  onRemove,
}: {
  photo: PreparedPhoto | null;
  title: string;
  hint?: string;
  onAdd: (photo: PreparedPhoto) => void;
  onRemove: (photo: PreparedPhoto) => void;
}) {
  const { inputs, preparing, openGallery } = usePhotoAdder({ count: photo ? 1 : 0, onAdd });

  return (
    <div className="flex items-center gap-3">
      {inputs}
      <div className="relative aspect-[4/3] w-24 shrink-0">
        {photo ? (
          <PhotoView src={photo.url} alt={title} className="rounded-xl" />
        ) : (
          <span
            className="bg-muted absolute inset-0 grid place-items-center rounded-xl"
            role={preparing > 0 ? "status" : undefined}
          >
            {preparing > 0 ? (
              <>
                <Loader2 className="text-muted-foreground size-5 animate-spin" aria-hidden="true" />
                <span className="sr-only">{t.report.photosPreparing}</span>
              </>
            ) : (
              <ImagePlus className="text-muted-foreground size-5" aria-hidden="true" />
            )}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium">{title}</p>
          {hint && <p className="text-muted-foreground text-sm leading-snug">{hint}</p>}
        </div>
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
  );
}
