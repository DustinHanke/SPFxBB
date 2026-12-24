# SPFxBB

Classic discussion forums for SharePoint Online. **0.1.0 · pilot build**

Browse categories, filter forums, start a topic, reply, edit your own text and share a link to the discussion. English and German controls, responsive layout and system dark mode. No backend service required for this shared-audience pilot.

![SPFxBB demo with Community and Knowledge exchange forums](docs/board.png)

## Run locally

Use Node 24 and npm. The lockfile uses the peer resolution settings in .npmrc.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The standalone demo is marked MOCK. It uses fictional people and stores posts in browser localStorage under spfxbb.demo.v1. Use ?reader&lang=de for the German reader view or ?lang=en for an English member. Clear this key to reset the demo. Do not enter sensitive data.

## Verify and package

```sh
npm run check
npm test
npx playwright install chromium
npm run e2e
npm run build
```

Set CHROMIUM_PATH to use a local Chromium executable. The last command builds the production SPFx bundle and writes sharepoint/solution/spfx-bb.sppkg. See [pilot setup and permissions](SETUP.md) before deployment.

## How it works

The SPFx 1.24.2 web part mounts React 18.3.1 and passes the current web and SPHttpClient to SharePointRepository. The standalone Vite entry point injects MockRepository instead. There is no mock fallback in SharePoint. Both implement the interface in src/webparts/board/model.ts.

Board uses hash routes (#bb/forumId/topicId) and ID cursor pagination. Ten results are shown per page. Topics sort newest first and replies oldest first. The opening post lives on the topic row to avoid partially created discussions. Updates require an ETag. Text is rendered as React text nodes. No HTML editor, remote scripts or file uploads.

## Validation and next milestones

TypeScript, Heft packaging, seven automated unit/component checks and four Chromium scenarios passed locally. Browser tests exercise the demo. REST tests use a stub. PnP provisioning, tenant permissions, real REST responses, accessibility conformance and scale remain unverified.

1. Complete [tenant acceptance](SETUP.md), including two-user conflicts, direct list permissions and large parent IDs with thousands of children. Add retry guidance for throttling.
2. Add activity summaries, unread markers, full search, quotes and attachments with matching permissions.
3. Introduce a trusted write service before supporting moderation, locks or audience-specific rules. Add notification preferences and subscriptions.

This repository is private. No publication or distribution license is implied.
