"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inServiceArea } from "@/lib/geo/area";
import { t } from "@/lib/messages";
import { saveConsent, useConsent } from "@/lib/report/consent";
import { detailsProblem, SURE_CONFIDENCE, TEXT_MAX, TEXT_MIN } from "@/lib/report/details";
import {
  clearDraft,
  EMPTY_DETAILS,
  loadDraft,
  REPORT_STEPS as STEPS,
  saveDraft,
  type ReportDetails,
  type ReportPlace,
  type ReportStep as Step,
  type ReportText,
  type SentReport,
} from "@/lib/report/draft";
import type { Petitioner } from "@/lib/report/email";
import { forgetPetitionerInTab, loadPetitioner, savePetitioner } from "@/lib/report/petitioner";
import { MAX_PHOTOS, type PreparedPhoto } from "@/lib/report/photo";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";

import { Actions } from "./actions";
import { ConsentStep } from "./consent-step";
import { DetailsStep, guessIsSure } from "./details-step";
import { PhotosStep } from "./photos-step";
import { PlaceStep } from "./place-step";
import { ReviewStep } from "./review-step";
import { emailFor, SendBar, SendScreen, SentDone, Signature, type SendChoice } from "./send-step";

/** Omul vede 4 pași: trimiterea e ultima parte a pasului 4, nu un pas nou. */
const SHOWN_STEPS = 4;

/**
 * Unde ești în sesizare: pasul și cât e gata. Fiecare pas are un sfert din bară,
 * plin abia când pasul chiar e gata (poza pusă, detaliile complete, locul ales,
 * emailul deschis), deci bara nu sare niciodată înaintea omului. Culoarea trece
 * din portocaliu (gol) în verde (totul gata). Stă lipită sus cât derulezi.
 */
