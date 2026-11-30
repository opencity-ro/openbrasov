import { describe, expect, it } from "vitest";

import { checkCode } from "./code";

describe("checkCode", () => {
  it("spune că lipsește codul când câmpul e gol", () => {
    expect(checkCode("")).toEqual({ ok: false, reason: "empty" });
  });

  it("acceptă codul lipit cu spații sau liniuțe", () => {
    expect(checkCode("123 456")).toEqual({ ok: true, value: "123456" });
    expect(checkCode("123-456")).toEqual({ ok: true, value: "123456" });
  });

  it("deosebește literele, codul prea scurt și cel prea lung", () => {
    expect(checkCode("12a456")).toEqual({ ok: false, reason: "notDigits" });
    expect(checkCode("12345")).toEqual({ ok: false, reason: "tooShort" });
    expect(checkCode("1234567")).toEqual({ ok: false, reason: "tooLong" });
  });
});
