"use client";

import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";

import {
  PUBLIC_REPORT_COLUMNS,
  PUBLIC_REPORTS_VIEW,
  toPublicReport,
  type PublicReport,
  type PublicReportRow,
} from "./public";

/** O rafală de schimbări (un import, o actualizare în masă) devine o singură citire. */
const REFRESH_DELAY_MS = 250;

/** Fiecare abonare are canalul ei; un nume refolosit ar primi canalul pe care cleanup-ul abia îl închide. */
let channelCount = 0;

/**
 * Sesizările publice, ținute la zi cât timp pagina e deschisă.
 *
 * Pornește cu lista primită de la server și ascultă schimbările din tabelul de
 * sesizări prin Supabase Realtime. Semnalul nu e folosit ca atare: la fiecare
 * schimbare recitim vederea publică, singura care știe să mascheze autorul.
 * Recitim și când abonarea devine activă (prinde ce s-a schimbat între randarea
 * de pe server și conectare, sau după o reconectare) și când fila redevine
 * vizibilă, fiindcă browserele adorm conexiunile din filele ascunse.
 */
export function useLiveReports(initial: PublicReport[]): PublicReport[] {
  const [reports, setReports] = useState(initial);

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest = 0;
    let disposed = false;

    const load = async () => {
      const ticket = ++latest;
      const { data, error } = await supabase
        .from(PUBLIC_REPORTS_VIEW)
        .select(PUBLIC_REPORT_COLUMNS)
        .order("created_at", { ascending: false })
        .retry(false)
        .returns<PublicReportRow[]>();

      // Contează doar ultimul răspuns: unul mai vechi, sosit târziu, ar aduce
      // înapoi o listă depășită. O citire eșuată lasă harta cum era.
      if (disposed || ticket !== latest || error || !data) return;
      setReports(data.map(toPublicReport));
    };

    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), REFRESH_DELAY_MS);
    };

    const channel = supabase
      .channel(`public-reports-${++channelCount}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, []);

  return reports;
}
