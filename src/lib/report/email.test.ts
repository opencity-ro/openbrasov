import { describe, expect, it } from "vitest";

import { recipients } from "@/lib/reports/routing";

import { appMailLink, composeEmail, MAILTO_MAX, mailLink } from "./email";
import { proofAddress } from "./reference";

const email = composeEmail({
  category: "pothole",
  text: "Vă aduc la cunoștință o problemă. Groapă mare.",
  address: "Strada Lungă 10",
  point: { latitude: 45.6427, longitude: 25.5887 },
  reference: "1-K7M2QX9A",
  detailsUrl: "https://openbrasov.ro/sesizare/1-K7M2QX9A/k7m2qx",
  petitioner: { first: " Ana ", last: " Pop ", home: " Str. Florilor 1, Brașov " },
});

describe("emailul sesizării", () => {
  it("pleacă la instituțiile categoriei", () => {
    expect(email.to).toEqual(recipients("pothole").map((institution) => institution.email));
  });

  it("ne pune doar în BCC, cu adresa de dovadă a sesizării", () => {
    expect(Object.keys(email).sort()).toEqual(["bcc", "body", "subject", "to"]);
    expect(email.to.some((address) => address.endsWith("@openbrasov.ro"))).toBe(false);
  });

  it("are titlul și locul în subiect, fără ID", () => {
    expect(email.subject).toBe("Sesizare Groapă în carosabil – Strada Lungă 10");
  });

  it("are adresarea, cine scrie, textul, cererea de răspuns, locul, semnătura, linkul și ID-ul, în ordine", () => {
    const parts = [
      "Bună ziua,",
      "Subsemnatul/a Ana Pop, cu domiciliul în Str. Florilor 1, Brașov,",
      "Groapă mare.",
      "în termenul de 30 de zile prevăzut de art. 8 din OG 27/2002",
      "Locația: Strada Lungă 10",
      "Coordonatele GPS: 45.642700, 25.588700",
      "https://www.google.com/maps/search/?api=1&query=45.642700,25.588700",
      "Cu stimă,\nAna Pop",
      "Detaliile complete ale sesizării: https://openbrasov.ro/sesizare/1-K7M2QX9A/k7m2qx\nID-ul sesizării: 1-K7M2QX9A. Sesizare creată prin Open Brașov",
    ];
    const positions = parts.map((part) => email.body.indexOf(part));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });
});

describe("linkurile spre aplicațiile de mail", () => {
  it("codează tot ce scrie omul", () => {
    const gmail = new URL(mailLink("gmail", email));
    expect(gmail.searchParams.get("body")).toBe(email.body);
    expect(gmail.searchParams.get("su")).toBe(email.subject);
    expect(gmail.searchParams.get("to")).toBe(email.to.join(","));
    expect(email.bcc).toEqual([proofAddress(email.body.match(/ID-ul sesizării: (\S+)\./)![1])]);
    expect(gmail.searchParams.get("bcc")).toBe(email.bcc[0]);
    for (const app of ["gmail", "outlook", "yahoo", "app"] as const) {
      expect(mailLink(app, email)).not.toMatch(/[?&]cc=/);
      expect(mailLink(app, email)).toContain(`bcc=${encodeURIComponent(email.bcc[0])}`);
    }
    expect(new URL(mailLink("outlook", email)).searchParams.get("subject")).toBe(email.subject);
    expect(new URL(mailLink("yahoo", email)).searchParams.get("body")).toBe(email.body);
  });

  it("dă aplicației de mail rândurile ca CRLF", () => {
    const link = mailLink("app", email);
    expect(link.startsWith(`mailto:${email.to.join(",")}?bcc=`)).toBe(true);
    expect(link).toContain("%0D%0A");
    expect(link).not.toMatch(/[^D]%0A/);
  });
});

describe("linkul spre aplicația de mail", () => {
  it("pune tot textul când încape", () => {
    const link = appMailLink(email, "notă");
    expect(link.full).toBe(true);
    expect(link.href).toBe(mailLink("app", email));
  });

  it("pune doar nota când textul întreg ar face linkul prea lung", () => {
    const long = { ...email, body: "Groapă adâncă în carosabil. ".repeat(200) };
    const link = appMailLink(long, "Lipește aici textul.");
    expect(link.full).toBe(false);
    expect(link.href.length).toBeLessThanOrEqual(MAILTO_MAX);
    expect(link.href).toContain("bcc=");
    expect(decodeURIComponent(link.href)).toContain("Lipește aici textul.");
  });
});

describe("sesizarea care susține alta", () => {
  it("trimite și linkul sesizării inițiale", () => {
    const url = "https://openbrasov.ro/sesizare/1-K7M2QX9A";
    const supporting = composeEmail({
      category: "pothole",
      text: "Groapă mare.",
      address: "Strada Lungă 10",
      point: { latitude: 45.6427, longitude: 25.5887 },
      reference: "2-K7M2QX9B",
      detailsUrl: "https://openbrasov.ro/sesizare/2-K7M2QX9B/k7m2qx",
      petitioner: { first: "Ana", last: "Pop", home: "Brașov" },
      supports: url,
    });
    expect(supporting.body).toContain(`sesizată de alți cetățeni: ${url}`);
    expect(email.body).not.toContain("sesizată de alți cetățeni");
  });
});
