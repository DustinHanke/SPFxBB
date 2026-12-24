# Contributor reputation (3.3 Core)

Open **People → Reputation toplist**. Everyone with board read access can view the observed contributors. Choose total points or helpful/thanks votes and refresh to recalculate. Equal scores share a rank, numeric SharePoint user identity distinguishes names, and the current user sees their observed position if eligible.

| Event | Award |
| --- | ---: |
| Public Helpful vote on a currently verified guide/accepted-answer article | +1 to the accepted-answer author, or guide author when no answer is selected |
| Current Insightful or Thanks reaction on a visible topic/reply | +1 to its author |
| Current accepted answer, verified to belong to its topic and not self-awarded | +3 to its reply author |
| Like, Not helpful, withdrawal, duplicate old row, self-vote, outdated article revision | 0 |

No points are purchased, maintained manually, or stored in a separate score list. Existing SharePoint BBReactions and BBControls provide the source state; topic/reply IDs and numeric authors are matched against visible source records. Per voter and target, the highest eligible row ID wins; a later withdrawal invalidates prior votes. A different article revision gets a different SHA-256 target. The current article and selected answer are re-read before counting article votes. The same vote is never counted twice for two authors. Self-accepted answers and an approver accepting their own reply do not earn acceptance points.

The calculation is bounded to the existing recent activity window (200 topics, 200 replies), the latest 500 controls and 500 reactions, and up to 20 positively voted visible article candidates. The article check runs in small batches. When source data is partial, unavailable, or exceeds the cap, the toplist explicitly displays observed minimums; it is not an authoritative all-time ranking. Visible verified article recipients can be recognized even when their accepted reply falls outside the recent reply snapshot. No automatic refresh or background notification is added. These are community recognition signals, not employee-performance scores, expertise attestations, or permissions.

No new list, Graph scope, external database, or AI service. Configure the existing shared-audience SharePoint permissions and verify real tenant behavior before using real content. Member-authored reaction records remain subject to the source list's native permissions, with client validation as a convenience; a tamper-resistant anti-collusion or all-time reputation service remains a separate backend design.

## Synthetic acceptance

Have member A create a question and member B reply. An owner selects B's reply. Member C thanks or marks the reply insightful; switching between them preserves one point. C votes Helpful on the current accepted-answer article. B should have 5 observed points: three for acceptance, one reaction, one article vote. B's own votes should add nothing. C withdraws the article vote: B drops to four. Edit the accepted-answer content: prior-version helpful votes no longer count. Use two different accounts with equal totals and confirm tied rank. Repeat in a test site with incomplete or inaccessible sources and verify the partial/unknown notice.