function Progress({ step, done }: { step: Step; done: number }) {
  const index = Math.min(STEPS.indexOf(step), SHOWN_STEPS - 1);
  const percent = Math.round(((index + Math.min(1, Math.max(0, done))) / SHOWN_STEPS) * 100);
  const color = `color-mix(in oklab, var(--primary) ${percent}%, var(--brand-orange))`;
  return (
    // Pe telefon se derulează pagina, deci bara stă lipită sub antet; pe ecran lat
    // se derulează doar cardul, iar bara rămâne oricum deasupra lui.
    <div className="bg-background/95 sticky top-[calc(4rem+1px)] z-10 -mx-4 -mt-6 flex flex-col gap-2 px-4 pt-4 pb-3 backdrop-blur sm:static sm:m-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      <div className="flex items-baseline justify-between gap-3 text-sm font-medium">
        <p className="text-muted-foreground">
          {t.report.stepOf
            .replace("{n}", String(index + 1))
            .replace("{total}", String(SHOWN_STEPS))}
          {" · "}
          <span className="text-foreground">{t.report.steps[step]}</span>
        </p>
        <p className="font-semibold tabular-nums transition-colors duration-500" style={{ color }}>
          {t.report.progress.replace("{percent}", String(percent))}
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t.report.progress.replace("{percent}", String(percent))}
        className="bg-muted h-2 overflow-hidden rounded-full"
      >
        <div
          className="h-full origin-left rounded-full transition-[transform,background-color] duration-500 ease-out motion-reduce:transition-none"
          // Un rest mic rămâne vizibil și la 0%, ca bara să arate de unde pleacă.
          style={{ transform: `scaleX(${Math.max(0.04, percent / 100)})`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

/**
 * Sesizarea nouă, pas cu pas: acordul (o singură dată), pozele, detaliile,
 * locul, apoi verificarea cu semnătura și aplicațiile de mail. La noi ajunge
 * abia când omul alege aplicația; emailul pleacă din contul lui. Sesizarea în
 * lucru se ține minte în filă, deci un refresh te lasă pe același pas.
 */
export function ReportWizard() {
  const consent = useConsent();
  const [step, setStep] = useState<Step>("photos");
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [context, setContext] = useState<PreparedPhoto | null>(null);
  const [place, setPlace] = useState<ReportPlace | null>(null);
  const [details, setDetails] = useState<ReportDetails>(EMPTY_DETAILS);
  const [text, setText] = useState<ReportText | null>(null);
  const [sent, setSent] = useState<SentReport | null>(null);
  // Cum a ales omul să trimită; după un refresh, ecranul arată toate căile.
  const [via, setVia] = useState<SendChoice | null>(null);
  // Semnătura stă doar în browser (petitioner.ts).
  const [petitioner, setPetitioner] = useState<Petitioner>({ name: "", home: "" });
  const [remember, setRemember] = useState(false);
  const [signTried, setSignTried] = useState(false);
  const [restored, setRestored] = useState(false);
  // La fiecare pas nou, derularea din card pornește de sus.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [step]);
  // Ce lipsește la detalii; se arată abia după ce omul a încercat să meargă mai departe.
  const [tried, setTried] = useState(false);

  // La deschidere: sesizarea lăsată în filă, dacă există.
  useEffect(() => {
    let current = true;
    void loadDraft().then((draft) => {
      if (!current) return;
      const saved = loadPetitioner();
      if (saved.petitioner) setPetitioner(saved.petitioner);
      setRemember(saved.remembered);
      if (draft) {
        setStep(draft.step);
        setPhotos(draft.photos);
        setContext(draft.context);
        setPlace(draft.place);
        setDetails(draft.details);
        setText(draft.text);
        setSent(draft.sent);
      }
      setRestored(true);
    });
    return () => {
      current = false;
    };
  }, []);

  // După fiecare schimbare, sesizarea se ține minte din nou.
  useEffect(() => {
    if (restored) void saveDraft({ step, photos, context, place, details, text, sent });
  }, [restored, step, photos, context, place, details, text, sent]);

  // Categoria se ghicește din prima poză, cât omul e încă la poze. O singură
  // dată pe poză; propunerea nu schimbă o categorie aleasă de om.
  const first = photos[0] ?? null;
  const guessing = restored && first !== null && details.guess?.photoId !== first.id;
  useEffect(() => {
    if (!guessing || !first) return;
    let live = true;
    const form = new FormData();
    form.append("photo", first.blob);
    void fetch("/api/sesizare/categorie", { method: "POST", body: form })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((answer: { category?: unknown; confidence?: unknown } | null) => {
        if (!live) return;
        const category = REPORT_CATEGORIES.find((key) => key === answer?.category) ?? null;
        const confidence = Number(answer?.confidence) || 0;
        setDetails((current) => {
          // Doar o propunere sigură completează categoria; altfel o alege omul.
          const proposed = confidence >= SURE_CONFIDENCE ? category : null;
          const next = current.picked ? current.category : (proposed ?? current.category);
          return {
            ...current,
            guess: { photoId: first.id, category, confidence },
            category: next,
            checks: next === current.category ? current.checks : [],
          };
        });
      });
    return () => {
      live = false;
    };
  }, [guessing, first]);

  // Textul sesizării se scrie când ajungi la verificare și din nou doar dacă
  // s-a schimbat ceva din ce intră în el (categoria, bifele, descrierea, locul).
  const source =
    details.category && place
      ? JSON.stringify([details.category, details.checks, details.description.trim(), place])
      : null;
  const writing = step === "review" && source !== null && text?.source !== source;
  useEffect(() => {
    if (!writing || !source || !details.category || !place) return;
    let live = true;
    const form = new FormData();
    form.append("category", details.category);
    for (const check of details.checks) form.append("detail", check);
    form.append("description", details.description.trim());
    form.append("latitude", String(place.point.latitude));
    form.append("longitude", String(place.point.longitude));
    if (place.spot) form.append("spot", place.spot);
    void fetch("/api/sesizare/text", { method: "POST", body: form })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((answer: { text?: unknown } | null) => {
        if (!live) return;
        const value = typeof answer?.text === "string" ? answer.text : "";
        setText({ value, source, failed: !value });
      });
    return () => {
      live = false;
    };
    // `source` cuprinde tot ce intră în cerere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writing, source]);

  const problem = !details.category
    ? ("category" as const)
    : detailsProblem({
        category: details.category,
        details: details.checks,
        description: details.description,
        sure: guessIsSure(details),
      });

  const textReady =
    text !== null &&
    !writing &&
    !text.failed &&
    text.value.trim().length >= TEXT_MIN &&
    text.value.trim().length <= TEXT_MAX;

  // Pozele locale se eliberează când pleci din pagină.
  const current = useRef(photos);
  useEffect(() => {
    current.current = context ? [...photos, context] : photos;
  }, [photos, context]);
  useEffect(() => () => current.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const addPhoto = useCallback((photo: PreparedPhoto) => {
    // Ultima plasă: oricât de repede ar sosi pozele, în sesizare nu intră mai multe decât încap.
    setPhotos((list) => {
      if (list.length < MAX_PHOTOS) return [...list, photo];
      URL.revokeObjectURL(photo.url);
      return list;
    });
  }, []);
  // Poza de pe telefon ia locul celei de acum.
  const replacePhoto = useCallback((photo: PreparedPhoto) => {
    setPhotos((list) => {
      list.forEach((item) => URL.revokeObjectURL(item.url));
      return [photo];
    });
  }, []);
  const removePhoto = useCallback((photo: PreparedPhoto) => {
    URL.revokeObjectURL(photo.url);
    setPhotos((list) => list.filter((item) => item.id !== photo.id));
  }, []);
  // Poza de context: una singură, înlocuită sau ștearsă.
  const changeContext = useCallback((photo: PreparedPhoto | null) => {
    setContext((old) => {
      if (old && old.id !== photo?.id) URL.revokeObjectURL(old.url);
      return photo;
    });
  }, []);

  // Primul loc salvat într-o poză, dacă e în zona noastră: propunerea pentru hartă.
  const photoPlace =
    [...photos, context]
      .map((photo) => photo?.location)
      .find((point) => point && inServiceArea(point)) ?? null;

  // Sesizare nouă, de la zero: ciorna și pozele de acum se aruncă.
  const restart = () => {
    clearDraft();
    [...photos, context].forEach((photo) => photo && URL.revokeObjectURL(photo.url));
    setPhotos([]);
    setContext(null);
    setPlace(null);
    setDetails(EMPTY_DETAILS);
    setText(null);
    setSent(null);
    setVia(null);
    setSignTried(false);
    setStep("photos");
  };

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
      <Progress
        step={step}
        done={
          {
            photos: photos.length > 0 ? 1 : 0,
            // Jumătate pentru categorie, restul când detaliile sunt complete.
            details: (details.category ? 0.5 : 0) + (problem === null ? 0.5 : 0),
            place: place ? 1 : 0,
            // Restul pasului 4 se umple când emailul e deschis.
            review: textReady ? 0.5 : 0.25,
            send: 1,
          }[step]
        }
      />

      {/*
        Pe ecran lat, cardul are mereu aceeași înălțime: ce nu încape se derulează
        aici, în card, sub bara de progres, cu butoanele lipite jos. Bara de
        derulare stă în marginea cardului, nu peste conținut.
      */}
      <div
        ref={scroller}
        className="scroll-area flex min-h-0 flex-1 flex-col gap-6 sm:-mr-6 sm:-ml-2 sm:overflow-y-auto sm:pr-6 sm:pl-2"
      >
        {step === "photos" && (
          <>
            <PhotosStep
              photos={photos}
              context={context}
              onAdd={addPhoto}
              onRemove={removePhoto}
              onReplace={replacePhoto}
              onContext={changeContext}
            />
            <Actions>
              <Button
                size="xl"
                className="flex-1 text-sm sm:flex-none"
                disabled={photos.length === 0}
                onClick={() => setStep("details")}
              >
                {t.report.next}
                <ArrowRight aria-hidden="true" />
              </Button>
            </Actions>
          </>
        )}

        {step === "details" && (
          <>
            <DetailsStep
              details={details}
              guessing={guessing}
              problem={tried ? problem : null}
              onChange={(next) => {
                // La altă categorie, greșelile se arată din nou abia după „Continuă”.
                if (next.category !== details.category) setTried(false);
                setDetails(next);
              }}
            />
            <Actions>
              <Button
                variant="outline"
                size="xl"
                className="text-sm"
                onClick={() => setStep("photos")}
              >
                <ArrowLeft aria-hidden="true" />
                {t.report.back}
              </Button>
              <Button
                size="xl"
                className="flex-1 text-sm sm:flex-none"
                onClick={() => {
                  setTried(true);
                  if (problem === null) return setStep("place");
                  // Prima problemă primește focusul, după ce apare marcată.
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLElement>("[data-invalid], [aria-invalid='true']")
                      ?.focus(),
                  );
                }}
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
            onBack={() => setStep("details")}
            onConfirm={(chosen) => {
              setPlace(chosen);
              setStep("review");
            }}
          />
        )}

        {step === "review" && place && details.category && (
          <>
            <ReviewStep
              photos={photos}
              context={context}
              place={place}
              onAdd={addPhoto}
              onRemove={removePhoto}
              onContext={changeContext}
              onEditPlace={() => setStep("place")}
              category={details.category}
              text={writing ? null : text}
              onText={(value) => source && setText({ value, source })}
              onRewrite={() => setText(null)}
              signature={
                <Signature
                  petitioner={petitioner}
                  onChange={setPetitioner}
                  remember={remember}
                  onRemember={setRemember}
                  tried={signTried}
                />
              }
            />
            {photos[0] && (
              <SendBar
                category={details.category}
                place={place}
                photo={photos[0]}
                context={context}
                text={textReady && text ? text.value.trim() : null}
                petitioner={petitioner}
                onInvalid={() => setSignTried(true)}
                onSent={(created, choice) => {
                  savePetitioner(petitioner, remember);
                  setSent(created);
                  setVia(choice);
                  setStep("send");
                }}
                onBack={() => setStep("place")}
              />
            )}
          </>
        )}

        {step === "send" && sent && details.category && text && (
          <>
            {sent.confirmed ? (
              <SentDone reference={sent.reference} onRestart={restart} />
            ) : (
              <SendScreen
                category={details.category}
                email={emailFor(details.category, text.value.trim(), sent, petitioner)}
                sent={sent}
                via={via}
                onConfirmed={() => {
                  forgetPetitionerInTab();
                  setSent({ ...sent, confirmed: true });
                }}
                onBack={() => {
                  // Sesizarea s-a șters la noi; textul și semnătura rămân de corectat.
                  setSent(null);
                  setVia(null);
                  setStep("review");
                }}
                onCancel={restart}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
