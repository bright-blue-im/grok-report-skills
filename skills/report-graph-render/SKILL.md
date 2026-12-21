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

3. **Render the animated version & PDF:**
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

4. **Visual QA before delivery:**
   Inspect the rendered PNG (and converted PDF page) visually to confirm there is no overlapping text, no clipped axis labels, readable contrast, and accurate headline figures.

5. **Deliver:**
   Present the interactive Page link (private by default), attach the preview image/GIF, and provide the PDF file path/attachment. Ask before sharing publicly or sending externally.
