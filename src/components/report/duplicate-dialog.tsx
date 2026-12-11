"use client";

import { ExternalLink, Users } from "lucide-react";

import { BrasovMap } from "@/components/map/brasov-map";
import { reportIconUrl } from "@/components/map/report-icons";
import { PIN_HEIGHT, PIN_OUTLINE, PIN_SVG_PATH, PIN_WIDTH } from "@/components/map/report-pins";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/lib/messages";
import type { DuplicateMatch } from "@/lib/report/duplicate";
import { categoryColor, categoryLabel } from "@/lib/reports/categories";

const dateFormat = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** „încă o persoană”, „încă 3 persoane”, „încă 20 de persoane”. */
function supporters(count: number): string {
  const { duplicate } = t.report;
  if (count === 1) return duplicate.supportersOne;
  const many =
    count % 100 >= 20 || count % 100 === 0 ? duplicate.supportersOf : duplicate.supporters;
  return many.replace("{n}", String(count));
}

const PREVIEW_ZOOM = 16.5;

/** Pinul sesizării, desenat ca pe hartă: vârful stă exact pe loc. */
function CategoryPin({ category }: { category: DuplicateMatch["category"] }) {
  return (
    <span
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full"
      style={{ width: PIN_WIDTH, height: PIN_HEIGHT }}
    >
      <svg
        viewBox={`0 0 ${PIN_WIDTH} ${PIN_HEIGHT}`}
        className="absolute inset-0 size-full drop-shadow-md"
        aria-hidden="true"
      >
        <path d={PIN_SVG_PATH} fill="#ffffff" stroke={PIN_OUTLINE} strokeWidth="1" />
        <circle cx="25" cy="24" r="17.5" fill={categoryColor[category]} />
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={reportIconUrl(category)}
        alt=""
        width={28}
        height={28}
        className="absolute top-[24px] left-1/2 size-7 -translate-x-1/2 -translate-y-1/2"
      />
    </span>
  );
}

/**
 * Problema e deja sesizată: omul vede sesizarea existentă și alege dacă o
 * susține (o trimite și el, legată de ea) sau dacă e altă problemă.
 * Închisă fără alegere (Esc), sesizarea merge mai departe ca una separată.
 */
export function DuplicateDialog({
  match,
  onSupport,
  onSeparate,
}: {
  match: DuplicateMatch | null;
  onSupport: () => void;
  onSeparate: () => void;
}) {
  const { duplicate } = t.report;
  return (
    <Dialog open={match !== null} onOpenChange={(open) => !open && onSeparate()}>
      {match && (
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">{duplicate.title}</DialogTitle>
            <DialogDescription className="leading-relaxed">{duplicate.body}</DialogDescription>
          </DialogHeader>

          <div className="border-border bg-muted/40 flex flex-col gap-3 overflow-hidden rounded-xl border sm:flex-row">
            <div className="relative h-40 w-full shrink-0 sm:h-auto sm:min-h-36 sm:w-44">
              <BrasovMap
                className="pointer-events-none absolute inset-0"
                start={{ latitude: match.latitude, longitude: match.longitude, zoom: PREVIEW_ZOOM }}
                still
              />
              <CategoryPin category={match.category} />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 px-4 pb-4 sm:py-3 sm:pl-0">
              <p className="flex items-center gap-2 font-semibold">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: categoryColor[match.category] }}
                  aria-hidden="true"
                />
                {categoryLabel(match.category)}
              </p>
              <p className="text-muted-foreground text-sm leading-snug">{match.address}</p>
              <p className="text-muted-foreground text-sm">
                {duplicate.sentOn.replace("{date}", dateFormat.format(new Date(match.createdAt)))}
              </p>
              {match.supporters > 0 && (
                <p className="text-primary flex items-center gap-1.5 text-sm font-medium">
                  <Users className="size-4 shrink-0" aria-hidden="true" />
                  {duplicate.supportedBy.replace("{who}", supporters(match.supporters))}
                </p>
              )}
              <a
                href={`/sesizare/${match.reference}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary mt-1 inline-flex w-fit items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                {duplicate.view}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="lg" onClick={onSeparate}>
              {duplicate.separate}
            </Button>
            <Button size="lg" onClick={onSupport}>
              {duplicate.support}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
