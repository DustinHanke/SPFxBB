import { test, expect } from "@playwright/test";
test("three independently linked highlights, usable by a demo reader",async ({page})=>{
  await page.goto("/?lang=en&reader=1&highlights=1");
  const latest = page.getByRole("region",{name:"Latest discussions"});
  await expect(latest.getByRole("link",{name:"Open forum"})).toBeVisible();
  await expect(page.getByRole("region",{name:"Most discussed recently"})).toBeVisible();
  await expect(page.getByRole("region",{name:"Questions without an accepted answer"})).toBeVisible();
  const link=latest.getByRole("link").first();
  const hash=await link.getAttribute("href");
  expect(hash).toMatch(/^#bb\/\d+\/\d+$/);
  await link.click();
  await expect(page).toHaveURL(new RegExp(hash!+"$"));
  await expect(latest.getByRole("link",{name:"Open forum"})).toBeVisible();
});

test("highlights fit a mobile viewport and pass an automated accessibility scan", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({colorScheme:"dark"});
  await page.goto("/?lang=de&reader=1&highlights=1");
  const region = page.getByRole("region",{name:"Aktuelle Diskussionen"});
  await expect(region.getByRole("link",{name:"Forum öffnen"})).toBeVisible();
  const axe = (await import("axe-core")).default;
  await page.addScriptTag({content:axe.source});
  const violations = await page.evaluate(async () => (await window.axe.run(document,{
    runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}
  })).violations.map(v=>[v.id,v.nodes[0].html]));
  expect(violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
