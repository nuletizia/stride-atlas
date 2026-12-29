# Stride Atlas — orientation for agents

A Next.js 16 App Router dashboard that turns a Strava athlete's runs into a one-page progress view. A simple first screen of nine blocks, a full panel behind each, one look (Bib), no server DB for activity data. Deployed to Vercel at `stride.letizia.tech`.

## Runbook

```bash
npm run dev        # http://localhost:3000
npm run build      # production build (use this, not `lint`, to verify)
npm run ingest     # offline: activities/ → data/runs.json
```

There is no test suite. Verify changes by running `next build` and by clicking through the UI in a browser. For UI tweaks, load `/demo` (bundled sample data) — it works without any Strava env vars.

## Cloud sessions (working from a phone)

Cloud sessions clone this repo into a remote machine. `.claude/settings.json` runs `npm install` there on session start (it does nothing on a local machine).

- Work on a branch, never push to `main`: every push to `main` deploys to production.
- Before pushing, run `npm run build`, then start `npm run dev` and check `/demo` in the machine's Chrome at mobile and desktop widths.
- The user can't open the remote dev server. Push the branch so Vercel can build a preview, then share the preview link if you can find it.
- Push before you stop. Idle machines can be wiped, and unpushed work goes with them.
- No Strava secrets in the cloud environment. Real login only works on production or a local machine, because `STRAVA_REDIRECT_URI` is one fixed address.
- `activities/` is not in the repo, so `npm run ingest` can't run there.

## Routing (App Router)

| Path | File | Auth | Purpose |
|---|---|---|---|
| `/` | `app/page.jsx` | public | Landing. Logged-in users are `redirect('/app')`'d. |
| `/app` | `app/app/page.jsx` | required | Real user dashboard. Fetches Strava, renders `<Dashboard mode="user">`. |
| `/demo` | `app/demo/page.jsx` | public | Same dashboard from bundled `data/runs.json`, `mode="demo"`. |
| `/privacy` | `app/privacy/page.jsx` | public | Plain-English privacy policy. Keep it in sync with actual data flow. |
| `/terms` | `app/terms/page.jsx` | public | Terms. Keep the third-party warranty/liability disclaimer (Strava API Policy 9.2). |
| `/metrics` | `app/metrics/page.jsx` | public | What pace, distance, heart rate, efficiency and stamina mean here. Keep in sync with `efOf` / `stamOf` (`lib/shared.jsx`) and the duel rules. Linked from Settings and the metric pickers, not from the first screen. |
| `/support` | `app/support/page.jsx` | public | Support contact + FAQ. This is the Support URL given to Strava. |
| `/disconnected` | `app/disconnected/page.jsx` | public | Written deletion confirmation shown after Disconnect. |
| `/api/auth/strava` | OAuth initiate | — | Redirects to Strava with CSRF `state`. |
| `/api/auth/strava/callback` | OAuth callback | — | Exchanges code → tokens → session. |
| `/api/auth/logout` | disconnect | — | POST; revokes at Strava (`deauthorize`), evicts the runs cache, clears session, redirects to `/disconnected`. |
| `/api/runs` | — | required | Force-refresh Strava data (handles token refresh). |
| `/api/debug/strava-raw` | — | required | Dev-only raw activity dump. |

Favicon/OG are Next dynamic: `app/icon.svg` (static SVG), `app/apple-icon.jsx` (180×180 ImageResponse), `app/opengraph-image.jsx` (1200×630 ImageResponse).

## Data flow

Two sources feed the *exact same* `STRIDE_DATA` shape:

1. **Offline** — `scripts/ingest.mjs` parses FIT/TCX/GPX from `activities/` → `data/runs.json`. `/demo` reads this file.
2. **Live** — `/app` server component calls Strava's `/athlete/activities` (summary only) → `summaryToRun` → `buildStrideData`. Cached per athlete for 1h in an in-memory `Map` on the server module. Cold-start wipes it; that's fine.

Both paths converge in `lib/ingest-runtime.js` (`buildStrideData`, `summaryToRun`, `inferType`, `clusterRoutes`, `isoWeek`). That file must stay pure: no `fs`, no `fetch`, no `process.env`.

Personal Records that depend on rolling splits (`bestSplits`) are **gated** in summary mode — they require per-activity streams (one Strava call each), which is Phase 2. The PersonalRecords panel handles the `streamsSynced=false` case itself.

### The run record (what every panel consumes)

```
{ id, stravaId, device, date, dow, type, routeId, routeName,
  distance, pace, duration, hr, maxHr, elev, temp,
  zones, bestSplits, note,
  isRace, isLong, isRecovery, sufferScore }
```

