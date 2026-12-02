import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { searchPlaces } from "./places";

// Indexul real, servit din `public/`, ca testele să prindă și datele, nu doar codul.
beforeAll(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (url: string) => new Response(readFileSync(join(process.cwd(), "public", url), "utf8")),
    ),
  );
});
afterAll(() => vi.unstubAllGlobals());

const CENTRE = { latitude: 45.6427, longitude: 25.5887 };
const TRACTORUL = { latitude: 45.6646, longitude: 25.6127 };

const labels = async (query: string, near = CENTRE) =>
  (await searchPlaces(query, near)).map((hit) => hit.label);

describe("searchPlaces", () => {
  it("găsește strada fără diacritice, fără „strada” și cu o greșeală", async () => {
    expect(await labels("muresenilor")).toContain("Strada Mureșenilor");
    expect(await labels("muresenlor")).toContain("Strada Mureșenilor");
    expect(await labels("str. mures")).toContain("Strada Mureșenilor");
  });

  it("cu număr, propune adresa exactă întâi", async () => {
    const [first] = await searchPlaces("bd 15 noiembrie 50", CENTRE);
    expect(first?.kind).toBe("address");
    expect(first?.label).toBe("Bulevardul 15 Noiembrie, nr. 50");
  });

  it("găsește magazine și locuri după nume, cu adresa lor", async () => {
    const [coresi] = await searchPlaces("coresi", TRACTORUL);
    expect(coresi?.label).toMatch(/Coresi/);
    expect(await labels("mc donalds")).toContain("McDonald's");
    expect(await labels("omw")).toContain("OMV");
    expect(await labels("primaria")).toContain("Primăria Municipiului Brașov");
  });

  it("dintre mai multe magazine cu același nume, cel apropiat vine primul", async () => {
    const near = await searchPlaces("lidl", TRACTORUL);
    const far = await searchPlaces("lidl", CENTRE);
    expect(near.length).toBeGreaterThan(2);
    expect(near[0]?.id).not.toBe(far[0]?.id);
  });

  it("un fel de loc („farmacie”) dă locurile de acel fel din apropiere", async () => {
    const pharmacies = await searchPlaces("farmacie", CENTRE);
    expect(pharmacies.length).toBeGreaterThan(3);
    expect(pharmacies.map((hit) => hit.label)).toContain("Catena");
    expect(await labels("parc")).not.toContain("Parcare cu plată");
  });

  it("nu caută la o singură literă", async () => {
    expect(await searchPlaces("m", CENTRE)).toEqual([]);
  });
});

describe("searchPlaces în context", () => {
  it("„omv gara” găsește benzinăria de lângă gară", async () => {
    const [first] = await searchPlaces("omv gara", CENTRE);
    expect(first?.label).toBe("OMV");
    const gara = (await searchPlaces("gara brasov", CENTRE))[0]!;
    const distance = Math.hypot(
      (first!.latitude - gara.latitude) * 110.57,
      (first!.longitude - gara.longitude) * 78,
    );
    expect(distance).toBeLessThan(0.6);
  });

  it("iartă greșeala și în context: „omw gara”", async () => {
    const [omw] = await searchPlaces("omw gara", CENTRE);
    const [omv] = await searchPlaces("omv gara", CENTRE);
    expect(omw?.id).toBe(omv?.id);
  });

  it("„gara bartolomeu” dă gara, chiar dacă în hartă se numește doar „Bartolomeu”", async () => {
    expect((await searchPlaces("gara bartolomeu", CENTRE))[0]?.label).toBe("Gara Bartolomeu");
  });

  it("„mcdonalds coresi” dă McDonald's de la Coresi", async () => {
    expect((await searchPlaces("mcdonalds coresi", CENTRE))[0]?.address).toMatch(/Zaharia Stancu/);
  });

  it("„lidl tractorul” și „farmacie piata sfatului” caută lângă reper", async () => {
    expect((await searchPlaces("lidl tractorul", CENTRE))[0]?.label).toBe("Lidl");
    expect((await searchPlaces("farmacie piata sfatului", TRACTORUL)).length).toBeGreaterThan(0);
  });
});
