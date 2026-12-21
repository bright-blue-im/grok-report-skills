#!/usr/bin/env node
/**
 * Aggregates graphs/<id>/graph.json + planned/coming-soon entries + shared/theme/styles-catalog.json
 * into catalog.json at the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const GRAPHS_DIR = path.join(ROOT, "graphs");
const STYLES_PATH = path.join(ROOT, "shared", "theme", "styles-catalog.json");
const OUT_PATH = path.join(ROOT, "catalog.json");

const PLANNED_ENTRIES = [
  // Audience & Demographics (remaining)
  {
    id: "venue-audience-profile",
    name: "Venue Audience Profile",
    category: "Audience & Demographics",
    question: "What is the stated audience profile, footfall, and dwell estimate for exclusive-storefront venues?",
    status: "planned",
    dataReadiness: "venue-estimate",
    visualStyle: "Morphing Marimekko / Mosaic Grid",
    preferredPreview: "png",
    requiredTables: ["exclusive_storefront_venues", "exclusive_storefront_venue_machines"],
    disclaimers: ["Venue-level audience estimate only; not per-shopper measured data."]
  },
  {
    id: "calendar-year-heatmap",
    name: "Full-Year Daily Demand Calendar",
    category: "Audience & Demographics",
    question: "How does daily vend volume distribute across all 365 days of the year?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Calendar Domino Cascade + Weather Strip",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines"],
    disclaimers: []
  },
  {
    id: "age-band-mix",
    name: "Aggregate Age-Band Mix (Jan 2027)",
    category: "Audience & Demographics",
    question: "How do purchases distribute across aggregate shopper age bands?",
    status: "coming-soon",
    dataReadiness: "jan-2027",
    visualStyle: "Bar-Chart Race with Lead-Change Callouts",
    preferredPreview: "png",
    requiredTables: ["projected_session_demographics_2027"],
    disclaimers: ["Projected Jan 2027 data set — aggregate bands only with minimum cell size; not live today."]
  },
  {
    id: "gender-split-by-venue-type",
    name: "Aggregate Gender Split by Venue Type (Jan 2027)",
    category: "Audience & Demographics",
    question: "How does aggregate shopper gender mix vary across gyms, airports, and campuses?",
    status: "coming-soon",
    dataReadiness: "jan-2027",
    visualStyle: "Morphing Marimekko / Mosaic Grid",
    preferredPreview: "png",
    requiredTables: ["projected_session_demographics_2027"],
    disclaimers: ["Projected Jan 2027 data set — aggregate bands only; race, mood, and weight intentionally excluded."]
  },
  {
    id: "dwell-and-attention",
    name: "Dwell Time & Gaze Attention Funnel (Jan 2027)",
    category: "Audience & Demographics",
    question: "How do passers-by convert through approach, gaze attention, dwell, and purchase?",
    status: "coming-soon",
    dataReadiness: "jan-2027",
    visualStyle: "Animated Sankey / Flow River",
    preferredPreview: "gif",
    requiredTables: ["projected_session_demographics_2027"],
    disclaimers: ["Projected Jan 2027 sensor/camera data set; not live today."]
  },

  // Sales & Revenue (remaining)
  {
    id: "sales-pulse-minute",
    name: "Minute-by-Minute Sales Pulse",
    category: "Sales & Revenue",
    question: "How do drink and snack sales pulse minute-by-minute across the trading day with click drill-downs?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Streamgraph with Event Light-Beams",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines"],
    disclaimers: ["Currencies reported separately."]
  },
  {
    id: "daily-revenue-trend",
    name: "Daily Revenue & Units Trend",
    category: "Sales & Revenue",
    question: "What is the daily trajectory of gross revenue and unit sales by currency?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Calendar Domino Cascade + Weather Strip",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: ["Gross includes VAT unless before-VAT is requested; currencies kept separate."]
  },
  {
    id: "average-order-value",
    name: "Average Order Value (AOV) Trend",
    category: "Sales & Revenue",
    question: "How is average spend per completed order trending over time?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Bump Chart (Rank Ribbons)",
    preferredPreview: "png",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },

  // Venue & Machine Performance (remaining)
  {
    id: "top-venues-ranking",
    name: "Top Venues Bar-Chart Race",
    category: "Venue & Machine Performance",
    question: "Which venues lead the estate by units and gross revenue over the selected period?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Bar-Chart Race with Lead-Change Callouts",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: []
  },
  {
    id: "rate-of-sale-by-venue",
    name: "Rate of Sale by Venue (Units / Machine / Day)",
    category: "Venue & Machine Performance",
    question: "Which venues achieve the highest rate of sale per LIVE machine per calendar day?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Bar-Chart Race with Lead-Change Callouts",
    preferredPreview: "png",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: ["Denominator uses LIVE machines at each venue, not only machines with sales."]
  },
  {
    id: "machine-health-failures",
    name: "Machine Health & Vend Failure Monitor",
    category: "Venue & Machine Performance",
    question: "Which machines or venues have the most open temperature incidents or vend failures?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Isometric Machine Planogram Heatmap",
    preferredPreview: "png",
    requiredTables: ["events", "machineHealthSummaries", "vendingMachines", "venues"],
    disclaimers: []
  },

  // Product, Flavour & Basket (remaining)
  {
    id: "flavour-venue-concentration",
    name: "Flavour Venue Concentration vs. Network",
    category: "Product, Flavour & Basket",
    question: "Which flavours over-index at a specific venue (e.g., Manchester Airport) versus the estate average?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Bar-Chart Race with Lead-Change Callouts",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: ["Flavour parsed from product names."]
  },
  {
    id: "category-mix",
    name: "Category Mix Breakdown",
    category: "Product, Flavour & Basket",
    question: "How do units and revenue split across Energy, Hydration, Protein, Snacks, and Essentials?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Morphing Marimekko / Mosaic Grid",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "basket-copurchase",
    name: "Basket Co-Purchase Pairs",
    category: "Product, Flavour & Basket",
    question: "Which products are most frequently bought together in multi-line orders?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Co-Purchase Arc Constellation",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "price-vs-volume",
    name: "Price vs. Volume Elasticity Drift",
    category: "Product, Flavour & Basket",
    question: "How does unit volume relate to retail price across categories and SKUs?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Force-Bubble Drift (Price vs. Volume)",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "brand-category-share",
    name: "Brand Share of Category Shelf",
    category: "Product, Flavour & Basket",
    question: "What share of category units does a brand capture on estate machines that stock it?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Streamgraph with Event Light-Beams",
    preferredPreview: "gif",
    requiredTables: ["brandSalesSummaries", "brandPerfShelfDaily", "brands"],
    disclaimers: []
  },
  {
    id: "product-launch-ramp",
    name: "New Product Launch Ramp-Up",
    category: "Product, Flavour & Basket",
    question: "How quickly do newly launched SKUs accumulate unit sales from Day 1?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Bump Chart (Rank Ribbons)",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "products"],
    disclaimers: []
  },
  {
    id: "slot-planogram-performance",
    name: "Planogram Slot Performance",
    category: "Product, Flavour & Basket",
    question: "Which physical shelf rows and slot positions sell fastest inside a machine?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Isometric Machine Planogram Heatmap",
    preferredPreview: "gif",
    requiredTables: ["orderentries", "vendingSlots", "vendingMachines"],
    disclaimers: []
  },

  // Funnel & Media (remaining)
  {
    id: "ad-plays-vs-sales",
    name: "Ad Plays vs. Machine Sales Timeline",
    category: "Funnel & Media",
    question: "How do recorded ad play counts move alongside product sales over time?",
    status: "planned",
    dataReadiness: "partial",
    visualStyle: "Streamgraph with Event Light-Beams",
    preferredPreview: "gif",
    requiredTables: ["machinePlayCounts", "orders", "orderentries"],
    disclaimers: ["Ad plays are aggregate counts per machine, not yet tied directly to individual shopper sessions."]
  },
  {
    id: "offer-scans-clicks",
    name: "Partner Offer Scans & Click-Throughs",
    category: "Funnel & Media",
    question: "How many shoppers scan on-screen partner offers and click through by phase?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Sankey / Flow River",
    preferredPreview: "gif",
    requiredTables: ["partnerOfferScans", "partnerOfferClicks"],
    disclaimers: []
  },
  {
    id: "promo-redemptions",
    name: "Promo Code Redemptions & Lift",
    category: "Funnel & Media",
    question: "How many promo codes are redeemed over time and what discount lift do they generate?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Bar-Chart Race with Lead-Change Callouts",
    preferredPreview: "png",
    requiredTables: ["promoCodes", "promoCodeUsages", "orderentries"],
    disclaimers: []
  },

  // Growth & Cohorts
  {
    id: "weekly-trend-by-operator",
    name: "Weekly Volume Trend by Operator",
    category: "Growth & Cohorts",
    question: "How are weekly unit sales trending across top operators?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Bump Chart (Rank Ribbons)",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendors"],
    disclaimers: []
  },

  // Wave 2 Boardroom Animated Visual Idioms
  {
    id: "sankey-flow-river",
    name: "Category-to-Venue Sankey Flow River",
    category: "Wave 2 Boardroom Visuals",
    question: "How does gross revenue flow from Venue Types -> Product Categories -> Top Brands?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Sankey / Flow River",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: []
  },
  {
    id: "radial-24h-clock",
    name: "24-Hour Radial Demand Clock",
    category: "Wave 2 Boardroom Visuals",
    question: "What does the estate's 24-hour circadian sales pulse look like on a sweeping polar dial?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "24-Hour Radial Clock / Polar Burst",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "isometric-planogram",
    name: "Isometric 3D Machine Planogram",
    category: "Wave 2 Boardroom Visuals",
    question: "Which eye-level and lower-deck slots drive velocity and go out of stock fastest?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Isometric Machine Planogram Heatmap",
    preferredPreview: "gif",
    requiredTables: ["orderentries", "vendingSlots", "slotStockHistory"],
    disclaimers: []
  },
  {
    id: "bump-chart-ribbons",
    name: "Flavour & Brand Rank Ribbons (Bump Chart)",
    category: "Wave 2 Boardroom Visuals",
    question: "Which flavours or brands climbed or dropped in rank month by month?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Animated Bump Chart (Rank Ribbons)",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "copurchase-constellation",
    name: "Co-Purchase Arc Constellation",
    category: "Wave 2 Boardroom Visuals",
    question: "Which products orbit each other with the strongest multi-item basket affinity?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Co-Purchase Arc Constellation",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries"],
    disclaimers: []
  },
  {
    id: "ridgeline-joyplot",
    name: "Venue-Type Demand Ridge-Line Joyplot",
    category: "Wave 2 Boardroom Visuals",
    question: "How do hourly demand density curves compare across gyms, airports, campuses, and offices?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Ridge-Line Joyplot",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: []
  },
  {
    id: "marimekko-mosaic",
    name: "Morphing Category × Venue Marimekko Mosaic",
    category: "Wave 2 Boardroom Visuals",
    question: "How does category share scale simultaneously with total venue-segment revenue?",
    status: "planned",
    dataReadiness: "now",
    visualStyle: "Morphing Marimekko / Mosaic Grid",
    preferredPreview: "gif",
    requiredTables: ["orders", "orderentries", "vendingMachines", "venues"],
    disclaimers: []
  }
];

function loadReadyGraphs() {
  if (!fs.existsSync(GRAPHS_DIR)) return [];
  const entries = fs.readdirSync(GRAPHS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const ready = [];
  for (const dir of entries) {
    const metaPath = path.join(GRAPHS_DIR, dir, "graph.json");
    if (!fs.existsSync(metaPath)) continue;
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    ready.push({
      ...meta,
      entryHtml: meta.entryHtml || `graphs/${dir}/render.html`,
      querySql: meta.querySql || `graphs/${dir}/query.sql`,
      sampleData: meta.sampleData || `graphs/${dir}/sample-data.json`,
      previewPng: meta.previewPng || `graphs/${dir}/preview.png`,
      previewGif: meta.previewGif || `graphs/${dir}/preview.gif`
    });
  }
  return ready;
}

const stylesDoc = JSON.parse(fs.readFileSync(STYLES_PATH, "utf8"));
const readyGraphs = loadReadyGraphs();
const readyIds = new Set(readyGraphs.map((g) => g.id));

const mergedGraphs = [
  ...readyGraphs,
  ...PLANNED_ENTRIES.filter((g) => !readyIds.has(g.id))
];

const catalog = {
  version: "1.0.0",
  name: "Grok Report Skills",
  updatedAt: new Date().toISOString().slice(0, 10),
  counts: {
    total: mergedGraphs.length,
    ready: mergedGraphs.filter((g) => g.status === "ready").length,
    planned: mergedGraphs.filter((g) => g.status === "planned").length,
    comingSoon: mergedGraphs.filter((g) => g.status === "coming-soon").length,
    visualStyles: stylesDoc.styles.length
  },
  visualStyles: stylesDoc.styles,
  graphs: mergedGraphs
};

fs.writeFileSync(OUT_PATH, JSON.stringify(catalog, null, 2) + "\n");
console.log(`Built catalog.json: ${catalog.counts.ready} ready, ${catalog.counts.planned} planned, ${catalog.counts.comingSoon} coming-soon, ${catalog.counts.visualStyles} visual styles (total ${catalog.counts.total} graphs).`);