- `distance` is km; `pace` is min/km; `duration` is minutes; `elev` is meters. **All unit conversion happens at display time** via helpers in `lib/shared.jsx` (`kmToDisplay`, `paceToDisplay`, `elevToDisplay`, …). Don't mutate the data layer to miles.
- `type` ∈ `easy | tempo | long | intervals | race | recovery`. Internal keys never change (CSS vars `--type-easy` etc. depend on them); the display label comes from `TYPE_META[type].label` (e.g., `tempo` → "Moderate", `intervals` → "Hard").
- `type` is **re-inferred client-side** inside `DataProvider` whenever HR max changes, so the user's HR-max override re-shuffles intensity labels live without a refetch.

## Context providers (all defined in `lib/shared.jsx`)

Wrapping order set in `components/Dashboard.jsx`:

```
HrMaxProvider → DataProvider → TweakProvider → ExclusionProvider → TooltipProvider → LinkProvider
```

- **HrMaxProvider** — base HR max from data + user override (localStorage `stride.hrMaxOverride`, 140–230 guardrail). `useHrMax()` returns `{ baseHrMax, override, effective, setOverride }`. `effective` is what the rest of the app reads.
- **DataProvider** — takes raw `data`, re-runs `inferType` per run with the current `effective` HR max. Exposes `useData()`.
- **TweakProvider** — timeRange / focus / units / tempUnits / customRange / stoppedThreshold, persisted as a single JSON blob in localStorage `stride-atlas-tweaks-v1`, plus the Settings sheet's `open` state. `useTweaks()`. `units` is `km`/`mi` (distance/pace/elev); `tempUnits` is `c`/`f` (temperature only, independent toggle).
- **TooltipProvider** — one global floating tooltip. Panels call `show(content, x, y)` / `hide()`.
- **LinkProvider** — cross-panel linking (see below). `useLink()`.

`useFilteredRuns()` returns runs filtered by `timeRange` (`3m / 6m / 1y / all / custom`; no `1m`, too short to compare). "now" is anchored to the most recent run's date, not wall clock — so imported datasets always produce a populated window.

## First screen and full panels (the important part)

The dashboard has two levels, both rendered by `components/Dashboard.jsx`:

1. **Overview** (`components/overview/Overview.jsx`): the bib with the trend figures, then nine blocks. Each block is one finding in words plus one simple picture (`overview/charts.jsx`). The only controls are the time range (`TimeRangeControl`, the same pills and Custom date picker as in the panels) and Settings.
2. **One full panel** at a time, opened by tapping a block. `VIEWS` in `Dashboard.jsx` maps block ids to panels, and the open one is the URL hash (`/demo#pace`), so the browser's Back works. A run row in a block, or any `focusRequest`, opens `#runs`.

Keep the first screen simple: the user asked for this because nine full panels made people lose themselves. New options go in the full panel or in Settings (`components/SettingsPanel.jsx`), never on a block. Numbers for the blocks come from `lib/overview.js` (pure) and `lib/signals.js` (the headline trend, shared with the landing page). The landing page draws the same charts from the demo runs.

### Focus (`lib/focus.js`)

One setting (`focus` in the tweaks) decides which metric the trend block, the Fitness Duel block and the strongest runs block show, and what their panels open on. `auto` means pace for the trend and stamina for the other two: a stamina trend mostly repeats the stamina duel, or moves only because runs got longer or shorter. Options are pace, distance, efficiency and stamina. Heart rate is left out because its lowest values are slow jogs. A pick inside a full panel (`usePanelMetric`) lasts while that panel is open and never changes the first screen. Efficiency and stamina fall back to pace when fewer than two runs have heart rate (`withHrFallback`). The strongest runs block only exists when `streamsSynced` is false, so `/demo` shows Personal Records there instead.

## Cross-panel linking

Click a dot/bar/cell anywhere in any full panel → `#runs` opens and the corresponding RunCard scrolls into view and expands. The machinery:

- `hovered` — `{ runId, routeId, type, date }` — read by every panel to dim/highlight matches.
- `focusRequest` — one-shot signal: a panel writes `runId`, RunCards consumes it in a `useEffect` (scrolls + expands + flashes), then writes `null` back.
- `requestFocus(id)` — wraps `setFocusRequest` with a **two-tap gate on touch devices**. On `hover: none`:
  - first tap → marks `pendingFocusId = id`, returns `false` (tooltip gets read)
  - second tap on the same target → commits focus, returns `true`
  - On hover-capable devices, one tap commits immediately. Callers use the return value to decide whether to dismiss the tooltip.
