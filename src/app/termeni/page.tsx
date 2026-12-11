import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_CONTACT, LegalPage, type LegalSection } from "@/components/site/legal-page";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.legal.termsTitle,
  description: "Regulile de folosire a platformei Open Brașov.",
};

/*
 * Termenii descriu doar ce face platforma acum. Orice funcție nouă care schimbă
 * ce poate face un om aici vine cu secțiunea ei, în același PR.
 */
const SECTIONS: LegalSection[] = [
  {
    title: "Despre Open Brașov",
    body: (
      <p>
        Open Brașov este o platformă civică gratuită și independentă, care arată pe o hartă publică
        probleme semnalate în Brașov. Nu este un serviciu public, nu este afiliată Primăriei Brașov
        sau altei instituții și nu vorbește în numele lor. Nu garantăm că o instituție va răspunde
        sau că o problemă va fi rezolvată.
      </p>
    ),
  },
  {
    title: "Acceptarea termenilor",
    body: (
      <p>
        Folosind site-ul, ești de acord cu acești termeni și cu{" "}
        <Link href="/confidentialitate">Politica de confidențialitate</Link>. Dacă nu ești de acord,
        te rugăm să nu folosești platforma.
      </p>
    ),
  },
  {
    title: "Contul tău",
    body: (
      <>
        <p>
          Te poți conecta cu un cod sau un link primit pe email ori cu contul Google. Conectările pe
          aceeași adresă de email duc în același cont. Răspunzi de accesul la adresa de email sau la
          contul Google folosit. Din profil poți deconecta contul Google și îți poți șterge oricând
          contul.
        </p>
        <p>
          Numele din cont este prenumele și numele tău real, scrise cu litere (cu cratimă, apostrof
          sau spațiu între părți). Nu poate fi vulgar, jignitor, nu poate incita la ură și nu se
          poate da drept Open Brașov sau o autoritate. După prima conectare nu se mai schimbă din
          cont; pentru o corectură ne scrii la adresa de contact.
        </p>
      </>
    ),
  },
  {
    title: "Folosirea corectă",
    body: (
      <>
        <p>Când folosești platforma, te angajezi să nu:</p>
        <ul>
          <li>o folosești în scopuri ilegale sau ca să hărțuiești ori să defăimezi pe cineva;</li>
          <li>alegi un nume afișat jignitor sau care se dă drept altcineva;</li>
          <li>încerci să obții acces neautorizat la conturi, date sau sisteme;</li>
          <li>
            îi perturbi funcționarea, inclusiv prin cereri automate în volum mare sau prin ocolirea
            limitărilor tehnice.
          </li>
        </ul>
        <p>
          Putem limita, suspenda sau închide accesul unui cont care încalcă aceste reguli și putem
          elimina conținutul care încalcă legea sau acești termeni.
        </p>
      </>
    ),
  },
  {
    title: "Informațiile de pe hartă",
    body: (
      <p>
        Informațiile de pe hartă au caracter informativ. Adresele sunt deduse automat din poziția pe
        hartă și pot fi aproximative, iar starea unei sesizări poate să nu fie la zi. Nu folosi
        platforma pentru urgențe: în caz de pericol, sună la 112.
      </p>
    ),
  },
  {
    title: "Textul propus automat",
    body: (
      <p>
        Când faci o sesizare, categoria problemei și textul sesizării sunt propuse automat, cu
        ajutorul unui model de inteligență artificială, din poza, detaliile și descrierea date de
        tine. Instituțiile cărora le scrii și temeiul legal vin din tabelul nostru, nu de la model.
        Propunerea poate greși: verifici și poți modifica textul înainte de a-l trimite, iar
        răspunderea pentru ce trimiți îți aparține.
      </p>
    ),
  },
  {
    title: "Trimiterea sesizării",
    body: (
      <p>
        Sesizarea o trimiți tu, din contul tău de mail, semnată cu numele și domiciliul tău, așa cum
        cere legea pentru o petiție. Noi pregătim emailul și păstrăm pozele, la care duce linkul din
        email. Emailul merge la instituție, iar în BCC, ascunsă de ea, e o adresă de-a noastră: când
        ajunge copia, sesizarea se confirmă singură. Echipa noastră primește detaliile sesizării, cu
        numele tău, dar fără domiciliu. Fără adresa din BCC sesizarea nu se poate confirma, așa că
        las-o neschimbată. Sesizarea apare pe hartă abia după confirmare. Ce nu se confirmă în 7
        zile se șterge de la noi; o sesizare anulată, după 2 zile, dacă nu se confirmă între timp.
        Dacă problema e deja sesizată, poți alege să o susții: sesizarea ta pleacă la instituții la
        fel, iar pe hartă se adaugă la cea existentă.
      </p>
    ),
  },
  {
    title: "Codul, numele și datele hărții",
    body: (
      <p>
        Codul sursă al platformei este public, sub licența{" "}
        <a href="https://github.com/opencity-ro/openbrasov/blob/main/LICENSE">AGPL-3.0</a>. Numele
        și sigla Open Brașov nu pot fi folosite într-un mod care să sugereze o legătură cu noi fără
        acordul nostru. Datele hărții provin din{" "}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, © contribuitorii
        OpenStreetMap, sub licența ODbL.
      </p>
    ),
  },
  {
    title: "Disponibilitate și răspundere",
    body: (
      <p>
        Oferim platforma „așa cum este”, fără garanția că va funcționa neîntrerupt sau fără erori.
        În limitele permise de lege, nu răspundem pentru pierderi rezultate din folosirea ei sau din
        imposibilitatea de a o folosi, ori pentru acțiunile sau inacțiunile instituțiilor.
      </p>
    ),
  },
  {
    title: "Modificări și legea aplicabilă",
    body: (
      <p>
        Putem actualiza acești termeni; versiunea în vigoare este cea de pe această pagină, cu data
        de mai sus. Termenii sunt guvernați de legea română. Pentru orice întrebare, ne poți
        contacta la <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return <LegalPage title={t.legal.termsTitle} updated="2026-12-10" sections={SECTIONS} />;
}
