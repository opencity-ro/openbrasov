import "server-only";

import { cache } from "react";

import type { ReportCategory } from "@/lib/reports/categories";
import { createAdminClient } from "@/lib/supabase/admin";

import { formatReference } from "./reference";
import { findByReference } from "./submission";

/**
 * O sesizare confirmată, după ID-ul ei, pentru linkul pe care omul îl dă mai
 * departe. Una neconfirmată nu se arată: ea se vede doar prin linkul din email.
 */
export const loadSharedReport = cache(async (ref: string) => {
  const admin = createAdminClient();
  const link = await findByReference(admin, ref);
  if (!link) return null;

  const [{ data: report }, { data: state }] = await Promise.all([
    admin
      .from("public_reports")
      .select("category, address, latitude, longitude, created_at")
      .eq("id", link.reportId)
      .maybeSingle<{
        category: ReportCategory;
        address: string;
        latitude: number;
        longitude: number;
        created_at: string;
      }>(),
    admin.from("reports").select("sent_at").eq("id", link.reportId).maybeSingle(),
  ]);
  if (!report || !state?.sent_at) return null;

  const photo = `/api/sesizare/poza/${link.reportId}`;
  return {
    ...report,
    id: link.reportId,
    hasPhoto: Boolean(link.photoType),
    reference: formatReference(link.number, link.pin),
    photos: [
      ...(link.photoType ? [photo] : []),
      ...(link.photoType && link.contextType ? [`${photo}?fel=context`] : []),
    ],
  };
});