- Every interactive `<g>` in the SVG panels is tagged `data-tap-focus="true"`. `TouchDismissHandler` listens for document `pointerdown`s outside any `data-tap-focus` element and clears `hovered` / `pendingFocusId` / tooltip — this kills stuck tooltips on mobile.
- `RunCards` hover state is **local** (`hoveredCardId`), intentionally decoupled from the global `hovered`, so hovering a card doesn't ripple into other panels.
- Outside-click-to-collapse for expanded run cards is scoped to `!panelRef.current.contains(e.target)` — outside the **panel**, not just outside the card — so its chips don't trip it.

- `RunCards` renders inside a fixed-height scroll box and loads cards in batches of 24 as you scroll (an `IntersectionObserver` sentinel). Jumps go through `jumpToRun` → `revealReq`, which grows the batch until it contains the card and then calls `revealCard` to scroll the box. Never call `scrollIntoView` on a card: it moves the page and the box together.

If you add a new interactive element that should be "tap to focus a run," follow the pattern: call `requestFocus(runId)` on click, tag the SVG group with `data-tap-focus="true"`, dismiss tooltip iff the call returns `true`.

## Panels

| Component | Role |
|---|---|
| `RunAtlas` | Calendar heatmap — every run as a cell. Global. |
| `PersonalRecords` | Rolling splits per standard distance. Gated on `streamsSynced`. Its Strongest & Weakest board keeps a top 3 per side plus a `RankStrip` (one tick per run, selected run ringed with its rank). |
| `PaceRibbon` | Trend ribbons per workout type. Has its own `MetricToggle` (pace/distance/hr/efficiency/stamina), starting from Focus. Clicking ribbons (`focusTypes`) swaps the stack for one shared-axis chart of just those types; dots go through the shared `renderDot`. |
| `AerobicEfficiency` | Pace ÷ HR over time. |
| `DistancePaceCurve` | Scatter: distance × pace, with per-type fit lines. |
| `RunCards` | Per-run cohort comparison (same type, similar distance). The destination of every `focusRequest`. |
| `FitnessDuel` | When was I fittest? Every run duels runs from **other** calendar periods (month / quarter / half year / year, auto-picked from the span of the range) using Showdown's metrics and 15% distance rule (`lib/fitnessDuel.js`). A period's score = share of duels won, so 50% = the athlete's average. Heart duels also need similar pace (±5%); Distance duels pair every run. "Winner by" sits in the header; grouping lives behind ⚙ (Run Cards pattern). Best/worst labels come from each metric's `words` ("Fastest quarter", "Longest runs"), so don't hard-code "fittest". Follows the time range like the other panels (`useAnalysisRuns`): only runs in the range duel, so 50% = the athlete's average over that range. A picked grouping too long for the range falls back to the automatic one. Periods with < `MIN_DUELS` duels are hollow and skipped for peak/low. Clicking a dot focuses the period's standout run. The grouping persists in localStorage `stride.fitnessDuel.v1`, shared with the first-screen block; the metric starts from Focus. |
| `WeekComparator` | Week-over-week mix + totals. |
| `SeasonArc` | Year-over-year season comparison. |

**Removed for now: Same-Route Duel** (Nov 2026). It showed first-vs-best pace on one loop (same `routeId`, distances within 15%). Few users opened it, so Fitness Duel took its slot to keep nine panels. A "same route only" switch in Fitness Duel was tried and dropped too. To bring either back, the last version of `components/SameRouteDuel.jsx`, its old compact tile and `routeLoops` (was in `lib/shared.jsx`) are in git at commit `b4075f1`.

**Period comparison (AerobicEfficiency, DistancePaceCurve, and their first-screen blocks).** The selected window is compared with the same-length window right before it (`useComparisonWindow()` in `lib/shared.jsx`). `pickComparison(current, prior)` falls back to halving the selected window by run count when the previous window has fewer than 4 qualifying runs (always on All time). Filter both windows with the same predicate before calling it (`keepForEfficiency` / `keepForDurability`). The headline figures and the "Looks like…" line (`lib/signals.js`) use this same comparison and the shared `TREND_*` thresholds, so they always agree with the two blocks; change them together. In the full panels each set is drawn as a core region (`lib/coreRegion.js`, the middle half of the set around its mean) with an arrow between the means. Previous-window dots are interactive like any other: `requestFocus` on one makes RunCards show it as a temporary first card flagged "Before selected range", compared against the in-range runs.

Panel boundaries: `RunCards` is the **interactive deep-dive for a single run**; every other panel shows aggregate/trend data. Don't duplicate cohort-comparison logic outside `RunCards`.

Each block and panel is wrapped in a `PanelErrorBoundary` — one crashing doesn't take the page down.

## Look (Bib)

