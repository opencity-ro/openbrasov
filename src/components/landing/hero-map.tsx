"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense, use, useMemo, useState } from "react";

import { CityMap, projectToCity, type CityMarker } from "@/components/landing/city-map";
import { CITY_PINS, CITY_VIEW_HEIGHT, CITY_VIEW_WIDTH } from "@/components/landing/city-map-data";
import { MapAttribution } from "@/components/map/controls/map-attribution";
import { reportIconUrl } from "@/components/map/report-icons";
import { useReportAddress } from "@/components/map/use-report-address";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/messages";
import {
  categoryLabel,
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  statusColor,
  statusLabel,
  type ReportStatus,
} from "@/lib/reports/categories";
import type { PublicReport } from "@/lib/reports/public";
import { useLiveReports } from "@/lib/reports/use-live-reports";
import { cn } from "@/lib/utils";

/**
 * Harta din capul paginii: o bucată din produs, nu o ilustrație a lui.
 *
 * Semnele sunt sesizările adevărate, proiectate pe locul lor. Rândul de stări
 * filtrează harta, iar fișa din colț e chiar fișa unei sesizări: categoria,
 * starea, textul omului, adresa dedusă din punct. Cine se joacă zece secunde cu
 * ea a înțeles produsul fără să citească nimic.
 *
 * Cât timp nu există nicio sesizare în cadru, harta rămâne cu semne de decor,
 * câte unul pe categorie, fiecare ducând la categoria lui. Fără stări și fără
 * fișă: n-avem ce arăta acolo și nu inventăm.
 */

/** Stânga desenului rămâne fără semne pe ecran lat: acolo stă textul paginii. */
const TEXT_COLUMN = 54;

const DATE = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Bucharest",
});

type Placed = { report: PublicReport; left: number; top: number };

/**
 * Harta nu așteaptă baza. Orașul se desenează imediat, fără semne, cu locul
 * filtrelor și al fișei ținut de schelete; sesizările vin în urmă, din aceeași
 * pagină, și de acolo se țin singure la zi.
 */
export function HeroMap({ reports }: { reports: Promise<PublicReport[]> }) {
  return (
    <Suspense fallback={<HeroMapView reports={[]} pending />}>
      <LiveHeroMap source={reports} />
    </Suspense>
  );
}

function LiveHeroMap({ source }: { source: Promise<PublicReport[]> }) {
  return <HeroMapView reports={useLiveReports(use(source))} />;
}

