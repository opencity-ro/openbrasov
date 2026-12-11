"use client";

import { ExternalLink, Users } from "lucide-react";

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
            {match.photo && (
              // Poza vine de la noi, cu cache; nu trece prin optimizarea de imagini.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={match.photo}
                alt={categoryLabel(match.category)}
                width={160}
                height={120}
                className="bg-muted aspect-video w-full object-cover sm:aspect-[4/3] sm:w-40"
              />
            )}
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
