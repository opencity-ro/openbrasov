"use client";

import {
  AlertCircle,
  Check,
  ChevronsUpDown,
  Phone,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { useId, useState } from "react";

import { LogoLoader } from "@/components/brand/logo-loader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/messages";
import {
  categoryMatch,
  DESCRIPTION_MAX,
  detailOptions,
  SURE_CONFIDENCE,
  TEXT_MAX,
} from "@/lib/report/details";
import type { ReportDetails, ReportText } from "@/lib/report/draft";
import {
  categoryColor,
  categoryLabel,
  REPORT_CATEGORIES,
  type ReportCategory,
} from "@/lib/reports/categories";
import { CATEGORY_ROUTES } from "@/lib/reports/routing";
import { cn } from "@/lib/utils";

/** Categoriile în ordine alfabetică, cu „Altceva” la coadă. */
const CATEGORIES = [...REPORT_CATEGORIES].sort((a, b) =>
  a === "other" ? 1 : b === "other" ? -1 : categoryLabel(a).localeCompare(categoryLabel(b), "ro"),
);

/** AI-ul a propus categoria aleasă acum și e destul de sigur pe ea. */
export function guessIsSure({ category, guess }: ReportDetails): boolean {
  return category !== null && guess?.category === category && guess.confidence >= SURE_CONFIDENCE;
}

/** Categoria, dintr-o listă în care se poate căuta. */
function CategoryPicker({
  value,
  suggested,
  invalid,
  onPick,
}: {
  value: ReportCategory | null;
  /** Categoria vine de la AI, nu a ales-o omul. */
  suggested: boolean;
  invalid: boolean;
  onPick: (category: ReportCategory) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-invalid={invalid || undefined}
          aria-label={
            value
              ? `${t.report.detailsCategory}: ${categoryLabel(value)}. ${t.report.detailsCategoryChange}`
              : t.report.detailsCategoryPick
          }
          className={cn(
            "border-border bg-background/95 hover:bg-background focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-destructive/30 flex h-11 max-w-full items-center gap-2.5 rounded-full border px-4 text-left text-sm font-semibold shadow-lg backdrop-blur transition-colors outline-none focus-visible:ring-3 data-invalid:ring-3",
            !value && "text-primary",
          )}
        >
          {value ? (
            <>
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: categoryColor[value] }}
                aria-hidden="true"
              />
              <span className="min-w-0 truncate">{categoryLabel(value)}</span>
              {suggested && (
                <Sparkles className="text-primary size-4 shrink-0" aria-hidden="true" />
              )}
            </>
          ) : (
            t.report.detailsCategoryPick
          )}
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] rounded-xl p-2">
        <Command
          // Și după context: „drum” găsește gropile, „miros urât” gunoiul.
          filter={(category, search) => categoryMatch(category as ReportCategory, search)}
        >
          <CommandInput placeholder={t.report.detailsCategorySearch} />
          <CommandList className="mt-2 max-h-72">
            <CommandEmpty>{t.report.detailsCategoryEmpty}</CommandEmpty>
            {CATEGORIES.map((category) => (
              <CommandItem
                key={category}
                value={category}
                onSelect={() => {
                  onPick(category);
                  setOpen(false);
                }}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: categoryColor[category] }}
                  aria-hidden="true"
                />
                <span className="flex-1">{categoryLabel(category)}</span>
                {category === value && <Check className="text-primary size-4" aria-hidden="true" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Categoria, la pasul 1: pe poză, propusă din ea când AI-ul e sigur, altfel
 * aleasă de om; sau, fără poză (`inline`), sub locul ei. Schimbarea ei golește
 * bifele, care țin de categorie.
 */
export function CategoryField({
  details,
  invalid,
  inline = false,
  onChange,
}: {
  details: ReportDetails;
  inline?: boolean;
  /** Omul a vrut să meargă mai departe fără categorie. */
  invalid: boolean;
  onChange: (details: ReportDetails) => void;
}) {
  const { category, checks } = details;
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2",
        !inline && "absolute inset-x-3 bottom-3 z-10",
      )}
    >
      {category && CATEGORY_ROUTES[category].emergency && (
        <p className="bg-background/95 text-foreground flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm font-medium shadow-lg backdrop-blur">
          <span className="bg-destructive/10 text-destructive grid size-7 shrink-0 place-items-center rounded-full">
            <Phone className="size-3.5" aria-hidden="true" />
          </span>
          {t.report.reviewEmergency}
        </p>
      )}
      <CategoryPicker
        value={category}
        suggested={guessIsSure(details) && !details.picked}
        invalid={invalid}
        onPick={(next) =>
          onChange({
            ...details,
            category: next,
            picked: true,
            checks: next === category ? checks : [],
          })
        }
      />
    </div>
  );
}

/**
 * Pasul 2, în trei ecrane: întâi bifele și descrierea (`form`), apoi AI-ul
 * care scrie (`writing`), apoi doar textul scris, modificabil (`text`). Dacă
 * AI-ul nu reușește, descrierea omului devine obligatorie și ține locul textului.
 */
