import {test,expect} from "@playwright/test";
test("explicit SharePoint sync restores saved, followed topics and read markers from the simulated server",async({page})=>{
 await page.goto("/?lang=en#bb/1/12");
 await page.getByRole("button",{name:"Save topic",exact:true}).click();
 await page.getByRole("button",{name:"Follow",exact:true}).click();
 await page.getByRole("link",{name:"Saved",exact:true}).click();
 await page.getByRole("button",{name:"Cross-device sync"}).click();
 await expect(page.getByText("SharePoint copy: None yet")).toBeVisible();
 await page.getByRole("button",{name:"Replace server copy with this device"}).click();
 await expect(page.getByText("Server copy saved.")).toBeVisible();
 await page.evaluate(()=>{
  // Demo-only simulated second device: keep the mock server and board data, remove personal browser caches.
  Object.keys(localStorage).filter(key=>key.startsWith("spfxbb:")||key.startsWith("spfxbb.seen:")).forEach(key=>localStorage.removeItem(key));
 });
 await page.reload();
 await page.getByRole("button",{name:"Cross-device sync"}).click();
 await page.getByRole("button",{name:"Replace this device with server copy"}).click();
 await expect(page.getByRole("link",{name:"Introduce yourself here"})).toBeVisible();
 await expect(page.getByText("Device copy replaced.")).toBeVisible();
 await page.getByRole("link",{name:/^Following/}).click();
 await expect(page.getByRole("link",{name:"Introduce yourself here",exact:true})).toBeVisible();
});
test("directory details are explicit, not loaded by opening the activity card",async({page})=>{
 await page.goto("/?reader&lang=en#bb/1/12");
 await page.getByRole("link",{name:"Sam Lee",exact:true}).click();
 await expect(page.getByRole("button",{name:"Load directory profile"})).toBeVisible();
 await expect(page.getByText("Fictional example department")).toHaveCount(0);
 await page.getByRole("button",{name:"Load directory profile"}).click();
 await expect(page.getByText("Fictional example department")).toBeVisible();
 await expect(page.getByText("Demo contributor")).toBeVisible();
});
test("owner curates related source links; reader can follow them but not edit",async({page})=>{
 await page.goto("/?admin&lang=en#bb/knowledge");
 await page.getByRole("button",{name:"Read solution"}).click();
 await page.getByLabel("Link a recent discussion").selectOption("12");
 await page.getByRole("button",{name:"Add related link"}).click();
 const related=page.getByRole("heading",{name:"Curated related discussions"}).locator("..");
 await expect(related.getByRole("link",{name:"Introduce yourself here"})).toHaveAttribute("href","#bb/1/12");
 await page.goto("/?reader&lang=en#bb/knowledge");
 await page.getByRole("button",{name:"Read solution"}).click();
 await expect(page.getByRole("heading",{name:"Curated related discussions"}).locator("..").getByRole("link",{name:"Introduce yourself here"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Add related link"})).toHaveCount(0);
});
