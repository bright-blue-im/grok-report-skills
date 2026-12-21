#!/usr/bin/env node
/**
 * Validates catalog.json, all ready graph folders, required files, JSON integrity,
 * preview assets (PNG + GIF < 800 KB), and checks for accidental UUID/secret leaks.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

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


// ---- Context & Event Overlay layer ----
{
  const need = [
    "shared/context/context-overlay.schema.json",
    "shared/context/uk-eu-school-terms.json",
    "shared/runtime/context-overlay.js",
    "scripts/fetch-context.mjs"
  ];
  for (const f of need) if (!fs.existsSync(path.join(ROOT, f))) fail("Missing context overlay file: " + f);

  const schemaPath = path.join(ROOT, "shared/context/context-overlay.schema.json");
  if (fs.existsSync(schemaPath)) {
    try {
      const sch = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
      for (const k of ["weather", "bands", "events"]) if (!sch.properties?.[k]) fail("context-overlay.schema.json missing property: " + k);
    } catch (e) { fail("Invalid JSON in context-overlay.schema.json: " + e.message); }
  }

  const termsPath = path.join(ROOT, "shared/context/uk-eu-school-terms.json");
  if (fs.existsSync(termsPath)) {
    try {
      const terms = JSON.parse(fs.readFileSync(termsPath, "utf8"));
      const D = /^\d{4}-\d{2}-\d{2}$/;
      for (const key of ["england-wales", "scotland", "northern-ireland", "france-a", "france-b", "france-c"]) {
        const reg = terms.regions?.[key];
        if (!reg || !Array.isArray(reg.bands) || !reg.bands.length) { fail("uk-eu-school-terms.json missing region " + key); continue; }
        let prevEnd = "";
        for (const b of reg.bands) {
          if (!b.label || !D.test(b.start) || !D.test(b.end)) fail("uk-eu-school-terms.json " + key + ": bad band " + JSON.stringify(b));
          else if (b.start > b.end) fail("uk-eu-school-terms.json " + key + ": " + b.label + " starts after it ends");
          else if (b.start <= prevEnd) fail("uk-eu-school-terms.json " + key + ": " + b.label + " overlaps the previous band");
          if (!["half_term", "school_holiday", "travel_period", "other"].includes(b.kind)) fail("uk-eu-school-terms.json " + key + ": " + b.label + " has invalid kind " + b.kind);
          prevEnd = b.end;
        }
        const years = new Set(reg.bands.flatMap((b) => [b.start.slice(0, 4), b.end.slice(0, 4)]));
        for (const y of ["2025", "2026", "2027"]) if (!years.has(y)) fail("uk-eu-school-terms.json " + key + ": no bands covering " + y);
      }
    } catch (e) { fail("Invalid JSON in uk-eu-school-terms.json: " + e.message); }
  }

  for (const f of ["shared/runtime/context-overlay.js", "scripts/fetch-context.mjs"]) {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) continue;
    try {
      execFileSync(process.execPath, ["--check", fp], { stdio: "pipe" });
    } catch (e) { fail("Syntax error in " + f + ": " + String(e.stderr || e.message).split("\n")[0]); }
    const src = fs.readFileSync(fp, "utf8");
    if (/^\s*import .* from ["'](?!node:)/m.test(src)) fail(f + " imports a non-builtin module (must stay zero-dependency)");
  }

  // Any contextOverlay embedded in sample data must satisfy the basic shape.
  const CATS = ["weather", "holiday", "travel_delay", "major_event", "other"];
  for (const dir of fs.readdirSync(path.join(ROOT, "graphs"))) {
    const sp = path.join(ROOT, "graphs", dir, "sample-data.json");
    if (!fs.existsSync(sp)) continue;
    let d; try { d = JSON.parse(fs.readFileSync(sp, "utf8")); } catch { continue; }
    const co = d.contextOverlay;
    if (!co) continue;
    if (!co.start || !co.end) fail("graphs/" + dir + ": contextOverlay missing start/end");
    for (const b of co.bands || []) if (!b.label || !b.start || !b.end || b.start > b.end) fail("graphs/" + dir + ": invalid contextOverlay band " + JSON.stringify(b));
    for (const e of co.events || []) {
      if (!e.label || !CATS.includes(e.category)) fail("graphs/" + dir + ": invalid contextOverlay event " + JSON.stringify(e));
      if (!e.date && e.hour === undefined && e.at === undefined) fail("graphs/" + dir + ": contextOverlay event " + e.label + " needs date, hour or at");
    }
    const html = fs.readFileSync(path.join(ROOT, "graphs", dir, "render.html"), "utf8");
    if (!html.includes("context-overlay.js")) fail("graphs/" + dir + ": has contextOverlay data but render.html does not load shared/runtime/context-overlay.js");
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
