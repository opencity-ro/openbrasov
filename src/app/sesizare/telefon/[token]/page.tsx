import type { Metadata } from "next";

import { PhoneUpload } from "@/components/report/phone-upload";
import { t } from "@/lib/messages";
import { phoneLinkUploads, readPhoneLink } from "@/lib/report/phone-link";

export const metadata: Metadata = {
  title: t.report.phone.pageTitle,
  robots: { index: false },
  // Linkul e secret: nu pleacă mai departe nici măcar ca sursă a unei cereri.
  referrer: "no-referrer",
};

/**
 * Pagina deschisă de pe telefon, din codul QR de pe calculator. Fără antet și
 * fără meniu: un singur lucru de făcut, trimiterea pozei.
 */
export default async function PhonePhotoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = readPhoneLink(token);
  // Pozele deja trimise prin link: după un refresh nu se mai poate trece de două.
  const uploaded = link ? await phoneLinkUploads(link.id).catch(() => 0) : 0;
  return (
    <main
      id="continut"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10"
    >
      <PhoneUpload token={token} expiresAt={link?.expiresAt ?? null} uploaded={uploaded} />
    </main>
  );
}
