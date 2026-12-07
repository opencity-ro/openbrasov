import { NextResponse, type NextRequest } from "next/server";

import { photoPath, REPORT_PHOTOS_BUCKET } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Poza unei sesizări de pe hartă (`?fel=context` pentru poza de context). Doar
 * a celor confirmate: una neconfirmată nu se vede decât prin linkul din email.
 */

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const missing = () => new NextResponse(null, { status: 404 });

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!UUID.test(id)) return missing();
  const kind = request.nextUrl.searchParams.get("fel") === "context" ? "context" : "principala";

  const admin = createAdminClient();
  const { data: report } = await admin
    .from("reports")
    .select("id")
    .eq("id", id)
    .not("sent_at", "is", null)
    .maybeSingle();
  if (!report) return missing();

  const { data: file } = await admin.storage
    .from(REPORT_PHOTOS_BUCKET)
    .download(photoPath(id, kind));
  if (!file) return missing();

  return new NextResponse(file, {
    headers: {
      "Content-Type": file.type || "image/webp",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
