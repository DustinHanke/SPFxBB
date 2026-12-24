# SPFxBB

Classic discussion forums for SharePoint Online. **0.2.0 · pilot build**

Browse categories, filter forums, start a topic, reply, edit your own text and share a link to the discussion. English and German controls, responsive layout and system dark mode. No backend service required for this shared-audience pilot.

![SPFxBB demo with Community and Knowledge exchange forums](docs/board.png)

## New in 0.2

- Forum and topic activity, counts and latest discussion links. Counts include opening posts on the forum page. Topic rows count replies only.
- Local read markers by web, user and topic. Visiting a page advances the highest displayed reply ID. Jumping ahead marks earlier replies read on that device. Edits do not reset this marker.
- Author cards with activity totals and up to five recent contributions. Select an author in a thread to open a card.
- Quote a post or select text and use the Markdown toolbar. Preview before publishing. Quotes copy up to 1,200 characters into an editable draft.
- Generate a single offline HTML demo with `npm run demo`. Open `release/SPFxBB-Demo.html` in a browser with local storage enabled.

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

Board uses hash routes (#bb/forumId/topicId) and ID cursor pagination. Ten results are shown per page. Topics sort newest first and replies oldest first. The opening post lives on the topic row to avoid partially created discussions. Updates require an ETag. The underlying lists remain plain text. Markdown applies to existing content too. React Markdown renders a limited set of elements. Raw HTML is never injected, images are suppressed and only absolute HTTP(S) links are made clickable.

Overview and author metadata are read with two bounded queries, up to 200 latest rows per list plus one overflow sentinel. No post bodies are requested for summaries. A partial snapshot shows minimum counts and may miss activity from older topics. The main paginated discussion remains accessible if the summaries fail. Local markers are optional and do not sync across devices.

## Validation and next milestones

TypeScript, Heft packaging, ten automated unit/component checks and six Chromium scenarios passed locally. Browser tests exercise the demo. REST tests use a stub. PnP provisioning, tenant permissions, real REST responses, accessibility conformance and scale remain unverified.

1. Complete [tenant acceptance](SETUP.md), including two-user conflicts, direct list permissions and large parent IDs with thousands of children. Add retry guidance for throttling.
2. Add durable aggregates at scale, optional cross-device read markers, full search and attachments with matching permissions.
3. Introduce a trusted write service before supporting moderation, locks or audience-specific rules. Add notification preferences and subscriptions.

This repository is private. No publication or distribution license is implied.