One look since Dec 2026: race-day yellow, black and white, set in Archivo (variable width and weight). It replaced the five palettes and the style picker, and two other candidates (`lanes`, `terrain`, commit `0e525b4`). The old Compact / Full layouts are in git at `3bffcc5`.

- Tokens are CSS vars on `:root` in `app/bib.css`, and **every component reads them**: no hard-coded colors. Runs use one effort scale on every screen (`--type-{kind}`): gray to black as the run gets harder, red for races. Green and red text mean better and worse; red also marks the latest or selected run and the trend arrow.
- `app/globals.css` holds the base styles of the full panels and Showdown. `bib.css` loads after it and overrides them.
- One type scale on every screen: 22px titles, 16px text, 14px secondary, 13px chart labels, 20 to 25px figures at weight 800. No italics, no uppercase labels. Charts are drawn at the real width of their box (`lib/useChartWidth.js`, or `Chart` in `overview/charts.jsx`), so their text never scales; don't use a fixed `viewBox` width.
- `assets/archivo-900.ttf` is only for the link preview image (`app/opengraph-image.jsx`).

## Conventions & gotchas

- **Copy style**: user-facing strings avoid em-dashes (they "look AI-generated"). Use periods or commas. Also avoid framing the app as a "journal" — the pitch is "see your progress over time." 
- **Server vs client**: route pages under `app/` are server components by default. `components/Dashboard.jsx` is `'use client'` and all panels are client components. Don't try to import server-only modules (`lib/session`, `lib/strava`) into client code.
- **Data shape is king**: if you need a new field per run, add it in `summaryToRun` **and** in `scripts/ingest.mjs`'s FIT/TCX/GPX branches, then surface it through `buildStrideData`. Mismatched fields between the two ingest paths cause panels to silently break for one mode.
- **Dates are ISO `YYYY-MM-DD` strings** everywhere in the data layer. Compare with `localeCompare`; construct `Date` via `new Date(iso + 'T00:00:00')` to avoid UTC-drift off-by-ones.
- **Routes** are clustered by start GPS: any run starting ≤300m from a route's start joins it whatever its distance, and up to 500m if the distance is within 15%. So a `routeId` does **not** imply similar distances. `indoor` is a reserved routeId for treadmill runs (no GPS).
- **No PR badges on runs.** Removed Dec 2026: they were per route, and a route is only a guess from the start point. The PersonalRecords panel is separate.
- **In-memory cache** (`lib/runs-cache.js`, written by `/api/runs`): 1h TTL per athlete, lives in a module-scoped `Map`. Resets on serverless cold-start — that's the design, not a bug. If you need cache invalidation, the user can hit `/api/runs`.
- **Session** is an iron-session encrypted cookie (`stride_session`, 30-day rolling). No users table exists. Tokens auto-refresh in `withFreshToken` during API-route handling; server components can't refresh (can't mutate cookies), so if `session.expiresAt` is near-expiry they bail and the page shows a reconnect message.

## Strava API compliance

Strava's API Policy (June 2026) is enforced at review time. Keep these true:
- Contact/operator constants live in `lib/site.js` (`SUPPORT_EMAIL`, `OPERATOR_NAME`, `LEGAL_UPDATED`).
- Every expanded RunCard shows a **View on Strava** link (`.view-on-strava`, brand orange is the one allowed hard-coded color) and `Recorded with {device}` for Garmin attribution.
- The runs cache (`lib/runs-cache.js`) stays ≤7 days (it's 1h) and is evicted on Disconnect.
- Strava data is only ever shown to the athlete it belongs to. No AI/ML, no analytics on Strava data.

## Env vars

See `.env.example`. Required for the live-Strava path: `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REDIRECT_URI`, `SESSION_SECRET` (≥32 chars), `PUBLIC_APP_URL`. Without `SESSION_SECRET` the app still runs in demo-only mode — `getSession()` returns a no-op stub.

Production domain is `stride.letizia.tech`. Strava's "Authorization Callback Domain" is set to the host only (no protocol, no path); `STRAVA_REDIRECT_URI` is the full `https://stride.letizia.tech/api/auth/strava/callback`.

## When editing

- Prefer editing existing panels over adding new ones.
- Don't change internal type keys (`tempo`, `intervals`) — too much depends on them. Change `TYPE_META[k].label` instead.
- Don't add more metric toggles. PaceRibbon, Fitness Duel, the Personal Records board and Showdown have one each, all local state. The lasting choice is Focus, in Settings.
- If adding cross-panel navigation from a new element: use `requestFocus`, tag with `data-tap-focus`, respect the two-tap return value.
- UI changes need a browser check (mobile + desktop). `npm run build` only proves code compiles.
