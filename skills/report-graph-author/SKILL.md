---
name: report-graph-author
description: When adding a new animated report graph to grok-report-skills, updating catalog.json, and generating its preview.png, preview.gif, and PDF.
---
# Report Graph Author

Add a new self-contained, deterministic animated visualization to `graphs/<graph-id>/` and register it in `catalog.json`.

## Steps

1. **Pick a kebab-case ID and visual style:**
   Check `shared/theme/styles-catalog.json` for the 11 boardroom animated visual styles and `catalog.json` for any existing `planned` entry you are promoting to `ready`.

2. **Create `graphs/<graph-id>/` with these required files:**
   - `graph.json` — metadata: `id`, `name`, `category`, `question`, `status: "ready"`, `dataReadiness`, `visualStyle`, `preferredPreview` (`"gif"` for animated, `"png"` for static), `previewPng`, `previewGif`, `requiredTables`, `disclaimers`.
   - `query.sql` — clean, parameterized SQL following AskBrightBlue rules (no hardcoded private UUIDs, always time-bounded).
   - `sample-data.json` — realistic, clearly labeled synthetic sample data (`"isSample": true`, zero PII).
   - `render.html` — standalone HTML/SVG using `../../shared/theme/theme.css` and `../../shared/runtime/graph-runtime.js`. Must include:
     - Always-visible date-range pill and sample badge (when `isSample` is true)
     - **Replay** button (`id="gr-replay"`)
     - Deterministic timeline rendering via `GrokReport.initGraph({ durationMs, render(t) })` so `?static=1` renders the crisp final frame and `?t=0..1` renders any intermediate frame.
   - `print.css` — graph-specific `@media print` refinements (if needed beyond `shared/theme/theme.css`).

3. **Build catalog, render previews & PDF, and validate:**
   ```bash
   node scripts/build-catalog.mjs
   node scripts/render.mjs <graph-id>
   node scripts/validate.mjs
   ```

4. **Visual QA (mandatory):**
   Open `graphs/<graph-id>/preview.png` and the rendered PDF (converted via `pdftoppm -png`) and inspect them visually. Confirm:
   - Zero overlapping labels or clipped numbers
   - Strong dark-mode contrast and clean typography (max 2–3 fonts)
   - `preview.gif` is smooth and under 800 KB.

## Adding the Context & Event Overlay (time-series graphs)

Any graph with a date or hour axis can reuse the shared overlay instead of drawing its own bands, beams and weather strip:

1. Include `<script src="../../shared/runtime/context-overlay.js"></script>` after `graph-runtime.js`.
2. Put a `contextOverlay` block in the data JSON (schema: `shared/context/context-overlay.schema.json`). Generate real context with `node scripts/fetch-context.mjs --start ... --end ... --region ...`.
3. Give each time point an ISO `date` (or `hour`), build a date → x scale with `GrokContextOverlay.scaleFromAnchors([{ date, x }])`, then call:
   ```js
   const overlay = GrokContextOverlay.create(svg, data.contextOverlay, {
     xOfDate,                                  // or xOfHour for hourly graphs
     plot: { left, right, top, bottom },
     pillTop: 6,                               // y of the event callout pills
     bandTagsInside: true, bandTagY: ...,      // where band tags sit
     beamDots: true, yOfDate: (ev) => ...,     // optional dot on the series
     weather: { y, height, title }             // optional weather ribbon
   });
   // inside render(t): overlay.setReveal(currentScanX)  (Infinity = final frame)
   ```
4. The overlay draws shaded school-holiday bands with tags, category-coloured light-beams (`weather`, `holiday`, `travel_delay`, `major_event`) with lift pills, and a temperature/rain ribbon. It lays pills out without overlap and shows the final state for `?static=1` and print.
5. Re-render and inspect the preview and PDF as usual.
