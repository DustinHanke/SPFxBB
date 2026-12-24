import { test, expect } from "@playwright/test";
for (const width of [390, 1280]) {
  test("write, reply and edit at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.goto("/?lang=en");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await page.getByText("Welcome & introductions").click();
    await page.getByText("Next page →").click();
    await expect(page.getByText("Meet the Finance team")).toBeVisible();
    await button("New topic").click();
    await page.getByLabel("Title").fill("Community test");
    await page.getByLabel("Message").fill("<b>plain text</b>");
    await button("Publish").click();
    await expect(page.getByText("<b>plain text</b>")).toBeVisible();
    await button("Reply").click();
    await page.getByLabel("Message").fill("My reply");
    await button("Publish").click();
    await expect(page.getByText("My reply")).toBeVisible();
    await button("Edit").last().click();
    await page.getByLabel("Message").fill("Corrected reply");
    await button("Save").click();
    await expect(page.getByText("Corrected reply")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Corrected reply")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
test("German reader", async ({ page }) => {
  await page.goto("/?reader&lang=de#bb/1/12");
  await expect(page.getByText("Introduce yourself here")).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});
test("the eleventh reply is visible after publishing", async ({ page }) => {
  await page.goto("/?lang=en#bb/1/12");
  await expect(page.getByText("Introduce yourself here")).toBeVisible();
  await page.evaluate(() => {
    const key = "spfxbb.demo.v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    for (let id = 3; id <= 11; id++)
      db.posts.push({ ...db.posts[0], id, body: "Message " + id });
    localStorage.setItem(key, JSON.stringify(db));
  });
  await page.reload();
  await page.getByRole("button", { name: "Reply" }).click();
  await page.getByLabel("Message").fill("Reply eleven");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Reply eleven")).toBeVisible();
});
