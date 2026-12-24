# Release candidate gate

| Gate | Evidence expected |
| --- | --- |
| Build | Exact commit, type checks, unit & browser regression, production package, standalone demo, package XML/ZIP validation and artifact checksums |
| Install | Second operator successfully follows version-matched quick-start on an approved synthetic sandbox |
| Authorization | Owner/member A/member B/reader/unrelated signed-in identities verify native list/file permissions, direct URL and write denials |
| Data integrity | Known IDs, source review/publication invalidation, ETag stale-edit and duplicate-request recovery, attachment links, bounded list behavior and explicit partial state |
| Recovery | Prior-version upgrade and rollback on a separate synthetic test web, backup and documented restore procedure |
| Accessibility | Keyboard and automated accessibility checks plus physical mobile and screen-reader testing |
| Public adoption | Owner license decision, public branch/release integration and reviewed version-matched documentation |

Only the local/CI build gate is established by this candidate. All other actual tenant/release gates remain pending. A site collection app catalog scopes installation, not permissions of the running web part. Do not equate mocked roles or UI state with access enforcement. Do not deploy to an employer tenant by default. Keep the existing feature branches and default branch until explicitly integrating.
