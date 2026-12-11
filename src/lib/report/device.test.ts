import { describe, expect, it } from "vitest";

import { isDeviceId, newDeviceId } from "./device";

describe("newDeviceId", () => {
  it("face chei de 24 de litere și cifre, mereu altele", () => {
    const ids = Array.from({ length: 200 }, newDeviceId);
    expect(ids.every(isDeviceId)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("respinge orice altceva", () => {
    expect(isDeviceId("abc")).toBe(false);
    expect(isDeviceId("A".repeat(23) + "-")).toBe(false);
  });
});
