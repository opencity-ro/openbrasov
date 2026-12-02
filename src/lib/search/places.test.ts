import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { searchPlaces } from "./places";

// Indexul real, servit din `public/`, ca testele să prindă și datele, nu doar codul.
beforeAll(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = readFileSync(join(process.cwd(), "public", url), "utf8");
      return new Response(body);
    }),
  );
});
afterAll(() => vi.unstubAllGlobals());

const labels = async (query: string) => (await searchPlaces(query)).map((hit) => hit.label);

describe("searchPlaces", () => {
  it("găsește strada fără diacritice și fără „strada”", async () => {
    expect(await labels("muresenilor")).toContain("Strada Mureșenilor");
  });

  it("iartă o greșeală de tipar", async () => {
    expect(await labels("muresenlor")).toContain("Strada Mureșenilor");
  });

  it("găsește după începutul cuvântului, cât încă scrii", async () => {
    expect(await labels("str. mures")).toContain("Strada Mureșenilor");
  });

  it("cu număr, propune adresa exactă întâi", async () => {
    const [first] = await searchPlaces("muresenilor 4");
    expect(first?.kind).toBe("address");
    expect(first?.label).toMatch(/Mureșenilor, nr\. 4/);
  });

  it("nu caută la o singură literă", async () => {
    expect(await searchPlaces("m")).toEqual([]);
  });
});
