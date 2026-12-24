// Read-only acceptance check. Authentication happens interactively in a fresh browser.
import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
const [, , address, role] = process.argv;
if (!address || !["reader", "member", "owner"].includes(role))
  throw Error(
    "Use npm run tenant -- https://TENANT.sharepoint.com/sites/PILOT/SitePages/Board.aspx reader|member|owner",
  );
const url = new URL(address);
assert(
  url.protocol === "https:" &&
    url.hostname.endsWith(".sharepoint.com") &&
    !url.username &&
    !url.password &&
    /\/SitePages\/[^/]+\.aspx$/i.test(url.pathname),
  "Expected an HTTPS SharePoint Online SitePages URL",
);
url.hash = "bb";
const web = url.origin + url.pathname.replace(/\/SitePages\/[^/]+$/i, "");
const browser = await chromium.launch({
  headless: false,
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  console.log(
    "Sign in to the pilot as a " +
      role +
      " in the browser. The test only reads configuration.",
  );
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const board = page.locator('[data-spfxbb="1.0"]');
  await board.locator("h2").first().waitFor({ timeout: 180000 });
  assert.equal(new URL(page.url()).origin, url.origin);
  assert.equal(await board.locator('select[aria-label*="Demo"]').count(), 0);
  assert.equal(
    await board.locator('a[href="#bb/setup"]').count(),
    role === "owner" ? 1 : 0,
  );
  const definitions = await page.evaluate(
    async ({ base, reader }) => {
      const result = [];
      for (const name of [
        "BBForums",
        "BBTopics",
        "BBPosts",
        "BBControls",
        "BBReactions",
        "BBReports",
        "BBFiles",
      ]) {
        const endpoint = base + "/_api/web/lists/getbytitle('" + name + "')";
        const read = async (part) => {
          const response = await fetch(endpoint + part, {
            headers: { Accept: "application/json;odata=nometadata" },
          });
          if (!response.ok) throw Error(name + " returned " + response.status);
          return response.json();
        };
        if (name === "BBReports" && reader) {
          const response = await fetch(endpoint + "/items?$select=Id&$top=1", {
            headers: { Accept: "application/json;odata=nometadata" },
          });
          if (![401, 403, 404].includes(response.status))
            throw Error("Reader has access to BBReports");
          continue;
        }
        const meta = await read(
          "?$select=EffectiveBasePermissions,ReadSecurity,WriteSecurity,BaseTemplate",
        );
        const fields =
          name === "BBFiles"
            ? []
            : (
                await read(
                  "/fields?$select=InternalName,Indexed&$filter=Hidden eq false",
                )
              ).value;
        result.push({
          name,
          low: Number(meta.EffectiveBasePermissions.Low),
          read: meta.ReadSecurity,
          write: meta.WriteSecurity,
          template: meta.BaseTemplate,
          fields,
        });
      }
      return result;
    },
    { base: web, reader: role === "reader" },
  );
  for (const d of definitions) {
    const { name, low } = d;
    assert(low & 1, name + " missing View Items");
    const writable =
      role === "owner" ||
      (role === "member" && !["BBForums", "BBControls"].includes(name));
    assert.equal(Boolean(low & 2), writable, name + " Add Items");
    const own = ["BBTopics", "BBPosts", "BBReactions"].includes(name);
    assert.equal(
      Boolean(low & 4),
      role === "owner" || (role === "member" && own),
      name + " Edit Items",
    );
    if (role !== "owner")
      assert.equal(
        low & (8 | 2048),
        0,
        name + " unexpected Delete Items or Manage Lists",
      );
    if (own || name === "BBReports")
      assert.equal(d.write, 2, name + " own-item restriction");
    if (name === "BBReports") assert.equal(d.read, 2, "Report confidentiality");
    if (name === "BBFiles") assert.equal(d.template, 101);
    else {
      assert(
        d.fields.some((x) => x.InternalName === "BBText"),
        name + " missing body",
      );
      if (name !== "BBForums")
        assert(
          d.fields.some((x) => x.InternalName === "BBParentId" && x.Indexed),
          name + " missing parent index",
        );
    }
    console.log(name + " passed");
  }
  console.log(
    "Read-only checks passed. Run the write and isolation checklist separately.",
  );
} finally {
  await browser.close();
}
