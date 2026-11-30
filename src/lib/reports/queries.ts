import "server-only";

import {
  PUBLIC_REPORT_COLUMNS,
  PUBLIC_REPORTS_VIEW,
  toPublicReport,
  type PublicReport,
  type PublicReportRow,
} from "@/lib/reports/public";
import { createPublicClient } from "@/lib/supabase/public";

export type { PublicReport };

/**
 * Cât așteaptă serverul baza înainte să renunțe. Pagina nu stă după citire (o
 * primește ca promisiune și arată harta imediat), dar nici nu ținem o conexiune
 * deschisă la nesfârșit: după pragul ăsta, browserul își cere singur lista.
 */
const READ_TIMEOUT_MS = 3000;

/**
 * Every report shown on the map. The city fits comfortably in one request, so
 * the map filters in the browser instead of round-tripping per filter change.
 *
 * The address is not part of it. What a reporter types is a description of where
 * they stood, not a postal address, and it was drifting from the pin they had
 * just dropped. The map is the source of truth for the place: the card asks for
 * the address of the pin's own coordinates when it opens.
 *
 * Retries are off. The client retries a failing read three times with a 1 s, 2 s
 * and 4 s pause, which turned one unreachable database into a seven-second wait
 * for a page that then showed no pins anyway. The browser subscription refreshes
 * the list on its own, so a failed read here costs nothing but the first paint.
 */
export async function listPublicReports(): Promise<PublicReport[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from(PUBLIC_REPORTS_VIEW)
    .select(PUBLIC_REPORT_COLUMNS)
    .order("created_at", { ascending: false })
    .retry(false)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS))
    .returns<PublicReportRow[]>();

  if (error) {
    // An unreachable database must not blank the page: the map still renders,
    // simply without pins, and the empty state explains itself.
    console.error("Nu am putut citi sesizările publice:", error.message);
    return [];
  }

  return (data ?? []).map(toPublicReport);
}
