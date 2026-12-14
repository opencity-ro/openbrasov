import { describe, expect, it } from "vitest";

import { categorySource } from "./details";
import { composeNotice, formatDuration, wordDiff } from "./notice";

describe("cum s-a ales categoria", () => {
  it("deosebește AI, AI schimbat, AI eșuat și fără AI", () => {
    expect(categorySource("pothole", { category: "pothole" }).categorySource).toBe("ai");
    expect(categorySource("pothole", { category: "illegal_parking_road" })).toEqual({
      categorySource: "ai_changed",
      aiCategory: "illegal_parking_road",
    });
    expect(categorySource("pothole", { category: null }).categorySource).toBe("ai_failed");
    expect(categorySource("pothole", null).categorySource).toBe("manual");
  });
});

describe("ce a schimbat omul în text", () => {
  it("arată cuvintele șterse și adăugate", () => {
    const parts = wordDiff("Groapă mare pe stradă.", "Groapă foarte mare pe stradă.");
    expect(parts.filter((part) => part.kind === "ins").map((part) => part.text.trim())).toEqual([
      "foarte",
    ]);
    expect(parts.some((part) => part.kind === "del")).toBe(false);
  });
});

const base = {
  status: "draft" as const,
  reference: "1-K7M2QX9A",
  sentAt: new Date("2026-12-10T10:00:00Z"),
  name: "Ana Pop",
  category: "pothole" as const,
  categorySource: "ai" as const,
  aiCategory: null,
  checks: [],
  shortDescription: "",
  textAuthor: "ai" as const,
  originalText: "Text inițial.",
  finalText: "Text inițial.",
  address: "Strada Lungă",
  institution: "Primăria Brașov",
  point: { latitude: 45.6427, longitude: 25.5887 },
  detailsUrl: "https://openbrasov.ro/sesizare/1-48763893/k7m2qx",
  photos: [],
  email: {
    to: ["contact@brasovcity.ro"],
    bcc: ["sesizare-1-48763893@openbrasov.ro"],
    subject: "Sesizare Groapă – Strada Lungă",
    body: "Corpul emailului",
  },
  categoryMs: null,
  textMs: 4_400,
  createMs: 185_000,
  rating: null,
};

describe("timpii și nota", () => {
  it("scrie duratele pe înțeles", () => {
    expect(formatDuration(2_400)).toBe("2,4 s");
    expect(formatDuration(185_000)).toBe("3 min 05 s");
  });

  it("îi pune în ordinea pașilor și spune ce lipsește", () => {
    const { text } = composeNotice(base);
    const order = [
      "Categoria găsită de AI în: AI-ul nu a fost folosit",
      "Textul scris de AI în: 4,4 s",
      "Nota dată textului AI: Necompletată",
      "Timpul total de creare: 3 min 05 s",
    ].map((line) => text.indexOf(line));
    expect(order.every((index) => index > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(composeNotice({ ...base, rating: 4 }).text).toContain(
      "Nota dată textului AI: 4 din 5 stele",
    );
    expect(composeNotice({ ...base, textAuthor: "template" }).text).toContain(
      "Nota dată textului AI: Nu se aplică",
    );
  });
});

describe("emailul pentru echipă", () => {
  it("spune ce lipsește și că textul a rămas neatins", () => {
    const { text } = composeNotice(base);
    expect(text).toContain("Opțiuni bifate: Nebifat");
    expect(text).toContain("Descrierea scurtă: Necompletată");
    expect(text).toContain("nemodificat de utilizator");
    expect(text).toContain("Ana Pop");
    expect(text).toContain("Subiect: Sesizare Groapă – Strada Lungă\n\nCorpul emailului");
  });

  it("arată textul inițial și pe cel trimis când omul l-a schimbat", () => {
    const { text, html } = composeNotice({ ...base, finalText: "Text schimbat <b>." });
    expect(text).toContain("modificat de utilizator");
    expect(text).toContain("Textul inițial:\nText inițial.");
    expect(html).toContain("&#60;b&#62;");
    expect(html).not.toContain("<b>.");
  });
});
