# Vellum Drift

Vellum Drift is an installable English progressive web app (PWA) for walking fantasy stories. You walk real public streets with your phone while the page stays sealed behind slowly morphing color; when you stop and press **Stop here**, a new tabletop-fantasy scene opens for that public place.

All stories are fiction and never claim facts about real people or send players to private homes.

## Local run

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

Vite starts locally on `http://localhost:5173` and bridges `/api/*` requests directly to `worker/api.ts`, so you can run the full app locally without deploying.

Other useful scripts:

```bash
npm run check      # Svelte + TypeScript type checks (client and Worker)
npm run test       # Unit tests (places filtering, arrival radius, prompt builder, model errors)
npm run build      # Production build into ./dist
npm run dev:worker # Run the Cloudflare Worker locally via Wrangler
```

### Testing on a desktop browser vs. a phone

Vellum Drift requires a phone-class device with GPS in a secure context. Opening the app in a desktop browser (even in a narrow window) displays the capability explanation screen instead of starting a walk.

For desktop testing, `npm run dev` shows a **DEV GPS** bar at the bottom of the page. It simulates a position (presets, manual lat/lng, 50 m nudges, or jump to the quest destination) so you can walk a quest without a phone. The bar is never included in production builds.

To test the walking loop on a real phone during local development:

1. Expose your local dev server over HTTPS (for example via a local HTTPS tunnel or LAN TLS proxy) because mobile browsers require a secure context for Geolocation and Wake Lock.
2. Open the HTTPS URL on your phone in Safari (iOS) or Chrome (Android).

## Installing on a phone

Vellum Drift ships with a web app manifest (`public/manifest.webmanifest`), PNG and SVG icons, standalone display mode, and a shell-caching service worker (`public/sw.js`).

- **iOS (Safari)**: Open the HTTPS site in Safari, tap the **Share** button, and choose **Add to Home Screen**.
- **Android (Chrome)**: Open the HTTPS site in Chrome, tap the browser menu (or the install prompt), and choose **Install app**.

The service worker caches only the static app shell. It never caches `/api/*` calls or OpenStreetMap map tiles.

## Permissions and device behavior

- **Location (Geolocation API)**: Used only while the page is open during an active walk. If permission is denied or location is unavailable, the capability screen explains how to enable it.
- **Screen Wake Lock**: Requested during an active walk so the screen stays awake where supported. If the browser refuses wake lock, a calm notice appears and the walk still works.
- **Page hidden / phone locked**: Location updates pause while the page is hidden. When you return, the app takes a fresh fix, marks the stretch as partially recorded, and never invents unobserved streets.
- **Refresh recovery**: Current walk state (current page, trail, and mode) is persisted in `localStorage` so a refresh does not lose your walk. Live coordinates are cleared when a walk ends.

## Map tiles, routing, and place lookup limits

Directions load **MapLibre GL** lazily only when you tap **Directions**, and release the map instance immediately when you close Directions.

### OpenStreetMap raster tiles

- Default tile URL: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- Configurable via `VITE_TILE_URL` in `.env` so you can switch tile providers later without rewriting the map screen.
- **Attribution**: OpenStreetMap data requires visible attribution (`© OpenStreetMap contributors`), shown in the Directions attribution area.
- **Usage policy limits**: The public OpenStreetMap tile servers are a shared community service governed by the [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/). They are acceptable for personal prototype testing only and are **not** a production tile host.
- This app does **not** prefetch large areas, does **not** hide attribution, and requests tiles only for the visible Directions view.
- Before any public release, set `VITE_TILE_URL` to a commercial or self-hosted tile source whose terms allow public traffic.

### Geoapify place lookups & walking router

- `/api/places` queries the [Geoapify Places API](https://apidocs.geoapify.com/docs/places/), which is built on OpenStreetMap data. It needs a free `GEOAPIFY_API_KEY` (no card required, 3,000 credits/day on the free plan).
  - Local `npm run dev`: put the key in `.env`.
  - Local `npm run dev:worker`: put the key in `.dev.vars` (gitignored) as `GEOAPIFY_API_KEY=...`.
  - Deployed Worker: `npx wrangler secret put GEOAPIFY_API_KEY`.
- Results are cached in memory by a ~110 m grid cell for 10 minutes. Geoapify permits caching, and the free plan requires the "Powered by Geoapify" credit shown in Directions.
- Residential rule: private houses, house numbers, driveways, and motorways are filtered out as destinations. Quiet residential lanes can color the atmosphere, while destinations remain reachable public ground.
- `/api/route` queries a public OSRM foot router (`ROUTING_API_URL`, defaulting to `https://routing.openstreetmap.de/routed-foot/route/v1/foot`). If routing fails, Directions still shows the map, your position, and the destination pin without blocking the walk.
- A later public release should move to a paid Geoapify plan (or its own cached OSM place index) and a walking router that does not depend on shared public endpoints.

## Story model setup (Cloudflare Workers AI)

Every story page is written by a model in a single call per stop. If no model credentials are configured, pressing **Stop here** returns an error and a retry button—it never substitutes a canned or template scene.

1. **On Cloudflare Workers (production and `npm run dev:worker`)**: `wrangler.jsonc` binds Cloudflare Workers AI as `AI` (`"ai": { "binding": "AI" }`) and defaults to `@cf/meta/llama-3.1-8b-instruct` (configurable via `WORKERS_AI_MODEL`). `wrangler dev` runs the model through this binding, so run `npx wrangler login` once and no API token is needed.
2. **Local Vite dev (`npm run dev`)**: Vite has no Workers AI binding, so it calls the Workers AI REST API directly. Copy `.env.example` to `.env` and set:
   ```bash
   CLOUDFLARE_ACCOUNT_ID=your_account_id
   CLOUDFLARE_API_TOKEN=your_workers_ai_token
   WORKERS_AI_MODEL=@cf/meta/llama-3.1-8b-instruct
   ```
   Do not commit `.env`.

## Later deploy notes (`vellum-drift.joris.wtf`)

This repository is intentionally **not deployed** and DNS is **not configured** yet. When you are ready to deploy to Cloudflare Workers on `vellum-drift.joris.wtf`:

1. Authenticate Wrangler with your Cloudflare account:
   ```bash
   npx wrangler login
   ```
2. The custom domain route is already set in `wrangler.jsonc`:
   ```jsonc
   "routes": [
     { "pattern": "vellum-drift.joris.wtf", "custom_domain": true }
   ]
   ```
   Deploying creates the DNS record and TLS certificate for `vellum-drift.joris.wtf`. The `joris.wtf` zone must be active in the same Cloudflare account as the Worker, or the deploy fails. Until you deploy, nothing is published under that name.
3. Optionally configure `VITE_TILE_URL` to a production-permitted tile source before building.
4. Build the static frontend and deploy the Worker (which serves both `./dist` static assets and `/api/*` endpoints):
   ```bash
   npm run build
   npx wrangler deploy
   ```
5. Verify `/api/health` returns `{ "ok": true, "modelConfigured": true }` over `https://vellum-drift.joris.wtf/api/health`.
