import { expect, test } from "@playwright/test";

test("sign-in page offers both passwordless routes", async ({ page }) => {
  await page.goto("/autentificare");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Intră în cont");
  await expect(page.getByLabel("Adresa de email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Trimite codul" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuă cu Google" })).toBeVisible();
});

test("an empty address asks to be filled in, not that it is wrong", async ({ page }) => {
  await page.goto("/autentificare");
  await page.getByRole("button", { name: "Trimite codul" }).click();
  await expect(page.locator("#email-error")).toHaveText("Completează adresa de email.");
});

test("an invalid address is rejected before any email is sent", async ({ page }) => {
  // The check runs in the browser and again in the server action, before any
  // call to Supabase, so this path stays meaningful in CI.
  await page.goto("/autentificare");
  await page.getByLabel("Adresa de email").fill("nu-e-un-email");
  await page.getByRole("button", { name: "Trimite codul" }).click();
  await expect(page.locator("#email-error")).toContainText("trebuie să conțină „@”");
});

test("a typo in a common domain gets a one-click fix", async ({ page }) => {
  await page.goto("/autentificare");
  const input = page.getByLabel("Adresa de email");
  await input.fill("ana@gmial.com");
  await input.blur();
  await page.locator("#email-hint button").click();
  await expect(input).toHaveValue("ana@gmail.com");
});

test("an expired link explains itself", async ({ page }) => {
  await page.goto("/autentificare?eroare=link");
  await expect(page.locator("#email-error")).toContainText("a expirat");
});

test("the header exposes the account entry point", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Autentificare" })).toBeVisible();
});
