"use client";

import { Camera, CheckCircle2, Clock, ImagePlus, Loader2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { toDataUrl } from "@/lib/report/draft";
import { phoneLinkId } from "@/lib/report/phone";
import { MAX_PHOTOS, type PreparedPhoto } from "@/lib/report/photo";
import { cn } from "@/lib/utils";

import { usePhotoAdder } from "./use-photo-adder";

type Sent = { id: string; url: string; status: "sending" | "sent" };

/**
 * Pozele trimise rămân în filă (`sessionStorage`), ca un refresh sau camera care
 * repornește pagina să nu le piardă. Se țin ca text, deja micșorate.
 */
const storeKey = (token: string) => `openbrasov:telefon:${phoneLinkId(token)}`;

function readStored(token: string): Sent[] {
  try {
    const list: unknown = JSON.parse(window.sessionStorage.getItem(storeKey(token)) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (item): item is { id: string; url: string } =>
          typeof item?.id === "string" &&
          typeof item?.url === "string" &&
          item.url.startsWith("data:image/"),
      )
      .slice(0, MAX_PHOTOS)
      .map(({ id, url }) => ({ id, url, status: "sent" }));
  } catch {
    return [];
  }
}

function writeStored(token: string, sent: Sent[]) {
  try {
    const done = sent.filter((item) => item.status === "sent").map(({ id, url }) => ({ id, url }));
    window.sessionStorage.setItem(storeKey(token), JSON.stringify(done));
  } catch {
    // Fără stocare, pozele trimise se văd doar până la refresh; limita o ține serverul.
  }
}

/**
 * Trimiterea pozei de pe telefon. Poza se pregătește aici, ca pe calculator
 * (micșorată, fără date sensibile), și abia apoi pleacă; locul din ea merge
 * separat, ca sesizarea să-l poată propune pe hartă.
 *
 * `uploaded`: câte poze au plecat deja prin link, după server. Cele fără
 * previzualizare în filă (alt browser, filă nouă) apar ca trimise, fără imagine.
 */
export function PhoneUpload({
  token,
  expiresAt,
  uploaded,
}: {
  token: string;
  expiresAt: number | null;
  uploaded: number;
}) {
  const [sent, setSent] = useState<Sent[]>([]);
  // Poze trimise mai înainte, fără previzualizare aici; până citim fila, toate.
  const [earlier, setEarlier] = useState(Math.min(uploaded, MAX_PHOTOS));
  const [restored, setRestored] = useState(false);
  const [expired, setExpired] = useState(expiresAt === null);
  const still = useReducedMotion() ?? false;

  // La deschidere: pozele trimise din fila asta înainte de refresh.
  useEffect(() => {
    void Promise.resolve().then(() => {
      const stored = readStored(token);
      setSent(stored);
      setEarlier(Math.max(0, Math.min(uploaded, MAX_PHOTOS) - stored.length));
      setRestored(true);
    });
  }, [token, uploaded]);

  // Lista la zi, citită când răspunde serverul, nu când a plecat poza.
  const latest = useRef(sent);
  useEffect(() => {
    latest.current = sent;
    if (restored) writeStored(token, sent);
  }, [restored, token, sent]);

  useEffect(() => {
    if (expiresAt === null) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);

  // Ora în fusul Brașovului, aceeași pe server și în browser.
  const until =
    expiresAt === null
      ? null
      : new Date(expiresAt).toLocaleTimeString("ro-RO", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Europe/Bucharest",
        });

  const send = async (photo: PreparedPhoto) => {
    setSent((list) => [...list, { id: photo.id, url: photo.url, status: "sending" }]);
    const form = new FormData();
    const extension = photo.blob.type === "image/webp" ? "webp" : "jpg";
    form.set("photo", photo.blob, `poza.${extension}`);
    form.set("width", String(photo.width));
    form.set("height", String(photo.height));
    if (photo.location) {
      form.set("latitude", String(photo.location.latitude));
      form.set("longitude", String(photo.location.longitude));
    }

    const response = await fetch(`/api/telefon/${encodeURIComponent(token)}`, {
      method: "POST",
      body: form,
    }).catch(() => null);

    if (response?.ok) {
      // Ca text, poza poate fi ținută minte în filă; adresa locală nu mai trebuie.
      const url = await toDataUrl(photo.blob).catch(() => photo.url);
      if (url !== photo.url) URL.revokeObjectURL(photo.url);
      setSent((list) =>
        list.map((item) => (item.id === photo.id ? { ...item, url, status: "sent" } : item)),
      );
      return;
    }
    // Poza care n-a plecat dispare din listă, ca locul ei să rămână liber.
    URL.revokeObjectURL(photo.url);
    setSent((list) => list.filter((item) => item.id !== photo.id));
    if (response?.status === 410) setExpired(true);
    else if (response?.status === 409) {
      // Linkul a trimis deja două poze (de exemplu, din altă filă): restul locurilor
      // sunt ale pozelor de acolo.
      const here = latest.current.filter((item) => item.id !== photo.id).length;
      setEarlier(Math.max(0, MAX_PHOTOS - here));
      toast.info(t.report.phone.full);
    } else
      toast.error(response?.status === 429 ? t.report.phone.tooMany : t.report.phone.sendFailed);
  };

  const { inputs, preparing, free, openGallery, openCamera } = usePhotoAdder({
    // Până citim fila nu știm ce e loc liber: butoanele așteaptă.
    count: restored ? earlier + sent.length : MAX_PHOTOS,
    onAdd: (photo) => void send(photo),
  });

  if (expired) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="bg-muted text-muted-foreground grid size-14 place-items-center rounded-full">
          <Clock className="size-7" aria-hidden="true" />
        </span>
        <h1 className="font-heading text-2xl font-bold">{t.report.phone.expiredTitle}</h1>
        <p className="text-muted-foreground leading-relaxed">{t.report.phone.expiredHint}</p>
      </div>
    );
  }

  const delivered = earlier + sent.filter((item) => item.status === "sent").length;
  const tile = "relative aspect-square w-[calc(50%-0.375rem)]";

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Wordmark />
      {inputs}

      {earlier + sent.length === 0 && preparing === 0 ? (
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold">{t.report.phone.title}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.phone.hint}</p>
        </div>
      ) : (
        <>
          {/*
            O poză stă în mijloc; a doua intră lângă ea, iar prima alunecă la stânga.
          */}
          <ul className="flex w-full justify-center gap-3">
            <AnimatePresence initial={false}>
              {Array.from({ length: earlier }, (_, index) => (
                <motion.li
                  key={`earlier-${index}`}
                  layout={!still}
                  className={cn(tile, "bg-primary/10 grid place-items-center rounded-2xl")}
                  aria-label={t.report.phone.photoAlt.replace("{n}", String(index + 1))}
                >
                  <CheckCircle2 className="text-primary size-10" aria-hidden="true" />
                </motion.li>
              ))}
              {sent.map((item, index) => (
                <motion.li
                  key={item.id}
                  layout={!still}
                  initial={still ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className={tile}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
                  <img
                    src={item.url}
                    alt={t.report.phone.photoAlt.replace("{n}", String(earlier + index + 1))}
                    className={cn(
                      "border-border size-full rounded-2xl border object-cover transition-opacity",
                      item.status === "sending" && "opacity-60",
                    )}
                  />
                  <span className="bg-background/90 absolute right-2 bottom-2 grid size-8 place-items-center rounded-full shadow-sm">
                    {item.status === "sending" ? (
                      <Loader2 className="text-primary size-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="text-primary size-5" aria-hidden="true" />
                    )}
                  </span>
                </motion.li>
              ))}
              {Array.from({ length: preparing }, (_, index) => (
                <motion.li
                  key={`preparing-${index}`}
                  layout={!still}
                  className={cn(tile, "bg-muted grid place-items-center rounded-2xl")}
                >
                  <Loader2
                    className="text-muted-foreground size-6 animate-spin"
                    aria-hidden="true"
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="flex flex-col gap-1" role="status">
            <h1 className="font-heading text-2xl font-bold">
              {delivered > 0 ? t.report.phone.sent : t.report.phone.sending}
            </h1>
            {delivered > 0 && (
              <p className="text-muted-foreground leading-relaxed">
                {free > 0 || !restored ? t.report.phone.sentHint : t.report.phone.full}
              </p>
            )}
          </div>
        </>
      )}

      {free > 0 && (
        <div className="flex w-full flex-col gap-3">
          <Button type="button" size="xl" className="w-full" onClick={openCamera}>
            <Camera aria-hidden="true" />
            {t.report.phone.camera}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full"
            onClick={openGallery}
          >
            <ImagePlus aria-hidden="true" />
            {t.report.phone.gallery}
          </Button>
        </div>
      )}

      {until && (
        <p className="text-muted-foreground text-sm">
          {t.report.phone.validUntil.replace("{time}", until)}
        </p>
      )}
    </div>
  );
}
