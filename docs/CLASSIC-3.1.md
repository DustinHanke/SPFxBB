# SPFxBB 3.1 Core — classic moderation and collaboration

Cumulative from 3.0. No new SharePoint lists, columns, or external services.

- Owners can move a topic to another accessible forum in the same shared-audience site. One topic-row ETag-protected update preserves topic and reply IDs. Old forum/topic routes redirect to the readable current parent. The feature is not cross-site or cross-audience data movement. SharePoint enforces underlying list permissions; the UI is not a security boundary.
- Board announcements use existing owner-controlled BBControls. The board hydrates up to 20 currently readable topics using the most recent control records. Unmark removes the announcement; incomplete control windows may omit older items.
- Custom polls allow two to six choices and multiple selections per public vote, with change/withdrawal. Existing yes/no/abstain polls keep their format. Options are stored in the topic's first line and hashed into the vote target; editing options starts a different ballot. Votes from the old version are not mixed. Incomplete reaction windows hide votes and totals. No secret voting.
- Multiple quote buttons append to the current reply draft. A user can explicitly save a local signature and insert it, or insert a recent contributor's name as a text mention. Mentions do not notify people; no Graph directory access is required.
- Opt-in device drafts survive refresh/navigation, scoped to current site, numeric SharePoint user, forum and topic. Seven-day expiry is checked on access; it does not physically erase browser data until the draft is opened. Cancel/publish removes the local record on supported browsers. Same unchanged request ID is preserved for idempotent retry. Browser storage is not encrypted or private from other code in the browser origin: avoid sensitive drafts on shared devices.
- Knowledge article helpfulness feedback is tied to the exact source revision and accepted answer. Public one-vote-per-person semantics, edit/withdraw and incomplete reaction window protection. A change to the revision resets the displayed tally.
- List pagination treats even a short server-paged response as incomplete; stale or malformed cursors are not followed blindly.

## Native permissions / isolation validation

Private forums **within one SharePoint site are not implemented**. Use two separate SharePoint sites with independently provisioned lists, file libraries and permissions. Do not copy restricted topics into a shared site or present client-side filtering as access control.

The existing read-only tenant checker (`npm run tenant -- <pilot-page> owner|member|reader`) validates the current site's schema and list permission metadata. The new `npm run isolation -- <allowed-pilot-page> <restricted-pilot-page>` opens a fresh browser for an authorized test member/owner. It confirms authenticated numeric identity on the allowed site, reads only item IDs, and expects denial (403/404) on all seven restricted-site lists, including files and reports. A 200 response even with an empty collection is not a pass. A signed-out 401 is not proof of isolation. Repeat with the opposite separately authorized test account so each site is proven to exist/readable for its proper audience. Check known synthetic direct file links and write permissions separately. Run only on a designated synthetic site. No live tenant test or permission change has been performed.

## Remaining backend/tenant work

Topic merge/split and recycle/restore need cross-list transaction/recovery, durable audit and permission design; do not expose them as destructive client-only operations. Full M365 profiles, automatic mentions/notifications/digests, cloud-synced personal state, publishing knowledge pages, native Teams app, Power BI aggregation and private forums within one site require tenant-backed setup and acceptance. AI requires a secure server-side gateway with permission enforcement and explicit consent to send content. The existing Core exports and advisory controls do not substitute for those capabilities.
