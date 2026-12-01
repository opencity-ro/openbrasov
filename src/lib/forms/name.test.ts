import { describe, expect, it } from "vitest";

import { t } from "@/lib/messages";

import { nameError } from "./name";

describe("nameError", () => {
  it("cere cel puțin 3 caractere", () => {
    expect(nameError("Al")).toBe(t.forms.name.tooShort);
    expect(nameError("Ana")).toBeNull();
  });

  it("acceptă litere cu diacritice, cifre, spații, „_” și „-”", () => {
    for (const name of ["Ștefan Țărănu", "Ana-Maria", "bogdan_77", "Zoë Müller"]) {
      expect(nameError(name)).toBeNull();
    }
  });

  it("refuză alte semne", () => {
    for (const name of ["Ana.Pop", "Ion!", "a@b", "Dan ;)", "O'Neil"]) {
      expect(nameError(name)).toBe(t.forms.name.invalidChars);
    }
  });

  it("refuză numele vulgare, jignitoare sau de ură, oricum ar fi scrise", () => {
    const banned = [
      "Pula",
      "PULĂ",
      "p u l a",
      "p-u-l-a",
      "puuula",
      "pizdă",
      "Coaie Mari",
      "muie_psd",
      "fututi",
      "Curva",
      "Labagiu",
      "Cioroi",
      "Bozgor",
      "Hitler",
      "Idiot123",
      "f u c k",
      "fvck",
      "shit",
      "Admin",
      "Open Brasov",
    ];
    for (const name of banned) expect(nameError(name), name).toBe(t.forms.name.notAllowed);
  });

  it("nu încurcă nume și cuvinte obișnuite", () => {
    const fine = [
      "Violeta Pop",
      "Populara",
      "Slobozia",
      "Cacao",
      "Future",
      "Curcan",
      "Mercur",
      "Ion Muntean",
      "Pulbere",
      "Analia",
      "Analiza",
      "Cumpana",
      "Cumnat",
      "Titus",
      "Dickens",
      "Scunthorpe",
      "Matei Dracea",
      "Mihai Vacaru",
      "Hancock",
    ];
    for (const name of fine) expect(nameError(name), name).toBeNull();
  });
});
