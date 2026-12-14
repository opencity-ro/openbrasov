import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";

import type { CategorySource } from "./details";
import { coordinates, mapsUrl, type ReportEmail } from "./email";
import type { GeoPoint } from "./photo";

/**
 * Emailul pentru echipă despre o sesizare, ca ciornă (omul și-a deschis emailul
 * gata scris) sau confirmată (spune că l-a trimis): cine a semnat (fără
 * domiciliu), ce, unde, cum s-a ales categoria, bifele, descrierea, poza și
 * textul, cu ce a schimbat omul în textul scris de AI.
 *
 * Scris pentru clienții de email, ca emailul de conectare: tabele și stiluri pe
 * fiecare element. Pozele vin ca atașamente afișate în text (`cid:`).
 */

export type NoticeData = {
  status: "draft" | "confirmed";
  reference: string;
  sentAt: Date;
  name: string;
  category: ReportCategory;
  categorySource: CategorySource;
  aiCategory: ReportCategory | null;
  checks: string[];
  shortDescription: string;
  textAuthor: "ai" | "template";
  originalText: string;
  finalText: string;
  address: string;
  institution: string;
  point: GeoPoint;
  detailsUrl: string;
  /** Emailul către instituție, cu domiciliul ascuns. */
  email: ReportEmail;
  /** Pozele atașate, în ordine: `cid`-ul și ce e fiecare. */
  photos: { cid: string; label: string }[];
  /** Timpii măsurați în pagină, în milisecunde, și nota dată textului AI. */
  categoryMs: number | null;
  textMs: number | null;
  createMs: number | null;
  rating: number | null;
};

/** O durată pe înțeles: „2,4 s” sau „3 min 05 s”. */
export function formatDuration(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
}

/** Timpii și nota, în ordinea pașilor sesizării. */
export function noticeMetrics(data: NoticeData): [string, string][] {
  const ai = data.textAuthor === "ai";
  return [
    [
      "Categoria găsită de AI în",
      data.categoryMs === null ? "AI-ul nu a fost folosit" : formatDuration(data.categoryMs),
    ],
    [
      ai ? "Textul scris de AI în" : "Textul scris după șablon în",
      data.textMs === null ? "Nemăsurat" : formatDuration(data.textMs),
    ],
    [
      "Nota dată textului AI",
      !ai ? "Nu se aplică" : data.rating ? `${data.rating} din 5 stele` : "Necompletată",
    ],
    [
      "Timpul total de creare",
      data.createMs === null ? "Nemăsurat" : formatDuration(data.createMs),
    ],
  ];
}

export type DiffPart = { kind: "same" | "del" | "ins"; text: string };

/**
 * Ce s-a schimbat de la un text la altul, pe cuvinte (cea mai lungă parte
 * comună). Textele au cel mult 4000 de caractere, deci tabelul încape lejer.
 */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push("del", a[i++]);
    else push("ins", b[j++]);
  }
  while (i < a.length) push("del", a[i++]);
  while (j < b.length) push("ins", b[j++]);
  return parts;
}

const sameText = (a: string, b: string) =>
  a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

export function categorySourceText(source: CategorySource, aiCategory: ReportCategory | null) {
  switch (source) {
    case "ai":
      return "Aleasă automat de AI, din poză";
    case "ai_changed":
      return `Propusă de AI („${aiCategory ? categoryLabel(aiCategory) : "?"}”), schimbată de utilizator`;
    case "ai_failed":
      return "AI-ul nu a putut-o alege din poză; aleasă de utilizator";
    case "manual":
      return "Aleasă de utilizator (fără poză, AI-ul nu a fost folosit)";
  }
}

const FONT = "Outfit, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
const MUTED = "#5b636c";

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Textul cu rândurile lui, pentru HTML. */
const lines = (value: string) => escape(value).replace(/\n/g, "<br>");
const paragraphs = (value: string) => lines(value.trim());

const when = (date: Date) =>
  new Intl.DateTimeFormat("ro-RO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Bucharest",
  }).format(date);

