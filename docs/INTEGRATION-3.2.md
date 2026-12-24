# SPFxBB 3.2 Core — optional M365 integrations

3.2 is cumulative from 3.1. The default Core board remains shared-audience and does not require the optional list or new permissions.

## Cross-device state (manual snapshot sync)

Owners may provision `BBPersonal` on a synthetic test site with `scripts/Initialize-PersonalState.ps1`. The script adds a separate list with own-item read/write setting **2/2**, versioning, a unique indexed Title and plain BBText, and does not grant access or modify preexisting lists. Run with `-WhatIf` first. Verify inheritance, effective member permissions (no Manage Lists), and the list with two different test members and a reader. Owners/administrators with elevated access can view or override these records. This is not end-to-end privacy.

The optional sync on Saved or Following uses the current authenticated site-user numeric ID and filters by author and unique title. It checks metadata before reading records, validates bounded IDs (up to 40 saved, 40 followed, and 100 read markers), and uses a single-item ETag to replace a server record. Select **Cross-device sync** and explicitly replace the server copy or local copy; there is no silent merge or automatic upload. The cloud record contains only numeric topic/reply IDs, not content, drafts, or author profiles. A member who directly misuses list access may reserve another title and cause a conflict without gaining access to that user's data; owners should inspect and resolve such collisions. Existing incorrect list settings fail closed. The demo simulates the optional cloud record in browser storage, not real multi-device access.

Test from two devices with the same test member; modify on one, save, then load on the other. Try two simultaneous stale copies; the second write should be refused. Test member A cannot query or write member B's record directly (not just through the UI). On a site with no configured list, normal device-local behavior must continue.

## Directory profile details

Click an author's existing card, then **Load directory profile**. The production repository resolves the visible author's site user ID, then requests only Department, Title and PictureURL from the SharePoint PeopleManager API with the signed-in user's existing access. No bulk enumeration, extra Graph permissions, email address display, server cache or profile export. Photos are restricted to HTTPS on the same tenant's SharePoint or My Site host. Missing or denied values remain unavailable. Demo information is fictional.

Microsoft reference: [Work with user profiles in SharePoint](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/work-with-user-profiles-in-sharepoint).

## Microsoft Teams channel tab (pilot)

The Board web part manifest exposes TeamsTab in addition to SharePointWebPart. The app still uses the underlying team site's current SharePoint connection; it does not switch sites or grant access. In the Teams tab's property pane, provide the canonical same-web SharePoint board page URL for links and exports. If unconfigured, external sharing links are disabled and the source exports use internal fragments.

An owner must install the package in the App Catalog, provision the lists on a synthetic team site, and use Sync to Teams where supported. Add the tab to a test channel, verify reader, member and owner access, hash navigation, theme, deep links, attachment handling and canonical links. This package has not been installed or synced to an actual Teams tenant. Personal-app packaging, messaging extensions and automated notifications are not represented as working features.

Microsoft references: [Expose SPFx web parts in Teams](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/build-for-teams-expose-webparts-teams), [build a Teams tab](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/web-parts/get-started/using-web-part-as-ms-teams-tab).

## Curated related discussions

Owners can link up to five recent readable discussions from a knowledge article, remove individual links or clear the set. A latest owner-controlled BBControls record is used; stale/partial control windows and unavailable sources fail closed. The system revalidates the topic IDs before appending. The links do not grant any access or move data. Concurrent owner operations are advisory, not transactional.

## Power BI and Power Automate starter assets (not deployed)

- `integrations/ForumMetrics.pq` is a Power Query starter for three list imports joined by visible topic IDs. Set the SiteUrl parameter to the approved pilot site, verify the connector columns in Power Query and use organizational credentials. Only forum names/categories and counts are returned. This template has not been executed in Power BI. Compare it to the UI's bounded snapshot carefully; the connector may read a larger period. Do not publish a semantic model to an audience broader than the source.
- For a weekly pilot digest, create a scheduled cloud flow using an approved owner connection. Configure SharePoint **Get items** for BBTopics on the approved site, filter Created to the previous week, sort newest first, select a restricted view containing only Title/ID/BBParentId/Created, and consciously set pagination and a bounded limit. Format canonical board links and send only to an explicitly approved group or test channel. Use the existing Adaptive Card export as the payload starting point. Enable only after confirming audience access and reviewing the first run; do not copy private content into Teams or email. Add failure notifications to the named flow owner and test empty and truncated results. No flow is configured or enabled by the app.
- A per-person notification flow additionally needs authorized subscription access and identity/recipient validation; BBPersonal should not be read by a broad service account without approval.

Microsoft references: [SharePoint.Tables](https://learn.microsoft.com/en-us/powerquery-m/sharepoint-tables), [SharePoint Get items guidance](https://learn.microsoft.com/en-us/sharepoint/dev/business-apps/power-automate/guidance/working-with-get-items-and-get-files).

## Remaining enterprise work

Formal approval and publishing of Site Pages, transactional merge/split and recycle/restore, durable moderator audit logs, true private forum partitions in a site, background delivery, live Power BI deployment and a grounded AI service require backend or tenant configuration and security acceptance. None is claimed complete here. Keep the 3.0/3.1 branches as known-good baselines.
