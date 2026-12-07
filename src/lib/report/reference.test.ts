import { describe, expect, it } from "vitest";

import { formatReference, isPhotoCode, parseReference, photosPath } from "./reference";

describe("numărul sesizării", () => {
  it("se scrie și se citește înapoi la fel", () => {
    expect(formatReference(1, "48763893")).toBe("1-48763893");
    expect(parseReference("1-48763893")).toEqual({ number: 1, pin: "48763893" });
    expect(parseReference("1204-00000007")).toEqual({ number: 1204, pin: "00000007" });
  });

  it("refuză ce nu are forma lui", () => {
    for (const bad of [
      "",
      "0-48763893",
      "1-4876389",
      "1-487638931",
      "01-48763893",
      "a-48763893",
      "1_48763893",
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
    expect(photosPath("1-48763893", "k7m2qx")).toBe("/sesizare/1-48763893/k7m2qx");
  });
});
