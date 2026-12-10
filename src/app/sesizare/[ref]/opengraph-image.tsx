import { ImageResponse } from "next/og";
import sharp from "sharp";

import { t } from "@/lib/messages";
import { loadSharedReport } from "@/lib/report/shared-report";
import { photoPath, REPORT_PHOTOS_BUCKET } from "@/lib/report/submission";
import { categoryColor, categoryLabel } from "@/lib/reports/categories";
import { createAdminClient } from "@/lib/supabase/admin";

export const alt = "Sesizare trimisă prin Open Brașov";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Aceleași căi ca în `src/app/icon.svg`; cardul nu are acces la componente. */
const MARK =
  "M11 2H21A7 7 0 0 1 28 9V19A7 7 0 0 1 21 26L17.1 28.9A1.1 1.1 0 0 1 14.9 28.9L11 26A7 7 0 0 1 4 19V9A7 7 0 0 1 11 2ZM9.4 14a6.6 6.6 0 1 0 13.2 0a6.6 6.6 0 1 0-13.2 0";
const MARK_PIP = "M10.8 14a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0-10.4 0";
const PHOTO_WIDTH = 560;

/** Poza principală ca JPEG: cardul nu citește WebP. */
async function photoOf(id: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .storage.from(REPORT_PHOTOS_BUCKET)
    .download(photoPath(id, "principala"));
  if (!data) return null;
  const jpeg = await sharp(Buffer.from(await data.arrayBuffer()))
    .resize(PHOTO_WIDTH, size.height, { fit: "cover" })
    .jpeg({ quality: 80 })
    .toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

/**
 * Cardul care apare când linkul sesizării e dat mai departe: poza problemei în
 * stânga, ce și unde în dreapta, pe aceeași pânză închisă ca restul site-ului.
 */
export default async function Image({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const report = await loadSharedReport(ref);
  const photo = report?.hasPhoto ? await photoOf(report.id).catch(() => null) : null;
  const color = report ? categoryColor[report.category] : "#08a045";

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#14171a" }}>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- cardul e desenat de Satori
        <img src={photo} alt="" width={PHOTO_WIDTH} height={size.height} />
      )}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          color: "#e9ecef",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="40" height="40" viewBox="0 0 32 32">
            <path fill="#08a045" fillRule="evenodd" d={MARK} />
            <path fill="#d65108" d={MARK_PIP} />
          </svg>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{t.brand.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontSize: 26,
              color: "#9ba2ab",
            }}
          >
            <div style={{ width: 18, height: 18, borderRadius: 9, background: color }} />
            {t.report.publicPage.shareKicker}
          </div>
          <div style={{ fontSize: photo ? 54 : 68, fontWeight: 700, lineHeight: 1.1 }}>
            {report ? categoryLabel(report.category) : t.home.title}
          </div>
          {report && (
            <div style={{ fontSize: 30, color: "#c4c9cf", lineHeight: 1.3 }}>{report.address}</div>
          )}
        </div>
        <div style={{ display: "flex", height: 6, width: 140, background: color }} />
      </div>
    </div>,
    size,
  );
}
