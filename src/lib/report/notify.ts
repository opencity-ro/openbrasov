import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { sendEmail } from "@/lib/email/send";
import type { ReportCategory } from "@/lib/reports/categories";
import { SITE_URL } from "@/lib/site";

import type { CategorySource } from "./details";
import { composeNotice } from "./notice";
import { formatReference, photosPath } from "./reference";
import { photoPath, REPORT_PHOTOS_BUCKET } from "./submission";

/**
 * Trimite echipei detaliile unei sesizări confirmate, o singură dată: primul
 * apel își ia rândul (`notified_at`), iar dacă emailul nu pleacă, îl lasă
 * liber pentru următoarea confirmare (copia din BCC sau butonul). Fără
 * `REPORT_COPIES_TO` nu trimite nimic.
 */
export async function notifyTeam(admin: SupabaseClient, reportId: string): Promise<void> {
  const to = process.env.REPORT_COPIES_TO;
  if (!to) return;

  const { data: details } = await admin
    .from("report_details")
    .update({ notified_at: new Date().toISOString() })
    .eq("report_id", reportId)
    .is("notified_at", null)
    .select(
      "petitioner_name, category_source, ai_category, checks, short_description, text_author, original_text",
    )
    .maybeSingle<{
      petitioner_name: string;
      category_source: CategorySource;
      ai_category: ReportCategory | null;
      checks: string[];
      short_description: string;
      text_author: "ai" | "template";
      original_text: string;
    }>();
  // Deja trimis, sau o sesizare de dinainte de detalii.
  if (!details) return;
  const release = () =>
    admin.from("report_details").update({ notified_at: null }).eq("report_id", reportId);

  try {
    const [{ data: report }, { data: link }] = await Promise.all([
      admin
        .from("public_reports")
        .select("category, description, address, institution, latitude, longitude")
        .eq("id", reportId)
        .single<{
          category: ReportCategory;
          description: string;
          address: string;
          institution: string;
          latitude: number;
          longitude: number;
        }>(),
      admin
        .from("report_links")
        .select("number, pin, code, photo_type, context_type")
        .eq("report_id", reportId)
        .single<{
          number: number;
          pin: string;
          code: string;
          photo_type: string | null;
          context_type: string | null;
        }>(),
    ]);
    if (!report || !link) throw new Error("sesizarea nu mai există");

    const kinds = [
      ...(link.photo_type
        ? [{ kind: "principala" as const, type: link.photo_type, label: "Poza problemei" }]
        : []),
      ...(link.context_type
        ? [{ kind: "context" as const, type: link.context_type, label: "Poza de context" }]
        : []),
    ];
    const attachments = (
      await Promise.all(
        kinds.map(async ({ kind, type, label }) => {
          const { data } = await admin.storage
            .from(REPORT_PHOTOS_BUCKET)
            .download(photoPath(reportId, kind));
          if (!data) return null;
          const extension = type === "image/webp" ? "webp" : "jpg";
          return {
            filename: `${kind}.${extension}`,
            content: Buffer.from(await data.arrayBuffer()),
            contentType: type,
            cid: `${kind}@openbrasov`,
            label,
          };
        }),
      )
    ).filter((photo) => photo !== null);

    const reference = formatReference(link.number, link.pin);
    const notice = composeNotice({
      reference,
      sentAt: new Date(),
      name: details.petitioner_name,
      category: report.category,
      categorySource: details.category_source,
      aiCategory: details.ai_category,
      checks: details.checks,
      shortDescription: details.short_description,
      textAuthor: details.text_author,
      originalText: details.original_text,
      finalText: report.description,
      address: report.address,
      institution: report.institution,
      point: { latitude: report.latitude, longitude: report.longitude },
      detailsUrl: `${SITE_URL}${photosPath(reference, link.code)}`,
      photos: attachments.map(({ cid, label }) => ({ cid, label })),
    });
    await sendEmail({
      from: "reports",
      to,
      ...notice,
      attachments: attachments.map(({ filename, content, contentType, cid }) => ({
        filename,
        content,
        contentType,
        cid,
      })),
    });
  } catch (error) {
    console.error("Detaliile sesizării nu au putut fi trimise echipei:", error);
    await release();
  }
}
