---
name: open-brasov-design
description: "Limbajul vizual al platformei: prietenos, colorat și vizual, dar profesionist. Cerneală neutră ca ancoră, verde ca marcă, portocaliu pentru acțiune și pentru ce nu e gata, nuanțe ușoare din paletă pe panourile care ajută omul. Outfit pe tot site-ul, de la titlu la buton. Suprafețe separate prin linii de un punct, nu prin umbre. Avem și temă deschisă, fiindcă oamenii deschid aplicația afară, în soare."

brand:
  ink: "#14171a"
  green: "#08a045"
  orange: "#d65108"

data:
  blue: "#2b59c3"
  yellow: "#f5cb5c"

colors-light:
  background: "#f6f7f8"
  foreground: "#14171a"
  card: "#ffffff"
  primary: "#078037"
  on-primary: "#ffffff"
  accent: "#b84507"
  on-accent: "#ffffff"
  muted: "#eef0ed"
  muted-foreground: "#585e62"
  border: "#dde0db"
  destructive: "#b91c1c"

colors-dark:
  background: "#14171a"
  foreground: "#e9ecef"
  card: "#1a1e22"
  surface-2: "#202429"
  primary: "#08a045"
  on-primary: "#14171a"
  accent: "#e86520"
  on-accent: "#14171a"
  muted-foreground: "#9ba2ab"
  border: "#2a2f35"
  destructive: "#ef4444"

typography:
  sans: Outfit
  display: Outfit
  scale: [12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72]
  display-tracking: "-0.025em"
  display-weight: 700
  body-line-height: 1.6

rounded:
  control: 8px
  card: 16px
  pill: 9999px

spacing:
  base: 4px
  section: 96px
  container: 1152px
---

# Limbajul vizual

## Principiile

Pânză aproape neagră, o singură culoare de voltaj, ierarhie făcută din trepte de suprafață și linii de un punct, interfața produsului ca erou al paginii.

- **Ambele teme sunt de rang egal.** Suntem un serviciu public pe care cineva îl deschide în stradă, cu soarele în ecran, deci tema deschisă se proiectează odată cu cea închisă.
- **Două culori cromatice, nu una.** Verdele e marca, portocaliul e acțiunea. Restul culorilor din aplicație sunt date, nu identitate.
- **Prietenos, colorat, vizual, dar profesionist.** Omul trebuie să înțeleagă din privire, nu din citit: o imagine, o iconiță într-un cerc colorat, o culoare care se schimbă, un semn că ceva e viu. Textele sunt scurte și la obiect („apare aici", nu „o vezi aici în câteva secunde"). Culoarea și mișcarea spun ceva; niciuna nu e pusă doar ca să umple.

## Culorile

Trei primitive de marcă, în `src/app/globals.css`. Componentele nu le ating niciodată direct: citesc tokenii semantici, iar aceia se leagă de primitive. Dacă marca se schimbă, se schimbă într-un singur loc.

| Rol                      | Ce face                                                                                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cerneală** `#14171a`   | Scrisul pe temă deschisă, pânza pe temă închisă. Aceeași culoare, două meserii. E neutră, nu verzuie: o pânză cu tentă trage toate culorile de pe ea către ea, iar verdele mărcii s-ar topi în fundal în loc să iasă din el. |
| **Verde** `#08a045`      | Marca. Semnul, acțiunea principală, inelul de focus, legătura accentuată. Niciodată ca fundal de secțiune sau umplutură de card.                                                                                             |
| **Portocaliu** `#d65108` | Acțiunea care cere ceva de la om: butonul de sesizare, starea deschisă pe hartă.                                                                                                                                             |

Două locuri unde culoarea mărcii nu trece pragul de contrast, și ce facem:

- alb pe verdele mărcii dă **3.43:1**, sub AA. Pe lumină interactivul coboară o treaptă, la `#078037`, și ajunge la **5.06:1**. Culoarea arată la fel la privire; verdele curat trăiește în semn, pe hartă și pe tema închisă, unde dă **5.25:1** cu cerneala deasupra.
- alb pe portocaliul mărcii dă **4.17:1**. Pe deschis coborâm la `#b84507` (**5.4:1**), pe închis urcăm la `#e86520` (**5.41:1** cu cerneala deasupra).

Celelalte două culori din paletă poartă **date, nu marcă**, și au fiecare un singur înțeles:

| Rol                                | Unde apare                                                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Albastru** `#2b59c3` (`--info`)  | starea „în lucru": insigna de pe pin, punctul din filtre, eticheta din card. Pe întuneric urcă la `#6f93f0`, ca să rămână lizibil. |
| **Galben** `#f5cb5c` (`--pending`) | ce încă nu s-a întâmplat: eticheta de pe o acțiune care nu e gata. Cu cerneala deasupra trece de 11:1, în ambele teme.             |

Niciuna nu devine culoare de fundal de secțiune, de buton principal sau de navigație. Dacă într-o zi una dintre ele ajunge să decoreze, înseamnă că a încetat să mai însemne ceva.

### Culoarea care ajută

Pe lângă rolurile de mai sus, paleta dă viață interfeței în câteva feluri, mereu cu un motiv:

