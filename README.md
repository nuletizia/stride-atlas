# Stride Atlas

**Connect Strava, get one page that answers the only question that matters: am I actually getting fitter?**

Strava tells you what you did. Stride Atlas tells you whether it's working. It takes your run
history and turns it into one simple screen that compares you against *you*: how your pace, heart
rate and distance have changed, when you were at your fittest, this week against your best week.
The full detail is one tap away.

### [**→ Try the live demo**](https://stride.letizia.tech/demo) (sample data, no login)

<img src="public/screenshots/overview.png" alt="Stride Atlas dashboard: a race bib with 1203 kilometres in 130 runs, three trend figures, and blocks for fitness duel, pace trend, run atlas and personal records">

<sub><b>The first screen.</b> Your distance as a race bib, and what changed in plain figures:
<i>27 s/km faster, 3.3 bpm lower, 2.9 km longer</i>. Below it, nine blocks with one finding and one
picture each. Pick a time range (3M, 6M, 1Y, all or custom dates), tap a block to open its full
panel, or a run to open its card.</sub>

<table>
<tr>
<td width="50%" valign="top">
<img src="public/screenshots/run-cards.png" alt="Run Cards panel with one card expanded: a 10 km run at 5:06/km, compared against 21 similar runs on a peer spread bar">
</td>
<td width="50%" valign="top">
<img src="public/screenshots/aerobic-efficiency.png" alt="Aerobic Efficiency scatter plot: every run plotted by average heart rate against pace, the recent half of the history drawn as a solid shaded region and the earlier half as a dashed one, with an arrow between their averages">
</td>
</tr>
<tr>
<td valign="top"><sub><b>Run Cards.</b> Click any run to expand it against a cohort of
<i>similar</i> runs. Here a 10 km at <code>5:06/km</code> is 35s/km faster than the
average of its 21 peers, with the peer spread drawn as a bar and each comparison run
one click away.</sub></td>
<td valign="top"><sub><b>Aerobic Efficiency.</b> Every run as heart rate × pace. Dots drift
<b>up-left</b> as you get fitter: faster at a lower HR. The selected window (solid) is
compared with the same-length window before it (dashed), or split in half when it covers your
whole history, as here. Each shaded region
holds the middle half of its runs, and the arrow joins their averages. Cards below split the
story by workout type. Click a dot to jump to that run's card.</sub></td>
</tr>
</table>

<img src="public/screenshots/showdown.png" alt="Showdown: two 10 km runs side by side as cards, the May run winning on stamina 1.51 to 1.43, with percentile bars for pace, distance, heart rate, efficiency and stamina">

