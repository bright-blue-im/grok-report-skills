#!/usr/bin/env node
/**
 * Validates catalog.json, all ready graph folders, required files, JSON integrity,
 * preview assets (PNG + GIF < 800 KB), and checks for accidental UUID/secret leaks.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const errors = [];
const warnings = [];

function fail(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

const catalogPath = path.join(ROOT, "catalog.json");
if (!fs.existsSync(catalogPath)) {
  fail("Missing catalog.json. Run: node scripts/build-catalog.mjs");
} else {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  if (!Array.isArray(catalog.graphs) || catalog.graphs.length < 30) {
    fail(`catalog.json should list at least 30 graphs, found ${catalog.graphs?.length ?? 0}`);
  }
  if (!Array.isArray(catalog.visualStyles) || catalog.visualStyles.length !== 11) {
    fail(`catalog.json should list all 11 visual styles, found ${catalog.visualStyles?.length ?? 0}`);
  }

  const seenIds = new Set();
  const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  const SECRET_RE = /(bb_agt_|sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,})/;

  for (const g of catalog.graphs) {
    if (!g.id || !/^[a-z0-9-]+$/.test(g.id)) fail(`Invalid graph id: ${g.id}`);
    if (seenIds.has(g.id)) fail(`Duplicate graph id: ${g.id}`);
    seenIds.add(g.id);

    for (const req of ["name", "category", "question", "status", "dataReadiness", "visualStyle"]) {
      if (!g[req]) fail(`Graph ${g.id} missing required field: ${req}`);
    }

    if (g.status === "ready") {
      if (!["gif", "png"].includes(g.preferredPreview)) {
        fail(`Ready graph ${g.id} must specify preferredPreview ("gif" or "png")`);
      }

      const dir = path.join(ROOT, "graphs", g.id);
      const requiredFiles = ["graph.json", "query.sql", "sample-data.json", "render.html", "print.css", "preview.png", "preview.gif"];
      for (const f of requiredFiles) {
        const fp = path.join(dir, f);
        if (!fs.existsSync(fp)) {
          fail(`Ready graph ${g.id} missing file: graphs/${g.id}/${f}`);
        }
      }

      // Validate sample-data.json
      const samplePath = path.join(dir, "sample-data.json");
      if (fs.existsSync(samplePath)) {
        const raw = fs.readFileSync(samplePath, "utf8");
        try {
          const parsed = JSON.parse(raw);
          if (parsed.isSample !== true) fail(`graphs/${g.id}/sample-data.json must set "isSample": true`);
          if (!parsed.dateRange) fail(`graphs/${g.id}/sample-data.json missing "dateRange"`);
        } catch (e) {
          fail(`Invalid JSON in graphs/${g.id}/sample-data.json: ${e.message}`);
        }
        if (UUID_RE.test(raw)) fail(`Potential internal UUID found in graphs/${g.id}/sample-data.json`);
        if (SECRET_RE.test(raw)) fail(`Potential secret token found in graphs/${g.id}/sample-data.json`);
      }

      // Validate query.sql has no hardcoded UUIDs or secrets
      const sqlPath = path.join(dir, "query.sql");
      if (fs.existsSync(sqlPath)) {
        const sql = fs.readFileSync(sqlPath, "utf8");
        if (UUID_RE.test(sql)) fail(`Hardcoded UUID found in graphs/${g.id}/query.sql (use named parameters)`);
        if (SECRET_RE.test(sql)) fail(`Potential secret token found in graphs/${g.id}/query.sql`);
      }

      // Validate preview sizes
      const pngPath = path.join(dir, "preview.png");
      if (fs.existsSync(pngPath) && fs.statSync(pngPath).size < 2000) {
        fail(`graphs/${g.id}/preview.png looks unexpectedly small`);
      }
      const gifPath = path.join(dir, "preview.gif");
      if (fs.existsSync(gifPath)) {
        const bytes = fs.statSync(gifPath).size;
        if (bytes < 5000) fail(`graphs/${g.id}/preview.gif looks unexpectedly small (${bytes} bytes)`);
        if (bytes > 800 * 1024) fail(`graphs/${g.id}/preview.gif exceeds 800 KB limit (${(bytes / 1024).toFixed(1)} KB)`);
      }
    }
  }
}

// Check skills exist
for (const s of ["report-graph-catalog", "report-graph-render", "report-graph-author", "getting-started"]) {
  const sp = path.join(ROOT, "skills", s, "SKILL.md");
  if (!fs.existsSync(sp)) fail(`Missing skill: skills/${s}/SKILL.md`);
}

if (warnings.length) {
  console.log("WARNINGS:");
  for (const w of warnings) console.log("  -", w);
}
if (errors.length) {
  console.error(`VALIDATION FAILED (${errors.length} error(s)):`);
  for (const e of errors) console.error("  x", e);
  process.exit(1);
}

console.log("VALIDATION PASSED: 0 errors.");
