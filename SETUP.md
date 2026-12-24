# Pilot setup

Use a new owner-only SharePoint Online test web. This build is for evaluation with non-sensitive data. Use one board per page. All instances in one web share the same lists. Do not point the setup script at existing business lists.

1. With PowerShell 7 and PnP.PowerShell, use your approved interactive Entra application and a test site owner account. Run `./scripts/Initialize-Board.ps1 -SiteUrl https://TENANT.sharepoint.com/sites/bb-test -ClientId YOUR-APP-GUID`. The script adds missing fields and reapplies list settings. It does not create access groups, grant access or seed data. Check each resulting setting. For manual setup use the schema below.
2. On each list, stop inheriting permissions. Retain owners. Remove inherited broad grants, including site Members with Edit. Grant board readers Read on all three lists. Give board members Read on BBForums. On BBTopics and BBPosts grant a custom permission level copied from Read with Add Items and Edit Items. Exclude Delete Items, Manage Lists and Override List Behaviors. In Advanced Settings allow reading all items and editing only items created by the user. Verify effective permissions, including nested groups. Site owners and administrators are privileged.
3. As owner add a BBForums row with Title “Welcome”, BBCategory “Community” and BBText “Introduce yourself”. Add more forums the same way. Keep list titles unchanged.
4. Build with Node 24, `npm ci`, then `npm run build`. Upload `sharepoint/solution/spfx-bb.sppkg` to a test App Catalog. Limit deployment to the pilot site, install the app there if needed, edit a modern page, add **SPFxBB** and publish to the test audience. No Graph or app-only permissions are requested by the web part.
5. Before sharing, run the acceptance checks. To roll back, remove the web part and uninstall the test app. Lists persist independently. Follow site retention policy before removing any data.

## Schema

All three are generic lists with versioning enabled, attachments off, required Title and required BBText (multiple lines, plain text, no append). Use internal names exactly as shown.

| List | Extra required field | Purpose |
| --- | --- | --- |
| BBForums | BBCategory, single line | Group by text in ascending list ID order, maximum 100 forums |
| BBTopics | BBParentId, indexed number | Forum item ID. Title and opening message are created together |
| BBPosts | BBParentId, indexed number | Topic item ID. Title is Reply |

IDs are local to the list. Created, Modified and Author are native fields. Do not delete parent rows with children. No automatic migrations or cascade deletes.

## Tenant acceptance checklist (pending)

- Use separate real reader and member accounts. Check list access directly and via the web part. Confirm a reader cannot create and a second member cannot edit the first member's item. Verify owners can maintain the catalog.
- Confirm create, reply, edit and reload. Open two tabs and check a stale edit returns 412. Check that the OData responses include author, ETag and effective permission fields.
- Check keyboard focus, high contrast, SharePoint host themes and deep links on desktop and phone. Confirm no clipped text in the actual page column.
- Seed over 5,000 rows, including a high-volume parent. Verify filter selectivity, cursor ordering, latency and throttling. Page size alone does not bypass list thresholds.
- Confirm setup reruns preserve rows. Record tenant build, browser, test identities by role and outcomes without storing credentials.

## Security boundary

Every REST call runs as the current SharePoint user. List permissions and item-level edit rules are authoritative. UI controls are convenience only. This is a shared trust area. A contributor can change fields on their own rows outside the UI, including parent IDs, or create invalid references. Do not use this model for confidential subforums, locked threads or moderation. Isolate different audiences in separate permissioned sites. For enforceable business rules, remove direct write grants and route all mutations through a trusted API that verifies identity, audience, parent and lock state. Never trust a client-supplied author ID.

## Upgrading from 0.1

The package retains the existing solution and web part IDs. Update the package in the test catalog and upgrade the installed app if needed. No list changes are required. Verify existing text containing Markdown punctuation after the update. Confirm counts on a small forum and the partial-data warning with over 200 topics or replies. Check that the summary queries and author cards respect the signed-in user's list access. Device-local read markers store IDs only under the spfxbb.seen prefix with the web URL and SharePoint user ID. Clear site storage to remove them.
