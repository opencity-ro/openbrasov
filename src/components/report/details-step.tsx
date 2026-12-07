"use client";

import { AlertCircle, Check, ChevronsUpDown, Loader2, Phone, Sparkles } from "lucide-react";
import { useId, useState } from "react";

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
import { DESCRIPTION_MAX, detailOptions, SURE_CONFIDENCE } from "@/lib/report/details";
import type { ReportDetails } from "@/lib/report/draft";
import {
  categoryColor,
  categoryLabel,
  REPORT_CATEGORIES,
  type ReportCategory,
} from "@/lib/reports/categories";
import { CATEGORY_ROUTES } from "@/lib/reports/routing";
import { cn } from "@/lib/utils";

/** Fără diacritice și cu litere mici, ca „groapa” să găsească „Gropi în carosabil”. */
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Categoriile în ordine alfabetică, cu „Altceva” la coadă. */
const CATEGORIES = [...REPORT_CATEGORIES].sort((a, b) =>
  a === "other" ? 1 : b === "other" ? -1 : categoryLabel(a).localeCompare(categoryLabel(b), "ro"),
);

/** AI-ul a propus categoria aleasă acum și e destul de sigur pe ea. */
export function guessIsSure({ category, guess }: ReportDetails): boolean {
  return category !== null && guess?.category === category && guess.confidence >= SURE_CONFIDENCE;
}

/** Ce scrie sub titlu: ce face sau ce a găsit AI-ul. */
function GuessStatus({ guessing, details }: { guessing: boolean; details: ReportDetails }) {
  const sure = guessIsSure(details);
  const status = guessing
    ? { Icon: Loader2, text: t.report.detailsLooking }
    : sure && !details.picked
      ? { Icon: Sparkles, text: t.report.detailsGuessed }
      : details.category
        ? null
        : { Icon: AlertCircle, text: t.report.detailsUnsure };
  if (!status) return null;
  const { Icon, text } = status;
  return (
    <p
      className="text-muted-foreground flex min-h-6 items-center gap-2 leading-relaxed"
      aria-live="polite"
    >
      <span className="bg-primary/10 text-primary grid size-6 shrink-0 place-items-center rounded-full">
        <Icon className={cn("size-3.5", guessing && "animate-spin")} aria-hidden="true" />
      </span>
      {text}
    </p>
  );
}

/** Categoria, dintr-o listă în care se poate căuta. */
function CategoryPicker({
  id,
  value,
  guessing,
  invalid,
  onPick,
}: {
  id: string;
  value: ReportCategory | null;
  guessing: boolean;
  invalid: boolean;
  onPick: (category: ReportCategory) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          data-invalid={invalid || undefined}
          className="border-input bg-background hover:border-primary/50 focus-visible:border-ring focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-destructive/20 dark:bg-input/30 flex h-12 w-full items-center gap-3 rounded-xl border px-3.5 text-left text-base transition-colors outline-none focus-visible:ring-3 data-invalid:ring-3 sm:max-w-md"
        >
          {value ? (
            <>
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: categoryColor[value] }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate font-medium">{categoryLabel(value)}</span>
            </>
          ) : (
            <span className="text-muted-foreground flex min-w-0 flex-1 items-center gap-2">
              {guessing && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {t.report.detailsCategoryPick}
            </span>
          )}
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-72 rounded-xl p-2"
      >
        <Command
          filter={(_value, search, keywords) =>
            plain(keywords?.join(" ") ?? "").includes(plain(search)) ? 1 : 0
          }
        >
          <CommandInput placeholder={t.report.detailsCategorySearch} />
          <CommandList className="mt-2 max-h-72">
            <CommandEmpty>{t.report.detailsCategoryEmpty}</CommandEmpty>
            {CATEGORIES.map((category) => (
              <CommandItem
                key={category}
                value={category}
                keywords={[categoryLabel(category)]}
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
 * Ce problemă e: categoria propusă din poză (sau aleasă de om), ce se vede,
 * bifat, și o descriere scurtă. Când AI-ul nu e sigur, bifele sau descrierea
 * devin obligatorii, ca textul sesizării să aibă din ce fi scris.
 */
export function DetailsStep({
  details,
  guessing,
  problem,
  onChange,
}: {
  details: ReportDetails;
  guessing: boolean;
  /** Ce lipsește, arătat după ce omul a încercat să meargă mai departe. */
  problem: "category" | "description" | "detailsOrDescription" | "tooLong" | null;
  onChange: (details: ReportDetails) => void;
}) {
  const ids = { category: useId(), description: useId(), hint: useId() };
  const { category, checks, description } = details;
  const options = category ? detailOptions(category) : [];
  const needsDescription = category === "other" || (!guessIsSure(details) && checks.length === 0);
  const descriptionProblem = problem === "description" || problem === "detailsOrDescription";

  const hint =
    category === "other"
      ? t.report.detailsDescriptionNeeded
      : needsDescription
        ? t.report.detailsNeeded
        : t.report.detailsDescriptionOptional;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-3xl font-bold">{t.report.detailsTitle}</h1>
        <GuessStatus guessing={guessing} details={details} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.category} className="text-base font-semibold">
          {t.report.detailsCategory}
        </Label>
        <CategoryPicker
          id={ids.category}
          value={category}
          guessing={guessing}
          invalid={problem === "category"}
          onPick={(next) =>
            onChange({
              ...details,
              category: next,
              picked: true,
              // Bifele țin de categorie: la alta, se aleg din nou.
              checks: next === category ? checks : [],
            })
          }
        />
        {problem === "category" && (
          <p
            role="alert"
            className="text-destructive flex items-center gap-1.5 text-sm font-medium"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {t.report.detailsCategoryNeeded}
          </p>
        )}
        {category && CATEGORY_ROUTES[category].emergency && (
          <p className="border-destructive/25 bg-destructive/5 text-foreground flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium sm:max-w-md">
            <span className="bg-destructive/10 text-destructive grid size-7 shrink-0 place-items-center rounded-full">
              <Phone className="size-3.5" aria-hidden="true" />
            </span>
            {t.report.reviewEmergency}
          </p>
        )}
      </div>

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
          placeholder={t.report.detailsDescriptionPlaceholder}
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
