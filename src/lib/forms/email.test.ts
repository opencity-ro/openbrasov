import { describe, expect, it } from "vitest";

import { checkEmail, suggestEmail } from "./email";

describe("checkEmail", () => {
  it("spune că lipsește adresa, nu că e greșită, când câmpul e gol", () => {
    expect(checkEmail("")).toEqual({ ok: false, reason: "empty" });
    expect(checkEmail("   ")).toEqual({ ok: false, reason: "empty" });
  });

  it("recunoaște lipsa lui @", () => {
    expect(checkEmail("rafael.gmail.com")).toEqual({ ok: false, reason: "missingAt" });
  });

  it("recunoaște două @", () => {
    expect(checkEmail("rafa@@gmail.com")).toEqual({ ok: false, reason: "multipleAt" });
  });

  it("recunoaște lipsa numelui dinainte de @", () => {
    expect(checkEmail("@gmail.com")).toEqual({ ok: false, reason: "missingName" });
  });

  it("recunoaște lipsa domeniului de după @", () => {
    expect(checkEmail("rafa@")).toEqual({ ok: false, reason: "missingDomain" });
  });

  it("recunoaște un domeniu neterminat", () => {
    expect(checkEmail("rafa@gmail")).toEqual({ ok: false, reason: "incompleteDomain" });
    expect(checkEmail("rafa@gmail.")).toEqual({ ok: false, reason: "incompleteDomain" });
  });

  it("recunoaște spațiile din interiorul adresei", () => {
    expect(checkEmail("rafa el@gmail.com")).toEqual({ ok: false, reason: "spaces" });
  });

  it("prinde restul formelor greșite", () => {
    expect(checkEmail("rafa@gm..ail.com")).toEqual({ ok: false, reason: "invalid" });
    expect(checkEmail("rafa@-gmail.com")).toEqual({ ok: false, reason: "invalid" });
  });

  it("acceptă o adresă bună, fără spațiile de la margini și cu domeniul cu litere mici", () => {
    expect(checkEmail("  Rafa.Popescu+harta@Gmail.COM ")).toEqual({
      ok: true,
      value: "Rafa.Popescu+harta@gmail.com",
    });
  });
});

describe("suggestEmail", () => {
  it("propune domeniul corect pentru greșelile de tipar obișnuite", () => {
    expect(suggestEmail("rafa@gmial.com")).toBe("rafa@gmail.com");
    expect(suggestEmail("rafa@gmail.con")).toBe("rafa@gmail.com");
    expect(suggestEmail("rafa@yaho.com")).toBe("rafa@yahoo.com");
    expect(suggestEmail("rafa@hotmial.com")).toBe("rafa@hotmail.com");
  });

  it("nu propune nimic pentru un domeniu corect sau necunoscut", () => {
    expect(suggestEmail("rafa@gmail.com")).toBeNull();
    expect(suggestEmail("rafa@primaria-brasov.ro")).toBeNull();
    expect(suggestEmail("rafa@")).toBeNull();
  });
});
