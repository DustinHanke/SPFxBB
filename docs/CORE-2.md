# SPFxBB 2.0 Core

## 1.3 · Community

Discussion titles remain ordinary text. The optional prefixes [Q], [Guide] and [Poll] followed by a space encode the topic type and count toward the 180-character limit. Older titles using these prefixes are interpreted accordingly. Tags are words beginning with # after whitespace or at the start of the title. No columns are installed.

People lists recent contributors and links to their three most recent observed contributions. The source window contains up to 200 topics and 200 replies. Replies without a topic in the window are excluded. This view cannot establish who is currently online or who belongs to the site.

Polls store yes, no or abstain in BBReactions with a poll target and the topic ID. Selecting the current option again withdraws it. The highest row ID per voter wins. Polls are public and advisory. The same 500-row window serves reactions and votes. If incomplete, voting and tallies are hidden. Owners can change items directly. Avoid sensitive votes.

## 1.4 · Sharing

Digest covers the previous 24 hours, seven days or 30 days, measured from the browser clock. It counts observed replies during the interval and allows filtering by forum. Its UTF-8 export is generated on demand. No recurring delivery is configured.

The Share action offers a copyable link. On an HTTPS SharePoint page the Teams action opens an external sharing URL and email opens a draft. The link excludes query parameters. The demo exposes only local sharing. Sharing a URL grants no new access. Recipients still need access to the page and lists. Review all recipients before sharing.

## 2.0 · Knowledge

The library combines guides and topics with accepted replies. The list is limited to the activity window and the latest 500 control records by ID. The open question filter is disabled if the control snapshot is incomplete. Suggestions compare words in recent topic titles locally. No external model receives content.

Opening an article reads the current topic and its controls again. A solution must match the selected answer ID and belong to that topic. Missing or inaccessible content produces an error. Reopen to see subsequent edits. Export copies the current text including Markdown, authors, modification dates and a link to the discussion. A downloaded copy is outside SharePoint permissions and retention. The library produces a live view, with no automatic publication to Site Pages.

## Pilot checks

Upgrade the App Catalog package following SETUP.md. Existing 1.2 stores need no migration. Test as reader, member and owner. Verify that members can change their own vote, readers cannot submit votes, removed solutions disappear on refresh, and exported sources link to the correct page. Confirm the selected tenant allows Teams sharing and mail links. Review permissions and data handling before enabling use with internal content.

This branch implements the shared-audience Core edition. Separate audiences still require separate secured sites. Trusted moderation, cross-list lock serialization, private forums within a site, background delivery, AI summaries and Copilot integration remain outside this build. No live tenant acceptance is implied.

## 2.1 · Intranet highlights

Add **SPFxBB Highlights** to a modern page in the same web as the forum lists. In its property pane, set the URL of the board's Site Pages .aspx page (absolute HTTPS or server-relative, no query or fragment) and choose a view and 1–20 topics. Multiple instances can show latest discussions, most discussed (by observed replies) or explicitly typed questions without an accepted answer. It is read-only and uses the current user's SharePoint connection. Each link opens the original board, not a second board instance. No additional schema, service, or Graph permissions are needed.

Latest activity and reply counts use the same bounded 200-topic/200-reply snapshot as the board. The most-discussed view is not an all-time ranking. The questions view is suppressed if the controls response is incomplete (including an OData continuation link); it does not treat unknown status as unsolved. Readability and the underlying shared-audience permission model still apply. The highlights page does not grant access to the board or lists. Check with a real reader and a user without list access before rollout.

Preview the three independent instances in the local demo with `?lang=en&highlights=1`. Production instances use the configured same-web board URL. No background polling; refresh manually. Live property-pane, hosting, theme, cross-page links and tenant acceptance remain to be verified in SharePoint.
