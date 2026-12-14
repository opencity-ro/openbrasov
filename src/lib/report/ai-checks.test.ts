import { describe, expect, it } from "vitest";

import { fixDiacritics, mentions, textProblems } from "./ai-checks";

const input = {
  details: ["Țeavă spartă, curge apă"],
  description: "curge apa de ieri dimineata",
};

describe("verificarea textului scris de AI", () => {
  it("pune ș și ț cu virgulă, nu cu sedilă", () => {
    expect(fixDiacritics("stinşi, ţeavă, Ştefan")).toBe("stinși, țeavă, Ștefan");
  });

  it("recunoaște un detaliu și scris altfel", () => {
    expect(mentions("Dintr-o țeavă spartă curge apă.", "Țeavă spartă, curge apă")).toBe(true);
    expect(mentions("Pe trotuar curge apă dintr-o țeavă.", "Țeavă spartă, curge apă")).toBe(true);
    expect(mentions("Pe trotuar curge apă de ieri.", "Țeavă spartă, curge apă")).toBe(false);
    expect(mentions("Gropile sunt adânci.", "Groapă adâncă")).toBe(true);
    expect(mentions("Gropile sunt prezente de 2 săptămâni.", "Groapă adâncă")).toBe(false);
    expect(mentions("Semaforul nu funcționează.", "Groapă adâncă")).toBe(false);
  });

  const effect = "Apa care curge deteriorează trotuarul și îngreunează trecerea pietonilor.";

  it("primește faptele care spun doar ce a dat omul", () => {
    const facts = "Dintr-o țeavă spartă curge apă pe trotuar de ieri dimineață.";
    expect(textProblems({ facts, effect }, input)).toEqual([]);
  });

  it("respinge formulările goale, care nu spun nimic instituției", () => {
    const wild = { details: ["Animal rănit"], description: "" };
    expect(
      textProblems(
        {
          facts: "Un animal rănit a fost identificat în zona respectivă.",
          effect: "Prezența lui necesită intervenție pentru a preveni accidentele în zonă.",
        },
        wild,
      ),
    ).toEqual([
      "formulare goală în fapte: a fost identificat",
      "formulare goală în efect: necesită intervenție",
    ]);
  });

  it("respinge „spațiul comercial respectiv” și „se constată prezența”", () => {
    const none = { details: [], description: "" };
    const effect = "Clienții nu pot verifica prețul înainte de plată și nu au dovada cumpărăturii.";
    expect(
      textProblems(
        { facts: "În spațiul comercial respectiv prețurile nu sunt afișate.", effect },
        none,
      ),
    ).toEqual(["formulare goală în fapte: spațiul comercial respectiv"]);
    expect(
      textProblems({ facts: "Se constată prezența unui cuib de viespi.", effect }, none),
    ).toEqual(["formulare goală în fapte: Se constată prezența"]);
  });

  it("respinge „drumul respectiv” și alte locuri „respective”", () => {
    expect(
      textProblems(
        {
          facts: "Pe carosabil s-a format o groapă adâncă.",
          effect: "Groapa poate avaria vehiculele care circulă pe drumul respectiv.",
        },
        { details: [], description: "" },
      ),
    ).toEqual(["formulare goală în efect: drumul respectiv"]);
  });

  it("respinge efectul care repetă faptele", () => {
    expect(
      textProblems(
        {
          facts:
            "Un autoturism ocupă tot trotuarul, iar pietonii sunt nevoiți să circule pe carosabil.",
          effect:
            "Pietonii sunt nevoiți să circule pe carosabil, ceea ce le pune în pericol siguranța.",
        },
        { details: [], description: "" },
      ),
    ).toEqual(["efectul repetă faptele: „pietonii sunt nevoiti sa circule”"]);
  });

  it("primește fapte goale când nu e nimic bifat și descrierea n-are sens", () => {
    expect(textProblems({ facts: "", effect }, { details: [], description: "asdfgh" })).toEqual([]);
  });

  it("respinge cifrele inventate, legile, cererile și telefoanele", () => {
    const facts =
      "Dintr-o țeavă spartă curge apă de 3 zile, conform Legea 241/2006. Vă rog să interveniți, tel 0722123456.";
    const problems = textProblems({ facts, effect }, input).join(" | ");
    expect(problems).toContain("cifră nouă: 3");
    expect(problems).toContain("interzis");
  });

  it("respinge textul care uită un detaliu bifat", () => {
    expect(
      textProblems({ facts: "Pe trotuar este o problemă care trebuie rezolvată.", effect }, input),
    ).toContain("lipsește: Țeavă spartă, curge apă");
  });

  it("respinge „aproximativ” pus de la AI, nu și pe cel spus de om", () => {
    const pothole = { details: [], description: "e asa de 2 saptamani" };
    const facts = "Groapa există de aproximativ 2 săptămâni.";
    expect(textProblems({ facts, effect }, pothole).join()).toContain("aproximativ");
    expect(
      textProblems({ facts, effect }, { details: [], description: "e asa de vreo 2 saptamani" }),
    ).toEqual([]);
  });

  it("cere un efect, fără cifre și fără adresă", () => {
    const facts = "Dintr-o țeavă spartă curge apă.";
    expect(textProblems({ facts, effect: "" }, input)).toContain("efect lipsă sau prea scurt");
    expect(
      textProblems({ facts, effect: "Apa a inundat 3 subsoluri de pe strada Lungă." }, input),
    ).toContain("cifră în efect");
    expect(
      textProblems({ facts: `${facts} Locul este la adresa Strada Lungă.`, effect }, input).join(),
    ).toContain("interzis");
  });

  it("respinge marca, culoarea și numărul vehiculului", () => {
    const parked = { details: [], description: "masina e kia si e gri, BV 12 ABC" };
    const effect = "Vehiculul blochează trotuarul și pune în pericol pietonii.";
    for (const facts of [
      "Un autoturism Kia este parcat pe trotuar.",
      "Un autoturism de culoare gri este parcat pe trotuar.",
      "Autoturismul BV 12 ABC este parcat pe trotuar.",
    ]) {
      expect(textProblems({ facts, effect }, parked).join()).toContain("fără legătură");
    }
    expect(
      textProblems(
        { facts: "Situația durează de 20 ani.", effect },
        { details: [], description: "de 20 ani" },
      ),
    ).toEqual([]);
  });

  it("respinge culoarea desenului și împrejurimile din poză, nu și semaforul pe roșu", () => {
    const input = { details: [], description: "" };
    const effect = "Desenele afectează aspectul zonei și curățenia spațiului public.";
    expect(
      textProblems(
        { facts: "Pe un zid a fost desenat un graffiti, sub formă de text roșu.", effect },
        input,
      ).join(),
    ).toContain("roșu");
    expect(
      textProblems(
        { facts: "Un autoturism stă într-o zonă cu vegetație de lângă apă.", effect },
        input,
      ).join(),
    ).toContain("împrejurimi");
    expect(
      textProblems({ facts: "Semaforul rămâne tot timpul pe roșu pentru pietoni.", effect }, input),
    ).toEqual([]);
    expect(
      textProblems(
        { facts: "Semaforul pentru pietoni rămâne tot timpul pe culoarea roșie.", effect },
        input,
      ),
    ).toEqual([]);
  });

  it("respinge gerunziul legat de alt subiect", () => {
    const input = { details: [], description: "" };
    const facts = "Un autoturism este parcat pe trotuar.";
    expect(
      textProblems(
        { facts, effect: "Accesul pietonilor este blocat, fiind nevoiți să ocolească vehiculul." },
        input,
      ).join(),
    ).toContain("gerunziu");
    expect(
      textProblems(
        {
          facts,
          effect:
            "Accesul pietonilor este blocat, iar aceștia sunt nevoiți să ocolească vehiculul.",
        },
        input,
      ),
    ).toEqual([]);
  });
});
