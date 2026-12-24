# SPFxBB 3.4 Core — moderation and contributor profiles

Cumulative from 3.3. The default Core board uses the existing seven lists. Optional public profiles require a separate native list, but no external database or Graph scopes.

## Reversible archive

Owners can archive a discussion and restore it from the topic or the Manage workspace. The latest owner-controlled BBControls archive marker is used. Known archived discussions are excluded from default forum browsing, pins, announcements and the Highlights web part. Users can include archived discussions explicitly in a forum listing. The archive index hydrates up to 100 readable source topics from the latest 500 controls; it labels incomplete windows.

The archive is **organizational, not deletion or access restriction**: the discussion remains readable and searchable according to existing permissions, links work, and replies are not server-locked. Forum activity counts and knowledge/search/reputation views can still include archived content. No item-level ACL is altered. Restore removes the archive marker while preserving IDs, replies, controls and version history. Misconfigured or missing archive records cannot prove that a discussion is protected; the board does not claim that.

## Rename and recent moderation activity

An author with native edit rights or an owner can rename a topic without changing its ID, category/type prefix, or existing links. The original topic item ETag protects the write; stale or missing versions refuse it. A renamed knowledge source changes the version fingerprint and requires a new review. The version viewer now shows changed title and forum IDs when the SharePoint versions endpoint provides them; it falls back to existing body-only history where unsupported.

The owner Manage workspace lists observed owner actions (pin/unpin, solution/clear, announcement, archive/restore, knowledge review, related links), with actor, timestamp when available and a verified readable topic link. It offers an escaped CSV export of observed metadata, not content or raw review fingerprints. New pin/solution/announcement/archive actions append control rows rather than modifying previous rows. The latest row wins. Existing controls and direct list edits are not rewritten; the history is not immutable or guaranteed exhaustive. Concurrent controls remain advisory and the most recent record wins; native SharePoint list permissions are mandatory.

## Contributor profiles and rank titles

Open **People → My profile**, an author's **Open profile** link, or a contributor in the reputation toplist. The page shows recent visible contributions, on-demand directory profile fields and on-demand derived reputation. Ranks are display-only recognition thresholds, not security roles or expertise certifications. Page editors can set the recognition configuration in the web part property pane (JSON array, up to 8 labels with unique positive minima), for example:

`[{"minimum":1,"label":"Supporter"},{"minimum":10,"label":"Helper"},{"minimum":25,"label":"Champion"}]`

Without configuration, thresholds 1, 5, 15, and 40 use the built-in community recognition titles. Invalid configuration falls back to defaults. Scores remain bounded observed reputation, not an all-time or employee performance score.

Optional public bio and interest tags: run `scripts/Initialize-PublicProfiles.ps1` on a synthetic test site with WhatIf first. It creates BBProfiles with native read=1 / write=2, versioning, plain BBText and a unique indexed Title. No access grants or preexisting settings are changed. The repository refuses to read or edit profile data if metadata is incompatible. The profile query verifies the author numeric SharePoint user ID, and edits use the original item ETag. Members can edit their own bio (up to 600 characters) and five interests; readers can read, and user identity, directory fields and scores cannot be edited in the profile. The public profile is visible to the board audience; do not enter sensitive personal content. Owners may view/change list records under native SharePoint privileges. The demo uses fictional browser-stored profiles only.

## Pilot acceptance

- Test on a synthetic board: owner renames and archives a topic with replies, verify the default browse excludes it, the direct link still works and restoration preserves IDs. Try a stale item ETag and a reader/moderator without rights.
- Confirm owner control history and list versioning, actor IDs and timestamps, old body-only version endpoint fallback, and CSV export on the tenant. Native list editing and limited pagination prevent this from being a tamper-proof audit trail.
- Provision BBProfiles separately if desired. Verify member A can create/edit their own row, member B can read it but cannot edit it directly or through the app; readers cannot write. Confirm a direct record's Author is the current identity and a second stale editing session is rejected. Test without the optional list: directory and recent activity remain available.
- Verify rank configuration on the actual hosted page, mobile/keyboard and screen reader behavior, own-item access, guest restrictions and list thresholds. No live tenant test, deployment or permission change has been performed.

## Deliberately open

Transactional merge/split, true deletion/recycle/restore with reply and control recovery, server-enforced topic locks, granular moderator groups and same-site private forum partitions require backend or tenant-backed authorization and recovery. Formal publication/approval workflows, automatic notifications, all-time durable reputation aggregation and AI remain separate. Organizational archives and observed activity are not substitutes for those features.
