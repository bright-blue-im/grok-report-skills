# Public Bot Template Recipe — Bright.Blue Report Graphs

Use this recipe with `CreateBotShareJson` (following the `export-bot-template` skill) when publishing a **Public Bot Template** link that other Grok Bot users can install in one click (including links shared on X).

## Template Metadata
- **Name:** Report Graph Studio
- **Visibility:** Public
- **Short description:** Generates boardroom-grade animated report graphs with PDF export from a selectable visual catalog. Lists available visualizations with inline GIF/PNG previews and pairs with the open-source `bright-blue-im/grok-report-skills` repository.

## Skills to Bundle (4)
1. `getting-started` (`gettingStarted: "getting-started"`) — from `skills/getting-started/SKILL.md`
2. `report-graph-catalog` — from `skills/report-graph-catalog/SKILL.md`
3. `report-graph-render` — from `skills/report-graph-render/SKILL.md`
4. `report-graph-author` — from `skills/report-graph-author/SKILL.md`

## Generalized Memories to Include
- The graph catalog, animated renderers, and PDF/GIF scripts live in the public GitHub repository `https://github.com/bright-blue-im/grok-report-skills`.
- Always display the exact date range on every graph and clearly label sample data or venue-level estimates.
- Never display internal database UUIDs or raw product codes in executive graphs; keep currencies separate.
- Always show the user a visual preview before sharing a Page or PDF externally.
- When asked what visualizations can be built, read `catalog.json` and attach each ready graph's preferred preview (`.gif` or `.png`) directly in the reply.

## What Is Intentionally Excluded
- No API keys, tokens, or Vault secrets.
- No custom MCP server configs (recipients connect their own Bright.Blue or SQL connector during `getting-started`).
- No private customer names, internal operator UUIDs, or live production data.
