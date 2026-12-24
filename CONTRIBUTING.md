# Developer verification and feedback

SPFxBB Core is a SharePoint-native forum. Reproduce issues in the fictional standalone demo or an approved isolated SharePoint site with synthetic content. Never post credentials, tenant URLs, private user details, discussion bodies, or unredacted diagnostic logs in public issues. Share package version, commit, browser, expected behavior, and a synthetic reproduction. The release manifest and diagnostics export help identify the exact build. Permission-sensitive issues should be reported through a private channel to the repository owner, not a public reproduction that exposes protected content.

Use Node 24 and the checked-in lockfile. Run type checks, unit tests, Playwright, production package and standalone demo. Preserve current solution/web part IDs and native list data. Reads respect SharePoint identity; feature flags, role pickers and advisory status are not access control. Never add mock fallback to the real web part. Record partial data windows and maintain EN/DE controls.

The repository owner has not chosen a public distribution license or contribution terms. Ask before redistribution or submitting contributions requiring licensing. This guide is not a license grant.
