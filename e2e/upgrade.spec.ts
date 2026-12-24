import { test, expect } from "@playwright/test";
test("compare the first and third revisions on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=en#bb/1/12");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).last();
  await button("Reply").click();
  await page.getByLabel("Message").fill("First version");
  await button("Publish").click();
  for (const text of ["Second version", "Third version"]) {
    await button("Edit").click();
    await page.getByLabel("Message").fill(text);
    await button("Save").click();
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await button("History").click();
  await page
    .getByRole("combobox", { name: "From", exact: true })
    .selectOption("2");
  await expect(page.locator("del")).toHaveText("− First version");
  await expect(page.locator("ins")).toHaveText("+ Third version");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("German admin diagnostics and reader denial", async ({ page }) => {
  await page.goto("/?lang=de&admin#bb");
  await page.getByRole("link", { name: "Diagnose" }).click();
  await expect(page.getByText(/Schema 1.1/)).toBeVisible();
  await expect(page.getByText(/BBRequestId/)).toHaveCount(2);
  await page.goto("/?reader&lang=de#bb/diagnostics");
  await expect(page.getByRole("alert")).toHaveText("Zugriff verweigert.");
  await expect(page.getByText(/BBRequestId/)).toHaveCount(0);
});
test("offline search shows its limits", async ({ page }) => {
  await page.goto("/?lang=en#bb/search");
  await page.getByRole("searchbox").fill("Copenhagen");
  await page.getByRole("button", { name: "Find posts" }).click();
  await expect(page.getByText(/Limited search · Demo/)).toBeVisible();
});
