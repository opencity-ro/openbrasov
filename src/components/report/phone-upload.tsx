"use client";

import { Camera, CheckCircle2, Clock, ImagePlus, Loader2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { toDataUrl } from "@/lib/report/draft";
import {
  PHONE_ASK_EVENT,
  PHONE_REFUSED_EVENT,
  PHONE_ROOM_EVENT,
  PHONE_TAKEN_EVENT,
  phoneChannel,
  phoneLinkId,
  type PhonePhotoState,
  type PhoneReplyMessage,
  type PhoneRoomMessage,
} from "@/lib/report/phone";
import { MAX_PHOTOS, type PreparedPhoto } from "@/lib/report/photo";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { usePhotoAdder } from "./use-photo-adder";

/**
 * O poză de aici: `sending` cât pleacă spre server, `waiting` până o confirmă
 * calculatorul, `sent` după ce a intrat în sesizare.
 */
type Sent = {
  id: string;
  url: string;
  status: "sending" | "waiting" | "sent";
  /** Numele de la server, prin care calculatorul o confirmă sau o refuză. */
  name?: string;
  /** Când a ajuns la server; de atunci curge timpul de răspuns al calculatorului. */
  since?: number;
};

const refusal = (reason: PhoneReplyMessage["reason"]) =>
  reason === "full" ? t.report.phone.refusedFull : t.report.phone.refusedFailed;

/** Cât așteptăm confirmarea calculatorului; peste atât, poza nu a ajuns. */
const ANSWER_MS = 20_000;
/** Cât de des întrebăm serverul de poza care așteaptă răspuns. */
const POLL_MS = 1000;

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
        (item): item is Required<Sent> =>
          typeof item?.id === "string" &&
          typeof item?.name === "string" &&
          typeof item?.since === "number" &&
          (item?.status === "waiting" || item?.status === "sent") &&
          typeof item?.url === "string" &&
          item.url.startsWith("data:image/"),
      )
      .slice(0, MAX_PHOTOS)
      .map(({ id, url, status, name, since }) => ({ id, url, status, name, since }));
  } catch {
    return [];
  }
}

function writeStored(token: string, sent: Sent[]) {
  try {
    // Doar pozele ajunse la server; cele pe drum le acoperă numărul de pe server.
    const kept = sent.filter((item) => item.status !== "sending" && item.url.startsWith("data:"));
    window.sessionStorage.setItem(storeKey(token), JSON.stringify(kept));
  } catch {
    // Fără stocare, pozele trimise se văd doar până la refresh; limita o ține serverul.
  }
}

