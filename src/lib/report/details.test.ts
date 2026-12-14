import { describe, expect, it } from "vitest";

import { categoryMatch, categorySource } from "./details";

describe("căutarea categoriei", () => {
  it("găsește categoria după nume, fără diacritice", () => {
    expect(categoryMatch("pothole", "groapa")).toBe(1);
  });

  it("găsește categoria după context", () => {
    expect(categoryMatch("pothole", "drum")).toBe(1);
    expect(categoryMatch("waste_collection", "miros urat")).toBe(1);
    expect(categoryMatch("wildlife", "urs")).toBe(1);
    expect(categoryMatch("snow_ice", "drum inzapezit")).toBe(1);
    expect(categoryMatch("snow_ice", "zapada")).toBe(1);
  });

  it("nu găsește o categorie fără legătură", () => {
    expect(categoryMatch("noise", "groapa")).toBe(0);
  });

  it("păstrează „Altceva” la coadă, chiar fără potrivire", () => {
    expect(categoryMatch("other", "xyzt")).toBeGreaterThan(0);
    expect(categoryMatch("other", "xyzt")).toBeLessThan(categoryMatch("pothole", "drum xyzt"));
  });
});

describe("cum s-a ales categoria", () => {
  it("deosebește AI, AI schimbat, AI eșuat și fără AI", () => {
    expect(categorySource("pothole", { category: "pothole" }).categorySource).toBe("ai");
    expect(categorySource("pothole", { category: "illegal_parking_road" })).toEqual({
      categorySource: "ai_changed",
      aiCategory: "illegal_parking_road",
    });
    expect(categorySource("pothole", { category: null }).categorySource).toBe("ai_failed");
    expect(categorySource("pothole", null).categorySource).toBe("manual");
  });
});
