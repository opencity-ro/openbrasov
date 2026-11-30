import type { Metadata } from "next";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.legal.privacyTitle,
  description: "Ce date personale folosește Open Brașov, de ce și ce drepturi ai.",
};

const CONTACT = "openbrasov@gmail.com";

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Cine suntem",
    body: (
      <p>
        Open Brașov este un proiect civic independent, neafiliat Primăriei Brașov sau altei
        instituții publice. Pentru orice întrebare despre datele tale ne scrii la{" "}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    ),
  },
  {
    title: "Ce date folosim",
    body: (
      <ul>
        <li>
          <strong>Adresa de email</strong>, când te conectezi cu un link primit pe email.
        </li>
        <li>
          <strong>Numele, adresa de email și poza de profil</strong> din contul Google, când te
          conectezi cu Google.
        </li>
        <li>
          <strong>Date tehnice strict necesare</strong> funcționării, cum ar fi cookie-ul care te
          ține conectat.
        </li>
      </ul>
    ),
  },
  {
    title: "De ce le folosim",
    body: (
      <p>
        Doar ca să-ți creăm contul, să te conectăm și să-ți arătăm datele contului. Pe hartă, numele
        tău nu apare întreg, ci mascat. Nu vindem date, nu le folosim pentru reclame și nu facem
        profiluri de utilizator.
      </p>
    ),
  },
  {
    title: "Datele primite de la Google",
    body: (
      <p>
        Folosim numele, adresa de email și poza de profil primite de la Google numai pentru
        autentificare și pentru afișarea contului tău. Folosirea informațiilor primite prin
        API-urile Google respectă{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , inclusiv cerințele de utilizare limitată (Limited Use).
      </p>
    ),
  },
  {
    title: "Cu cine le împărțim",
    body: (
      <p>
        Datele sunt stocate la furnizorii care găzduiesc serviciul (baza de date, autentificarea și
        site-ul), care le prelucrează doar în numele nostru. Unii pot prelucra date și în afara
        Spațiului Economic European, cu garanțiile prevăzute de GDPR. Nu transmitem datele altor
        terți, cu excepția cazurilor cerute de lege.
      </p>
    ),
  },
  {
    title: "Cookie-uri",
    body: (
      <p>
        Folosim doar cookie-urile necesare pentru a te ține conectat. Nu folosim cookie-uri de
        analiză sau de publicitate.
      </p>
    ),
  },
  {
    title: "Cât le păstrăm",
    body: (
      <p>
        Cât timp ai cont. Dacă ne ceri ștergerea contului, datele lui se șterg, cu excepția celor pe
        care legea ne obligă să le păstrăm.
      </p>
    ),
  },
  {
    title: "Drepturile tale",
    body: (
      <p>
        Ai dreptul să afli ce date avem despre tine, să le corectezi, să le ștergi, să le primești
        într-un format portabil și să te opui prelucrării lor. Pentru oricare dintre ele, scrie-ne
        la <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Poți depune și o plângere la Autoritatea
        Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (
        <a href="https://www.dataprotection.ro">dataprotection.ro</a>).
      </p>
    ),
  },
  {
    title: "Modificări",
    body: <p>Dacă schimbăm politica, actualizăm această pagină și data de mai sus.</p>,
  },
];

const UPDATED = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Bucharest",
}).format(new Date("2026-11-30T12:00:00Z"));

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main id="continut" className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-balance sm:text-4xl">
          {t.legal.privacyTitle}
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">Ultima actualizare: {UPDATED}</p>

        <div className="mt-10 space-y-9">
          {SECTIONS.map((section) => (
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
