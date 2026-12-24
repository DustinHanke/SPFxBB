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
