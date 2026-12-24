// Read-only acceptance check. Authentication happens interactively in a fresh browser.
import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { assess } from "../src/webparts/board/schema.ts";
const matrix = JSON.parse(
  readFileSync(
    new URL("../src/webparts/board/schema-matrix.json", import.meta.url),
    "utf8",
  ),
);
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
  const board = page.locator('[data-spfxbb="1.4"]');
  await board.locator("h2").first().waitFor({ timeout: 180000 });
  assert.equal(new URL(page.url()).origin, url.origin);
  assert.equal(await board.locator('select[aria-label*="Demo"]').count(), 0);
  assert.equal(
    await board.locator('a[href="#bb/setup"]').count(),
    role === "owner" ? 1 : 0,
  );
  if (role === "owner")
    await board
      .locator('a[href="#bb/diagnostics"]')
      .waitFor({ timeout: 15000 });
  const { definitions, marker } = await page.evaluate(
    async ({ base, reader, names }) => {
      const result = [];
      const properties = await fetch(base + "/_api/web/AllProperties", {
        headers: { Accept: "application/json;odata=nometadata" },
      });
      const marker = properties.ok
        ? (await properties.json()).BBSchemaVersion || ""
        : undefined;
      for (const name of names) {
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
          result.push({ name, error: String(response.status) });
          continue;
        }
        const meta = await read(
          "?$select=EffectiveBasePermissions,ReadSecurity,WriteSecurity,EnableVersioning,BaseTemplate",
        );
        const fields =
          name === "BBFiles"
            ? []
            : (
                await read(
                  "/fields?$select=InternalName,TypeAsString,Required,Indexed,EnforceUniqueValues&$filter=Hidden eq false&$top=200",
                )
              ).value;
        result.push({
          name,
          meta,
          low: Number(meta.EffectiveBasePermissions.Low),
          read: meta.ReadSecurity,
          write: meta.WriteSecurity,
          template: meta.BaseTemplate,
          fields,
        });
      }
      return { definitions: result, marker };
    },
    {
      base: web,
      names: matrix.lists.map((l) => l.name),
      reader: role === "reader",
    },
  );
  const report = assess(matrix, definitions, marker, role);
  console.log("Schema", report.version, "protected", report.enabled);
  for (const issue of report.issues)
    console.log(issue.severity, issue.list, issue.field || "", issue.code);
  assert(report.ok, "Unexpected permissions or schema. Review issues above.");
  if (process.argv.includes("--fresh"))
    assert.equal(
      report.enabled.length,
      2,
      "Missing unique BBRequestId on BBTopics or BBPosts",
    );
  for (const d of definitions) {
    if (d.error) continue;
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
