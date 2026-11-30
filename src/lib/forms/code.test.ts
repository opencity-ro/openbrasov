import { describe, expect, it } from "vitest";

import { checkCode, CODE_ALPHABET, CODE_LENGTH } from "./code";

describe("checkCode", () => {
  it("spune că lipsește codul când câmpul e gol", () => {
    expect(checkCode("")).toEqual({ ok: false, reason: "empty" });
  });

  it("acceptă codul lipit cu spații, liniuțe sau litere mici", () => {
    expect(checkCode("abc-234")).toEqual({ ok: true, value: "ABC234" });
    expect(checkCode("ABC 234")).toEqual({ ok: true, value: "ABC234" });
  });

  it("refuză caracterele care nu sunt în alfabetul codului", () => {
    // 0, O, 1 și I lipsesc dinadins: se confundă la citit.
    expect(checkCode("AB0O1I")).toEqual({ ok: false, reason: "invalidChars" });
    expect(checkCode("AB#345")).toEqual({ ok: false, reason: "invalidChars" });
  });

  it("deosebește codul prea scurt de cel prea lung", () => {
    expect(checkCode("ABC23")).toEqual({ ok: false, reason: "tooShort" });
    expect(checkCode("ABC2345")).toEqual({ ok: false, reason: "tooLong" });
  });

  it("are 6 caractere din 32 posibile", () => {
    expect(CODE_LENGTH).toBe(6);
    expect(new Set(CODE_ALPHABET).size).toBe(32);
  });
});
