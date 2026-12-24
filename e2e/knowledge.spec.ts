import { test, expect } from "@playwright/test";
test("expand a verified answer and export the article", async ({ page }) => {
  await page.goto("/?reader&lang=en#bb/knowledge");
  await page.getByText("Read solution").click();
  await expect(page.getByText(/We use a project column/)).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByText("Export article").click();
  expect((await downloaded).suggestedFilename()).toBe("SPFxBB-14.txt");
});
test("start a tagged question with local suggestions and find it under open questions", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/3");
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic type").selectOption("[Q] ");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Moving shared documents #files");
  await expect(page.getByText("Related discussions")).toBeVisible();
  await page.getByLabel("Message").fill("Which library?");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/Moving shared documents/).first()).toBeVisible();
  await page.getByRole("link", { name: "Knowledge", exact: true }).click();
  await page.getByLabel("View", { exact: true }).selectOption("open");
  await page.getByLabel("Title or #tag").fill("#files");
  await expect(
    page.getByRole("link", { name: "Moving shared documents #files" }),
  ).toBeVisible();
});
