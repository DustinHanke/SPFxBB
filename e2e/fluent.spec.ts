import { test, expect } from "@playwright/test";
test("system theme follows the device without losing the open draft", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/?lang=en#bb/1/12");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByLabel("Message").fill("Preserved");
  const surface = page.locator('[data-spfxbb="3.1"]');
  const theme = () =>
    surface.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--colorNeutralBackground1"),
    );
  const light = await theme();
  expect(light.trim()).toBeTruthy();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(theme).not.toEqual(light);
  await expect(page.getByLabel("Message")).toHaveValue("Preserved");
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
});
test("select a category using the keyboard", async ({ page }) => {
  await page.goto("/?admin&lang=en#bb/setup");
  const category = page.getByRole("combobox", { name: "Category" });
  await category.focus();
  await category.press("ArrowDown");
  await category.press("Enter");
  await expect(category).toHaveValue(/Community|Knowledge exchange/);
});
