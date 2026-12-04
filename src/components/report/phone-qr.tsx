"use client";

import { CheckCircle2, ImageIcon, RefreshCw, Timer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/messages";
import {
  PHONE_LINK_MINUTES,
  PHONE_PHOTO_EVENT,
  phoneChannel,
  phoneLinkId,
  type PhonePhotoMessage,
} from "@/lib/report/phone";
import { startPhoneLink } from "@/lib/report/phone-actions";
import type { PreparedPhoto } from "@/lib/report/photo";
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
  // Locurile libere, citite în clipa în care sosește poza, nu când s-a deschis canalul.
  const freeRef = useRef(free);
  useEffect(() => {
    freeRef.current = free - receiving;
  }, [free, receiving]);

  const request = useCallback(
    () =>
      startPhoneLink()
        .then((next) => {
          setLink(next);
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
  const expired = link !== null && left <= 0;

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

  useEffect(() => {
    if (!link) return;
    const supabase = createClient();
    const take = async ({ name, width, height, location }: PhonePhotoMessage) => {
      setReceiving((value) => value + 1);
      try {
        const response = await fetch(
          `/api/telefon/${encodeURIComponent(link.token)}?poza=${encodeURIComponent(name)}`,
        );
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        if (freeRef.current <= 0) {
          toast.info(t.report.photosLimit);
          return;
        }
        onAdd({ id: name, blob, url: URL.createObjectURL(blob), width, height, location });
        setArrived(true);
      } catch {
        toast.error(t.report.phone.receiveFailed);
      } finally {
        setReceiving((value) => value - 1);
      }
    };
    const channel = supabase
      .channel(phoneChannel(phoneLinkId(link.token)))
      .on("broadcast", { event: PHONE_PHOTO_EVENT }, ({ payload }) => {
        void take(payload as PhonePhotoMessage);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [link, onAdd]);

  const full = free <= 0 && receiving === 0;
  const hurry = !expired && left <= HURRY_MS;
  const url =
    link && typeof window !== "undefined"
      ? `${window.location.origin}/sesizare/telefon/${link.token}`
      : null;

  return (
    <aside
      aria-label={t.report.phone.qrTitle}
      className="border-primary/20 from-primary/10 to-muted/30 hidden flex-col items-center gap-5 rounded-3xl border bg-gradient-to-b p-5 text-center pointer-fine:flex"
    >
      <div className="flex flex-col items-center gap-2">
        <span
          className="bg-background grid size-12 place-items-center rounded-2xl text-2xl shadow-sm"
          aria-hidden="true"
        >
          📱
        </span>
        <p className="font-heading text-lg leading-tight font-bold">{t.report.phone.qrTitle}</p>
        <p className="text-muted-foreground text-sm text-balance">{t.report.phone.qrHint}</p>
      </div>

      {full ? (
        <div className="bg-background flex size-48 flex-col items-center justify-center gap-3 rounded-2xl p-5">
          <ImageIcon className="text-primary size-8" aria-hidden="true" />
          <p className="text-muted-foreground text-sm">{t.report.phone.qrFull}</p>
        </div>
      ) : (
        <div className="relative">
          <div
            className={cn(
              "ring-primary/25 grid size-48 place-items-center rounded-2xl bg-white p-3 shadow-lg ring-4 transition-[filter,opacity,transform] duration-300 hover:scale-[1.02] motion-reduce:transition-none",
              (expired || failed) && "opacity-40 blur-[3px]",
            )}
          >
            {url ? (
              <QRCodeSVG
                value={url}
                size={168}
                level="H"
                marginSize={0}
                fgColor="#0b2a18"
                title={t.report.phone.qrAlt}
                // Sigla în mijloc: codul are destulă corecție de erori cât să se citească prin ea.
                imageSettings={{ src: "/logo.svg", width: 40, height: 40, excavate: true }}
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

          {/* Canalul e deschis: semnul viu că pagina așteaptă poza. */}
          {url && !expired && !failed && !arrived && (
            <span className="bg-background text-foreground border-border absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap shadow-sm">
              <span className="relative flex size-2" aria-hidden="true">
                <span className="bg-primary absolute inline-flex size-full animate-ping rounded-full opacity-75 motion-reduce:animate-none" />
                <span className="bg-primary relative inline-flex size-2 rounded-full" />
              </span>
              {receiving > 0 ? t.report.photosPreparing : t.report.phone.qrWaiting}
            </span>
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
        <div className="mt-1 flex w-48 flex-col items-center gap-2" aria-live="polite">
          {expired || failed ? (
            <p className="text-muted-foreground text-sm font-medium">
              {failed ? t.report.phone.qrFailed : t.report.phone.qrExpired}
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
