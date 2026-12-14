import { afterEach, describe, expect, it, vi } from "vitest";

import { isHuman } from "./turnstile";

function cloudflareSays(result: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(result))),
  );
}

describe("isHuman", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("local, fără cheie, nu blochează conectarea", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(await isHuman("", null)).toBe(true);
  });

  it("în producție, fără cheie, refuză", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(await isHuman("orice", null)).toBe(false);
  });

  it("acceptă doar o dovadă validă pentru conectare", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    cloudflareSays({ success: true, action: "login" });
    expect(await isHuman("dovada", "1.2.3.4")).toBe(true);

    cloudflareSays({ success: true, action: "altceva" });
    expect(await isHuman("dovada", null)).toBe(false);

    cloudflareSays({ success: false });
    expect(await isHuman("dovada", null)).toBe(false);
  });

  it("în producție, acceptă doar dovezi obținute pe domeniul nostru", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubEnv("NODE_ENV", "production");
    cloudflareSays({ success: true, action: "login", hostname: "www.openbrasov.ro" });
    expect(await isHuman("dovada", null)).toBe(true);

    cloudflareSays({ success: true, action: "login", hostname: "localhost" });
    expect(await isHuman("dovada", null)).toBe(false);
  });

  it("refuză fără dovadă sau când Cloudflare nu răspunde", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    expect(await isHuman("", null)).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("timeout"))),
    );
    expect(await isHuman("dovada", null)).toBe(false);
  });

  it("cheile de test Cloudflare merg local, dar nu în producție", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
    const testKeyAnswer = {
      success: true,
      hostname: "example.com",
      metadata: { result_with_testing_key: true },
    };

    vi.stubEnv("NODE_ENV", "development");
    cloudflareSays(testKeyAnswer);
    expect(await isHuman("XXXX.DUMMY.TOKEN.XXXX", null)).toBe(true);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CI", "");
    cloudflareSays(testKeyAnswer);
    expect(await isHuman("XXXX.DUMMY.TOKEN.XXXX", null)).toBe(false);
  });

  it("cheile de test merg în build-ul de producție doar în CI, niciodată pe Vercel", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CI", "true");
    const testKeyAnswer = { success: true, metadata: { result_with_testing_key: true } };

    vi.stubEnv("VERCEL", "");
    cloudflareSays(testKeyAnswer);
    expect(await isHuman("XXXX.DUMMY.TOKEN.XXXX", null, "report")).toBe(true);

    vi.stubEnv("VERCEL", "1");
    cloudflareSays(testKeyAnswer);
    expect(await isHuman("XXXX.DUMMY.TOKEN.XXXX", null, "report")).toBe(false);
  });
});
