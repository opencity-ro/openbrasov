import { describe, expect, it } from "vitest";

import { t } from "@/lib/messages";

import { fullNameError, namePartError } from "./name";

const messages = t.forms.name;

describe("numele din cont", () => {
  it("cere prenumele și numele", () => {
    expect(namePartError("", "first")).toBe(messages.firstEmpty);
    expect(namePartError("  ", "last")).toBe(messages.lastEmpty);
  });

  it("primește nume reale", () => {
    for (const name of [
      "Ștefan",
      "Ana-Maria",
      "Zoë",
      "Müller",
      "O'Neil",
      "Popescu Ionescu",
      "Li",
    ]) {
      expect(namePartError(name, "first"), name).toBeNull();
    }
  });

  it("refuză ce nu pare nume: cifre, semne, litere la întâmplare", () => {
    for (const name of [
      "bogdan_77",
      "Ana.Pop",
      "Ion!",
      "a@b",
      "sfas",
      "hfwurw",
      "asdf",
      "A",
      "test",
    ]) {
      expect(namePartError(name, "first"), name).toBe(messages.firstInvalid);
    }
    expect(namePartError("fasf", "last")).toBe(messages.lastInvalid);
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
      "fututi",
      "Curva",
      "Labagiu",
      "Cioroi",
      "Bozgor",
      "Hitler",
      "f u c k",
      "fvck",
      "shit",
      "Admin",
    ];
    for (const name of banned) expect(namePartError(name, "first"), name).toBe(messages.notAllowed);
    expect(fullNameError("Open", "Brasov")).toBe(messages.notAllowed);
  });

  it("nu încurcă nume și cuvinte obișnuite", () => {
    const fine = [
      "Violeta",
      "Populara",
      "Curcan",
      "Mercur",
      "Muntean",
      "Pulbere",
      "Analia",
      "Cumpana",
      "Titus",
      "Dickens",
      "Scunthorpe",
      "Dracea",
      "Vacaru",
      "Hancock",
    ];
    for (const name of fine) expect(namePartError(name, "last"), name).toBeNull();
    expect(fullNameError("Ion", "Muntean")).toBeNull();
  });

  it("limitează fiecare parte la 30 de caractere", () => {
    expect(namePartError("A".repeat(31), "first")).toBe(messages.tooLong);
  });
});
