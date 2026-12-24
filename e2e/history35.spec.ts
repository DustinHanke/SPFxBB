import {test,expect} from "@playwright/test";
test("extended reputation scan derives points from exhaustive readable rows and can return to recent view",async({page})=>{
 await page.goto("/?admin&lang=en#bb/1/12");
 await page.getByRole("button",{name:"Accept answer",exact:true}).click();
 await expect(page.getByText("Accepted answer",{exact:true})).toBeVisible();
 await page.goto("/?lang=en#bb/reputation");
 await expect(page.getByRole("group").filter({hasText:"Mia Klein"})).toContainText("3 reputation points");
 await page.getByRole("button",{name:"Scan extended history"}).click();
 await expect(page.getByText(/All readable source pages exhausted/)).toBeVisible();
 await expect(page.getByRole("group").filter({hasText:"Mia Klein"})).toContainText("3 reputation points");
 await page.getByRole("button",{name:"Return to recent window"}).click();
 await expect(page.getByText(/Recent observed window/)).toBeVisible();
});
test("extended analytics is explicit, produces an aggregate CSV and returns to recent metrics",async({page})=>{
 await page.goto("/?admin&lang=en#bb/setup");
 await page.getByRole("button",{name:"Scan extended analytics"}).click();
 await expect(page.getByText(/All readable source pages exhausted/)).toBeVisible();
 const csv=page.waitForEvent("download");
 await page.getByRole("button",{name:"Export forum metrics (CSV)"}).click();
 expect((await csv).suggestedFilename()).toBe("SPFxBB-forum-metrics-extended.csv");
 await page.getByRole("button",{name:"Return to recent analytics"}).click();
 await expect(page.getByText(/Observed activity in up to 200/)).toBeVisible();
});
