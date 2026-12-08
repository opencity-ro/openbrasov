import { describe, expect, it } from "vitest";

import { recipients } from "@/lib/reports/routing";

import { composeEmail, mailLink } from "./email";

const email = composeEmail({
  category: "pothole",
  text: "Vă aduc la cunoștință o problemă. Groapă mare.",
  address: "Strada Lungă 10",
  reference: "1-48763893",
  photosUrl: "https://openbrasov.ro/sesizare/1-48763893/k7m2qx",
  petitioner: { first: " Ana ", last: " Pop ", home: " Str. Florilor 1, Brașov " },
});

describe("emailul sesizării", () => {
  it("pleacă la instituțiile categoriei", () => {
    expect(email.to).toEqual(recipients("pothole").map((institution) => institution.email));
  });

  it("are numărul și locul în subiect", () => {
    expect(email.subject).toContain("1-48763893");
    expect(email.subject).toContain("Strada Lungă 10");
  });

  it("are adresarea, temeiul, linkul și semnătura, în ordine", () => {
    const parts = [
      "Bună ziua,",
      "Groapă mare.",
      "Temeiul legal: OG 27/2002, art. 8 alin. (1)",
      "https://openbrasov.ro/sesizare/1-48763893/k7m2qx",
      "Cu stimă,\nAna Pop\nDomiciliul: Str. Florilor 1, Brașov",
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
    expect(new URL(mailLink("outlook", email)).searchParams.get("subject")).toBe(email.subject);
    expect(new URL(mailLink("yahoo", email)).searchParams.get("body")).toBe(email.body);
  });

  it("dă aplicației de mail rândurile ca CRLF", () => {
    const link = mailLink("app", email);
    expect(link.startsWith(`mailto:${email.to.join(",")}?subject=`)).toBe(true);
    expect(link).toContain("%0D%0A");
    expect(link).not.toMatch(/[^D]%0A/);
  });
});
