# SPFxBB 3.0 Core — intranet community and knowledge

This release continues 2.1 using existing SharePoint lists and permissions. No new schema, Graph scope, external database, Azure resource or new hosted API is needed.

## 2.2 · Organize the board

Use the category path separator ` / `, for example `IT / Microsoft 365 / Teams`. Up to four nested category folders display in the board. Existing category names without a spaced slash stay unchanged. These folders are visual grouping, not separate security boundaries or parent-forum records.

## 2.2 · Contributor recognition

The contributor directory identifies guide authors and observed, parent-matched accepted answers (excluding self-selected replies), with optional sorting by observed accepted answers. Missing or partial controls suppress the accepted-answer ranking. These are recent community observations, not an expertise certification or staff performance score. No additional profile data is fetched.

## 2.3 · Administration and analytics

Manage shows recent topic/reply/contributor counts, questions with accepted-answer markers and median time to the first observed reply per forum. The knowledge gaps view lists up to ten oldest observed questions with no accepted-answer marker; it is hidden when answer status is incomplete. Those counts describe only the recent snapshot, not an all-time or SLA report. Missing controls leave answer counts unknown. CSV is aggregate-only, escaped for spreadsheet formulas, and downloaded outside SharePoint retention. Owners can edit a forum's name, description and category using its original single-item ETag. Stale versions and missing versions refuse writes. Existing IDs and discussions are unchanged; no delete or bulk rearrangement operation is provided.

## 2.4 · Knowledge review

Owners can mark the currently displayed guide or accepted-answer article as reviewed. A control record binds the mark to a SHA-256 digest of the title, content, IDs, revisions and chosen answer. Another edit or change of accepted answer invalidates the mark. Review is overdue after 90 days. Incomplete control data results in unknown status; the current source is fetched again before a review write. Review history lives in the existing owner-controlled BBControls list. This is an advisory owner review, not regulatory approval, retention enforcement or a formal workflow. Existing list permissions are mandatory.

The FAQ export rereads up to ten matching currently available guides/solutions with their linked source and reports omissions; the exported Markdown file is a copy, not a published SharePoint article.

## 2.5 · Thread brief

Readers can explicitly request a source-linked text-excerpt view of the opening post, up to 50 replies and the separately verified accepted answer. The preview shows the first five additional reply excerpts; Markdown export includes each read excerpt. Incomplete pagination and unknown answer selection are indicated. Each excerpt links to its original discussion. This is deterministic and local; no language model or external endpoint receives forum content. Downloaded copies are outside SharePoint permissions and retention.

## 3.0 · Intranet knowledge and personal activity

The Highlights web part adds guides and solution candidates and supports a specific forum ID or all forums. Candidates are based on the bounded control snapshot, not proof of an accepted reply until the source is reopened. My activity uses the current SharePoint identity, not display name, to list recent own topics, replies and questions. It is cross-device for server-read contributions; favorites and read markers are still device-local.

## 2.6–2.9 · Personal activity, intranet embedding, administration and sharing

The cumulative build includes My activity, filtered Highlights knowledge candidates, conflict-safe forum editing and a downloadable Adaptive Card JSON for manual integration into approved Teams/Power Automate workflows. The card contains the topic title and source page link without query parameters; demos omit external links. The export does not configure a flow, send or grant access.

### Pilot checklist

- Install as an upgrade to the existing app on a test site; retain the same solution and list IDs. Add a Highlights web part and set the forum page URL, mode and forum ID.
- Use two members, a reader, an owner, and an account without list access. Verify each user's view, attempts to edit controls/forums, and direct list/API permissions. No production data until complete.
- Move a forum to a nested category, verify links still work, and try a stale owner update. Verify that only authorized owners can edit. Create a synthetic question, mark an answer, review it, edit the source and verify the review becomes stale. Refresh on a second device.
- Check CSV and Markdown exports only with test data, paginated control responses, missing source replies, keyboard navigation and a narrow page section.
- Verify app catalog upgrade, local tenant permissions, OData thresholds, custom Site Pages paths, caching, and assistive technology independently.

### Deliberately not claimed

This is 3.0 **Core**, not a production-ready Enterprise/AI tier. Private forums within one site, true parent-forum security, locking/deleting or moving topics, delegated moderators, server-enforced workflows, cross-list transactions, background notifications, Graph integrations and AI-generated answers/summaries need separate backend and tenant approval. Never store AI secrets in SPFx client-side code; an optional model gateway would require an approved identity, entitlement enforcement, redaction/retention, citations, and a synthetic pilot before any real content is sent. No AI or SharePoint deployment was performed during this build.

Dependency audit on the build date: npm audit --omit=dev reported 15 moderate advisories and no high or critical ones; a full dependency-tree audit also reported high and critical development-dependency advisories. Do not force-downgrade the SPFx toolchain. Review upstream supported updates, advisory applicability and tenant security before deploying.