export function composeNotice(data: NoticeData): { subject: string; html: string; text: string } {
  const label = categoryLabel(data.category);
  const source = categorySourceText(data.categorySource, data.aiCategory);
  const checks = data.checks.length > 0 ? data.checks.join("; ") : "Nebifat";
  const description = data.shortDescription || "Necompletată";
  const author =
    data.textAuthor === "ai" ? "Scris de AI" : "Scris după șablon (AI-ul nu a fost disponibil)";
  const changed = !sameText(data.originalText, data.finalText);
  const metrics = noticeMetrics(data);
  const status = data.status === "draft" ? "Ciornă" : "Confirmată";
  const statusNote =
    data.status === "draft"
      ? "Omul și-a deschis emailul gata scris; încă n-a confirmat că l-a trimis."
      : "Omul a confirmat că a trimis emailul. Sesizarea e acum pe hartă.";
  const stamp = data.status === "draft" ? "Pregătită" : "Confirmată";
  // Același subiect pentru ciornă și confirmare: stau în același fir.
  const subject = `Sesizarea ${data.reference}: ${label}, ${data.address}`;

  const text = [
    `Sesizarea ${data.reference} · ${status}`,
    statusNote,
    "",
    `${stamp}: ${when(data.sentAt)}`,
    `Semnată de: ${data.name} (domiciliul nu ajunge la noi)`,
    `Instituția: ${data.institution}`,
    `Locul: ${data.address}`,
    `Coordonatele GPS: ${coordinates(data.point)}`,
    `Pe hartă: ${mapsUrl(data.point)}`,
    `Pagina sesizării: ${data.detailsUrl}`,
    "",
    `Categoria: ${label}`,
    `Cum a fost aleasă: ${source}`,
    `Opțiuni bifate: ${checks}`,
    `Descrierea scurtă: ${description}`,
    `Fotografii: ${data.photos.length > 0 ? data.photos.map((photo) => photo.label).join(", ") + " (atașate)" : "Fără fotografii"}`,
    "",
    `Textul sesizării: ${author}; ${changed ? "modificat de utilizator" : "nemodificat de utilizator"}.`,
    "",
    ...(changed
      ? ["Textul inițial:", data.originalText.trim(), "", "Textul trimis:", data.finalText.trim()]
      : [data.finalText.trim()]),
    "",
    "Timpi și notă:",
    ...metrics.map(([name, value]) => `${name}: ${value}`),
    "",
    "Emailul către instituție (domiciliul ascuns):",
    `Către: ${data.email.to.join(", ")}`,
    `Subiect: ${data.email.subject}`,
    "",
    data.email.body,
  ].join("\n");

  const row = (name: string, value: string) =>
    `<tr><td style="padding:8px 16px 8px 0;vertical-align:top;width:170px;font-size:13px;color:${MUTED};">${name}</td><td style="padding:8px 0;vertical-align:top;font-size:15px;line-height:1.5;color:#14171a;">${value}</td></tr>`;
  const link = (href: string, value: string) =>
    `<a href="${escape(href)}" style="color:#078037;font-weight:600;">${escape(value)}</a>`;
  const section = (title: string, body: string) =>
    `<tr><td class="pad" style="padding:24px 36px 0;"><h2 style="margin:0 0 8px;font-family:${FONT};font-size:17px;font-weight:700;color:#14171a;">${title}</h2>${body}</td></tr>`;
  const table = (rows: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:${FONT};">${rows}</table>`;
  const badge = (value: string, color: string) =>
    `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:${color};font-size:13px;font-weight:600;">${escape(value)}</span>`;

  const diff = wordDiff(data.originalText.trim(), data.finalText.trim())
    .map(({ kind, text: part }) =>
      kind === "same"
        ? lines(part)
        : kind === "del"
          ? `<del style="background:#fde2e1;color:#a4161a;">${lines(part)}</del>`
          : `<ins style="background:#dcf3e3;color:#0a5c2b;text-decoration:none;">${lines(part)}</ins>`,
    )
    .join("");
  const box = (body: string) =>
    `<div style="padding:16px 18px;background:#f6f8f7;border:1px solid #e1e6e3;border-radius:12px;font-family:${FONT};font-size:15px;line-height:1.6;color:#14171a;">${body}</div>`;

  const photos =
    data.photos.length > 0
      ? data.photos
          .map(
            (photo) =>
              `<p style="margin:0 0 6px;font-size:13px;color:${MUTED};">${escape(photo.label)}</p><img src="cid:${photo.cid}" alt="${escape(photo.label)}" width="568" style="display:block;width:100%;max-width:568px;height:auto;border-radius:12px;border:1px solid #e1e6e3;margin:0 0 16px;">`,
          )
          .join("")
      : `<p style="margin:0;font-size:15px;color:${MUTED};">Fără fotografii.</p>`;

  const html = `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(subject)}</title>
<style>@media (max-width: 640px) { .card { border-radius: 0 !important; } .pad { padding-left: 20px !important; padding-right: 20px !important; } }</style>
</head>
<body style="margin:0;padding:0;background:#eef1ef;font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1ef;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="card" style="max-width:640px;background:#ffffff;border:1px solid #dfe4e0;border-radius:20px;color:#14171a;font-family:${FONT};">
    <tr><td class="pad" style="padding:22px 36px;background:#14171a;border-radius:20px 20px 0 0;">
      <p style="margin:0;font-size:13px;letter-spacing:0.4px;text-transform:uppercase;color:#9aa5a0;">Open Brașov · sesizare · ${status.toLowerCase()}</p>
      <h1 style="margin:6px 0 0;font-size:24px;line-height:1.25;font-weight:800;color:#ffffff;">${escape(data.reference)} · ${escape(label)}</h1>
    </td></tr>
    ${section(
      "Sesizarea",
      table(
        row(
          "Status",
          `${badge(status, data.status === "draft" ? "#fff1d6" : "#dcf3e3")}<br><span style="font-size:13px;color:${MUTED};">${escape(statusNote)}</span>`,
        ) +
          row(stamp, escape(when(data.sentAt))) +
          row(
            "Semnată de",
            `${escape(data.name)} <span style="color:${MUTED};font-size:13px;">(domiciliul nu ajunge la noi)</span>`,
          ) +
          row("Instituția", escape(data.institution)) +
          row("Locul", escape(data.address)) +
          row(
            "Coordonatele GPS",
            `${escape(coordinates(data.point))}<br>${link(mapsUrl(data.point), "Deschide în Google Maps")}`,
          ) +
          row("Pagina sesizării", link(data.detailsUrl, data.detailsUrl)),
      ),
    )}
    ${section(
      "Ce a ales omul",
      table(
        row(
          "Categoria",
          `<strong>${escape(label)}</strong><br><span style="font-size:13px;color:${MUTED};">${escape(source)}</span>`,
        ) +
          row(
            "Opțiuni bifate",
            data.checks.length > 0
              ? data.checks.map(escape).join("<br>")
              : `<span style="color:${MUTED};">Nebifat</span>`,
          ) +
          row(
            "Descrierea scurtă",
            data.shortDescription
              ? paragraphs(data.shortDescription)
              : `<span style="color:${MUTED};">Necompletată</span>`,
          ),
      ),
    )}
    ${section("Fotografii", photos)}
    ${section(
      "Textul sesizării",
      `<p style="margin:0 0 12px;">${badge(author, "#eef1ef")} ${changed ? badge("Modificat de utilizator", "#fff1d6") : badge("Nemodificat", "#dcf3e3")}</p>` +
        (changed
          ? `<p style="margin:0 0 8px;font-size:13px;color:${MUTED};">Ce a schimbat omul (<span style="background:#fde2e1;color:#a4161a;">șters</span>, <span style="background:#dcf3e3;color:#0a5c2b;">adăugat</span>):</p>${box(diff)}<p style="margin:16px 0 8px;font-size:13px;color:${MUTED};">Textul trimis:</p>${box(paragraphs(data.finalText))}`
          : box(paragraphs(data.finalText))),
    )}
    ${section(
      "Timpi și notă",
      table(metrics.map(([name, value]) => row(escape(name), escape(value))).join("")),
    )}
    ${section(
      "Emailul către instituție",
      `<p style="margin:0 0 8px;font-size:13px;color:${MUTED};">Exact cum se deschide în aplicația de mail a omului; domiciliul e ascuns.</p>` +
        table(
          row("Către", escape(data.email.to.join(", "))) +
            row("Subiect", escape(data.email.subject)),
        ) +
        `<div style="height:12px;"></div>` +
        box(paragraphs(data.email.body)),
    )}
    <tr><td class="pad" style="padding:28px 36px 32px;"><p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">Email intern Open Brașov, trimis automat: o dată când sesizarea e pregătită (ciornă) și încă o dată când omul confirmă că a trimis-o.</p></td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