/**
 * Trimiterea pozei de pe telefon. Poza se pregătește aici, ca pe calculator
 * (micșorată, fără date sensibile), și abia apoi pleacă; locul din ea merge
 * separat, ca sesizarea să-l poată propune pe hartă.
 *
 * Telefonul arată doar ce s-a întâmplat cu adevărat: calculatorul spune câte
 * poze mai încap (deci butoanele dispar când nu mai e loc) și confirmă sau
 * refuză fiecare poză. Fără răspuns în câteva secunde, poza se retrage.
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
  // Câte poze mai încap pe calculator; `null` până răspunde calculatorul.
  const [room, setRoom] = useState<number | null>(null);
  const [restored, setRestored] = useState(false);
  const [expired, setExpired] = useState(expiresAt === null);
  const still = useReducedMotion() ?? false;

  // Lista la zi, citită când răspunde cineva, nu când a plecat poza.
  const latest = useRef(sent);
  // Răspunsuri ale calculatorului sosite înaintea răspunsului serverului către
  // telefon (calculatorul poate fi mai rapid): se aplică când aflăm numele pozei.
  const early = useRef(new Map<string, PhoneReplyMessage["reason"] | "taken">());

  // La deschidere: pozele trimise din fila asta înainte de refresh.
  useEffect(() => {
    void Promise.resolve().then(() => {
      const stored = readStored(token);
      setSent(stored);
      setEarlier(Math.max(0, Math.min(uploaded, MAX_PHOTOS) - stored.length));
      setRestored(true);
    });
  }, [token, uploaded]);

  useEffect(() => {
    latest.current = sent;
    if (restored) writeStored(token, sent);
  }, [restored, token, sent]);

  useEffect(() => {
    if (expiresAt === null) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);

  const address = useCallback(
    (name: string) => `/api/telefon/${encodeURIComponent(token)}?poza=${encodeURIComponent(name)}`,
    [token],
  );

  /** Poza care n-a intrat în sesizare iese din listă și își lasă locul liber. */
  const drop = useCallback((item: Sent, message: string) => {
    if (item.url.startsWith("blob:")) URL.revokeObjectURL(item.url);
    setSent((list) => list.filter((other) => other.id !== item.id));
    toast.error(message);
  }, []);

  // Canalul cu calculatorul: cât loc are și ce s-a întâmplat cu fiecare poză.
  useEffect(() => {
    if (expired) return;
    const supabase = createClient();
    const channel = supabase
      .channel(phoneChannel(phoneLinkId(token)))
      .on("broadcast", { event: PHONE_ROOM_EVENT }, ({ payload }) => {
        const { free } = payload as PhoneRoomMessage;
        if (Number.isInteger(free) && free >= 0) setRoom(Math.min(free, MAX_PHOTOS));
      })
      .on("broadcast", { event: PHONE_TAKEN_EVENT }, ({ payload }) => {
        const { name } = payload as PhoneReplyMessage;
        if (latest.current.some((item) => item.name === name)) {
          setSent((list) =>
            list.map((item) => (item.name === name ? { ...item, status: "sent" } : item)),
          );
        } else early.current.set(name, "taken");
      })
      .on("broadcast", { event: PHONE_REFUSED_EVENT }, ({ payload }) => {
        const { name, reason } = payload as PhoneReplyMessage;
        const item = latest.current.find((other) => other.name === name);
        if (item) drop(item, refusal(reason));
        else if (latest.current.some((other) => other.status === "sending")) {
          early.current.set(name, reason);
        } else {
          // Poza plecată înainte de refresh, numărată doar de server.
          setEarlier((value) => Math.max(0, value - 1));
          toast.error(refusal(reason));
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({ type: "broadcast", event: PHONE_ASK_EVENT, payload: {} });
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [expired, token, drop]);

  // Răspunsul calculatorului vine pe canal, dar canalul telefonului se poate
  // reconecta tocmai atunci (după cameră); întrebăm și serverul, din secundă în
  // secundă, ca poza să apară trimisă imediat ce calculatorul a luat-o.
  const waitingNames = sent
    .filter((item) => item.status === "waiting" && item.name)
    .map((item) => item.name)
    .join("|");
  useEffect(() => {
    if (!waitingNames) return;
    let busy = false;
    const timer = setInterval(() => {
      if (busy) return;
      busy = true;
      void Promise.all(
        waitingNames.split("|").map(async (name) => {
          const answer = await fetch(`${address(name)}&stare`, { cache: "no-store" })
            .then((response) => (response.ok ? response.json() : null))
            .catch(() => null);
          const state = (answer as { state?: PhonePhotoState } | null)?.state;
          const item = latest.current.find((other) => other.name === name);
          if (!item || item.status !== "waiting") return;
          if (state === "taken") {
            setSent((list) =>
              list.map((other) => (other.name === name ? { ...other, status: "sent" } : other)),
            );
          } else if (state === "refused") drop(item, refusal("failed"));
        }),
      ).finally(() => {
        busy = false;
      });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waitingNames, address, drop]);

  // Poza pe care calculatorul n-a confirmat-o la timp se retrage de la server.
  useEffect(() => {
    const waiting = sent.filter((item) => item.status === "waiting");
    if (waiting.length === 0) return;
    const next = Math.min(...waiting.map((item) => item.since ?? 0)) + ANSWER_MS;
    const timer = setTimeout(
      () => {
        for (const item of latest.current) {
          if (item.status !== "waiting" || (item.since ?? 0) + ANSWER_MS > Date.now()) continue;
          if (item.name) void fetch(address(item.name), { method: "DELETE" }).catch(() => {});
          drop(item, t.report.phone.noAnswer);
        }
      },
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [sent, address, drop]);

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
    const body = response?.ok
      ? ((await response.json().catch(() => null)) as { name?: unknown } | null)
      : null;

    if (typeof body?.name === "string") {
      const name = body.name;
      // Ca text, poza poate fi ținută minte în filă; adresa locală nu mai trebuie.
      const url = await toDataUrl(photo.blob).catch(() => photo.url);
      if (url !== photo.url) URL.revokeObjectURL(photo.url);
      const answer = early.current.get(name);
      early.current.delete(name);
      if (answer !== undefined && answer !== "taken") {
        drop({ id: photo.id, url, status: "waiting" }, refusal(answer));
        return;
      }
      const status = answer === "taken" ? "sent" : "waiting";
      setSent((list) =>
        list.map((item) =>
          item.id === photo.id ? { ...item, url, name, since: Date.now(), status } : item,
        ),
      );
      return;
    }
    // Poza care n-a plecat dispare din listă, ca locul ei să rămână liber.
    URL.revokeObjectURL(photo.url);
    setSent((list) => list.filter((item) => item.id !== photo.id));
    if (response?.status === 410) setExpired(true);
    else if (response?.status === 409) {
      // Linkul și-a trimis deja pozele (de exemplu, din altă filă): restul locurilor
      // sunt ale pozelor de acolo.
      const here = latest.current.filter((item) => item.id !== photo.id).length;
      setEarlier(Math.max(0, MAX_PHOTOS - here));
      toast.info(t.report.phone.full);
    } else
      toast.error(response?.status === 429 ? t.report.phone.tooMany : t.report.phone.sendFailed);
  };

  // Locurile: cele două ale linkului, minus ce a plecat deja, și cât mai încape
  // pe calculator, minus pozele care încă urcă spre server.
  const onLink = earlier + sent.length;
  const climbing = sent.filter((item) => item.status === "sending").length;
  const onDesktop = room === null ? MAX_PHOTOS : room - climbing;
  const { inputs, preparing, free, openGallery, openCamera } = usePhotoAdder({
    // Până citim fila nu știm ce e loc liber: butoanele așteaptă.
    count: restored ? Math.max(onLink, MAX_PHOTOS - onDesktop) : MAX_PHOTOS,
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
  const underway = sent.length - (delivered - earlier) + preparing;
  // Fără loc: fie linkul și-a trimis poza, fie sesizarea de pe calculator e plină.
  const blocked = restored && free <= 0 && underway === 0;
  const note = !blocked
    ? delivered > 0
      ? t.report.phone.sentHint
      : null
    : delivered >= MAX_PHOTOS
      ? t.report.phone.full
      : t.report.phone.desktopFull;
  const tile = "relative aspect-square w-full max-w-64";

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Wordmark />
      {inputs}

      {onLink === 0 && preparing === 0 ? (
        <div className="flex flex-col gap-2" role="status">
          <h1 className="font-heading text-3xl font-bold">{t.report.phone.title}</h1>
          <p className="text-muted-foreground leading-relaxed">
            {blocked ? t.report.phone.desktopFull : t.report.phone.hint}
          </p>
        </div>
      ) : (
        <>
          {/*
            Poza stă în mijloc, mare cât să se vadă bine.
          */}
          <ul className="flex w-full justify-center gap-3">
            <AnimatePresence initial={false}>
              {Array.from({ length: earlier }, (_, index) => (
                <motion.li
                  key={`earlier-${index}`}
                  layout={!still}
                  className={cn(tile, "bg-primary/10 grid place-items-center rounded-2xl")}
                  aria-label={t.report.phone.photoAlt}
                >
                  <CheckCircle2 className="text-primary size-10" aria-hidden="true" />
                </motion.li>
              ))}
              {sent.map((item) => (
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
                    alt={t.report.phone.photoAlt}
                    className={cn(
                      "border-border size-full rounded-2xl border object-cover transition-opacity",
                      item.status !== "sent" && "opacity-60",
                    )}
                  />
                  <span className="bg-background/90 absolute right-2 bottom-2 grid size-8 place-items-center rounded-full shadow-sm">
                    {item.status === "sent" ? (
                      <CheckCircle2 className="text-primary size-5" aria-hidden="true" />
                    ) : (
                      <Loader2 className="text-primary size-5 animate-spin" aria-hidden="true" />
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
              {underway > 0 ? t.report.phone.sending : t.report.phone.sent}
            </h1>
            {note && <p className="text-muted-foreground leading-relaxed">{note}</p>}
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
