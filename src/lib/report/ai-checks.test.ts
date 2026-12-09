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
});
