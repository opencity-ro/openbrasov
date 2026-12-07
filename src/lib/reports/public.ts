import type { ReportCategory, ReportStatus } from "@/lib/reports/categories";

/**
 * O sesizare așa cum apare pe harta publică. Fișierul e comun serverului și
 * browserului: prima listă vine de la server, actualizările le cere browserul,
 * iar amândouă trec prin aceeași formă.
 */
export type PublicReport = {
  id: string;
  category: ReportCategory;
  status: ReportStatus;
  description: string;
  latitude: number;
  longitude: number;
  institution: string | null;
  createdAt: string;
  resolvedAt: string | null;
  authorLabel: string | null;
  /** Are poză la noi, servită prin `/api/sesizare/poza/{id}`. */
  hasPhoto: boolean;
};

export type PublicReportRow = {
  id: string;
  category: ReportCategory;
  status: ReportStatus;
  description: string;
  latitude: number;
  longitude: number;
  institution: string | null;
  created_at: string;
  resolved_at: string | null;
  author_label: string | null;
  has_photo: boolean;
};

export const PUBLIC_REPORTS_VIEW = "public_reports";

export const PUBLIC_REPORT_COLUMNS =
  "id, category, status, description, latitude, longitude, institution, created_at, resolved_at, author_label, has_photo";

export function toPublicReport(row: PublicReportRow): PublicReport {
  return {
    id: row.id,
    category: row.category,
    status: row.status,
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    institution: row.institution,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    authorLabel: row.author_label,
    hasPhoto: row.has_photo === true,
  };
}
