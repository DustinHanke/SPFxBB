# SPFxBB

Classic discussion forums for SharePoint Online. **4.1.0 · Core release candidate (tenant validation pending)**

Use a modern SharePoint page to host persistent discussions. Each forum groups related topics, replies and accepted answers. The web part uses the current user's SharePoint connection. No separate registration, hosted API, Graph permissions or external database is required for this edition.

![SPFxBB 4.0 standalone demo showing activity and last posts by forum](docs/board-4.0.png)

[View the 4.0 reputation toplist screenshot](docs/reputation-4.0.png). Both screenshots use fictional demo data.

**Upgrading from 1.0?** Read the [upgrade and rollback guide](docs/UPGRADE.md). Owners can inspect the schema at `#bb/diagnostics` even if a list is missing. Open **History** on any post to compare revisions. The demo simulates these features and uses direct search.

## 2.0 Core walkthrough

Open **Knowledge → Read solution** in the English demo to see a generated article with a linked source. Use **Export article** to save a text copy. In a new topic, choose **Question**, include a hashtag and check related discussions before posting. Choose **Poll** for a public yes/no/abstain vote. The board keeps its shared audience and uses the existing 1.1 schema. See the [version notes and pilot checklist](docs/CORE-2.md) for limits and behavior.

## 2.1 Intranet highlights

