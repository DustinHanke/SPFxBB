# SPFxBB 4.1.0 — Inline images candidate

Current-board PNG/JPEG inline previews and accessible enlarged image dialog; paste-to-upload screenshots in the message editor. External images still blocked; PDF download links retained. No schema change. See [details](docs/IMAGES-4.1.md). Live tenant acceptance pending.

# SPFxBB 4.0.0 — Core release candidate

The package keeps the original solution ID and two web parts. Core is a SharePoint-native, single shared-audience forum. No separate registration, hosted API, external database, Graph scopes, or AI service. The standalone demo is fictional browser data, not a live SharePoint instance.

## Cumulative changes since 3.5
- 3.6: notification inbox for followed and own-topic replies; explicit ID-mention scan, browser read status, discussion discovery and contributor filters.
- 3.7: moderation queue filters, oldest open first, disposition, reopen and sequential bulk review with ETags; advisory resolved / duplicate / reopened topic status, verified canonical links. No enforced lock, deletion or merge.
- 3.8: owner-controlled draft candidate, requested review, reviewed-revision publication and withdrawal; accountable source author and due date; bounded independently rechecked publication collection; source changes invalidate status. Not a formal access approval workflow.
- 3.9: 30/90-day recognition from currently active timestamped records, structural diagnostics JSON, version-matched upgrade and independent installer checklist, optional Power Automate design guidance (not a deployed flow).
- 4.0: release candidate package verification, version-consistent docs, checksum manifest, release notes and end-to-end regression suite.

## Start here
[Fresh pilot quick-start](docs/PILOT-QUICKSTART.md) · [Full setup/permissions](SETUP.md) · [Upgrade/rollback](docs/UPGRADE.md). Build from exact branch: Node 24, `npm ci`, `npm run check`, `npm test`, `npx playwright install chromium`, `npm run e2e`, `npm run build`, `npm run demo`, `python3 scripts/verify-release.py`. The `release/release-manifest.json` records SHA-256 checksums of the package and standalone demo. In GitHub Actions download the artifact of the exact green 4.0 commit rather than an older default-branch artifact. A second operator must independently complete the pilot before production rollout.

## Deliberately not shipped / verified
- Same-site private forums, delegated moderator authorization, server-enforced locks, transactional split/merge, true recycle/restore, immutable audit logs and fully automated notifications require a trusted server/tenant security design. Advisory state is not authorization.
- Formal separate reviewer/publisher approval, automatic review reminders, externally delivered Teams/email notifications, actual Teams tab deployment, unbounded historical reputation, and AI backend are not implemented or validated. Power Automate guidance is a design, not an installed flow.
- Live SharePoint install, role isolation, throttling, real attachments, upgrade/rollback, screen reader and tenant operation are unverified. Test with approved synthetic accounts/site first; do not infer production readiness from CI.
- No public distribution license selected; do not describe the repository as licensed open source. Main/release publication is distinct from this feature-branch build. Owner selects license and approves integration/release before distribution.
