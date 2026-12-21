---
name: report-graph-catalog
description: When the user asks what visualizations, charts, or report graphs can be built or asks to browse available animated graphs with previews.
---
# Report Graph Catalog

Answer *"What visualizations can you build?"* or *"What graphs can you create?"* by reading `catalog.json` from the `grok-report-skills` repository and showing real example previews directly in your response.

## Steps

1. **Locate and read `catalog.json`.**
   Check the configured repo path (default `~/src/grok-report-skills/catalog.json` or `/workspace/grok-report-skills/catalog.json`). Never invent graph IDs or claim a planned/coming-soon graph is already ready.

2. **Group graphs by readiness:**
   - **Ready now (`status: "ready"`):** Graphs that can be generated immediately with live or sample data.
   - **Planned (`status: "planned"`):** Cataloged designs and Wave 2 boardroom visual styles ready to be authored on request.
   - **Coming soon (`status: "coming-soon"`):** Projected January 2027 aggregate demographic graphs (never claim these exist in today's data).

3. **Select each ready graph's preferred preview:**
   For every graph with `status === "ready"`:
   - Read `preferredPreview` (`"gif"` or `"png"`).
   - If `preferredPreview === "gif"`, use `previewGif` (falling back to `previewPng` only if the GIF is missing).
   - If `preferredPreview === "png"`, use `previewPng`.
   - Resolve the path to an absolute `file://` URL on the local machine or box.

4. **Include the example previews directly in your response:**
   - Attach every ready graph's selected preview (`.gif` or `.png`) directly in your reply via `SendToUser` `images` (each entry: `{ url: "file://<abs-path>", alt: "<Graph Name> — <one-line description>" }`).
   - Right beside the previews, state the output formats clearly:

     **Every graph can be delivered in three formats — say which one you want beside each preview:**

     | Format | What you get |
     | --- | --- |
     | 🖥️ **Interactive animated Page** | Shareable by link, with a **Replay** button, hover tooltips, and weather/event overlays |
     | 📄 **16:9 boardroom PDF** | Frozen cleanly on the final frame, ready for decks and print |
     | 🎞️ **Animated GIF or PNG** | Ready to drop into Slack or slides |

   - In the message text, list each ready graph with:
     - **Name** and `id`
     - **Visual style** (e.g., *Animated Sankey / Flow River*, *Streamgraph with Event Light-Beams*)
     - **Question it answers** and any required disclaimer (e.g., *estimated from product names*, *venue-level estimate*)
   - Mention that time-series graphs can carry a **Context & Event Overlay** (real weather from Open-Meteo, bank holidays, school-holiday bands, and verified travel delays or major events) — see `skills/report-graph-render/SKILL.md`.
   - Summarize the **Planned** (including the 11 boardroom visual styles) and **Coming soon (Jan 2027)** items concisely so the user can either pick a ready graph to run now or ask you to build a planned one next.
   - If the user specifically asks for an interactive gallery, you may also publish a Grok Bot Page embedding the previews and catalog table.

5. **Invite selection:**
   End by asking which graph ID(s) and date range (and operator/venue scope, if applicable) they want rendered.
