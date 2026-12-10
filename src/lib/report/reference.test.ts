import { describe, expect, it } from "vitest";

import { formatReference, isPhotoCode, parseReference, photosPath } from "./reference";

describe("ID-ul sesizării", () => {
  it("se scrie și se citește înapoi la fel", () => {
    expect(formatReference(1, "K7M2QX9A")).toBe("1-K7M2QX9A");
    expect(parseReference("1-K7M2QX9A")).toEqual({ number: 1, pin: "K7M2QX9A" });
    expect(parseReference(" 1204-k7m2qx9a ")).toEqual({ number: 1204, pin: "K7M2QX9A" });
  });

  it("refuză ce nu are forma lui", () => {
    for (const bad of [
      "",
      "0-K7M2QX9A",
      "1-K7M2QX9",
      "1-K7M2QX9AB",
      "01-K7M2QX9A",
      "a-K7M2QX9A",
      "1_K7M2QX9A",
      "1-K7M2QX90",
      "1-K7M2QXIA",
    ]) {
      expect(parseReference(bad)).toBeNull();
    }
  });
});

describe("codul linkului de poze", () => {
  it("are 6 caractere, fără cele care se confundă", () => {
    expect(isPhotoCode("k7m2qx")).toBe(true);
    expect(isPhotoCode("k7m2q")).toBe(false);
    expect(isPhotoCode("k7m2q0")).toBe(false);
    expect(isPhotoCode("k7m2ql")).toBe(false);
    expect(isPhotoCode("K7M2QX")).toBe(false);
  });

  it("dă calea paginii", () => {
    expect(photosPath("1-K7M2QX9A", "k7m2qx")).toBe("/sesizare/1-K7M2QX9A/k7m2qx");
  });
});