Add the separate **SPFxBB Highlights** web part to a modern page in the same web. Configure the board page URL, view (latest discussions, most discussed recently, or questions without an accepted answer) and count. This read-only component uses existing lists and links to the board. Try the views with `?lang=en&highlights=1` in the local demo. See [limitations and setup](docs/CORE-2.md#21--intranet-highlights).

## 3.0 Core

Nested category folders, owner forum editing with optimistic concurrency, aggregate analytics/CSV, version-bound owner knowledge review, source-linked thread briefs and FAQ export, contributor recognition, personal activity and Adaptive Card export. Highlights now includes knowledge candidates and a per-forum filter. [See the Core 3.0 guide and tenant acceptance checks](docs/CORE-3.md). No Enterprise/AI backend is implied.

## 3.1 Classic moderation

Owner topic moves and announcements, multi-choice polls, multi-quotes, opt-in browser drafts, signatures, text mentions, revision-specific knowledge feedback and a read-only separate-site permission isolation checker. [Details and remaining boundaries](docs/CLASSIC-3.1.md).

## 3.2 Optional M365 integration

Manual SharePoint-backed personal-state sync, on-demand directory profile lookup, Teams channel-tab manifest support, curated related discussions, and Power BI/Power Automate starter guidance. [Provisioning, security boundaries and pilot checks](docs/INTEGRATION-3.2.md). Local demo is simulated; actual tenant acceptance remains open.

## 3.3 Contributor recognition

The People page links to a transparent reputation toplist, with +1 for received current-revision helpful votes and insightful/thanks reactions, +3 for eligible accepted answers. No points balance is stored; self-votes, removed votes, stale revisions and inaccessible sources do not count. [Scoring rules and limits](docs/REPUTATION-3.3.md).

## 3.4 Moderation and profiles

Reversible organizational archives, title renaming with version checks, owner moderation workspace and recent activity export, contributor profile pages with optional self-authored public bios/interests and configurable recognition ranks. [Details, provisioning and limits](docs/MODERATION-PROFILES-3.4.md).

## 3.5 Extended reputation and analytics

Optional on-demand paged history scans extend recognition and admin metrics beyond the default recent window, with explicit caps, cancellation and completeness indicators. No background crawl or persistent score store. [History scan details](docs/HISTORY-3.5.md).

## 3.6 Community inbox

Recent replies, manual ID-mention scan, read status and contributor forum/recognition filters. [Details](docs/COMMUNITY-3.6.md).

## 3.7 Moderation triage

Report disposition, reopen, bulk review, advisory discussion status and canonical duplicate links. [Details](docs/MODERATION-3.7.md).

## 3.8 Knowledge lifecycle

Source-bound draft, review, publication and withdrawal with owner and due date, and an independently checked collection. [Details](docs/PUBLICATION-3.8.md).

## 3.9 Adoption

Time-window recognition, privacy-conscious structural diagnostics export and updated [pilot quick-start](docs/PILOT-QUICKSTART.md). [Details](docs/ADOPTION-3.9.md).

## 4.0 Core release candidate

[Release notes](RELEASE_NOTES.md) · [Pilot quick-start](docs/PILOT-QUICKSTART.md) · [Release gates](docs/RELEASE-GATE-4.0.md). The package is a candidate until live tenant acceptance.

## 4.1 Inline images

Current-site BBFiles PNG/JPEG attachments display inline; click to enlarge. Paste a screenshot directly into the editor; remote images remain blocked. See [image attachment behavior](docs/IMAGES-4.1.md).

## Try a conversation

Use Node 24 and npm. The repository includes its dependency lockfile and npm peer settings.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Start a discussion in **Welcome & introductions**, quote a response, then choose **MOCK · Admin** to pin the discussion or accept an answer. Choose **MOCK · Reader** to see a read-only board. Add ?lang=de or ?lang=en to change the interface language. The fictional seed content is in English.

Run `npm run demo` to build a standalone HTML file in release/SPFxBB-Demo.html. The role picker is only included in the demo. Demo discussions and reports live in localStorage. Demo files live in IndexedDB. Use fictional data and a browser that allows storage. Clear the demo's site data to reset it.

## What ships

| Area | Behavior |
| --- | --- |
| Discussions | Category and forum navigation, linked topics, replies, edit your own text with conflict detection, quotes, author cards and permalinks |
| Editor | Markdown toolbar, preview, link and code formatting, PDF/JPEG/PNG attachments up to 5 MiB. New-topic and reply drafts survive internal navigation until the page closes |
| Discovery | Filter forums, search titles, messages and authors by forum and UTC date, page through older results |
| Community | One active reaction per identity and post in the UI, pinned topics, accepted answers and a review queue for reported content |
| Personal | Device-local saved topics, followed topics and read markers. Opening Following checks the recent reply window for new activity |
| Administration | Owners add forums, pin discussions, select solutions and mark reports reviewed. SharePoint controls the underlying lists |
| Interface | German and English controls, responsive layout, system and SharePoint light/dark theme handling |

## Verify and package

```sh
npm run check
npm test
npx playwright install chromium
npm run e2e
npm run build
```

Set CHROMIUM_PATH to use a local Chromium executable. Heft produces sharepoint/solution/spfx-bb.sppkg. See [installation, upgrade and acceptance checks](SETUP.md) before deploying. The package does not create its own lists. The PowerShell script provisions the schema. Assign and verify permissions separately.

## Architecture and boundaries

The interface uses Fluent UI React v9 and Fluent System Icons. FluentProvider follows the SharePoint theme via ThemeProvider.tryGetThemeV2(). In the standalone demo the system preference selects the light or dark theme. The forum layout adapts to the width of the hosting section. The file picker uses a hidden native input behind a Fluent button. No list schema changes are required for an upgrade from 1.1.1.

SPFx 1.24.2 mounts React 18.3.1. The web part injects SharePointRepository with SPHttpClient and the current web URL. The standalone demo injects MockRepository. There is no fallback to mock data in the web part.

The first message and title share a single topic row. Replies use indexed parent IDs. Each discussion page contains ten results ordered by ID. Updates use ETags. Reads retry 429 and 503 responses twice at most, within a ten-second per-attempt delay. Writes are never automatically retried. After an ambiguous network error check the discussion before resubmitting.

Markdown is rendered with a restricted set of elements. The renderer never injects supplied HTML. Remote image rendering is disabled; only verified current-board generated PNG/JPEG attachments are previewed. A quote copies up to 1,200 characters into an editable draft. Uploaded files retain the library's permissions and remain after canceling an edit. File checks are convenience checks. Configure tenant policies independently.

### Limits

- One shared audience per web and one web part per page. The board owns the #bb hash. Use separate sites for different audiences.
- The catalog supports 100 forums. Summary queries fetch up to 200 topics and 200 replies plus overflow sentinels. Partial totals are minimums. Author cards and notifications can miss older discussions.
- Indexed search reads up to 40 hits per page. Direct list search reads at most 40 topics and 40 replies per page plus sentinels and missing parent topics. Filters apply to the current page. Continue to search older pages even if the current page has no matches.
- Up to 40 saved and 40 followed topics per device and user. Visiting a later reply advances the read marker past earlier replies. In-app indicators refresh on navigation. No background notifications, Teams or email delivery.
- A forum displays pins from the first 40 active topics across the latest 500 control rows. Reaction and control displays are bounded to 500 records per thread. Concurrent initial reactions may create duplicate rows, so the latest row per author and target wins.
- Review status is an administrative record. It does not hide a post. Members with direct list access can modify fields on their own rows. Enforced thread locking, restricted subforums, delegated moderators and tamper-resistant parent relationships need additional access controls and remain outside Core.

## Validation

Local coverage includes repository contracts, simulated paging over 10,000 topics, browser workflows, upload byte comparison and automated accessibility scans. Live SharePoint provisioning, authorization, file uploads, thresholds, accessibility with assistive technology and tenant rollout are pending. Run the tenant checks before using real content.

Next priority is independent live tenant acceptance, not another feature count. A trusted write service for advanced moderation is not shipped. No public distribution license has been selected.
