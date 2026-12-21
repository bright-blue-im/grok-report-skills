---
name: report-graph-render
description: When the user selects a graph from the catalog to render with live AskBrightBlue (or custom) data as an animated Grok Bot Page plus a print-ready PDF.
---
# Report Graph Render

Generate an animated, boardroom-grade visualization and a matching final-frame PDF for any `status: "ready"` graph in `catalog.json`.

## Guardrails
- **Follow AskBrightBlue data rules:** Always bound fact-table queries with an explicit date range and operator/venue/machine scope. Keep currencies separate (never sum GBP and EUR). Never display raw UUIDs, internal IDs, or `masterCode`.
- **No fabricated demographics:** If the user asks for a `coming-soon` (Jan 2027) demographic graph, explain clearly that per-shopper demographic fields are not live yet and offer the closest `ready` venue-type or calendar-behaviour graph instead.
- **Always show date range & disclaimers:** Every rendered output must display its exact date range pill and any graph-specific disclaimer (e.g., *"Flavour parsed from product names"*, *"Venue-level estimate"*, or *"Sample data"*).
- **Preview before sharing:** Show the rendered preview/Page to the user for visual approval before sharing externally or making a Page public.

## Steps

1. **Read graph definition:**
   Open `graphs/<graph-id>/graph.json` and `graphs/<graph-id>/query.sql`. Confirm required parameters (date range, operator or venue scope, currency). If an essential parameter is ambiguous, ask one clarifying question.

2. **Query live data (or use sample data if requested):**
   - Run the parameterized `query.sql` through your connected data source (e.g., `query_brightblue`), keeping the user's original question verbatim in `question`.
   - Transform the query rows into the exact JSON schema shown in `graphs/<graph-id>/sample-data.json`, setting `"isSample": false` and populating `"dateRange"` and `"generatedAt"`.

3. **Context & Event Enrichment (automatic for time-series graphs):**
   For any graph with a time axis (`calendar-behaviour-signals`, `venue-type-audience-mix`, `fleet-replay-map`, or any graph whose `render.html` loads `shared/runtime/context-overlay.js`):
   - Run the context fetcher for the query's exact date range and region (no API keys needed):
     ```bash
     node scripts/fetch-context.mjs --start <YYYY-MM-DD> --end <YYYY-MM-DD> --region <UK|London|Manchester|Edinburgh|Glasgow|Belfast|Paris|...> --out outputs/<graph-id>-context.json
     # hourly graphs such as fleet-replay-map:
     node scripts/fetch-context.mjs --start <YYYY-MM-DD> --end <YYYY-MM-DD> --region London --hourly --out outputs/<graph-id>-context.json
     # or merge straight into the prepared data file (writes <data>.with-context.json):
     node scripts/fetch-context.mjs --start ... --end ... --region ... --merge /path/to/live-data.json
     ```
     It returns a `contextOverlay` block (schema: `shared/context/context-overlay.schema.json`) with real Open-Meteo weather, GOV.UK / Nager.Date public holidays, school-holiday bands from `shared/context/uk-eu-school-terms.json`, and auto-flagged heatwaves (≥ 28°C) and heavy rain (≥ 15 mm). The Open-Meteo archive ends at yesterday; clamp `--end` if the range includes today or the future.
   - Find the top 2–3 spike or dip dates in the sales series and run a targeted web search around each (e.g. *"<city> flight cancellations <date>"*, *"<city> rail strike <date>"*, *"<city> major concert OR match <date>"*). Add only **verified** events to `contextOverlay.events[]`, each with `category` (`travel_delay` or `major_event`), `label`, and a real `sourceUrl`. Never guess or invent an event or a cause.
   - Lift callouts (`liftPct` / `liftLabel`) must be computed from the queried data (event day vs. a comparable baseline), never estimated by eye.
   - Put the overlay under `"contextOverlay"` in the graph data JSON. Keep at most about 5 event pills so labels never collide; prefer the events that explain the biggest movements.

4. **Render the animated version & PDF:**
   - Write the prepared JSON payload into a temporary run file (never overwrite `sample-data.json` with private customer data).
   - Run:
     ```bash
     node scripts/render.mjs <graph-id> --data /path/to/live-data.json --out outputs/<graph-id>-<YYYY-MM-DD>
     ```
     This produces:
     - Final-frame landscape **PDF** (`outputs/<graph-id>-<YYYY-MM-DD>.pdf`)
     - High-resolution **PNG** preview
     - Optional animated **GIF** loop
   - For interactive sharing in Grok Bot, also publish a **Grok Bot Page** (keeping it private until the user reviews and approves sharing) that mirrors the animated visualization and includes a **Replay** button.

5. **Visual QA before delivery:**
   Inspect the rendered PNG (and converted PDF page) visually to confirm there is no overlapping text, no clipped axis labels, readable contrast, and accurate headline figures.

6. **Deliver:**
   Present the interactive Page link (private by default), attach the preview image/GIF, and provide the PDF file path/attachment. Remind the user of the three formats: interactive animated Page (shareable by link), 16:9 boardroom PDF, and animated GIF or PNG for Slack or slides. Ask before sharing publicly or sending externally.
