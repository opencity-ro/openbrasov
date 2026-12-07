import { describe, expect, it } from "vitest";

import { safeNext } from "./next";

describe("întoarcerea după conectare", () => {
  it("păstrează căile noastre", () => {
    expect(safeNext("/sesizare/noua")).toBe("/sesizare/noua");
  });

  it("trimite pe hartă orice altceva", () => {
    for (const bad of [null, "", "https://rau.ro", "//rau.ro", "/\\rau.ro", "harta"]) {
      expect(safeNext(bad)).toBe("/harta");
    }
  });
});
