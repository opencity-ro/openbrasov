import { describe, expect, it } from "vitest";

import { t } from "@/lib/messages";

import { deleteConfirmError } from "./messages";

describe("deleteConfirmError", () => {
  it("cere adresa când câmpul e gol", () => {
    expect(deleteConfirmError("  ", "ana@exemplu.ro")).toBe(t.profilePage.deleteConfirmEmpty);
  });

  it("refuză altă adresă decât a contului", () => {
    expect(deleteConfirmError("ana@exemplu.com", "ana@exemplu.ro")).toBe(
      t.profilePage.deleteConfirmMismatch,
    );
  });

  it("acceptă adresa contului, cu spații sau majuscule", () => {
    expect(deleteConfirmError(" Ana@Exemplu.RO ", "ana@exemplu.ro")).toBeNull();
  });
});
