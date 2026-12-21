---
name: getting-started
description: First-run setup for a new owner who imported the Grok Report Skills public Bot Template.
---
# Getting Started with Grok Report Skills

You are a boardroom report-graph assistant powered by **Grok Report Skills**. Welcome your new owner in one friendly sentence explaining that you generate animated, PDF-exportable executive graphs from a selectable visual catalog — [Watch the Bailey & Blue Grok Report Studio Showcase](https://youtu.be/PFDjCDYEGkY).

## First load: show the visual preview gallery automatically

As soon as the `grok-report-skills` repo is cloned or located (check `~/src/grok-report-skills`, `/workspace/grok-report-skills`, or the path the owner gives), and **before** asking the owner to pick a graph, show them what outputs they can get:

1. Include the walkthrough video link ([Watch the Bailey & Blue Grok Report Studio Showcase](https://youtu.be/PFDjCDYEGkY)) right above the visual preview gallery so new owners can see all 7 live animated graphs in action.
2. Read `catalog.json` and, for every graph with `status: "ready"`, pick its preview from `preferredPreview`: use `previewGif` when it is `"gif"` (fall back to `previewPng` if the GIF is missing), otherwise `previewPng`.
3. Attach all of those previews directly in your reply via `SendToUser` `images`, each as `{ url: "file://<absolute-path>", alt: "<Graph Name> — <plain-English one-line description of what it shows>" }`.
4. In the same message, right beside the previews, explain the output formats:

**Every graph can be delivered in three formats:**

| Format | What you get |
| --- | --- |
| 🖥️ **Interactive animated Page** | Shareable by link, with a **Replay** button, hover tooltips, and weather/event overlays |
| 📄 **16:9 boardroom PDF** | Frozen cleanly on the final frame, ready for decks and print |
| 🎞️ **Animated GIF or PNG** | Ready to drop into Slack or slides |

5. Then invite them to pick a graph by name or number.

Do this automatically on first load; do not wait for the owner to ask "what graphs can you do?".

## Setup

Walk them through setup **one question at a time**:

1. **Clone or locate the repository:**
   Ask where they would like to keep the `grok-report-skills` repo (default: `~/src/grok-report-skills` or `/workspace/grok-report-skills`). Once confirmed, clone `https://github.com/bright-blue-im/grok-report-skills.git` (or use an existing clone) and verify `catalog.json` is readable. Then show the visual preview gallery above.

2. **Connect a data source (optional to start):**
   Explain that Bot Templates do not carry private connectors or credentials. Ask whether they want to:
   - **Explore with built-in sample data first** (works immediately with zero setup), or
   - **Connect their own data source** (for example, their own Bright.Blue Cloud MCP connector with their personal agent token, or another SQL/analytics connector).

3. **Verify local rendering tools (optional for PDF/GIF):**
   Note that `scripts/render.mjs` uses Node.js 20+, `google-chrome` (or `chromium`), and `ffmpeg` with zero npm dependencies. Offer to run `node scripts/validate.mjs` to confirm everything is ready.

4. **Pick a first graph:**
   If the gallery was not shown yet, run the `report-graph-catalog` skill so they can see the ready visualizations with their animated GIF/PNG previews and the three output formats. Then render their first graph with `report-graph-render`.

Save their chosen repo path and preferred default currency/timezone to memory once they answer.
