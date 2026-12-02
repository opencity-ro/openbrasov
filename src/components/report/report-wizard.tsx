"use client";

import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inServiceArea } from "@/lib/geo/area";
import { t } from "@/lib/messages";
import { saveConsent, useConsent } from "@/lib/report/consent";
import {
  loadDraft,
  REPORT_STEPS as STEPS,
  saveDraft,
  type ReportPlace,
  type ReportStep as Step,
} from "@/lib/report/draft";
import type { PreparedPhoto } from "@/lib/report/photo";
import { cn } from "@/lib/utils";

import { ConsentStep } from "./consent-step";
import { PhotosStep } from "./photos-step";
import { PlaceLabel, PlaceStep } from "./place-step";

/** Unde ești în sesizare: numărul pasului și câte o bară pentru fiecare. */
function Progress({ step }: { step: Step }) {
  const index = STEPS.indexOf(step);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm font-medium">
        {t.report.stepOf.replace("{n}", String(index + 1)).replace("{total}", String(STEPS.length))}
        {" · "}
        <span className="text-foreground">{t.report.steps[step]}</span>
      </p>
      <ol className="grid grid-cols-3 gap-1.5" aria-hidden="true">
        {STEPS.map((item, position) => (
          <li
            key={item}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              position <= index ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </ol>
    </div>
  );
}

/** Bara de jos cu butoanele: pe telefon rămâne la îndemână, lipită de marginea ecranului. */
function Actions({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background/95 border-border sticky bottom-0 -mx-4 mt-auto flex gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}

/**
 * Sesizarea nouă, pas cu pas: acordul (o singură dată), pozele, locul, apoi
 * verificarea. Totul stă deocamdată în pagină: nimic nu pleacă de pe telefon.
 * Sesizarea în lucru se ține minte în filă, deci un refresh te lasă pe același pas.
 */
export function ReportWizard() {
  const consent = useConsent();
  const [step, setStep] = useState<Step>("photos");
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [place, setPlace] = useState<ReportPlace | null>(null);
  const [restored, setRestored] = useState(false);

  // La deschidere: sesizarea lăsată în filă, dacă există.
  useEffect(() => {
    let current = true;
    void loadDraft().then((draft) => {
      if (!current) return;
      if (draft) {
        setStep(draft.step);
        setPhotos(draft.photos);
        setPlace(draft.place);
      }
      setRestored(true);
    });
    return () => {
      current = false;
    };
  }, []);

  // După fiecare schimbare, sesizarea se ține minte din nou.
  useEffect(() => {
    if (restored) void saveDraft({ step, photos, place });
  }, [restored, step, photos, place]);

  // Pozele locale se eliberează când pleci din pagină.
  const current = useRef(photos);
  useEffect(() => {
    current.current = photos;
  }, [photos]);
  useEffect(() => () => current.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const addPhoto = useCallback((photo: PreparedPhoto) => {
    setPhotos((list) => [...list, photo]);
  }, []);
  const removePhoto = useCallback((photo: PreparedPhoto) => {
    URL.revokeObjectURL(photo.url);
    setPhotos((list) => list.filter((item) => item.id !== photo.id));
  }, []);

  // Primul loc salvat într-o poză, dacă e în zona noastră: propunerea pentru hartă.
  const photoPlace =
    photos.map((photo) => photo.location).find((point) => point && inServiceArea(point)) ?? null;

  if (consent === null || !restored) {
    return (
      <div className="flex flex-col gap-4" aria-hidden="true">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!consent) return <ConsentStep onAccept={saveConsent} />;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <Progress step={step} />

      {step === "photos" && (
        <>
          <PhotosStep photos={photos} onAdd={addPhoto} onRemove={removePhoto} />
          <Actions>
            <Button
              size="xl"
              className="flex-1 text-sm sm:flex-none"
              disabled={photos.length === 0}
              onClick={() => setStep("place")}
            >
              {t.report.next}
              <ArrowRight aria-hidden="true" />
            </Button>
          </Actions>
        </>
      )}

      {step === "place" && (
        <PlaceStep
          place={place}
          photoPlace={photoPlace}
          onBack={() => setStep("photos")}
          onConfirm={(chosen) => {
            setPlace(chosen);
            setStep("review");
          }}
        />
      )}

      {step === "review" && place && (
        <>
          <div className="flex flex-col gap-6">
            <h1 className="font-heading text-3xl font-bold">{t.report.reviewTitle}</h1>

            <section className="flex flex-col gap-3">
              <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPhotos}</h2>
              <ul className="grid grid-cols-2 gap-3">
                {photos.map((photo, index) => (
                  <li key={photo.id} className="aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
                    <img
                      src={photo.url}
                      alt={t.report.photosAlt.replace("{n}", String(index + 1))}
                      className="border-border size-full rounded-2xl border object-cover"
                    />
                  </li>
                ))}
              </ul>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-muted-foreground text-sm font-medium">{t.report.reviewPlace}</h2>
              <div className="border-border bg-card flex items-start gap-2 rounded-2xl border p-4">
                <MapPin className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <PlaceLabel place={place} />
              </div>
            </section>
          </div>

          <Actions>
            <Button
              variant="outline"
              size="xl"
              className="text-sm"
              onClick={() => setStep("place")}
            >
              <ArrowLeft aria-hidden="true" />
              {t.report.back}
            </Button>
          </Actions>
        </>
      )}
    </div>
  );
}