- **Nuanțe ușoare (10-15%)** ale verdelui sau portocaliului pe panourile care ajută omul: un drum alternativ (codul QR), o explicație, o stare goală. Panoul poate avea un degrade ușor în aceeași culoare (de la nuanță la suprafață), cu bordura în aceeași culoare la 20%.
- **Progresul se colorează**: din portocaliu (gol, mai e de lucru) în verde (gata), amestecat cu `color-mix(in oklab, …)`, cu procentul scris lângă.
- **Iconițele stau în cercuri sau pătrate rotunjite colorate** (`bg-primary/10 text-primary`), nu goale pe pânză.
- **Semne vii**: un punct care pulsează când pagina chiar așteaptă ceva (o poză de pe telefon, o sesizare nouă).

## Literele

Două familii, cu meserii care nu se suprapun.

- **Outfit**, o singură familie variabilă, pentru tot: butoane, etichete, text curent și titluri. Ierarhia o fac greutatea și mărimea.
- Titlurile de pagină stau la 800, cele de secțiune la 700, cu tracking `-0.02em`…`-0.025em` și interliniaj 1.02-1.08. Textul curent rămâne la 400, cu tracking normal.
- Fără etichete scrise numai cu majuscule și fără literă monospațiată pe post de decor. Cifrele care stau în coloană folosesc `tabular-nums`.
- Textul curent rămâne la tracking normal și 1.6 înălțime de rând.

## Formele și adâncimea

- Colțuri: **8px** pe controale, **16px** pe carduri. Pilula completă apare în două locuri și numai acolo: eticheta mică dintr-un buton și degetul barei de derulare, adică forme care nu sunt nici control, nici card.
- Separarea se face cu **linii de un punct** și cu trepte de suprafață, nu cu umbre. Pe o pânză aproape neagră umbra nu se vede, iar pe cea deschisă îngroașă interfața degeaba.
- Treptele de suprafață pe întuneric: pânza `#14171a` → cardul `#1a1e22` → suprafața a doua `#202429`. Nu se sare o treaptă.
- Umbrele moi (cu deplasare și estompare, `shadow-sm`…`shadow-lg`) sunt pentru obiectele care chiar stau deasupra sau pe care pui mâna: semnele de pe hartă, butonul de peste ea, codul QR, cardul sesizării peste harta estompată, insignele care plutesc peste o margine.
- Panourile mari care țin un întreg pas pot avea colțuri de **24px**.
- Butoanele sunt **cât conținutul lor**, nu cât rândul: pe ecran lat, niciun buton nu se întinde pe toată lățimea cardului (`w-full sm:w-auto sm:self-start`, iar într-un rând `flex-1 sm:flex-none`). Doar pe telefon, unde degetul are nevoie de țintă mare, butonul principal poate lua tot rândul.

## Harta desenată

Pagina de pornire nu încarcă harta adevărată. Geometria Brașovului se extrage o dată din dalele vectoriale pe care le servim oricum, cu `pnpm map:city`, și ajunge în `src/components/landing/city-map-data.ts` ca un set de contururi. Pagina desenează un SVG: fără bibliotecă de hărți, fără dale, fără nicio cerere de rețea.

Planul stă culcat sub un unghi, iar semnele se ridică perpendicular pe el și își poartă umbra pe asfalt. Planul se înclină ușor după cursor.

Semnele sunt sesizările din baza de date, proiectate pe desen cu aceeași proiecție ca dalele (`projectToCity`), deci fiecare cade pe strada ei. Au forma, culoarea, icoana și insigna de stare de pe harta mare. Rândul de stări de deasupra filtrează semnele, iar fișa din colț arată sesizarea aleasă, cu adresa dedusă din punct. Cât timp nu există nicio sesizare în cadru, harta poartă semne de decor, câte unul pe categorie, fără stări și fără fișă.

Culorile hărții stau în tokeni separați (`--map-*`), fiindcă o hartă nu folosește aceeași scară de suprafețe ca interfața.

## Mișcarea

Discretă și motivată. 150-300ms pe micro-interacțiuni, până la 560ms pe intrări, `transform` și `opacity`, niciodată lățime sau înălțime. Curba e aceeași peste tot, `cubic-bezier(0.16, 1, 0.3, 1)`, ca totul să frâneze la fel.

Blocurile de pagină intră o singură dată, la prima trecere prin dreptul lor, cu `motion` (`Reveal`). Semnele hărții intră etajate, câte unul la 55ms.

Orice mișcare respectă `prefers-reduced-motion`; cu ea pornită, conținutul apare direct și planul nu mai urmărește cursorul. Singurele animații care se repetă sunt pulsurile, și spun ceva: sesizarea e nouă.

## Ce nu facem

- Fără degradeuri atmosferice, fără aureole colorate fără deplasare, fără sticlă mată ca decor. Degradeul ușor dintr-o singură culoare, pe un panou care ajută, e permis (vezi „Culoarea care ajută").
- Fără verde ca fundal de secțiune.
- Fără capturi de ecran false construite din `div`-uri.
- Fără cifre inventate: nu scriem numere de sesizări sau de utilizatori până nu sunt reale.
- Fără emoji în locul iconițelor funcționale (butoane, meniuri, stări). Un emoji e permis ca accent prietenos în capul unui panou (unul singur, `aria-hidden`, într-un pătrat rotunjit), ca 📱 la trimiterea de pe telefon. Iconițele hărții sunt alt lucru: acolo imaginile sunt chiar conținutul.
- Fără etichetă mică de categorie deasupra fiecărui titlu de secțiune. Titlul se susține singur.
