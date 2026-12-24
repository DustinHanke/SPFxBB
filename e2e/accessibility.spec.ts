import { test, expect } from "@playwright/test";
import axe from "axe-core";
declare global {
  interface Window {
    axe: typeof axe;
  }
}
for (const theme of ["light", "dark"] as const) {
  test("mobile axe scan · " + theme, async ({ page }) => {
    test.setTimeout(90000); // Multiple independent page scans on slower CI workers.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme });
    for (const [route, selector] of [
      ["", "h2"],
      ["/1", 'a[href="#bb/1/12"]'],
      ["/1/12", "article"],
      ["/search", "form"],
      ["/setup", "form"],
      ["/watch", "section"],
      ["/diagnostics", "article"],
      ["/knowledge", "h2"],
      ["/people", "h2"],
      ["/digest", "h2"],
      ["/mine", "h2"],
      ["/reputation", "h2"],
      ["/profile", "h2"],
    ]) {
      await page.goto("about:blank");
      await page.goto("/?admin&lang=de#bb" + route);
      await page.locator(selector).first().waitFor();
      if (!(await page.evaluate(() => !!window.axe)))
        await page.addScriptTag({ content: axe.source });
      const issues = await page.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [v.id, v.nodes[0].html]),
      );
      expect(issues, route).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(390);
    }
  });
}
