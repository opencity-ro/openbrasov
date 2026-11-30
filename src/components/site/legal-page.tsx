import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export type LegalSection = { title: string; body: React.ReactNode };

/** Adresa la care oamenii ne scriu despre cont, date și orice problemă legală. */
export const LEGAL_CONTACT = "openbrasov@gmail.com";

/**
 * Pagina comună pentru Termeni și Politica de confidențialitate: titlu, data
 * ultimei actualizări și secțiuni scurte. Data se scrie în ziua în care textul
 * se schimbă, nu se calculează: e un angajament, nu o informație tehnică.
 */
export function LegalPage({
  title,
  updated,
  sections,
}: {
  title: string;
  /** Data ultimei schimbări, ca `AAAA-LL-ZZ`. */
  updated: string;
  sections: LegalSection[];
}) {
  const date = new Intl.DateTimeFormat("ro-RO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Bucharest",
  }).format(new Date(`${updated}T12:00:00Z`));

  return (
    <>
      <SiteHeader />
      <main id="continut" className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-balance sm:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">Ultima actualizare: {date}</p>

        <div className="mt-10 space-y-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold">{section.title}</h2>
              <div className="text-muted-foreground [&_a]:text-foreground [&_a:hover]:text-primary [&_strong]:text-foreground mt-3 space-y-3 leading-relaxed text-pretty [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
