"use client";

import { Star } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { t } from "@/lib/messages";
import type { SentReport } from "@/lib/report/draft";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * Nota pentru textul scris de AI, pe ecranul final. Butoane radio native (cu
 * săgețile merg din tastatură), desenate ca stele. Nota se poate schimba oricât:
 * se vede pe loc, pleacă la server una după alta (ca ultima aleasă să rămână
 * salvată) și rămâne în ciornă, ca după reîncărcare să se vadă tot ea.
 */
export function AiRating({
  sent,
  onRated,
}: {
  sent: SentReport;
  onRated: (rating: number) => void;
}) {
  const id = useId();
  const text = t.report.send.rating;
  const [hover, setHover] = useState(0);
  const [picked, setPicked] = useState(0);
  const queue = useRef(Promise.resolve());
  const last = useRef(0);
  const rating = picked || sent.rating || 0;
  const shown = hover || rating;

  const rate = (value: number) => {
    if (value === rating) return;
    setPicked(value);
    const id = ++last.current;
    queue.current = queue.current.then(async () => {
      const ok = await fetch("/api/sesizare/nota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: sent.reference, token: sent.token, rating: value }),
      })
        .then((response) => response.ok)
        .catch(() => false);
      if (id !== last.current) return;
      if (ok) onRated(value);
      else {
        setPicked(0);
        toast.error(text.failed);
      }
    });
  };

  // O întrebare secundară: fără card, centrată la finalul ecranului, despărțită
  // de textul de deasupra printr-o linie, ca să nu se amestece cu el.
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="border-border mt-2 flex flex-col items-center gap-2 border-t pt-6 text-center"
    >
      <p id={`${id}-title`} className="font-heading text-base font-semibold">
        {text.title}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-title`}
        className="flex"
        onMouseLeave={() => setHover(0)}
      >
        {STARS.map((value) => (
          <label
            key={value}
            className="has-focus-visible:ring-ring/50 relative cursor-pointer rounded-lg p-1.5 has-focus-visible:ring-3"
            onMouseEnter={() => setHover(value)}
          >
            <input
              type="radio"
              name={`${id}-stars`}
              value={value}
              checked={rating === value}
              onChange={() => rate(value)}
              className="sr-only"
              aria-label={text.star.replace("{n}", String(value))}
            />
            <Star
              aria-hidden="true"
              className={cn(
                "size-8 transition-[color,fill,scale] duration-150 motion-reduce:transition-none",
                value <= shown
                  ? "fill-(--brand-orange) text-(--brand-orange)"
                  : "text-muted-foreground/40 fill-transparent",
                hover === value && "scale-110",
              )}
            />
          </label>
        ))}
      </div>
      <p className="text-muted-foreground min-h-5 text-sm" aria-live="polite">
        {rating ? text.thanks : null}
      </p>
    </section>
  );
}
