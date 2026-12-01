import "server-only";

/**
 * Emailul de conectare: codul, linkul și o notă de siguranță.
 *
 * Scris pentru clienții de email, nu pentru browser: tabele, stiluri pe fiecare
 * element, o imagine PNG pentru siglă. Fontul site-ului (Outfit) apare acolo
 * unde clientul încarcă fonturi (Apple Mail, iOS); în rest, fontul sistemului.
 */

/** Adresa publică a site-ului, pentru linkul din subsol. */
const SITE = "https://www.openbrasov.ro";
const FONT = "Outfit, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";

/**
 * Codul pe căsuțe, ca pe pagina de conectare: câte o celulă pe caracter, în
 * două grupe. Tabelele sunt singurul aranjament pe care îl respectă toți
 * clienții de email; un rând de text cu spații s-ar fi rupt pe telefoane.
 */
function codeCells(code: string): string {
  const half = Math.ceil(code.length / 2);
  const cell = (char: string) =>
    `<td align="center" class="cell" style="width:44px;height:56px;background:#ffffff;border:1px solid #cfe5d5;border-radius:10px;font-family:${FONT};font-size:28px;font-weight:700;line-height:56px;color:#0a5c2b;">${char}</td>`;
  // Spațiile și liniuța dintre căsuțe nu conțin text: liniuța e desenată, nu
  // scrisă. Copiat din email, codul iese fără semne între caractere.
  const gap = '<td style="width:8px;font-size:0;line-height:0;"></td>';
  const dash =
    '<td style="width:24px;"><div style="width:12px;height:2px;margin:0 auto;background:#9aa5a0;border-radius:1px;font-size:0;line-height:0;"></div></td>';
  const group = (chars: string[]) => chars.map(cell).join(gap);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>${group([...code.slice(0, half)])}${dash}${group([...code.slice(half)])}</tr></table>`;
}

/** Codul în două grupe egale, mai ușor de citit și de copiat. */
function spaced(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function loginEmail({
  code,
  link,
  minutes,
  origin,
}: {
  code: string;
  link: string;
  minutes: number;
  /** Site-ul care trimite emailul; de aici se încarcă sigla, deci merge și local. */
  origin: string;
}): { subject: string; html: string; text: string } {
  const shown = spaced(code);
  const href = escape(link);

  const subject = `${shown} este codul tău de conectare la Open Brașov`;

  const text = [
    "Open Brașov",
    "",
    `Codul tău de conectare: ${shown}`,
    `Este valabil ${minutes} minute și poate fi folosit o singură dată.`,
    "",
    "Sau intră direct, din acest dispozitiv:",
    link,
    "",
    "Nu ai cerut acest cod? Poți ignora emailul: fără cod sau link, nimeni nu poate intra în contul tău. Nu îți vom cere niciodată codul prin telefon sau mesaj.",
    "",
    "Open Brașov · platformă civică independentă pentru Brașov",
    SITE,
  ].join("\n");

  const html = `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${escape(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
<style>
  @media (max-width: 520px) {
    .card { border-radius: 0 !important; border-left: 0 !important; border-right: 0 !important; }
    .pad { padding-left: 24px !important; padding-right: 24px !important; }
    .cell { width: 38px !important; height: 50px !important; line-height: 50px !important; font-size: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#eef1ef;font-family:${FONT};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Codul tău este ${shown}. Îl poți folosi o singură dată.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1ef;">
<tr><td align="center" style="padding:40px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="card" style="max-width:520px;background:#ffffff;border:1px solid #dfe4e0;border-radius:20px;color:#14171a;font-family:${FONT};">
    <tr><td class="pad" style="padding:22px 36px;background:#14171a;border-radius:20px 20px 0 0;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;padding-right:10px;"><img src="${escape(origin)}/email/logo.png" width="32" height="32" alt="" style="display:block;border:0;"></td>
        <td style="vertical-align:middle;font-family:${FONT};font-size:18px;font-weight:700;letter-spacing:-0.2px;color:#ffffff;">Open Brașov</td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" style="padding:36px 36px 8px;">
      <h1 style="margin:0;font-family:${FONT};font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.4px;">Codul tău de conectare</h1>
      <p style="margin:12px 0 0;font-family:${FONT};font-size:16px;line-height:1.6;color:#4a525c;">Introdu codul de mai jos pe pagina de conectare. Este valabil ${minutes} minute și poate fi folosit o singură dată.</p>
    </td></tr>
    <tr><td class="pad" style="padding:24px 36px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td align="center" style="padding:22px 12px 18px;background:#f2f7f3;border:1px solid #cfe5d5;border-radius:16px;">
          ${codeCells(code)}
          <p style="margin:14px 0 0;font-family:${FONT};font-size:12px;letter-spacing:0.2px;color:#5b636c;">Valabil ${minutes} minute &middot; o singură folosire</p>
        </td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" align="center" style="padding:20px 36px 4px;">
      <p style="margin:0;font-family:${FONT};font-size:14px;color:#5b636c;">Sau intră direct, din acest dispozitiv:</p>
    </td></tr>
    <tr><td class="pad" align="center" style="padding:12px 36px 32px;">
      <a href="${href}" style="display:inline-block;padding:14px 32px;background:#078037;border-radius:12px;color:#ffffff;font-family:${FONT};font-size:16px;font-weight:600;text-decoration:none;">Intră în cont</a>
    </td></tr>
    <tr><td class="pad" style="padding:0 36px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="border-top:1px solid #e6e9e7;padding-top:20px;">
          <p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.6;color:#5b636c;">Nu ai cerut acest cod? Poți ignora emailul: fără cod sau link, nimeni nu poate intra în contul tău. Nu îți vom cere niciodată codul prin telefon sau mesaj.</p>
        </td>
      </tr></table>
    </td></tr>
  </table>
  <p style="margin:20px 0 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#545c65;">Open Brașov · platformă civică independentă pentru Brașov<br><a href="${SITE}" style="color:#4a525c;">openbrasov.ro</a></p>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
