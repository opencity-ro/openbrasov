"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import {
  PHONE_PHOTO_EVENT,
  phoneChannel,
  phoneLinkId,
  type PhonePhotoMessage,
} from "@/lib/report/phone";
import { startPhoneLink } from "@/lib/report/phone-actions";
import type { PreparedPhoto } from "@/lib/report/photo";
import { createClient } from "@/lib/supabase/client";

type Link = { token: string; expiresAt: number };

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

  const expired = link !== null && now >= link.expiresAt;

  useEffect(() => {
    if (!link || expired) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [link, expired]);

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
        toast.success(t.report.phone.received);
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

  const url =
    link && typeof window !== "undefined"
      ? `${window.location.origin}/sesizare/telefon/${link.token}`
      : null;

  return (
    <div className="border-border bg-card hidden items-center gap-5 rounded-2xl border p-4 pointer-fine:flex">
      <div className="grid size-28 shrink-0 place-items-center rounded-xl bg-white p-1.5">
        {url && !expired ? (
          <QRCodeSVG
            value={url}
            size={100}
            marginSize={0}
            title={t.report.phone.qrAlt}
            className="size-full"
          />
        ) : (
          <Loader2
            className={expired || failed ? "hidden" : "size-6 animate-spin text-neutral-400"}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="font-semibold">{t.report.phone.qrTitle}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">{t.report.phone.qrHint}</p>
        <div className="flex min-h-9 items-center gap-3 text-sm" aria-live="polite">
          {receiving > 0 ? (
            <span className="text-primary flex items-center gap-2 font-medium">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t.report.photosPreparing}
            </span>
          ) : expired || failed ? (
            <>
              <span className="text-muted-foreground">
                {failed ? t.report.phone.qrFailed : t.report.phone.qrExpired}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={renew}>
                <RefreshCw aria-hidden="true" />
                {t.report.phone.qrRenew}
              </Button>
            </>
          ) : (
            link && (
              <span className="text-muted-foreground tabular-nums">
                {t.report.phone.qrExpires.replace("{time}", clock(link.expiresAt - now))}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}
