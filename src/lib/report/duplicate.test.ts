import { describe, expect, it } from "vitest";

import {
  checksOverlap,
  clearlySame,
  radiusFor,
  rankCandidates,
  relatedCategories,
} from "./duplicate";

const report = { category: "pothole" as const, checks: ["Groapă adâncă", "Pe carosabil"] };

describe("sesizări duplicate", () => {
  it("caută doar în aceeași categorie sau într-una înrudită", () => {
    expect(relatedCategories("illegal_parking_road")).toEqual([
      "illegal_parking_road",
      "illegal_parking_sidewalk",
    ]);
    expect(relatedCategories("street_lighting")).toEqual(["street_lighting"]);
    expect(relatedCategories("pothole")).not.toContain("illegal_parking_road");
  });

  it("o problemă punctuală are rază mică, o zonă are rază mai mare", () => {
    expect(radiusFor("pothole")).toBeLessThan(radiusFor("illegal_dumping"));
  });

  it("măsoară cât se suprapun bifele", () => {
    expect(checksOverlap(["a", "b"], ["a", "b"])).toBe(1);
    expect(checksOverlap(["a", "b"], ["a"])).toBe(0.5);
    expect(checksOverlap([], [])).toBe(0);
  });

  it("fără AI, arată fereastra doar când e aproape sigur aceeași problemă", () => {
    const same = { category: "pothole" as const, distance: 8, checks: ["Groapă adâncă"] };
    expect(clearlySame(report, same)).toBe(true);
    // Prea departe, altă categorie (chiar înrudită) sau alte bife: nu.
    expect(clearlySame(report, { ...same, distance: 20 })).toBe(false);
    expect(clearlySame(report, { ...same, category: "roadworks" })).toBe(false);
    expect(clearlySame(report, { ...same, checks: ["Altceva"] })).toBe(false);
    expect(clearlySame({ ...report, checks: [] }, { ...same, checks: [] })).toBe(false);
  });

  it("compară întâi aceeași categorie cu bife comune, apoi cea mai apropiată", () => {
    const ranked = rankCandidates(report, [
      { id: "aproape-alta", category: "roadworks" as const, distance: 3, checks: [] },
      { id: "potrivita", category: "pothole" as const, distance: 20, checks: ["Groapă adâncă"] },
      { id: "fara-bife", category: "pothole" as const, distance: 10, checks: [] },
    ]);
    expect(ranked.map((candidate) => candidate.id)).toEqual([
      "potrivita",
      "fara-bife",
      "aproape-alta",
    ]);
  });
});
