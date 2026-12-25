# Upgrading SPFxBB Core to 4.1

## 3.x/4.0 → 4.1 pilot path

The solution and web part IDs are unchanged. Core needs the same seven stores and existing schema (1.1 recommended; package version is distinct). Optional BBPersonal and BBProfiles are independent; no new dependencies are required for inbox, report triage, publication controls, or period rankings. Back up the current package, list data, permissions, versions and files before changes. In a separate synthetic test web, record a known topic, reply, file and expected role denials; run the provisioner with WhatIf, verify no unintended changes, and use the authorized test app catalog to upgrade. Check the same topic and attachment URLs, existing control/reaction records, role boundaries and creation/retry. For rollback, remove the web part and restore the prior approved package using the tenant procedure; don't delete lists or controls. Older versions ignore new control types; they may not interpret all report dispositions. Rehearse rollback and restore data if required; no destructive migration is included. Do not equate app reinstall with data restore. Actual tenant upgrade and rollback remain unverified.

## Historical 1.0 → 1.1 path

Use a private pilot site and a separate test account for each role. Back up the current solution, list data, permissions and files. Retain the original web, list IDs, item IDs and library paths. The package keeps the solution and component IDs.

## Existing sites

1. Install the matching 1.1 package through the test App Catalog and update the app on the site as described in [SETUP](../SETUP.md). A healthy 1.0 installation needs no data migration.
2. As an owner with Manage Permissions on the web, append `#bb/diagnostics` to the page URL. This route skips board startup. Check every list, type, required field, parent index, item access level and versioning flag. The permission mask describes the signed-in user only. A 403 means the probe was denied. A 404 can mean a missing or hidden list.
3. Preview any missing structures from the repository root using PowerShell 7 with PnP.PowerShell.

```powershell
$pilot = @{
    SiteUrl = 'https://TENANT.sharepoint.com/sites/bb-test'
    ClientId = 'YOUR-APP-GUID'
}
./scripts/Initialize-Board.ps1 @pilot -Ensure -WhatIf
# Review the plan before applying
./scripts/Initialize-Board.ps1 @pilot -Ensure
./scripts/Initialize-Board.ps1 @pilot -Ensure -WhatIf
```

The default is additive. On existing lists missing baseline fields are added as optional. Check values and constraints manually before opening access. Differences in existing types, missing indexes, required flags and settings are reported for owner review. Existing lists receive no request column, no uniqueness changes and no backfill. The script makes no role grants. Newly created stores inherit access, so complete the permission checklist before sharing. After an interrupted first run, treat a partially created list as existing and review the reported differences. A clean second preview should propose no structural changes.

## Fresh sites and mixed installations

Start with provisioning on an owner-only web. New BBTopics and BBPosts lists each receive an optional Text field BBRequestId with an index and unique enforcement. Protection is determined separately per list. The optional web property BBSchemaVersion records 1.1 when the install is complete and the property can be set. Keep tenant policy unchanged if the write is blocked. A missing marker only infers 1.0 when the baseline is readable, complete and neither list has a request field. Unknown and partially configured schemas need review.

The editor warns on legacy lists and omits the field. An invalid field or unavailable metadata blocks creation until access or configuration is fixed. Keep an unchanged draft open after an ambiguous failure. A manual retry reuses its UUID during the current board session. After an ambiguous response or conflict the client looks up the UUID in the target list and verifies the current author ID, parent, title and text against the submitted operation. Changed content fails verification. A fresh draft, page reload or changed input can start a different submission. Inspect the thread before resending. The client never automatically retries writes. Unique fields do not protect against privileged changes or direct writes without IDs.

## Pilot acceptance

Run the three interactive checks in [SETUP](../SETUP.md). Append `--fresh` after the role to require both unique indexes. The CLI uses Node 24 and the same schema rules as the owner view. The following acceptance cases require real SharePoint.

- Read a topic and reply. Confirm a usable ETag on the original read, edit twice, compare three versions with editor and time, and reject a stale edit from another tab. The viewer shows up to 50 returned versions. Large comparisons display both full texts.
- Test a fresh submission with simultaneous duplicate IDs and a lost response. Verify one row, the same recovered item ID and refusal on different content. On a legacy list verify the warning and a payload without BBRequestId.
- Validate indexed results and list IDs with a member and a reader. Search re-reads current list items before showing hits. Author, forum and UTC date filters apply per page. Allow for index lag. Use direct search to inspect recent rows. Query errors 400 and 403 switch visibly to limited list search. Throttling never starts a scan.
- Exercise the volume and isolation cases in SETUP. A partial activity snapshot shows observed counts per forum. Unknown means the recent window cannot establish a count. Core has no enforced thread locks, private forums or trusted moderation service.

## Rollback

Remove the pilot web part and restore the previous application using the App Catalog procedure approved for your tenant. Keep all lists, columns, request IDs, indexes and files. Verify a legacy submission before reopening. The previous client omits the optional request field and offers no duplicate protection. Review outstanding drafts first.

## 1.1.1 review notes

A legacy installation without BBRequestId stays unmarked on rerun. The package version can be 1.1.1 while a verified legacy storage schema is still 1.0. No request IDs are backfilled.

For each new discussion list the script reads back the type and index before enabling uniqueness, then verifies both flags. If either check fails, stop and inspect the new list before sharing. A second run treats it as an existing list. The script will report missing constraints and leave them for manual review.

BBFiles uses library permissions. Provisioning checks its template and warns if file versioning is disabled. It leaves library versioning and grants untouched. Use the role checks in SETUP to verify actual access, including denial of overwrite and delete for members.

Search requests one extra row for paging when totals are unavailable. The UI shows up to 40 hits and a general notice when individual rows are unavailable. A wholly malformed nonempty result is an error. Verify ListId and ListItemID mapping on the pilot site.
