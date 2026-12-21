# Grok Report Skills

Boardroom-grade, animated, PDF-exportable report graphs and Grok Bot skills designed for **AskBrightBlue** (and adaptable to any SQL/analytics connector).

**Watch the Showcase:** [Watch the Bailey & Blue Grok Report Studio Showcase](https://youtu.be/PFDjCDYEGkY) — 2:53 walkthrough of all 7 live animated graphs and customizing any graph with your own data.

## What This Repo Gives You
- **Selectable Graph Catalog (`catalog.json`):** AskBrightBlue (or any Grok Bot) reads `catalog.json` to answer *"What visualizations can you build?"* with status badges and inline example previews (`.gif` for animated charts, `.png` for static views).
- **6 Ready-to-Run Starter Graphs (`graphs/`):** Self-contained, dark boardroom HTML/SVG animated visualizations with deterministic frame capture (`?t=0..1`), Replay controls, always-visible date ranges, and print-ready PDF stylesheets.
- **11 Boardroom Visual Styles (`shared/theme/styles-catalog.json`):** A curated library of animated visual idioms — Sankey flow rivers, streamgraphs with event light-beams, bar-chart races, UK fleet replay maps, radial 24-hour clocks, isometric planograms, bump charts, ridge-line joyplots, and more.
- **Zero-Dependency Renderer (`scripts/render.mjs`):** Uses installed `google-chrome` and `ffmpeg` to generate 640×360 `preview.png`, smooth looping `preview.gif`, and crisp landscape PDFs in `outputs/`.
- **Context & Event Overlay (`shared/context/`, `shared/runtime/context-overlay.js`, `scripts/fetch-context.mjs`):** A shared layer that draws shaded school-holiday bands, category-coloured event light-beams with lift callouts, and a temperature/rain weather ribbon over time-series graphs. `scripts/fetch-context.mjs` builds the overlay from real Open-Meteo weather, GOV.UK / Nager.Date public holidays and curated UK/EU school-term windows.
- **Three output formats for every graph:** an interactive animated Page (shareable by link, with Replay, hover tooltips and weather/event overlays), a 16:9 boardroom PDF frozen on the final frame, and an animated GIF or PNG for Slack or slides.
- **Portable Skills + Public Bot Template (`skills/`, `template/`):** Ready to install into your own Grok Bots or share with other Grok Bot users via a Public Bot Template link.

## Ready Starter Graphs

| Graph ID | Name | Visual Style | Data Readiness | Preferred Preview |
|---|---|---|---|---|
| `flavour-leaderboard` | Flavour Leaderboard | Bar-Chart Race with Lead-Change Callouts | Now (parsed from product names) | `preview.gif` |
| `venue-type-audience-mix` | Venue-Type Audience Mix | Streamgraph with Event Light-Beams | Now (inferred from venue type) | `preview.gif` |
| `calendar-behaviour-signals` | Calendar & Weather Behaviour Signals | Calendar Timeline + Event Light-Beams + Weather Strip | Now | `preview.gif` |
| `hour-by-weekday-heatmap` | Hour × Weekday Demand Heatmap | Glowing 7×24 Matrix + Peak Callouts | Now | `preview.gif` |
| `shopper-session-funnel` | Shopper Session Funnel | Animated Sankey / Flow River | Now | `preview.gif` |
| `fleet-replay-map` | UK Fleet Sales Replay | UK Animated Sales Replay + Synced Stacked Bars | Now | `preview.gif` |

See `catalog.json` for the full 35-item catalog covering all 28 core AskBrightBlue reports, the 3 January 2027 aggregate-demographic placeholders, and Wave 2 boardroom visualizations.

> **Important Demographic Data Note:** AskBrightBlue does not store individual shopper demographics (age, gender, etc.) today. Current audience views use venue-type patterns or venue-level audience estimates. Aggregate-only age/gender/dwell graphs are cataloged as `coming-soon` for the projected January 2027 sensor/data release; race, mood, and weight are intentionally excluded on privacy grounds.

## 11 Boardroom Animated Visual Styles
1. **Animated Sankey / Flow River** — glowing Bezier ribbons + pulsing particles (`shopper-session-funnel`)
2. **24-Hour Radial Clock / Polar Burst** — sweeping circular demand dial (`radial-24h-clock`)
3. **Isometric Machine Planogram Heatmap** — 3D-tilted shelf velocity grid (`isometric-planogram`)
4. **Bar-Chart Race with Lead-Change Callouts** — interpolating rank bars + momentum badges (`flavour-leaderboard`)
5. **Animated Bump Chart (Rank Ribbons)** — weaving rank ribbons over weeks (`bump-chart-ribbons`)
6. **Force-Bubble Drift (Price vs. Volume)** — bubbles with motion trails (`price-vs-volume`)
7. **Streamgraph with Event Light-Beams** — flowing areas + glowing vertical event beams (`venue-type-audience-mix`)
8. **Co-Purchase Arc Constellation** — radial nodes + basket affinity arcs (`copurchase-constellation`)
9. **Ridge-Line Joyplot** — layered density waves (`ridgeline-joyplot`)
10. **Morphing Marimekko / Mosaic Grid** — 2D proportional tiles (`marimekko-mosaic`)
11. **Calendar Domino Cascade + Weather Strip** — cascading daily cells + weather/event strip (`calendar-behaviour-signals`)

## Quick Start

```bash
# 1. Rebuild catalog.json from graphs/*/graph.json + planned catalog
node scripts/build-catalog.mjs

# 2. Render preview.png, preview.gif, and outputs/<id>.pdf for all ready graphs
node scripts/render.mjs --all

# 3. Render a single graph
node scripts/render.mjs flavour-leaderboard

# 4. Validate catalog schema, required files, and previews
node scripts/validate.mjs
```

**Requirements:** Node.js 20+, `google-chrome` (or `chromium`), and `ffmpeg`. No `npm install` required.

## Context & Event Overlay

Time-series graphs can carry a `contextOverlay` block in their data JSON (schema: `shared/context/context-overlay.schema.json`):

- `weather` — daily or hourly temperature and precipitation (drawn as a bottom ribbon).
- `bands` — shaded school holidays, half terms and travel periods with top tags (`shared/context/uk-eu-school-terms.json` holds reference windows for England & Wales, Scotland, Northern Ireland and France Zones A/B/C for 2025–2027).
- `events` — vertical light-beams coloured by category (`weather`, `holiday`, `travel_delay`, `major_event`) with optional `liftPct` / `liftLabel` callouts and `sourceUrl`.

Build one for any date range and region (no API keys, no npm dependencies):

```bash
node scripts/fetch-context.mjs --start 2026-06-20 --end 2026-06-30 --region London --out outputs/context-london.json
node scripts/fetch-context.mjs --start 2026-06-26 --end 2026-06-26 --region London --hourly
node scripts/fetch-context.mjs --start 2026-04-01 --end 2026-04-30 --region Glasgow --merge path/to/graph-data.json
```

`shared/runtime/context-overlay.js` renders the overlay in the browser and is wired into `calendar-behaviour-signals` and `venue-type-audience-mix`; `fleet-replay-map` has a hook that draws hourly weather and flight/rail delay callouts when `contextOverlay` is present. Travel delays and major events are added only after they are verified (for example by web search) and carry a source link.

## How AskBrightBlue Uses This Repo
1. **Catalog discovery (`skills/report-graph-catalog/SKILL.md`):** When asked *"What visualizations can you build?"*, the bot reads `catalog.json` and attaches each ready graph's preferred preview (`preview.gif` or `preview.png`) directly in its reply.
2. **Live rendering (`skills/report-graph-render/SKILL.md`):** When a user picks a graph, the bot runs the graph's `query.sql` through its Bright.Blue connector (enforcing date filters, currency separation, and no internal IDs), injects the JSON into `render.html`, publishes an interactive Grok Bot Page, exports a final-frame PDF via `scripts/render.mjs`, and shows a preview before anything is shared.
3. **Authoring new graphs (`skills/report-graph-author/SKILL.md`):** Step-by-step recipe to add a new folder under `graphs/<id>/`, render its previews/PDF, and update `catalog.json`.

## Sharing With Other Grok Bot Users
Grok Bot **Bot Templates** share instructions, skills, and routines by link (including public links you can post on X), while **GitHub** holds the renderer code, sample data, and previews (since Bot Templates do not bundle custom code or custom MCP connectors):

1. Keep this repository public on GitHub (`bright-blue-im/grok-report-skills`).
2. Follow `template/bot-template.md` to publish a Public Bot Template containing the 4 skills (including `getting-started`).
3. Share the Bot Template link — recipients click **Add to Grok Bot**, and `getting-started` walks them through cloning this repo and connecting their own data source.
4. Share individual finished reports as **Grok Bot Pages** (`pages.grok.bot`) plus the generated **PDF**.

## Privacy & Public Safety
All `sample-data.json` files in this repository contain **synthetic, clearly labeled sample data**. Never commit real customer PII, API tokens, or internal operator UUIDs.
