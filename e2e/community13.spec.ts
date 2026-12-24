import { test, expect } from "@playwright/test";
test("create a poll, change and withdraw a vote", async ({ page }) => {
  await page.goto("/?lang=en#bb/1");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("New topic").click();
  await page.getByLabel("Topic type").selectOption("[Poll] ");
  await page.getByLabel("Title", { exact: true }).fill("Enable #office hours?");
  await page.getByLabel("Message").fill("Fridays");
  await button("Publish").click();
  await button("Yes · 0").click();
  await expect(button("Yes · 1")).toBeVisible();
  await page.reload();
  await button("No · 0").click();
  await expect(button("Yes · 0")).toBeVisible();
  await button("No · 1").click();
  await expect(button("No · 0")).toBeVisible();
});
test("find an active contributor", async ({ page }) => {
  await page.goto("/?lang=en#bb/people");
  await page.getByLabel("Find a person").fill("Sam Lee");
  await expect(page.getByText("Sam Lee", { exact: true })).toBeVisible();
});
test("digest downloads a plain text summary and sharing stays local in demo", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByText("Demo link only")).toBeVisible();
  await expect(page.locator("a[href^='mailto:']")).toHaveCount(0);
  await page.getByRole("link", { name: "Digest" }).click();
  const event = page.waitForEvent("download");
  await page.getByText("Download digest").click();
  expect((await event).suggestedFilename()).toBe("SPFxBB-7d.txt");
});