export function DetailsStep({
  view,
  details,
  problem,
  onChange,
  paragraph,
  onParagraph,
  onRewrite,
}: {
  view: "form" | "writing" | "text";
  details: ReportDetails & { category: ReportCategory };
  /** Ce lipsește, arătat după ce omul a încercat să meargă mai departe. */
  problem: "description" | "detailsOrDescription" | "tooLong" | null;
  onChange: (details: ReportDetails) => void;
  /** Partea despre problemă, scrisă pentru bifele și descrierea de acum, dacă există. */
  paragraph: ReportText | null;
  onParagraph: (value: string) => void;
  onRewrite: () => void;
}) {
  const ids = { description: useId(), hint: useId(), text: useId() };
  const { category, checks, description } = details;
  const options = detailOptions(category);
  const needsDescription = category === "other" || (!guessIsSure(details) && checks.length === 0);
  const descriptionProblem = problem === "description" || problem === "detailsOrDescription";

  const hint =
    category === "other"
      ? t.report.detailsDescriptionNeeded
      : needsDescription
        ? t.report.detailsNeeded
        : t.report.detailsDescriptionOptional;

  const header = (title: string) => (
    <div className="flex flex-col gap-1.5">
      <h1 className="font-heading text-3xl font-bold">{title}</h1>
      <p className="text-muted-foreground flex items-center gap-2 leading-relaxed">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: categoryColor[category] }}
          aria-hidden="true"
        />
        {categoryLabel(category)}
      </p>
    </div>
  );

  if (view === "writing") {
    return (
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center"
      >
        <LogoLoader size={84} />
        <div className="flex flex-col gap-1.5">
          <p className="font-heading text-xl font-semibold">
            {t.report.detailsWritingTitle}
            {/* Punctele apar unul câte unul: . .. ... */}
            <span
              aria-hidden="true"
              className="animate-dots inline-block motion-reduce:animate-none"
            >
              ...
            </span>
          </p>
          <p className="text-muted-foreground text-sm">{t.report.detailsWritingHint}</p>
        </div>
      </div>
    );
  }

  if (view === "text" && paragraph) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        {header(t.report.detailsTextTitle)}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={ids.text} className="flex items-center gap-2 text-base font-semibold">
              {paragraph.ai && <Sparkles className="text-primary size-4" aria-hidden="true" />}
              {t.report.detailsText}
            </Label>
            <Button type="button" variant="outline" size="sm" onClick={onRewrite}>
              <RefreshCw aria-hidden="true" />
              {t.report.detailsRewrite}
            </Button>
          </div>
          <Textarea
            id={ids.text}
            name="problem"
            autoComplete="off"
            value={paragraph.value}
            maxLength={TEXT_MAX}
            aria-describedby={ids.hint}
            className="min-h-80 sm:text-base"
            onChange={(event) => onParagraph(event.target.value)}
          />
          {/* Textul scris de AI poate greși: avertizarea e roșie, cât să nu treacă neobservată. */}
          {paragraph.ai ? (
            <p id={ids.hint} className="text-destructive flex items-start gap-2 text-sm leading-5">
              <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold">{t.report.detailsTextAiTitle}</strong>{" "}
                {t.report.detailsTextAiHint}
              </span>
            </p>
          ) : (
            <p id={ids.hint} className="text-muted-foreground text-sm">
              {t.report.detailsTextHint}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      {header(t.report.detailsTitle)}

      {options.length > 0 && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-base font-semibold">{t.report.detailsChecks}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((option) => {
              const checked = checks.includes(option);
              return (
                <label
                  key={option}
                  className={cn(
                    "border-border hover:border-primary/40 has-focus-visible:ring-ring/50 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm leading-snug transition-colors has-focus-visible:ring-3",
                    checked && "border-primary/40 bg-primary/5",
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      onChange({
                        ...details,
                        checks: value
                          ? options.filter((item) => item === option || checks.includes(item))
                          : checks.filter((item) => item !== option),
                      })
                    }
                  />
                  {option}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={ids.description} className="text-base font-semibold">
            {t.report.detailsDescription}
          </Label>
          <span
            className={cn(
              "text-muted-foreground text-xs tabular-nums",
              description.length > DESCRIPTION_MAX && "text-destructive",
            )}
          >
            {t.report.detailsCount
              .replace("{n}", String(description.length))
              .replace("{max}", String(DESCRIPTION_MAX))}
          </span>
        </div>
        <Textarea
          id={ids.description}
          name="description"
          autoComplete="off"
          value={description}
          maxLength={DESCRIPTION_MAX}
          aria-describedby={ids.hint}
          aria-invalid={descriptionProblem || undefined}
          onChange={(event) => onChange({ ...details, description: event.target.value })}
        />
        <p
          id={ids.hint}
          role={descriptionProblem ? "alert" : undefined}
          className={cn(
            "flex items-center gap-1.5 text-sm",
            descriptionProblem ? "text-destructive font-medium" : "text-muted-foreground",
          )}
        >
          {descriptionProblem && <AlertCircle className="size-4 shrink-0" aria-hidden="true" />}
          {hint}
        </p>
      </div>
    </div>
  );
}
