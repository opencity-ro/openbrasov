import { describe, expect, it } from "vitest";

import { fixDiacritics, mentions, textProblems } from "./ai-checks";

const input = {
  details: ["Țeavă spartă, curge apă"],
  description: "curge apa de ieri dimineata",
  address: "Strada Zizinului, nr. 50, Noua",
};

describe("verificarea textului scris de AI", () => {
  it("pune ș și ț cu virgulă, nu cu sedilă", () => {
    expect(fixDiacritics("stinşi, ţeavă, Ştefan")).toBe("stinși, țeavă, Ștefan");
  });

  it("recunoaște un detaliu și scris altfel", () => {
    expect(mentions("Dintr-o țeavă spartă curge apă.", "Țeavă spartă, curge apă")).toBe(true);
    expect(mentions("Pe trotuar curge apă de ieri.", "Țeavă spartă, curge apă")).toBe(true);
    expect(mentions("Semaforul nu funcționează.", "Groapă adâncă")).toBe(false);
  });

  it("primește un text care spune doar ce a dat omul", () => {
    const text =
      "Pe Strada Zizinului, nr. 50, Noua, dintr-o țeavă spartă curge apă pe trotuar de ieri dimineață.";
    expect(textProblems(text, input)).toEqual([]);
  });

  it("respinge cifrele inventate, legile, cererile și telefoanele", () => {
    const text =
      "Pe Strada Zizinului, nr. 50, Noua, dintr-o țeavă spartă curge apă de 3 zile, conform Legea 241/2006. Vă rog să interveniți, tel 0722123456.";
    const problems = textProblems(text, input).join(" | ");
    expect(problems).toContain("cifră nouă: 3");
    expect(problems).toContain("interzis");
  });

  it("respinge textul care uită un detaliu bifat", () => {
    expect(textProblems("Pe Strada Zizinului, nr. 50, Noua, este o problemă.", input)).toContain(
      "lipsește: Țeavă spartă, curge apă",
    );
  });
});
