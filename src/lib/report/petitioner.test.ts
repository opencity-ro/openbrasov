import { describe, expect, it } from "vitest";

import { looksLikeAddress, looksLikeName, petitionerProblem } from "./petitioner";

describe("semnătura sesizării", () => {
  it("primește nume reale, românești și din alte limbi", () => {
    for (const name of [
      "Ion",
      "Ana-Maria",
      "Ioana",
      "Ștefan",
      "Mihăilă",
      "Popescu",
      "Schmidt",
      "Schwarz",
      "Nagy",
      "Szabó",
      "Kovács",
      "O'Neil",
      "Andy",
      "Li",
      "Ion C.",
      "Strugaru",
      "Spiridon",
      "Gheorghe",
      "Ciobanu",
      "Tudor",
      "Yolanda",
      "Wagner",
      "Mioara",
      "McDonald",
      "Nguyen",
      "Pfeiffer",
      "Zhang",
      "Wójcik",
      "Przybylski",
      "Hrib",
      "Stan",
    ]) {
      expect(looksLikeName(name), name).toBe(true);
    }
  });

  it("respinge literele bătute la întâmplare și cifrele", () => {
    for (const name of [
      "hfwurw",
      "873433hf3fh",
      "iuy",
      "tuy",
      "asdf",
      "qwerty",
      "aaa",
      "xx",
      "bcdfg",
      "ion2",
    ]) {
      expect(looksLikeName(name), name).toBe(false);
    }
  });

  it("primește adrese reale, cu număr sau cu nume de stradă", () => {
    for (const home of [
      "Str. Lungă nr. 10, ap. 2, Brașov",
      "Bd. Eroilor 5, Brașov",
      "sat Hărman, nr. 120, jud. Brașov",
      "Calea București 74, bl. 3, sc. B, et. 2, ap. 11",
      "Strada Mureșenilor 12",
      "Aleea Lămâiței 4",
      "Schweitzer Straße 14, München",
    ]) {
      expect(looksLikeAddress(home), home).toBe(true);
    }
  });

  it("respinge adresele fără sens", () => {
    for (const home of [
      "hfwurw",
      "873433hf3fh",
      "iuy tuy",
      "asdfgh 12",
      "12345",
      "hfwurw rtkhs 12",
      "acasa",
      "Str. df",
      "Strada nr 5",
      "bl 3 ap 2",
      "Str. sfas 4",
    ]) {
      expect(looksLikeAddress(home), home).toBe(false);
    }
  });

  it("spune ce lipsește și ce nu pare scris corect", () => {
    expect(petitionerProblem({ first: "", last: "hfwurw", home: "12345" })).toEqual({
      first: "firstNeeded",
      last: "lastInvalid",
      home: "homeInvalid",
    });
    expect(
      petitionerProblem({ first: "Ana-Maria", last: "Popescu", home: "Str. Lungă nr. 10, Brașov" }),
    ).toEqual({ first: null, last: null, home: null });
  });
});
