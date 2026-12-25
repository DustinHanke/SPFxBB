import { test, expect } from "@playwright/test";
test("searches inside replies and filters by forum", async ({ page }) => {
  await page.goto("/?lang=en#bb/search");
  await page.getByLabel("Title, message or author").fill("Copenhagen");
  await page.getByRole("button", { name: "Find posts" }).click();
  const result = page.getByRole("link", { name: /Copenhagen/ });
  await expect(result).toHaveCount(1);
  await page.getByRole("combobox", { name: "Forum" }).selectOption("3");
  await expect(result).toHaveCount(0);
  await page.getByRole("combobox", { name: "Forum" }).selectOption("1");
  await result.click();
  await expect(page.getByRole("article").last()).toContainText("Copenhagen");
});
test("persists favorites, following and one reaction per user", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByRole("button", { name: "Save topic" }).click();
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  const post = page.getByRole("article").first();
  await post.getByText("Thanks · 0").click();
  await expect(post.getByText("Thanks · 1")).toBeVisible();
  await post.getByText("Like · 0").click();
  await expect(post.getByText("Thanks · 0")).toBeVisible();
  await page.reload();
  await post.getByText("Like · 1").click();
  await expect(post.getByText("Like · 0")).toBeVisible();
  await page.getByRole("link", { name: "Saved" }).click();
  await expect(
    page.getByRole("link", { name: "Introduce yourself here" }),
  ).toBeVisible();
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("spfxbb.demo.v1")!);
    db.posts.push({ ...db.posts[0], id: 3, body: "Fresh reply" });
    localStorage.setItem("spfxbb.demo.v1", JSON.stringify(db));
  });
  await page.getByRole("link", { name: /Following/ }).click();
  await page
    .getByText(/New replies/, { exact: false })
    .last()
    .waitFor();
  await page
    .getByRole("link", { name: /Introduce yourself here · New replies/ })
    .click();
  await expect(page.getByText("Fresh reply")).toBeVisible();
  await page.getByRole("link", { name: /Following/ }).click();
  await expect(
    page.getByRole("link", { name: "Introduce yourself here", exact: true }),
  ).toBeVisible();
});
test("admin pins, accepts answers and adds a forum", async ({ page }) => {
  await page.goto("/?admin&lang=en#bb/1/12");
  await page.getByText("Pin topic", { exact: true }).click();
  await expect(page.getByText("Unpin", { exact: true })).toBeVisible();
  await page.getByText("Accept answer", { exact: true }).click();
  await expect(page.getByText("Accepted answer")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByText("Welcome & introductions")
    .click();
  await expect(page.getByRole("heading", { name: "Pinned" })).toBeVisible();
  await page.getByRole("link", { name: "Manage" }).click();
  await page.getByLabel("Category").fill("Feedback");
  await page.getByLabel("Forum name").fill("Pilot group");
  await page.getByLabel("Description").fill("First release");
  await page.getByText("Create forum").click();
  await expect(page.getByText("Pilot group")).toBeVisible();
  await page.goto("/?lang=en#bb/1/12");
  await expect(page.getByText("Accepted answer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpin" })).toHaveCount(0);
});
test("reader sees no write tools", async ({ page }) => {
  await page.goto("/?reader&lang=en#bb/1/12");
  await expect(page.getByText("Introduce yourself here")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /Reply|Like|Pin topic|Edit|Quote|Thanks/i,
    }),
  ).toHaveCount(0);
});
test("reports persist and can be marked reviewed by an administrator", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByText("Report", { exact: true }).last().click();
  await page
    .getByLabel("Reason for reporting")
    .fill("Review outdated instructions");
  await page.getByText("Send report").click();
  await expect(page.getByText("Report submitted")).toBeVisible();
  await page.goto("/?admin&lang=en#bb/setup");
  await expect(page.getByText("Review outdated instructions")).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
});
test("rejects disguised uploads, persists a PNG and downloads the same bytes", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByText("Attach file", { exact: true }).click();
  const input = page.getByLabel("Choose attachment");
  await input.setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("Unexpected content"),
  });
  await expect(page.getByRole("alert")).toContainText("Could not attach");
  const png = await page.screenshot();
  await input.setInputFiles({
    name: "board.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByLabel("Message")).toHaveValue(/board.png/);
  await page.getByText("Publish", { exact: true }).click();
  const button = page.getByRole("button", { name: "board.png", exact: true });
  await expect(page.getByRole("button", {name:"Enlarge image: board.png",exact:true})).toBeVisible();
  await expect(button).toBeVisible();
  await page.reload();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button.click(),
  ]);
  const { readFile } = await import("node:fs/promises");
  expect((await readFile(await download.path())).equals(png)).toBe(true);
});
test("resumes a reply after navigating within the board", async ({ page }) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByLabel("Message").fill("Still writing");
  await page.getByRole("link", { name: "Saved", exact: true }).click();
  await expect(page.getByText("Saved topics")).toBeVisible();
  await page.goBack();
  await page.getByText("Resume draft").click();
  await expect(page.getByLabel("Message")).toHaveValue("Still writing");
  await page.getByText("Cancel", { exact: true }).click();
  await expect(page.getByText("Resume draft")).toHaveCount(0);
});
test("switches demo roles without switching the tenant adapter", async ({
  page,
}) => {
  await page.goto("/?lang=en#bb/1/12");
  await page.getByLabel("Demo role").selectOption("admin");
  await expect(page.getByText("Pin topic", { exact: true })).toBeVisible();
  await page.getByLabel("Demo role").selectOption("reader");
  await expect(page.getByLabel("Demo role")).toHaveValue("reader");
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByText("Pin topic", { exact: true })).toHaveCount(0);
});
