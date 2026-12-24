# SPFxBB 3.9.0 pilot setup

Start in a dedicated, owner-only SharePoint Online test web. The tenant administrator must approve the catalog and scope. No tenant deployment has yet been validated. Use non-sensitive data. All board instances in a web share the same lists. Keep the web private until permissions have been verified.

## Before starting

Use the exact matching package and source commit. A successful GitHub build and standalone demo are not tenant acceptance. Obtain the approved sandbox owner, two independent members, a reader, and an unrelated identity. Start with Core only; optional personal-state and public-profile lists are separate and must be provisioned only after Core passes. See [pilot quick-start](docs/PILOT-QUICKSTART.md).

## 1. Provision storage

Review [the upgrade instructions](docs/UPGRADE.md) if using an existing site. Run the command with `-WhatIf` to preview changes. Keep the schema matrix in the repository at its original path.

Use PowerShell 7 with PnP.PowerShell and your approved interactive Entra application as a test site owner. Run from the repository root.

```powershell
./scripts/Initialize-Board.ps1 -Ensure -SiteUrl https://TENANT.sharepoint.com/sites/bb-test -ClientId YOUR-APP-GUID -WhatIf
# Review the preview before applying
./scripts/Initialize-Board.ps1 -Ensure -SiteUrl https://TENANT.sharepoint.com/sites/bb-test -ClientId YOUR-APP-GUID
```

The script creates missing lists, fields and a library, enables list versioning, disables native list attachments for newly created lists. It reports configuration differences on existing stores. It leaves access grants to the owner. Never run against similarly named business lists. Check existing fields before upgrading. Existing topic and post IDs must be preserved.

All six generic lists use required Title and BBText (multiple lines, plain text, no append). Except for BBForums each list also needs a required indexed Number field BBParentId. Use the exact internal names.

| Store | Data |
| --- | --- |
| BBForums | Required single-line BBCategory. Title is the forum name. BBText describes it |
| BBTopics | Parent is a forum ID. Title and opening message share a row |
| BBPosts | Parent is a topic ID. Title is Reply |
| BBReactions | Parent is a topic ID. Title identifies the topic or reply target. BBText stores the reaction or a dash for removal |
| BBControls | Parent is a topic ID. Title identifies an owner control (pin, answer, review, archive, discussion, publication, etc.). BBText stores the versioned control value. See version notes; do not directly edit controls. |
| BBReports | Parent is a topic ID. Title holds status, reply ID, and optional disposition, zero for the opening post. BBText holds the reason |
| BBFiles | Document library with the same audience as the conversations. Generated file names avoid overwriting existing files |

SharePoint supplies author, dates and IDs. Numeric references are not cascaded. Avoid deleting parents. Apply your retention policy to list versions, reports, quoted text and uploaded files, including unlinked files.

## 2. Restrict access before inviting anyone

Stop inheritance on each store, retain owners, remove broad grants such as the site's default Edit group, and verify nested groups. Use separate board reader and member groups. The site owner performs administration. For custom levels start from Read, add only the listed capabilities and include required SharePoint dependencies. Do not grant members Manage Lists, Override List Behaviors or Delete Items.

| Store | Reader | Member | Advanced settings |
| --- | --- | --- | --- |
| BBForums and BBControls | Read | Read | Owners maintain catalog, pins and solutions |
| BBTopics, BBPosts, BBReactions | Read | Read, Add and Edit | Read all, create and edit only own items |
| BBReports | No access | Read and Add only | Read only own items, create and edit own at list level. The member permission level excludes Edit |
| BBFiles | Read | Read and Add only | No overwrite or delete permission for members |

Owners need full control including access to all reports. Validate actual permissions with separate non-owner accounts. The default groups of a new team site may be too broad. Do not grant anyone elevated rights merely to enable a button.

## 3. Deploy or upgrade

1. Build with Node 24, `npm ci` and `npm run build`. Alternatively use the matching 3.9.0 package.
2. Upload the matching .sppkg to the authorized test App Catalog. Limit installation to the pilot site, install or upgrade the app there, then add SPFxBB to one modern page. The package retains its original solution and web part IDs. Upgrading from 0.1 or 0.2 requires the new lists and library before activation.
3. As owner open Manage and add a forum. Alternatively create a BBForums row with Title “Welcome”, BBCategory “Community” and BBText “Introduce yourself”. Publish the pilot page to its test audience.
4. For rollback remove the web part and restore the prior package or uninstall the pilot app. Lists and files persist. Keep a backup of data and prior packages. No destructive data migration is included.

## 4. Read-only tenant check

Install Chromium with `npx playwright install chromium`. On an interactive machine run each command separately, signing in with the matching account in its fresh browser window. The helper is for standard sharepoint.com SitePages URLs. It does not store a login state or issue test writes.

```sh
npm run tenant -- https://TENANT.sharepoint.com/sites/bb-test/SitePages/Board.aspx owner
npm run tenant -- https://TENANT.sharepoint.com/sites/bb-test/SitePages/Board.aspx member
npm run tenant -- https://TENANT.sharepoint.com/sites/bb-test/SitePages/Board.aspx reader
```

Inspect the results for missing fields, indexes and unexpected effective permissions. These checks complement the following acceptance cases.

## 5. Acceptance checklist

- Confirm reader access and denial of direct writes to the discussion lists. Verify that readers cannot view reports, even with a direct URL.
- Use two members to create a topic and reply. Confirm direct edits to the other member's post fail. Confirm neither can change pins, solutions or forum definitions. Open two tabs and verify a stale edit fails without overwriting the first.
- Submit a report. Confirm the second member cannot read it. Review as owner and verify version history.
- Upload a test PDF, check the resulting link as a reader, and verify an unrelated account cannot view either the file or the discussion. Confirm library policies block prohibited content independently of the web part.
- Verify language, keyboard navigation, screen reader behavior, dark and light host themes and navigation on a physical phone.
- Seed over 5,000 rows including a high-volume parent. Check indexed filters, cursor ordering, throttling and the partial summary indicator. Repeat provisioning on the test site and check that original rows remain intact.
- Record tenant build, browser, roles and outcomes without secrets. Do not move to production until the tenant owner has assessed these results.
