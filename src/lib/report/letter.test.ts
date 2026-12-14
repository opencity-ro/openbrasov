import { describe, expect, it } from "vitest";

import { t } from "@/lib/messages";

import { composeLetter, looksLikeText, templateProblem } from "./letter";

const point = { latitude: 45.64213, longitude: 25.58891 };

describe("scrisoarea sesizării", () => {
  it("deosebește textul de literele bătute la întâmplare", () => {
    expect(looksLikeText("Mașina stă aici de câteva luni, fără plăcuțe.")).toBe(true);
    expect(looksLikeText("masina sta aici de cateva luni")).toBe(true);
    expect(looksLikeText("csdfsgf hds gdsjgb dshigb asdhuvbd")).toBe(false);
    expect(looksLikeText("")).toBe(false);
  });

  it("scrie faptele din bife și descriere, fără telefon", () => {
    const { facts, effect } = templateProblem(
      "pothole",
      ["Groapă adâncă"],
      "e asa de 2 saptamani, sunati-ma la 0722 111 222",
    );
    expect(facts).toContain("La fața locului se constată:");
    expect(facts).toContain("E asa de 2 saptamani");
    expect(facts).not.toContain("0722");
    expect(effect).toBe(t.report.letter.effect.pothole);
  });

  it("ignoră descrierea fără sens și păstrează doar efectul categoriei", () => {
    expect(templateProblem("road_marking", [], "csdfsgf hds gdsjgb dshigb")).toEqual({
      facts: "",
      effect: t.report.letter.effect.road_marking,
    });
  });

  it("pune lucrul văzut în prima frază, cu locul și reperul", () => {
    const letter = composeLetter(
      "abandoned_vehicle",
      { label: "Strada Lungă 12, Centrul Vechi", kind: "street", spot: "Parcul Tractorul", point },
      {
        facts: "Un vehicul fără plăcuțe staționează aici de mult timp.",
        effect: "Vehiculul ocupă domeniul public.",
      },
      true,
    );
    const [first, second, third] = letter.split("\n\n");
    expect(first).toBe(
      "Vă aduc la cunoștință că la adresa Strada Lungă 12, Centrul Vechi, în apropiere de Parcul Tractorul, un vehicul fără plăcuțe staționează aici de mult timp.",
    );
    expect(second).toMatch(/^Vehiculul ocupă domeniul public\. Potrivit/);
    expect(third).toMatch(/^Vă solicit să /);
  });

  it("trece în literă mică și un cuvânt de o literă, dar nu o siglă", () => {
    const place = { label: "Strada Lungă 12", kind: "street" as const, spot: null, point };
    const first = (facts: string) =>
      composeLetter("stray_animal", place, { facts, effect: "" }, true).split("\n\n")[0];
    expect(first("O haită de câini latră noaptea.")).toContain(", o haită de câini");
    expect(first("ANAF a lăsat aici un panou.")).toContain(", ANAF a lăsat");
  });

  it("fără faptele AI-ului, deschide cu problema categoriei", () => {
    const letter = composeLetter(
      "pothole",
      { label: "Strada Lungă 12", kind: "street", spot: null, point },
      { facts: "La fața locului se constată: groapă adâncă.", effect: "Groapa e periculoasă." },
    );
    expect(letter.split("\n\n")[0]).toBe(
      `Vă aduc la cunoștință ${t.report.letter.what.pothole} la adresa Strada Lungă 12. La fața locului se constată: groapă adâncă.`,
    );
  });

  it("nu arată coduri de loc: zona și coordonatele în locul lor", () => {
    const letter = composeLetter(
      "pothole",
      { label: "8GQ2+X4, Tractorul", kind: "code", spot: null, point },
      { facts: "Groapa este adâncă.", effect: "" },
    );
    expect(letter).not.toContain("8GQ2");
    expect(letter).toContain("în zona Tractorul (coordonate GPS: 45.64213, 25.58891)");
  });

  it("citează legea urșilor doar când omul a bifat „Urs”, altfel legea vânătorii", () => {
    const place = { label: "Strada Lungă 12", kind: "street" as const, spot: null, point };
    const law = (details: string[]) =>
      composeLetter("wildlife", place, { facts: "", effect: "" }, false, details);
    expect(law(["Urs", "Animalul e încă acolo"])).toContain("OUG nr. 81/2021");
    expect(law(["Animal rănit"])).not.toContain("urs");
    expect(law(["Animal rănit"])).toContain("art. 34 alin. (1) din Legea nr. 407/2006");
    expect(law([])).not.toContain("OUG nr. 81/2021");
  });

  it("nu scrie „la adresa Lângă”: reperul vine cu literă mică", () => {
    for (const kind of ["landmark", "street"] as const) {
      const letter = composeLetter(
        "pothole",
        { label: "Lângă Bulevardul Eroilor, Centru", kind, spot: null, point },
        { facts: "", effect: "" },
      );
      expect(letter).toContain(" lângă Bulevardul Eroilor, Centru.");
      expect(letter).not.toContain("la adresa Lângă");
    }
  });
});