function HeroMapView({ reports, pending = false }: { reports: PublicReport[]; pending?: boolean }) {
  const placed = useMemo<Placed[]>(
    () =>
      reports.flatMap((report) => {
        const point = projectToCity(report.latitude, report.longitude);
        return point ? [{ report, ...point }] : [];
      }),
    [reports],
  );
  const live = placed.length > 0;

  const [status, setStatus] = useState<ReportStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (placed.find((item) => item.left >= TEXT_COLUMN) ?? placed[0])?.report.id ?? null,
  );

  const shown = useMemo(
    () => (status ? placed.filter((item) => item.report.status === status) : placed),
    [placed, status],
  );
  const selectedIndex = shown.findIndex((item) => item.report.id === selectedId);
  const selected = shown[selectedIndex] ?? shown[0] ?? null;

  const markers = useMemo<CityMarker[]>(() => {
    if (pending) return [];
    if (live) {
      return placed.map((item) => ({
        id: item.report.id,
        left: item.left,
        top: item.top,
        category: item.report.category,
        status: item.report.status,
      }));
    }
    return CITY_PINS.map(([x, y], index) => ({
      id: `decor-${index}`,
      left: (x / CITY_VIEW_WIDTH) * 100,
      top: (y / CITY_VIEW_HEIGHT) * 100,
      category: REPORT_CATEGORIES[index % REPORT_CATEGORIES.length],
      status: null,
    }));
  }, [live, pending, placed]);

  const counts = useMemo(() => {
    const tally = new Map<ReportStatus, number>();
    for (const item of placed) {
      tally.set(item.report.status, (tally.get(item.report.status) ?? 0) + 1);
    }
    return tally;
  }, [placed]);

  const step = (offset: number) => {
    if (shown.length === 0) return;
    const from = selectedIndex < 0 ? 0 : selectedIndex;
    const next = (from + offset + shown.length) % shown.length;
    setSelectedId(shown[next].report.id);
  };

  return (
    <div className="relative h-[30rem] lg:absolute lg:inset-0 lg:h-auto">
      <CityMap
        markers={markers}
        selectedId={selected?.report.id ?? null}
        onSelect={live ? setSelectedId : undefined}
        isDimmed={status ? (marker) => marker.status !== status : undefined}
        clearColumn={TEXT_COLUMN}
      />

      {/* O granulație fină peste toată scena, ca suprafața să nu pară plată. */}
      <div aria-hidden="true" className="backdrop-grain pointer-events-none absolute inset-0" />

      {/* Desenul vine din datele OpenStreetMap, deci sursa stă pe ecran, ca pe harta mare. */}
      <MapAttribution className="absolute bottom-1.5 left-3 z-10 max-lg:top-1.5 max-lg:bottom-auto" />

      {/* Voalul de sub text. Doar pe ecran lat: pe telefon textul stă deasupra hărții. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(100deg,color-mix(in_oklch,var(--background),transparent_10%)_0%,color-mix(in_oklch,var(--background),transparent_22%)_36%,transparent_64%)] lg:block"
      />

      {pending && (
        <div aria-hidden="true">
          <div className="absolute top-4 right-4 hidden gap-1.5 sm:flex">
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
          </div>
          <Skeleton className="absolute right-4 bottom-4 left-4 h-[10.5rem] rounded-2xl sm:left-auto sm:w-[22rem]" />
          <div className={cn(FIGURES_ROW, "gap-10")}>
            <Skeleton className="h-14 w-28" />
            <Skeleton className="h-14 w-28" />
            <Skeleton className="h-14 w-56" />
          </div>
        </div>
      )}

      {live && (
        <HeroFigures
          total={placed.length}
          resolved={counts.get("resolved") ?? 0}
          latest={placed[0]?.report ?? null}
          onOpen={(id) => {
            setStatus(null);
            setSelectedId(id);
          }}
        />
      )}

      {live && (
        <>
          {/* Stările: și legendă, și filtru. Cifrele sunt ale sesizărilor de pe hartă. */}
          <div
            role="group"
            aria-label={t.map.status}
            className="absolute top-4 right-4 left-4 flex flex-wrap justify-end gap-1.5 sm:left-auto"
          >
            <StatusChip
              label={t.map.all}
              count={placed.length}
              active={status === null}
              onClick={() => setStatus(null)}
            />
            {REPORT_STATUSES.filter((value) => counts.has(value)).map((value) => (
              <StatusChip
                key={value}
                label={statusLabel(value)}
                count={counts.get(value) ?? 0}
                color={statusColor[value]}
                active={status === value}
                onClick={() => setStatus(status === value ? null : value)}
              />
            ))}
          </div>

          {selected && (
            <ReportSheet
              report={selected.report}
              position={selectedIndex < 0 ? 1 : selectedIndex + 1}
              total={shown.length}
              onStep={step}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Rândul de cifre: în colțul de jos al coloanei de text, aliniat cu ea. */
const FIGURES_ROW =
  "absolute inset-x-0 bottom-0 mx-auto hidden max-w-6xl items-end px-4 pb-10 sm:px-6 lg:flex";

/**
 * Cifrele hărții, sub textul paginii: câte sesizări sunt, câte s-au rezolvat și
 * care e cea mai nouă. Se schimbă odată cu harta, deci spun starea de acum.
 */
function HeroFigures({
  total,
  resolved,
  latest,
  onOpen,
}: {
  total: number;
  resolved: number;
  latest: PublicReport | null;
  onOpen: (id: string) => void;
}) {
  return (
    <dl className={cn(FIGURES_ROW, "pointer-events-none gap-10")}>
      <Figure value={total} label={t.home.figuresTotal} />
      <Figure value={resolved} label={t.home.figuresResolved} />
      {latest && (
        <div className="border-border pointer-events-auto border-l pl-10">
          <dt className="text-muted-foreground text-sm">{t.home.figuresLatest}</dt>
          <dd className="mt-1.5">
            <button
              type="button"
              onClick={() => onOpen(latest.id)}
              className="group focus-visible:ring-ring/50 flex items-center gap-2.5 rounded-lg text-left focus-visible:ring-3 focus-visible:outline-none"
            >
              <Image
                src={reportIconUrl(latest.category)}
                alt=""
                width={28}
                height={28}
                className="size-7 shrink-0"
              />
              <span className="leading-tight">
                <span className="block font-semibold group-hover:underline group-hover:underline-offset-4">
                  {categoryLabel(latest.category)}
                </span>
                <span className="text-muted-foreground text-sm">
                  {DATE.format(new Date(latest.createdAt))}
                </span>
              </span>
            </button>
          </dd>
        </div>
      )}
    </dl>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="font-display mt-1 text-4xl leading-none font-bold tracking-[-0.02em] tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function StatusChip({
  label,
  count,
  color,
  active,
  onClick,
}: {
  label: string;
  count: number;
  color?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-ring/50 flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold shadow-sm backdrop-blur transition-colors duration-200 focus-visible:ring-3 focus-visible:outline-none",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card/90 hover:border-foreground/30",
      )}
    >
      {color && (
        <span
          aria-hidden="true"
          className="block size-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
      {label}
      <span className={cn("tabular-nums", active ? "opacity-70" : "text-muted-foreground")}>
        {count}
      </span>
    </button>
  );
}

/** Fișa sesizării alese: aceleași lucruri pe care le arată și harta mare. */
function ReportSheet({
  report,
  position,
  total,
  onStep,
}: {
  report: PublicReport;
  position: number;
  total: number;
  onStep: (offset: number) => void;
}) {
  const address = useReportAddress(report.latitude, report.longitude);

  return (
    <article
      aria-live="polite"
      className="border-border bg-card/95 animate-in fade-in slide-in-from-bottom-2 absolute right-4 bottom-4 left-4 rounded-2xl border p-4 shadow-2xl backdrop-blur duration-300 motion-reduce:animate-none sm:left-auto sm:w-[22rem]"
    >
      <header className="flex items-start gap-3">
        <Image
          src={reportIconUrl(report.category)}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h2 className="leading-tight font-semibold">{categoryLabel(report.category)}</h2>
          <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs">
            <span
              aria-hidden="true"
              className="block size-2 rounded-full"
              style={{ backgroundColor: statusColor[report.status] }}
            />
            {statusLabel(report.status)}
            <span aria-hidden="true">·</span>
            {DATE.format(new Date(report.createdAt))}
          </p>
        </div>
      </header>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed">{report.description}</p>

      {/* Rândul adresei își ține înălțimea cât se încarcă, ca fișa să nu tresară. */}
      <p className="text-muted-foreground mt-2 flex h-5 items-center text-sm">
        {address.status === "loading" ? (
          <span className="bg-muted block h-3 w-3/5 animate-pulse rounded motion-reduce:animate-none" />
        ) : address.status === "ready" ? (
          <span className="truncate">{address.label}</span>
        ) : (
          t.map.addressUnavailable
        )}
      </p>

      <footer className="border-border mt-4 flex items-center gap-1 border-t pt-3">
        <button
          type="button"
          aria-label={t.home.sheetPrevious}
          onClick={() => onStep(-1)}
          className="hover:bg-muted focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:ring-3 focus-visible:outline-none"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
        <span className="text-muted-foreground min-w-[3.25rem] text-center text-xs tabular-nums">
          {position} / {total}
        </span>
        <button
          type="button"
          aria-label={t.home.sheetNext}
          onClick={() => onStep(1)}
          className="hover:bg-muted focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:ring-3 focus-visible:outline-none"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>

        <Link
          href={`/harta?categorie=${report.category}`}
          className="group text-primary focus-visible:ring-ring/50 ml-auto inline-flex items-center gap-1.5 rounded-md px-1 text-sm font-semibold focus-visible:ring-3 focus-visible:outline-none"
        >
          {t.home.sheetOpen}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </footer>
    </article>
  );
}
