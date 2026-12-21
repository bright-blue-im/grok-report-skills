#!/usr/bin/env node
/**
 * fetch-context.mjs — build a Context & Event Overlay for a report graph.
 *
 * Zero dependencies (native fetch, Node 20+). No API keys.
 *
 * Usage:
 *   node scripts/fetch-context.mjs --start 2026-06-20 --end 2026-06-30 --region London [--hourly]
 *        [--out outputs/context-london.json] [--merge graphs/<id>/data.json] [--school-region england-wales]
 *        [--no-school] [--heatwave 28] [--heavy-rain 15] [--max-weather-events 4]
 *
 * Sources:
 *   - Weather: Open-Meteo Historical Weather API (archive-api.open-meteo.com), CC BY 4.0
 *   - UK public holidays: GOV.UK bank holidays feed (gov.uk/bank-holidays.json), Open Government Licence
 *   - Other countries: Nager.Date public holidays API (date.nager.at)
 *   - School holidays: shared/context/uk-eu-school-terms.json (curated reference windows)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const REGIONS = {
  uk:               { label: "United Kingdom", lat: 52.5, lon: -1.5, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  "united kingdom": { label: "United Kingdom", lat: 52.5, lon: -1.5, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  england:          { label: "England", lat: 52.5, lon: -1.5, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  wales:            { label: "Wales (Cardiff)", lat: 51.4816, lon: -3.1791, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  london:           { label: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  manchester:       { label: "Manchester", lat: 53.4808, lon: -2.2426, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  birmingham:       { label: "Birmingham", lat: 52.4862, lon: -1.8904, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  leeds:            { label: "Leeds", lat: 53.8008, lon: -1.5491, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  liverpool:        { label: "Liverpool", lat: 53.4084, lon: -2.9916, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  bristol:          { label: "Bristol", lat: 51.4545, lon: -2.5879, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  brighton:         { label: "Brighton", lat: 50.8225, lon: -0.1372, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  cardiff:          { label: "Cardiff", lat: 51.4816, lon: -3.1791, tz: "Europe/London", holidays: "govuk", division: "england-and-wales", school: "england-wales" },
  scotland:         { label: "Scotland", lat: 56.0, lon: -4.0, tz: "Europe/London", holidays: "govuk", division: "scotland", school: "scotland" },
  edinburgh:        { label: "Edinburgh", lat: 55.9533, lon: -3.1883, tz: "Europe/London", holidays: "govuk", division: "scotland", school: "scotland" },
  glasgow:          { label: "Glasgow", lat: 55.8642, lon: -4.2518, tz: "Europe/London", holidays: "govuk", division: "scotland", school: "scotland" },
  "northern ireland": { label: "Northern Ireland", lat: 54.6, lon: -6.5, tz: "Europe/London", holidays: "govuk", division: "northern-ireland", school: "northern-ireland" },
  belfast:          { label: "Belfast", lat: 54.5973, lon: -5.9301, tz: "Europe/London", holidays: "govuk", division: "northern-ireland", school: "northern-ireland" },
  france:           { label: "France (Paris)", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris", holidays: "nager", country: "FR", school: "france-c" },
  paris:            { label: "Paris", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris", holidays: "nager", country: "FR", school: "france-c" },
  lyon:             { label: "Lyon (France Zone A)", lat: 45.7640, lon: 4.8357, tz: "Europe/Paris", holidays: "nager", country: "FR", school: "france-a" },
  marseille:        { label: "Marseille (France Zone B)", lat: 43.2965, lon: 5.3698, tz: "Europe/Paris", holidays: "nager", country: "FR", school: "france-b" },
  germany:          { label: "Germany (Berlin)", lat: 52.52, lon: 13.405, tz: "Europe/Berlin", holidays: "nager", country: "DE", school: null },
  berlin:           { label: "Berlin", lat: 52.52, lon: 13.405, tz: "Europe/Berlin", holidays: "nager", country: "DE", school: null },
  ireland:          { label: "Ireland (Dublin)", lat: 53.3498, lon: -6.2603, tz: "Europe/Dublin", holidays: "nager", country: "IE", school: null },
  dublin:           { label: "Dublin", lat: 53.3498, lon: -6.2603, tz: "Europe/Dublin", holidays: "nager", country: "IE", school: null },
  netherlands:      { label: "Netherlands (Amsterdam)", lat: 52.3676, lon: 4.9041, tz: "Europe/Amsterdam", holidays: "nager", country: "NL", school: null },
  amsterdam:        { label: "Amsterdam", lat: 52.3676, lon: 4.9041, tz: "Europe/Amsterdam", holidays: "nager", country: "NL", school: null },
  spain:            { label: "Spain (Madrid)", lat: 40.4168, lon: -3.7038, tz: "Europe/Madrid", holidays: "nager", country: "ES", school: null },
  madrid:           { label: "Madrid", lat: 40.4168, lon: -3.7038, tz: "Europe/Madrid", holidays: "nager", country: "ES", school: null }
};

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isDate(s) { return typeof s === "string" && DATE_RE.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")); }
function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function fmtShort(iso) { return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); }

async function getJson(url, label) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "grok-report-skills/fetch-context" } });
    if (!res.ok) throw new Error(label + " returned HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function usage() {
  console.log("Usage: node scripts/fetch-context.mjs --start YYYY-MM-DD --end YYYY-MM-DD --region <name> [options]\n\n" +
    "Regions: " + Object.keys(REGIONS).filter((k) => k !== "united kingdom").join(", ") + "\n" +
    "Options:\n" +
    "  --hourly                 hourly weather instead of daily\n" +
    "  --out <file.json>        write the contextOverlay JSON here (default: stdout)\n" +
    "  --merge <data.json>      merge the overlay into an existing graph data file as \"contextOverlay\"\n" +
    "                           (writes <data>.with-context.json unless --out is given)\n" +
    "  --school-region <key>    override school calendar: england-wales | scotland | northern-ireland | france-a | france-b | france-c\n" +
    "  --no-school              skip school holiday bands\n" +
    "  --heatwave <°C>          daily max temperature that counts as a heatwave day (default 28)\n" +
    "  --heavy-rain <mm>        daily precipitation that counts as heavy rain (default 15)\n" +
    "  --max-weather-events <n> cap auto-flagged weather events (default 4)");
}

async function fetchWeather(region, start, end, hourly) {
  const base = "https://archive-api.open-meteo.com/v1/archive";
  const q = new URLSearchParams({
    latitude: String(region.lat),
    longitude: String(region.lon),
    start_date: start,
    end_date: end,
    timezone: region.tz
  });
  if (hourly) q.set("hourly", "temperature_2m,precipitation");
  else q.set("daily", "temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum");
  const url = base + "?" + q;
  const j = await getJson(url, "Open-Meteo");
  const points = [];
  if (hourly) {
    const h = j.hourly || {};
    (h.time || []).forEach((t, i) => points.push({
      date: t.slice(0, 10), hour: Number(t.slice(11, 13)), time: t,
      temp: h.temperature_2m?.[i] ?? null, precipMm: h.precipitation?.[i] ?? null
    }));
  } else {
    const d = j.daily || {};
    (d.time || []).forEach((t, i) => points.push({
      date: t,
      tempMax: d.temperature_2m_max?.[i] ?? null,
      tempMin: d.temperature_2m_min?.[i] ?? null,
      tempMean: d.temperature_2m_mean?.[i] ?? null,
      precipMm: d.precipitation_sum?.[i] ?? null
    }));
  }
  return {
    weather: {
      granularity: hourly ? "hourly" : "daily",
      unitTemp: "°C",
      unitPrecip: "mm",
      source: "Open-Meteo Historical Weather API",
      sourceUrl: "https://open-meteo.com/",
      points
    },
    requestUrl: url
  };
}

function dailySummary(weather) {
  if (weather.granularity === "daily") return weather.points.map((p) => ({ date: p.date, tempMax: p.tempMax, precipMm: p.precipMm }));
  const by = new Map();
  for (const p of weather.points) {
    const cur = by.get(p.date) || { date: p.date, tempMax: -Infinity, precipMm: 0 };
    if (p.temp !== null) cur.tempMax = Math.max(cur.tempMax, p.temp);
    cur.precipMm += p.precipMm || 0;
    by.set(p.date, cur);
  }
  return [...by.values()].map((d) => ({ ...d, tempMax: d.tempMax === -Infinity ? null : Math.round(d.tempMax * 10) / 10, precipMm: Math.round(d.precipMm * 10) / 10 }));
}

async function fetchHolidays(region, start, end) {
  const years = [];
  for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) years.push(y);
  const events = [];
  const sources = [];
  if (region.holidays === "govuk") {
    const url = "https://www.gov.uk/bank-holidays.json";
    const j = await getJson(url, "GOV.UK bank holidays");
    const div = j[region.division];
    if (!div) throw new Error("GOV.UK feed has no division '" + region.division + "'");
    sources.push({ name: "GOV.UK bank holidays", url, license: "Open Government Licence v3.0" });
    for (const e of div.events) {
      if (e.date >= start && e.date <= end) {
        events.push({ date: e.date, label: e.title, category: "holiday", source: "GOV.UK bank holidays (" + div.division + ")", sourceUrl: "https://www.gov.uk/bank-holidays" });
      }
    }
  } else {
    for (const y of years) {
      const url = "https://date.nager.at/api/v3/PublicHolidays/" + y + "/" + region.country;
      const list = await getJson(url, "Nager.Date");
      sources.push({ name: "Nager.Date public holidays " + y + " " + region.country, url, license: "Nager.Date public API" });
      for (const e of list) {
        if (e.date >= start && e.date <= end && e.global !== false) {
          events.push({ date: e.date, label: e.localName || e.name, category: "holiday", source: "Nager.Date", sourceUrl: "https://date.nager.at/" });
        }
      }
    }
  }
  return { events, sources };
}

function schoolBands(schoolKey, start, end) {
  if (!schoolKey) return { bands: [], notes: [] };
  const file = path.join(ROOT, "shared", "context", "uk-eu-school-terms.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const reg = data.regions[schoolKey];
  if (!reg) throw new Error("Unknown school region '" + schoolKey + "'. Known: " + Object.keys(data.regions).join(", "));
  const bands = reg.bands
    .filter((b) => b.end >= start && b.start <= end)
    .map((b) => ({
      label: b.label, kind: b.kind, region: reg.label,
      start: b.start < start ? start : b.start,
      end: b.end > end ? end : b.end,
      source: "shared/context/uk-eu-school-terms.json (reference windows)"
    }));
  return { bands, notes: ["School bands use " + reg.label + " reference windows; individual schools and academies can differ."] };
}

function extremeWeather(weather, heatC, rainMm, maxEvents) {
  const days = dailySummary(weather);
  const hot = days.filter((d) => d.tempMax !== null && d.tempMax >= heatC).sort((a, b) => b.tempMax - a.tempMax);
  const wet = days.filter((d) => d.precipMm !== null && d.precipMm >= rainMm).sort((a, b) => b.precipMm - a.precipMm);
  const picked = [];
  const hotDates = new Set(hot.map((d) => d.date));
  const used = new Set();
  for (const d of hot) {
    if (used.has(d.date)) continue;
    let s = d.date, e = d.date;
    while (hotDates.has(addDays(s, -1))) s = addDays(s, -1);
    while (hotDates.has(addDays(e, 1))) e = addDays(e, 1);
    for (let x = s; x <= e; x = addDays(x, 1)) used.add(x);
    const span = s === e ? fmtShort(s) : fmtShort(s) + "–" + fmtShort(e);
    picked.push({
      date: d.date, ...(s !== e ? { endDate: e } : {}),
      label: Math.round(d.tempMax) + "°C Heatwave",
      category: "weather",
      note: "Daily max ≥ " + heatC + "°C on " + span + " (hottest day " + fmtShort(d.date) + ": " + d.tempMax + "°C)",
      source: "Open-Meteo Historical Weather API", sourceUrl: "https://open-meteo.com/",
      _rank: d.tempMax
    });
  }
  for (const d of wet) {
    picked.push({
      date: d.date, label: "Heavy rain " + Math.round(d.precipMm) + " mm", category: "weather",
      note: "Daily precipitation ≥ " + rainMm + " mm",
      source: "Open-Meteo Historical Weather API", sourceUrl: "https://open-meteo.com/",
      _rank: 0
    });
  }
  return picked.sort((a, b) => b._rank - a._rank).slice(0, maxEvents).map(({ _rank, ...e }) => e).sort((a, b) => a.date.localeCompare(b.date));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) { usage(); return; }
  const start = args.start, end = args.end;
  if (!isDate(start) || !isDate(end) || start > end) { usage(); throw new Error("--start and --end must be YYYY-MM-DD with start <= end"); }
  const regionKey = String(args.region || "UK").toLowerCase();
  const region = REGIONS[regionKey];
  if (!region) { usage(); throw new Error("Unknown region '" + args.region + "'"); }
  const hourly = Boolean(args.hourly);
  const heatC = args.heatwave !== undefined ? Number(args.heatwave) : 28;
  const rainMm = args["heavy-rain"] !== undefined ? Number(args["heavy-rain"]) : 15;
  const maxWx = args["max-weather-events"] !== undefined ? Number(args["max-weather-events"]) : 4;

  const notes = [];
  const sources = [];
  const { weather, requestUrl } = await fetchWeather(region, start, end, hourly);
  sources.push({ name: "Open-Meteo Historical Weather API (CC BY 4.0)", url: "https://open-meteo.com/", license: "CC BY 4.0" });
  const missing = weather.points.filter((p) => (hourly ? p.temp : p.tempMax) === null).length;
  if (missing) notes.push(missing + " weather point(s) have no value yet (Open-Meteo archive lags a few days behind today).");

  let holidays = { events: [], sources: [] };
  try { holidays = await fetchHolidays(region, start, end); }
  catch (e) { notes.push("Public holidays unavailable: " + e.message); }
  sources.push(...holidays.sources);

  const schoolKey = args["no-school"] ? null : (args["school-region"] || region.school);
  const school = schoolBands(schoolKey, start, end);
  notes.push(...school.notes);

  const wxEvents = extremeWeather(weather, heatC, rainMm, maxWx);
  const events = [...holidays.events, ...wxEvents].sort((a, b) => a.date.localeCompare(b.date));

  const overlay = {
    version: 1,
    region: region.label,
    start, end,
    timezone: region.tz,
    weather,
    bands: school.bands,
    events,
    sources,
    notes: [
      ...notes,
      "Travel delays and major events are not auto-fetched: verify them with a web search and add them to events[] with a sourceUrl.",
      "Weather request: " + requestUrl
    ]
  };

  const json = JSON.stringify(overlay, null, 2) + "\n";
  if (args.merge) {
    const target = path.resolve(String(args.merge));
    const data = JSON.parse(fs.readFileSync(target, "utf8"));
    data.contextOverlay = overlay;
    const outPath = args.out ? path.resolve(String(args.out)) : target.replace(/\.json$/, "") + ".with-context.json";
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(data, null, 2) + "\n");
    console.error("Merged contextOverlay into " + path.relative(process.cwd(), outPath));
  } else if (args.out) {
    const outPath = path.resolve(String(args.out));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, json);
    console.error("Wrote " + path.relative(process.cwd(), outPath));
  } else {
    process.stdout.write(json);
  }
  console.error("context: " + region.label + " " + start + ".." + end + " · " + weather.points.length + " " + weather.granularity + " weather points · " + school.bands.length + " school bands · " + events.length + " events (" + holidays.events.length + " holidays, " + wxEvents.length + " weather)");
}

main().catch((e) => { console.error("fetch-context failed:", e.message); process.exit(1); });
