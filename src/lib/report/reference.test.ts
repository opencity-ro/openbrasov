import { describe, expect, it } from "vitest";

import {
  formatReference,
  isPhotoCode,
  parseReference,
  photosPath,
  proofAddress,
  referenceFromProof,
} from "./reference";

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

describe("adresa de dovadă din BCC", () => {
  it("duce la ID-ul sesizării, oricum ar fi scrisă", () => {
    expect(proofAddress("10-TRHTZCGQ")).toBe("sesizare-10-trhtzcgq@openbrasov.ro");
    expect(referenceFromProof("sesizare-10-trhtzcgq@openbrasov.ro")).toBe("10-TRHTZCGQ");
    expect(referenceFromProof("Open Brașov <SESIZARE-10-TRHTZCGQ@OpenBrasov.ro>")).toBe(
      "10-TRHTZCGQ",
    );
  });

  it("ignoră alte adrese și ID-uri greșite", () => {
    expect(referenceFromProof("contact@brasovcity.ro")).toBeNull();
    expect(referenceFromProof("sesizare-10-TRHTZCGQ@openbrasov.ro.evil.com")).toBeNull();
    expect(referenceFromProof("sesizare-10-TRHTZCG0@openbrasov.ro")).toBeNull();
    expect(referenceFromProof("xsesizare-10-TRHTZCGQ@openbrasov.ro")).toBeNull();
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