<sub><b>Showdown.</b> Pick any two runs and put them head to head. The winner is decided by the
metric you choose (stamina by default, which adjusts for distance), and every bar is a
percentile among your own runs, so a longer bar is always better. Open it with <b>Compare</b>
on an expanded run card, or share it as a <code>?vs=a,b</code> link.</sub>

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Strava API](https://img.shields.io/badge/Strava-API-FC4C02?logo=strava&logoColor=white)](https://developers.strava.com)
[![Vercel](https://img.shields.io/badge/Deployed-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

---

## The problem it solves

A year of running leaves you with hundreds of activities and no answer. Individual runs are
noisy: you were tired, it was hot, the route had hills. Weekly totals only measure volume, not
fitness. And a PR is a single lucky day, not a trend.

What you actually want is a **like-for-like comparison** — this run against runs of the same
kind and distance, this month's heart rate against last month's at the *same* pace. That's the
whole design brief.

## What each panel answers

| Panel | The question it answers |
|---|---|
| **Run Atlas** | What does a year of training look like? Every run as one calendar cell, sized by distance, colored by intensity. |
| **Run Cards** | Was *this* run good? Each run ranked against a cohort of similar runs, with the peer spread drawn out. |
| **Personal Records** | What are my best rolling splits from 1K to the marathon, and when did they move? |
| **Trend Ribbons** | Is my pace improving *per workout type*? Easy days and hard days get their own trend. |
| **Aerobic Efficiency** | Is my heart rate falling at the same pace? The single clearest fitness signal here. |
| **Aerobic Durability** | Can I hold pace as distance goes up? Distance × pace, this period against the one before, split by workout type. |
| **Fitness Duel** | When was I fittest? Every run duels similar runs from every other month (or quarter, half year, year), and each period scores the share of duels it won. Follows the time range. |
| **Week Comparator** | How does this week stack up against my best week, on distance, runs and time? |
| **Season Arc** | Am I ahead of where I was this time last year? |

Training for something specific? Pick a **Focus** in Settings (pace, distance, efficiency or stamina) and the trend, Fitness
Duel and strongest runs all follow it. The [metrics page](https://stride.letizia.tech/metrics) explains how each number is defined.

Click a dot, bar or calendar cell in any full panel and the matching run card opens. From an expanded card, **Compare** opens a
Showdown against your previous best, your last attempt, or any run you pick.

## How it works

```mermaid
flowchart LR
    S["Strava OAuth<br/>/athlete/activities"] --> T
    F["Strava export<br/>FIT · TCX · GPX · CSV"] --> I["scripts/ingest.mjs"]
    I --> R[("data/runs.json")]
    R --> T["lib/ingest-runtime.js<br/>summaryToRun · inferType<br/>clusterRoutes · buildStrideData"]
    T --> D["STRIDE_DATA<br/>runs · routes · weeks"]
    D --> P["9 panels<br/>cross-linked"]
```

Two sources, one shape. A Strava login and an offline export of your own files both converge on
the same `STRIDE_DATA` structure, so every panel is written once and works either way.

A few decisions worth knowing about:

- **Intensity is inferred, not tagged.** Each run is classified `easy / moderate / hard / long /
  race / recovery` from heart rate relative to your max, with distance and title as fallbacks.
  Change your HR max in Settings and the labels re-shuffle live, no refetch.
- **Routes are clustered from GPS**, not names: runs starting within 300m of each other are
  treated as the same route, or within 500m if their distances are inside 15%, which lets Run Cards compare a run against others on the same route.
- **Peers are matched, not averaged.** A run is only compared against runs of the same type
  within a similar distance band, so an easy 5K is never scored against a long run.
- **Stopped time is handled explicitly.** Runs where a large share of elapsed time was spent
  standing still (red lights, pauses) can be excluded in bulk with a tunable threshold, so city
  running doesn't poison the trends.
- **Units convert at display time.** The data layer is always km, min/km, minutes and meters.
  The km/mi and °C/°F toggles are pure presentation.

## Quick start

```bash
npm install
npm run dev      # http://localhost:3000/demo works immediately, no env vars needed
```

`/demo` renders from the bundled `data/runs.json`, which is enough to develop every panel.

<details>
<summary><b>Use your own Strava export (offline, no API keys)</b></summary>

Request your archive from [Strava → Settings → My Account → Download or Delete Your
Account](https://www.strava.com/athlete/delete_your_account), then:

```bash
# unzip the export into activities/strava/
#   activities.csv + activities/*.fit.gz / *.tcx.gz / *.gpx.gz
npm run ingest   # parses your files → data/runs.json
npm run dev
```

See [`SETUP.md`](./SETUP.md) for the full options: HR max tuning, reverse-geocoded route names,
and manual route renames.

</details>

<details>
<summary><b>Connect live Strava accounts (OAuth)</b></summary>

1. Create an app at [strava.com/settings/api](https://www.strava.com/settings/api) and note the
   Client ID and Client Secret.
2. `cp .env.example .env.local` and fill in `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`,
   `STRAVA_REDIRECT_URI`, `SESSION_SECRET` (`openssl rand -hex 32`) and `PUBLIC_APP_URL`.
3. Set the **Authorization Callback Domain** on your Strava app to your host (domain only, no
   protocol or path).
4. `npm run dev`, then click *Connect with Strava*.

Deploying to Vercel is the same list: import the repo, set those five environment variables, add
the production domain to Strava's callback list.

Live mode uses Strava's activity *summaries* only (one API call, cached in memory for an hour
per athlete). Personal Records that need per-activity streams are gated off until that data is
fetched, and the panel says so rather than showing wrong numbers.

</details>

## Privacy

No database, and no activity data stored server-side. Strava tokens live in an encrypted,
`httpOnly` iron-session cookie and are refreshed transparently; your runs are fetched, shaped and
cached in memory for an hour, then gone on the next cold start. The full policy is at
[`/privacy`](https://stride.letizia.tech/privacy).

The committed `data/runs.json` used by `/demo` is a real run history with the athlete profile,
route names and GPS coordinates stripped out.

## Project layout

```
app/
  page.jsx                  landing; logged-in users redirect to /app
  app/page.jsx              the real dashboard (session required)
  demo/page.jsx             same dashboard, bundled sample data
  api/auth/strava/          OAuth initiate + callback
  api/runs/                 fetch + transform Strava activities (cached 1h)
  globals.css               base styles for the full panels
components/                 Dashboard + 9 full panels
  overview/                 first screen: bib, nine blocks, simple charts
lib/
  ingest-runtime.js         pure transforms shared by the API route and the CLI
  shared.jsx                contexts, hooks, formatters
  overview.js, signals.js   numbers behind the first screen
  strava.js                 Strava API client
  session.js                iron-session wrapper
scripts/ingest.mjs          offline: FIT/TCX/GPX → data/runs.json
```

Colors and type are CSS variables in `app/bib.css`. Units, time range, maximum heart rate and
excluded runs live behind **Settings** at the top of the dashboard.

For an architectural deep-dive, see [`CLAUDE.md`](./CLAUDE.md).

## License

[MIT](./LICENSE). Use it, fork it, run your own copy. The Strava name and logos are Strava's
trademarks and are not covered by this license.

## Credits

Built by [Nunzio Alexandro Letizia](https://letizia.tech). Powered by the
[Strava API](https://developers.strava.com).
