import type { Metadata } from "next";

import { LEGAL_CONTACT, LegalPage, type LegalSection } from "@/components/site/legal-page";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.legal.privacyTitle,
  description: "Ce date personale folosește Open Brașov, de ce și ce drepturi ai.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "Cine suntem",
    body: (
      <p>
        Open Brașov este un proiect civic independent, neafiliat Primăriei Brașov sau altei
        instituții publice. Pentru orice întrebare despre datele tale ne poți contacta la{" "}
        <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.
      </p>
    ),
  },
  {
    title: "Ce date folosim",
    body: (
      <ul>
        <li>
          <strong>Adresa de email</strong>, când te conectezi cu un cod sau un link primit pe email.
        </li>
        <li>
          <strong>Numele, adresa de email și poza de profil</strong> din contul Google, când te
          conectezi cu Google.
        </li>
        <li>
          <strong>Prenumele și numele</strong>, alese la prima conectare. Pe hartă apar doar
          parțial; le corectăm la cererea ta, pe email.
        </li>
        <li>
          <strong>Datele de conectare</strong>: când ceri un cod, păstrăm adresa de email și o
          amprentă criptată a adresei IP cel mult 24 de ore, ca să limităm încercările abuzive.
          Codul în sine nu îl păstrăm, ci doar o amprentă a lui.
        </li>
        <li>
          <strong>Sesizările</strong>: categoria, locul, textul și pozele (cea principală și, dacă o
          adaugi, cea de context) ajung pe serverele noastre când alegi aplicația de mail. Rămân
          ascunse până ajunge la noi copia emailului trimis; atunci apar public pe hartă, cu poza
          și, dacă ai cont, cu numele afișat mascat. O sesizare neconfirmată sau anulată se șterge
          după 2 zile, cu tot cu poze. Pentru limita de sesizări păstrăm o zi amprenta adresei IP,
          nu adresa însăși.
        </li>
        <li>
          <strong>Detaliile interne ale sesizării.</strong> Odată cu sesizarea primim prenumele și
          numele cu care semnezi (fără domiciliu), bifele și descrierea scurtă, textul așa cum l-a
          scris AI-ul, dacă categoria a ales-o AI-ul sau tu, nota dată textului și cât au durat
          pașii (căutarea categoriei, scrierea textului, toată sesizarea). Le folosim ca să
          verificăm sesizările și să îmbunătățim textele scrise automat. Ni le trimitem pe email, cu
          pozele și textul, când alegi aplicația de mail și încă o dată când se confirmă trimiterea.
          Se șterg de pe serverele noastre odată cu sesizarea.
        </li>
        <li>
          <strong>Domiciliul</strong> îl scrii în pagină și intră doar în emailul pe care îl trimiți
          tu, din contul tău de mail, la instituție. Pe serverele noastre nu ajunge. Dacă bifezi
          „Ține minte pe acest dispozitiv”, numele și domiciliul rămân salvate în browserul tău.
        </li>
        <li>
          <strong>Dovada trimiterii.</strong> Emailul pregătit are în BCC, ascunsă de instituție, o
          adresă openbrasov.ro unică sesizării. Copia emailului ajunge la Resend, furnizorul nostru
          de email, care ne anunță doar adresa la care a sosit; din ea aflăm că emailul a plecat și
          confirmăm sesizarea singuri. Conținutul copiei (inclusiv numele și domiciliul tău) nu îl
          cerem, nu îl deschidem și nu îl păstrăm pe serverele noastre; rămâne doar la Resend, care
          o șterge singur după 30 de zile. Fără adresa din BCC sesizarea nu se poate confirma.
        </li>
        <li>
          <strong>Date tehnice strict necesare</strong> funcționării, cum ar fi cookie-ul care te
          ține conectat.
        </li>
        <li>
          <strong>Un identificator al dispozitivului</strong>, ca sesizările făcute fără cont să
          treacă în contul tău când te conectezi de pe el.
        </li>
      </ul>
    ),
  },
  {
    title: "De ce le folosim",
    body: (
      <>
        <p>
          Ca să-ți creăm contul, să te conectăm, să-ți arătăm datele contului și să publicăm pe
          hartă sesizările pe care le-ai trimis. Pe hartă, numele tău nu apare întreg, ci mascat. Nu
          vindem date, nu le folosim pentru reclame și nu facem profiluri de utilizator.
        </p>
        <p>
          Datele sesizărilor și ale conturilor sunt accesate doar de administratorul platformei,
          printr-un panou intern. Datele sunt folosite pentru gestionarea sesizărilor, asistență și
          suport, prevenirea abuzurilor și îmbunătățirea platformei. Fiecare accesare a datelor
          despre utilizatori și sesizări rămâne înregistrată.
        </p>
      </>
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
        , inclusiv cerințele de utilizare limitată (Limited Use). Dacă deconectezi contul Google din
        profil, ștergem poza și numele primite de la Google; numele afișat ales de tine rămâne.
      </p>
    ),
  },
  {
    title: "Cu cine le împărțim",
    body: (
      <p>
        Datele sunt stocate la furnizorii care găzduiesc serviciul (baza de date, autentificarea și
        site-ul), care le prelucrează doar în numele nostru. Unii pot prelucra date și în afara
        Spațiului Economic European, cu garanțiile prevăzute de GDPR. Harta se încarcă de la un
        furnizor de hărți, care, ca orice site, vede adresa IP a dispozitivului tău. Când ceri un
        cod de conectare sau pregătești o sesizare, Cloudflare Turnstile verifică dacă cererea vine
        de la o persoană; pentru asta prelucrează adresa IP și date tehnice despre browser, fără
        cookie-uri de urmărire. Când trimiți o poză de pe telefon prin codul QR, poza (deja
        micșorată și fără date sensibile) stă pe serverele noastre doar până o preia calculatorul
        tău, cel mult 15 minute, apoi se șterge; pentru limita de trimiteri păstrăm o oră amprenta
        adresei IP, nu adresa însăși. Când faci o sesizare, poza ajunge la Cloudflare Workers AI, ca
        să propună categoria problemei, iar detaliile bifate și descrierea scrisă de tine, ca să
        scrie textul sesizării; Cloudflare nu le păstrează după ce răspunde și nu le folosește la
        antrenarea modelelor. Pentru limita de cereri păstrăm 24 de ore amprenta adresei IP, nu
        adresa însăși. Emailul sesizării pleacă din contul tău de mail direct la instituții, care
        primesc numele, domiciliul și adresa ta de email, textul și linkul spre pozele sesizării;
        oricine are acest link vede pozele, locul și data, fără numele tău. Detaliile interne ale
        sesizării (numele, fără domiciliu, pozele și textul) ni le trimitem prin Resend, furnizorul
        nostru de email, în căsuța noastră de email, găzduită de Google (Gmail). Tot Resend primește
        copia din BCC a emailului de sesizare, ca dovadă că a plecat. Nu transmitem datele altor
        terți, cu excepția cazurilor cerute de lege.
      </p>
    ),
  },
  {
    title: "Cookie-uri",
    body: (
      <p>
        Folosim doar cookie-uri strict necesare funcționării. Nu folosim cookie-uri de analiză sau
        de publicitate.
      </p>
    ),
  },
  {
    title: "Cât le păstrăm",
    body: (
      <p>
        Cât timp ai cont. Îl poți șterge oricând din profil: contul, numele afișat și datele de
        conectare se șterg imediat și definitiv, cu excepția celor pe care legea ne obligă să le
        păstrăm. Sesizările trimise rămân pe hartă și după ștergerea contului, dar fără legătură cu
        tine și fără nume.
      </p>
    ),
  },
  {
    title: "Drepturile tale",
    body: (
      <p>
        Ai dreptul să afli ce date avem despre tine, să le corectezi, să le ștergi, să le primești
        într-un format portabil și să te opui prelucrării lor. Din profil poți descărca oricând o
        copie a datelor contului și îți poți șterge contul. Pentru orice altă cerere, contactează-ne
        la <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>. Poți depune și o plângere la
        Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (
        <a href="https://www.dataprotection.ro">dataprotection.ro</a>).
      </p>
    ),
  },
  {
    title: "Modificări",
    body: <p>Dacă schimbăm politica, actualizăm această pagină și data de mai sus.</p>,
  },
];

export default function PrivacyPage() {
  return <LegalPage title={t.legal.privacyTitle} updated="2026-12-14" sections={SECTIONS} />;
}
