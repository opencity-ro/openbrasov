import { describe, expect, it } from "vitest";

import { maskDisplayName } from "./mask";

/**
 * Aceleași cazuri ca funcția `public.mask_display_name` din baza de date: ce vede
 * omul în profil trebuie să fie exact ce apare pe hartă.
 */
describe("maskDisplayName", () => {
  it("nu întoarce nimic pentru un nume gol", () => {
    expect(maskDisplayName(null)).toBeNull();
    expect(maskDisplayName("")).toBeNull();
  });

  it("păstrează prima literă la numele de una sau două litere", () => {
    expect(maskDisplayName("A")).toBe("A***");
    expect(maskDisplayName("Al")).toBe("A***");
  });

  it("scrie primele două litere mici și o stea pentru fiecare literă rămasă", () => {
    expect(maskDisplayName("Ana")).toBe("an*");
    expect(maskDisplayName("Rafael")).toBe("ra****");
  });

  it("nu pune mai mult de cinci stele, ca lungimea numelui să nu se ghicească", () => {
    expect(maskDisplayName("Rafael Popescu")).toBe("ra*****");
  });

  it("numără literele românești ca o singură literă", () => {
    expect(maskDisplayName("Ștefan")).toBe("șt****");
  });
});
