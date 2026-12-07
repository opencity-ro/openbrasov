import { describe, expect, it } from "vitest";

import { categoryMatch } from "./details";

describe("căutarea categoriei", () => {
  it("găsește categoria după nume, fără diacritice", () => {
    expect(categoryMatch("pothole", "groapa")).toBe(1);
  });

  it("găsește categoria după context", () => {
    expect(categoryMatch("pothole", "drum")).toBe(1);
    expect(categoryMatch("waste_collection", "miros urat")).toBe(1);
    expect(categoryMatch("wildlife", "urs")).toBe(1);
  });

  it("nu găsește o categorie fără legătură", () => {
    expect(categoryMatch("noise", "groapa")).toBe(0);
  });
});
