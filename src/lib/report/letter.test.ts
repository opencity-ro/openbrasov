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
    const text = templateProblem(
      "pothole",
      ["Groapă adâncă"],
      "e asa de 2 saptamani, sunati-ma la 0722 111 222",
    );
    const [facts, effect] = text.split("\n\n");
    expect(facts).toContain("La fața locului se constată:");
    expect(facts).toContain("E asa de 2 saptamani");
    expect(facts).not.toContain("0722");
    expect(effect).toBe(t.report.letter.effect.pothole);
  });

  it("ignoră descrierea fără sens și păstrează doar efectul categoriei", () => {
    expect(templateProblem("road_marking", [], "csdfsgf hds gdsjgb dshigb")).toBe(
      t.report.letter.effect.road_marking,
    );
  });

  it("pune adresa, faptele, legea și cererea în trei paragrafe", () => {
    const letter = composeLetter(
      "abandoned_vehicle",
      { label: "Strada Lungă 12, Centrul Vechi", kind: "street", spot: "Parcul Tractorul", point },
      "Vehiculul nu are plăcuțe.\n\nVehiculul ocupă domeniul public.",
    );
    const [first, second, third] = letter.split("\n\n");
    expect(first).toMatch(/^Vă aduc la cunoștință .* la adresa Strada Lungă 12, Centrul Vechi\./);
    expect(first).toContain("Locul se află lângă Parcul Tractorul.");
    expect(first).toMatch(/Vehiculul nu are plăcuțe\.$/);
    expect(second).toMatch(/^Vehiculul ocupă domeniul public\. Potrivit/);
    expect(third).toMatch(/^Vă solicit să /);
  });

  it("nu arată coduri de loc: zona și coordonatele în locul lor", () => {
    const letter = composeLetter(
      "pothole",
      { label: "8GQ2+X4, Tractorul", kind: "code", spot: null, point },
      "Groapa este adâncă.",
    );
    expect(letter).not.toContain("8GQ2");
    expect(letter).toContain("în zona Tractorul (coordonate GPS: 45.64213, 25.58891)");
  });

  it("scrie reperul cu literă mică, în mijlocul frazei", () => {
    const letter = composeLetter(
      "pothole",
      { label: "Lângă Parcul Central, Centru", kind: "landmark", spot: null, point },
      "",
    );
    expect(letter).toContain("lângă Parcul Central, Centru.");
  });
});
