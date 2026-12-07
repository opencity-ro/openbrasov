"use client";

import { Check, CheckCircle2, RefreshCw, Timer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/messages";
import {
  PHONE_ASK_EVENT,
  PHONE_LINK_MINUTES,
  PHONE_PHOTO_EVENT,
  PHONE_REFUSED_EVENT,
  PHONE_ROOM_EVENT,
  PHONE_TAKEN_EVENT,
  phoneChannel,
  phoneLinkId,
  type PhonePhotoMessage,
  type PhoneReplyMessage,
  type PhoneRoomMessage,
} from "@/lib/report/phone";
import { startPhoneLink } from "@/lib/report/phone-actions";
import { MAX_PHOTOS, type PreparedPhoto } from "@/lib/report/photo";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Link = { token: string; expiresAt: number };

const LINK_MS = PHONE_LINK_MINUTES * 60_000;
/** Ultimul minut se vede altfel: e momentul să scanezi sau să ceri cod nou. */
const HURRY_MS = 60_000;
/** Cât rămâne pe cod semnul că poza a sosit. */
const ARRIVED_MS = 2500;

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/**
 * Codul QR de pe calculator: scanat cu telefonul, deschide o pagină de unde
 * faci poza, iar poza apare aici în câteva secunde. Există doar pe ecranele cu
 * mouse; pe telefon, camera e deja la un buton distanță.
 */
export function PhoneQr({ free, onAdd }: { free: number; onAdd: (photo: PreparedPhoto) => void }) {
  const [link, setLink] = useState<Link | null>(null);
  const [failed, setFailed] = useState(false);
  const [receiving, setReceiving] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // Câte poze au intrat în sesizare prin linkul de acum; serverul primește cel mult `MAX_PHOTOS`.
  const [used, setUsed] = useState(0);
  // Locurile libere, citite în clipa în care sosește poza, nu când s-a deschis canalul.
  const freeRef = useRef(free);
  useEffect(() => {
    freeRef.current = free;
  }, [free]);
  // Pozele în drum spre pagină: își țin locul din clipa în care sunt anunțate.
  const pending = useRef(0);

  const request = useCallback(
    () =>
      startPhoneLink()
        .then((next) => {
          setLink(next);
          setUsed(0);
          setNow(Date.now());
        })
        .catch(() => setFailed(true)),
    [],
  );

  const renew = () => {
    setFailed(false);
    setLink(null);
    void request();
  };

  useEffect(() => {
    // Pe ecranele atinse cu degetul nu cerem niciun link.
    if (window.matchMedia("(pointer: fine)").matches) void request();
  }, [request]);

  const left = link ? link.expiresAt - now : LINK_MS;
  // Un link care și-a trimis pozele nu mai primește altele: dacă s-a
  // eliberat un loc (o poză ștearsă), e nevoie de un cod nou.
  const spent = used >= MAX_PHOTOS;
  const expired = link !== null && (left <= 0 || spent);

  useEffect(() => {
    if (!link || expired) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [link, expired]);

  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setArrived(false), ARRIVED_MS);
    return () => clearTimeout(timer);
  }, [arrived]);

  // Spune telefonului câte poze mai încap; se schimbă cu fiecare poză pusă sau ștearsă.
  const announce = useRef<(() => void) | null>(null);
  useEffect(() => {
    announce.current?.();
  }, [free, receiving]);

  useEffect(() => {
    if (!link) return;
    const supabase = createClient();
    const channel = supabase.channel(phoneChannel(phoneLinkId(link.token)));
    const address = (name: string) =>
      `/api/telefon/${encodeURIComponent(link.token)}?poza=${encodeURIComponent(name)}`;
    const reply = (event: string, payload: PhoneReplyMessage) =>
      void channel.send({ type: "broadcast", event, payload });
    // Poza care nu intră: se șterge de la noi (locul ei de pe link rămâne liber)
    // și telefonul află că n-a ajuns și de ce.
    const refuse = (name: string, reason: NonNullable<PhoneReplyMessage["reason"]>) => {
      void fetch(address(name), { method: "DELETE" }).catch(() => {});
      reply(PHONE_REFUSED_EVENT, { name, reason });
    };

    const take = async ({ name, width, height, location }: PhonePhotoMessage) => {
      // Locul se rezervă pe loc, înainte de orice așteptare: două poze sosite
      // deodată nu pot lua același loc liber.
      if (freeRef.current - pending.current <= 0) {
        toast.info(t.report.photosLimit);
        refuse(name, "full");
        return;
      }
      pending.current += 1;
      setReceiving((value) => value + 1);
      try {
        const response = await fetch(address(name));
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        onAdd({ id: name, blob, url: URL.createObjectURL(blob), width, height, location });
        setUsed((value) => value + 1);
        setArrived(true);
        reply(PHONE_TAKEN_EVENT, { name });
      } catch {
        toast.error(t.report.phone.receiveFailed);
        refuse(name, "failed");
      } finally {
        pending.current -= 1;
        setReceiving((value) => value - 1);
      }
    };

    channel
      .on("broadcast", { event: PHONE_PHOTO_EVENT }, ({ payload }) => {
        void take(payload as PhonePhotoMessage);
      })
      .on("broadcast", { event: PHONE_ASK_EVENT }, () => announce.current?.())
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        announce.current = () =>
          void channel.send({
            type: "broadcast",
            event: PHONE_ROOM_EVENT,
            payload: {
              free: Math.max(0, freeRef.current - pending.current),
            } satisfies PhoneRoomMessage,
          });
        announce.current();
      });
    return () => {
      announce.current = null;
      void supabase.removeChannel(channel);
    };
  }, [link, onAdd]);

  // Poza de pe telefon a ajuns: codul și-a făcut treaba. Pentru alta, cod nou.
  const full = spent && receiving === 0;
  const hurry = !expired && left <= HURRY_MS;
  const url =
    link && typeof window !== "undefined"
      ? `${window.location.origin}/sesizare/telefon/${link.token}`
      : null;

  return (
    <aside
      aria-label={t.report.phone.qrTitle}
      className="border-primary/20 from-primary/10 to-muted/30 hidden flex-col items-center gap-4 rounded-3xl border bg-gradient-to-b p-4 text-center pointer-fine:flex"
    >
      {/* După poza de pe telefon, panoul arată că a ajuns, cu drum spre o alta. */}
      <div className="flex flex-col items-center gap-1.5" role={full ? "status" : undefined}>
        {full ? (
          <span className="bg-primary text-primary-foreground grid size-10 place-items-center rounded-full shadow-sm">
            <Check className="size-5" strokeWidth={3} aria-hidden="true" />
          </span>
        ) : (
          <span
            className="bg-background grid size-10 place-items-center rounded-xl text-xl shadow-sm"
            aria-hidden="true"
          >
            📱
          </span>
        )}
        <p className="font-heading text-lg leading-tight font-bold">
          {full ? t.report.phone.qrDoneTitle : t.report.phone.qrTitle}
        </p>
        <p className="text-muted-foreground text-sm text-balance">
          {full ? t.report.phone.qrDoneHint : t.report.phone.qrHint}
        </p>
      </div>

      {full && (
        <Button type="button" variant="outline" size="lg" onClick={renew}>
          <RefreshCw aria-hidden="true" />
          {t.report.phone.qrAnother}
        </Button>
      )}

      {!full && (
        <div className="relative">
          <div
            className={cn(
              "ring-primary/25 grid size-44 place-items-center rounded-2xl bg-white p-3 shadow-lg ring-4 transition-[filter,opacity,transform] duration-300 hover:scale-[1.02] motion-reduce:transition-none",
              (expired || failed) && "opacity-40 blur-[3px]",
            )}
          >
            {url ? (
              <QRCodeSVG
                value={url}
                size={152}
                level="H"
                marginSize={0}
                fgColor="#0b2a18"
                title={t.report.phone.qrAlt}
                // Sigla în mijloc: codul are destulă corecție de erori cât să se citească prin ea.
                imageSettings={{ src: "/logo.svg", width: 36, height: 36, excavate: true }}
                className="size-full"
              />
            ) : (
              <Skeleton className="size-full rounded-lg" />
            )}
          </div>

          {(expired || failed) && (
            <div className="absolute inset-0 grid place-items-center">
              <Button type="button" size="lg" onClick={renew} className="shadow-md">
                <RefreshCw aria-hidden="true" />
                {t.report.phone.qrRenew}
              </Button>
            </div>
          )}

          {arrived && (
            <div
              role="status"
              className="bg-background/90 animate-in fade-in zoom-in-95 absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl duration-200 motion-reduce:animate-none"
            >
              <CheckCircle2 className="text-primary size-12" aria-hidden="true" />
              <p className="font-semibold">{t.report.phone.qrArrived}</p>
            </div>
          )}
        </div>
      )}

      {!full && (
        <div className="flex w-44 flex-col items-center gap-2" aria-live="polite">
          {expired || failed ? (
            <p className="text-muted-foreground text-sm font-medium">
              {failed
                ? t.report.phone.qrFailed
                : spent
                  ? t.report.phone.qrSpent
                  : t.report.phone.qrExpired}
            </p>
          ) : (
            <>
              <p
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums transition-colors",
                  hurry
                    ? "bg-[color-mix(in_oklab,var(--brand-orange)_12%,transparent)] text-[var(--brand-orange)]"
                    : "bg-primary/10 text-primary",
                )}
              >
                <Timer className="size-4" aria-hidden="true" />
                {t.report.phone.qrExpires.replace("{time}", clock(left))}
              </p>
              {/* Timpul rămas, ca o bară care se golește. */}
              <span className="bg-muted h-1 w-full overflow-hidden rounded-full" aria-hidden="true">
                <span
                  className={cn(
                    "block h-full origin-left rounded-full transition-transform duration-1000 ease-linear motion-reduce:transition-none",
                    hurry ? "bg-[var(--brand-orange)]" : "bg-primary",
                  )}
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, left / LINK_MS))})` }}
                />
              </span>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
