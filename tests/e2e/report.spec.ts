import { expect, test } from "@playwright/test";

/**
 * O sesizare făcută cap-coadă, ca un om: acord, categorie, loc, text, semnătură,
 * trimitere, apoi nota pentru textul scris de AI. Rulează pe o bază Supabase
 * locală (în CI, una pornită doar pentru test), deci nimic nu ajunge în producție.
 */

const PIATA_SFATULUI = { latitude: 45.6424, longitude: 25.5887 };

test.use({ geolocation: PIATA_SFATULUI, permissions: ["geolocation"] });

test("a guest sends a report and rates the AI text", async ({ page }) => {
  test.setTimeout(90_000);
  // AI-ul real nu rulează în test: textul vine de la server (șablonul, cu adresa
  // reală), marcat ca scris de AI, ca să apară întrebarea cu stele.
  await page.route("**/api/sesizare/text", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...body, ai: true } });
  });

  await page.goto("/sesizare/noua");

  // Pasul 0: acordul, la prima sesizare.
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Sunt de acord, continuă" }).click();

  // Fără poză: categoria aleasă de mână.
  await page.getByRole("button", { name: "Alege categoria" }).click();
  await page.getByPlaceholder("Caută categoria").fill("groapă");
  await page.getByRole("option", { name: /Groapă în carosabil/ }).click();
  await page.getByRole("button", { name: "Continuă" }).click();

  // Locul: locația telefonului, în Piața Sfatului.
  await page.getByRole("button", { name: "Locația mea" }).click();
  await page.getByRole("button", { name: "Continuă" }).click();

  // Descrierea: o bifă, apoi textul.
  await page.getByRole("checkbox", { name: "Groapă adâncă" }).check();
  await page.getByRole("button", { name: "Scrie textul cu AI" }).click();
  await expect(page.getByRole("textbox", { name: "Textul sesizării" })).not.toBeEmpty({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Continuă" }).click();

  // Verificarea: numele, domiciliul, acordul.
  await page.getByLabel("Prenume").fill("Andrei");
  await page.getByLabel("Nume", { exact: true }).fill("Popescu");
  await page.getByPlaceholder("ex.: Str. Lungă nr. 10, ap. 2, Brașov").fill("Str. Lungă nr. 10");
  await page.getByRole("checkbox", { name: /Confirm că toate datele sunt corecte/ }).check();

  // Trimiterea, din „Altă aplicație” (fără fereastră nouă).
  const send = page.getByRole("button", { name: "Altă aplicație" });
  if (!(await send.isVisible()))
    await page.getByRole("button", { name: "Trimite emailul" }).click();
  await send.click();

  await expect(page.getByRole("heading", { name: "Trimite din altă aplicație" })).toBeVisible({
    timeout: 20_000,
  });

  // Nota pentru AI: 4 stele, salvată pe server, apoi schimbată în 2.
  const rating = page.getByRole("radiogroup", { name: "Cât de bine a generat AI-ul descrierea?" });
  await expect(rating).toBeVisible();
  const saved = page.waitForResponse("**/api/sesizare/nota");
  // Omul apasă steaua, nu butonul radio ascuns de sub ea.
  const fourth = page.getByRole("radio", { name: "4 din 5 stele" });
  await rating.locator("label", { has: fourth }).click();
  expect((await saved).ok()).toBe(true);
  await expect(page.getByText("Mulțumim pentru feedbackul tău!")).toBeVisible();
  await expect(fourth).toBeChecked();

  // Omul se răzgândește: nota se schimbă pe loc și se salvează din nou.
  const changed = page.waitForResponse("**/api/sesizare/nota");
  const second = page.getByRole("radio", { name: "2 din 5 stele" });
  await rating.locator("label", { has: second }).click();
  await expect(second).toBeChecked();
  expect((await changed).ok()).toBe(true);
});
