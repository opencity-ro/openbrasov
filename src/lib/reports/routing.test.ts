import { describe, expect, it } from "vitest";

import { latestConsolidation } from "../../../scripts/check-laws.mjs";
import { REPORT_CATEGORIES } from "./categories";
import laws from "./laws.json";
import {
  CATEGORY_ROUTES,
  citationText,
  EMAIL_PETITION,
  INSTITUTIONS,
  legalBasis,
  recipients,
} from "./routing";

describe("unde ajunge o sesizare", () => {
  it("are destinatari și temei legal pentru fiecare categorie", () => {
    for (const category of REPORT_CATEGORIES) {
      const route = CATEGORY_ROUTES[category];
      expect(route.to.length, category).toBeGreaterThan(0);
      for (const id of route.to) expect(INSTITUTIONS[id], `${category} → ${id}`).toBeDefined();
    }
  });

  it("citează doar legi din tabelul urmărit săptămânal", () => {
    for (const category of REPORT_CATEGORIES) {
      for (const citation of legalBasis(category)) {
        expect(laws, `${category}: ${citation.law}`).toHaveProperty([citation.law]);
      }
    }
  });

  it("pune art. 2 din OG 27/2002 doar când scrie Primăriei", () => {
    expect(legalBasis("pothole")).toContainEqual(EMAIL_PETITION);
    expect(recipients("noise").map((i) => i.email)).not.toContain(INSTITUTIONS.primaria.email);
    expect(legalBasis("noise")).not.toContainEqual(EMAIL_PETITION);
  });

  it("scrie citarea ca în text", () => {
    expect(citationText({ law: "OUG 195/2002", article: "art. 72 alin. (7)", note: "" })).toBe(
      "OUG 195/2002, art. 72 alin. (7)",
    );
  });
});

describe("verificarea săptămânală a legilor", () => {
  it("citește data ultimei forme consolidate", () => {
    const html =
      '<span id="label_forme_actz">&nbsp;+&nbsp;istoric consolidări</span>' +
      "<div>&nbsp;</div><a>01.12.2024</a><a>21.01.2018</a>";
    expect(latestConsolidation(html)).toBe("01.12.2024");
    expect(latestConsolidation("<p>fără istoric</p>")).toBeNull();
  });
});
