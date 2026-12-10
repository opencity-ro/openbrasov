import { describe, expect, it } from "vitest";

import { recipients } from "@/lib/reports/routing";

import { composeEmail, mailLink } from "./email";
import { isCopyAddress, referencesIn } from "./reference";

const email = composeEmail({
  category: "pothole",
  text: "Vă aduc la cunoștință o problemă. Groapă mare.",
  address: "Strada Lungă 10",
  point: { latitude: 45.6427, longitude: 25.5887 },
  reference: "1-48763893",
  detailsUrl: "https://openbrasov.ro/sesizare/1-48763893/k7m2qx",
  photos: true,
  petitioner: { first: " Ana ", last: " Pop ", home: " Str. Florilor 1, Brașov " },
});

describe("emailul sesizării", () => {
  it("pleacă la instituțiile categoriei", () => {
    expect(email.to).toEqual(recipients("pothole").map((institution) => institution.email));
  });

  it("ne pune în BCC, ascunși de instituție", () => {
    expect(email.bcc).toEqual(["sesizari-trimise@openbrasov.ro"]);
  });

  it("are numărul și locul în subiect", () => {
    expect(email.subject).toContain("1-48763893");
    expect(email.subject).toContain("Strada Lungă 10");
  });

  it("are adresarea, cine scrie, locul, textul, temeiul, linkul și semnătura, în ordine", () => {
    const parts = [
      "Bună ziua,",
      "Subsemnatul/a Ana Pop, cu domiciliul în Str. Florilor 1, Brașov,",
      "Locul: Strada Lungă 10",
      "Coordonatele GPS: 45.642700, 25.588700",
      "https://www.google.com/maps/search/?api=1&query=45.642700,25.588700",
      "Groapă mare.",
      "Temeiul legal: OG 27/2002, art. 8 alin. (1)",
      "Detaliile sesizării, cu fotografiile făcute la fața locului: https://openbrasov.ro/sesizare/1-48763893/k7m2qx",
      "Cu stimă,\nAna Pop",
      "Sesizare nr. 1-48763893",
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
    for (const app of ["gmail", "outlook", "yahoo"] as const) {
      expect(new URL(mailLink(app, email)).searchParams.get("bcc")).toBe(email.bcc.join(","));
    }
    expect(new URL(mailLink("outlook", email)).searchParams.get("subject")).toBe(email.subject);
    expect(new URL(mailLink("yahoo", email)).searchParams.get("body")).toBe(email.body);
  });

  it("dă aplicației de mail rândurile ca CRLF", () => {
    const link = mailLink("app", email);
    expect(link.startsWith(`mailto:${email.to.join(",")}?bcc=`)).toBe(true);
    expect(link).toContain("%0D%0A");
    expect(link).not.toMatch(/[^D]%0A/);
    expect(new URL(link).searchParams.get("bcc")).toBe(email.bcc.join(","));
  });
});

describe("copia din BCC", () => {
  it("se recunoaște după adresă", () => {
    expect(isCopyAddress("sesizari-trimise@openbrasov.ro")).toBe(true);
    expect(isCopyAddress("Open Brașov <SESIZARI-TRIMISE@OpenBrasov.ro>")).toBe(true);
    expect(isCopyAddress("sesizari-trimise@openbrasov.ro.evil.com")).toBe(false);
    expect(isCopyAddress("x.sesizari-trimise@openbrasov.ro")).toBe(false);
  });

  it("are numărul sesizării în subiect și în text", () => {
    expect(referencesIn(email.subject)).toEqual(["1-48763893"]);
    expect(referencesIn(email.body)).toEqual(["1-48763893"]);
  });

  it("nu ia alte numere drept numărul sesizării", () => {
    expect(referencesIn("Data: 2026-12-08, tel. 0722-123456, cod 12-4567")).toEqual([]);
    expect(referencesIn("Re: Sesizare nr. 12-00000042")).toEqual(["12-00000042"]);
  });
});
