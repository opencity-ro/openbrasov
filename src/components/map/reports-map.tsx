"use client";

import { MapPinned } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ToastIcon } from "@/components/ui/sonner";
import { t } from "@/lib/messages";
import {
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  type ReportCategory,
  type ReportStatus,
} from "@/lib/reports/categories";
import type { PublicReport } from "@/lib/reports/public";
import { useLiveReports } from "@/lib/reports/use-live-reports";

import { BrasovMap } from "./brasov-map";
import { ReportCard } from "./report-card";
import { ReportFocus } from "./report-focus";
import { ReportFiltersBar, type ReportFilters } from "./report-filters";
import { ReportsLayer } from "./reports-layer";

const STATUS_PARAM = "stare";
const CATEGORY_PARAM = "categorie";

/** Cât stă anunțul de hartă goală înainte să plece singur. */
const EMPTY_NOTICE_MS = 6000;

function readList<T extends string>(raw: string | null, allowed: readonly T[]): T[] {
  if (!raw) return [];
  const values = raw.split(",");
  return allowed.filter((value) => values.includes(value));
}

/**
 * Harta cu sesizări.
 *
 * Filtrele stau în adresă, nu doar în memoria paginii: o hartă filtrată pe
 * „gropi nerezolvate" e exact lucrul pe care vrei să-l trimiți cuiva, iar un
 * link care se deschide altfel decât arăta la tine nu ajută pe nimeni.
 *
 * Harta nu așteaptă sesizările. Serverul trimite citirea ca promisiune: orașul
 * se desenează imediat, bara de filtre stă în schelet până sosește lista, iar
 * pinii apar peste o hartă deja vie. De acolo încolo lista se ține singură la zi.
 */
export function ReportsMap({ reports }: { reports: Promise<PublicReport[]> }) {
  return (
    <BrasovMap className="absolute inset-0">
      <Suspense fallback={<ReportsPending />}>
        <LiveReports source={reports} />
      </Suspense>
    </BrasovMap>
  );
}

/** Filtrele citite din adresă, aceleași pentru schelet și pentru harta gata. */
function useUrlFilters() {
  const params = useSearchParams();
  const filters = useMemo<ReportFilters>(
    () => ({
      statuses: readList<ReportStatus>(params.get(STATUS_PARAM), REPORT_STATUSES),
      categories: readList<ReportCategory>(params.get(CATEGORY_PARAM), REPORT_CATEGORIES),
    }),
    [params],
  );
  return { params, filters };
}

const ignore = () => {};

/** Bara de filtre la locul ei, cu stările deja alese, doar că încă inertă. */
function ReportsPending() {
  const { filters } = useUrlFilters();
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 p-3 sm:p-4">
      <ReportFiltersBar filters={filters} onChange={ignore} visibleCount={0} pending />
    </div>
  );
}

function LiveReports({ source }: { source: Promise<PublicReport[]> }) {
  const reports = useLiveReports(use(source));
  const { params, filters } = useUrlFilters();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const applyFilters = useCallback(
    (next: ReportFilters) => {
      const query = new URLSearchParams(params.toString());
      const set = (key: string, values: string[]) =>
        values.length > 0 ? query.set(key, values.join(",")) : query.delete(key);

      set(STATUS_PARAM, next.statuses);
      set(CATEGORY_PARAM, next.categories);

      // Istoria nativă, nu routerul: filtrele lucrează pe lista deja încărcată,
      // deci n-au de ce să ceară pagina din nou de la server. Next ține
      // `useSearchParams` la zi și pentru schimbările făcute așa.
      const search = query.toString();
      window.history.replaceState(null, "", search ? `?${search}` : "/harta");
    },
    [params],
  );

  const visible = useMemo(
    () =>
      reports.filter(
        (report) =>
          (filters.statuses.length === 0 || filters.statuses.includes(report.status)) &&
          (filters.categories.length === 0 || filters.categories.includes(report.category)),
      ),
    [reports, filters],
  );

  const selected = useMemo(
    () => visible.find((report) => report.id === selectedId) ?? null,
    [visible, selectedId],
  );

  /**
   * Harta goală se anunță o dată, ca un mesaj care apare jos și pleacă
   * singur. Un card fix ar sta peste oraș la nesfârșit, deși nu are ce adăuga
   * după ce l-ai citit o dată.
   */
  const announced = useRef(false);
  useEffect(() => {
    if (announced.current || reports.length > 0) return;
    announced.current = true;

    // O veste neutră, nu o eroare: pin obișnuit, pe tonul mărcii.
    toast(t.map.emptyTitle, {
      description: t.map.emptyBody,
      icon: <ToastIcon icon={MapPinned} tone="success" />,
      duration: EMPTY_NOTICE_MS,
    });
  }, [reports.length]);

  return (
    <>
      <ReportsLayer reports={visible} onSelect={setSelectedId} />
      <ReportFocus selected={selected} />

      {/* Deasupra hărții, dar sub controalele ei, care stau pe margini. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 p-3 sm:p-4">
        <ReportFiltersBar filters={filters} onChange={applyFilters} visibleCount={visible.length} />

        {visible.length === 0 && reports.length > 0 && (
          <p
            role="status"
            className="bg-card border-border pointer-events-auto rounded-full border px-4 py-2 text-sm shadow-md"
          >
            {t.map.noMatch}
          </p>
        )}
      </div>

      {selected && <ReportCard report={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}
