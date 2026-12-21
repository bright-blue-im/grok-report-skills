/**
 * context-overlay.js — shared Context & Event Overlay layer for time-series report graphs.
 *
 * Draws, into an existing SVG:
 *   - shaded vertical bands for school holidays / half terms / travel periods, with top tags
 *   - vertical glowing event light-beams colour-coded by category, with lift callout pills
 *   - an optional weather ribbon (temperature cells + precipitation ticks) with axis labels
 *
 * Usage (after graph-runtime.js):
 *   const overlay = GrokContextOverlay.create(svg, data.contextOverlay, {
 *     xOfDate: (iso) => ...,          // map YYYY-MM-DD to an x coordinate
 *     xOfHour: (h) => ...,            // hourly graphs (optional)
 *     plot: { left, right, top, bottom },
 *     pillTop: 6,                     // y of the callout pills (default 6)
 *     bands: true, events: true,
 *     weather: { y, height, title }   // optional weather ribbon
 *   });
 *   // in render(t): overlay.setReveal(currentX)  — reveals items as the scan line passes
 *   //               overlay.setReveal(Infinity) — show everything (final frame / print)
 *
 * Deterministic: no timers or randomness. Print / ?static=1 show the final state.
 */
(function (global) {
  const NS = "http://www.w3.org/2000/svg";

  const CATEGORY_COLORS = {
    weather: "#fb7185",
    holiday: "#a78bfa",
    travel_delay: "#fbbf24",
    major_event: "#34d399",
    other: "#94a3b8"
  };
  const BAND_COLORS = {
    school_holiday: "#818cf8",
    half_term: "#c084fc",
    travel_period: "#fbbf24",
    other: "#94a3b8"
  };

  function mk(parent, tag, attrs = {}, text) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    parent.appendChild(n);
    return n;
  }

  function dayNum(iso) { return Date.parse(iso + "T00:00:00Z") / 86400000; }
  function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function tempColor(t) {
    if (t >= 30) return "#fb7185";
    if (t >= 23) return "#fb923c";
    if (t >= 18) return "#fbbf24";
    if (t >= 13) return "#34d399";
    if (t >= 9) return "#38bdf8";
    return "#3b82f6";
  }

  /** Piecewise-linear date scale from anchor points [{date, x}], clamped at the ends. */
  function scaleFromAnchors(anchors) {
    const a = anchors.map((p) => ({ t: dayNum(p.date), x: p.x })).sort((p, q) => p.t - q.t);
    return function (iso) {
      const t = dayNum(iso);
      if (t <= a[0].t) return a[0].x;
      if (t >= a[a.length - 1].t) return a[a.length - 1].x;
      for (let i = 0; i < a.length - 1; i++) {
        if (t >= a[i].t && t <= a[i + 1].t) {
          const span = a[i + 1].t - a[i].t || 1;
          return a[i].x + ((t - a[i].t) / span) * (a[i + 1].x - a[i].x);
        }
      }
      return a[a.length - 1].x;
    };
  }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  /** Parse "Jan 5" / "5 Jan" / "2026-01-05" into YYYY-MM-DD using the given year. */
  function parseLabelDate(label, year) {
    if (!label) return null;
    const s = String(label).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    let m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})/);
    if (m && MONTHS[m[1].toLowerCase()]) return year + "-" + String(MONTHS[m[1].toLowerCase()]).padStart(2, "0") + "-" + String(m[2]).padStart(2, "0");
    m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})/);
    if (m && MONTHS[m[2].toLowerCase()]) return year + "-" + String(MONTHS[m[2].toLowerCase()]).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0");
    return null;
  }

  function textWidth(str, fontSize, bold) {
    return String(str).length * fontSize * (bold ? 0.6 : 0.55);
  }

  /** Lay out pill x positions so neighbours on the same row never overlap. */
  function layoutPills(items, left, right, gap) {
    const sorted = [...items].sort((a, b) => a.cx - b.cx);
    sorted.forEach((p) => { p.x = Math.max(left, Math.min(right - p.w, p.cx - p.w / 2)); });
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].x < sorted[i - 1].x + sorted[i - 1].w + gap) sorted[i].x = sorted[i - 1].x + sorted[i - 1].w + gap;
    }
    for (let i = sorted.length - 1; i >= 0; i--) {
      const maxX = i === sorted.length - 1 ? right - sorted[i].w : sorted[i + 1].x - gap - sorted[i].w;
      if (sorted[i].x > maxX) sorted[i].x = maxX;
    }
    return sorted;
  }

  function create(svg, overlay, opts) {
    const items = []; // { g, x }
    if (!overlay) return { setReveal() {}, items, present: false };
    const plot = opts.plot;
    const defs = svg.querySelector("defs") || mk(svg, "defs");
    const uid = "ctx" + Math.random().toString(36).slice(2, 7);
    const xOf = (ev) => {
      if (typeof ev.at === "number" && opts.xOfAt) return opts.xOfAt(ev.at);
      if (typeof ev.hour === "number" && opts.xOfHour && !ev.date) return opts.xOfHour(ev.hour);
      if (ev.date && opts.xOfDate) return opts.xOfDate(ev.date);
      if (typeof ev.hour === "number" && opts.xOfHour) return opts.xOfHour(ev.hour);
      return null;
    };

    const root = mk(svg, "g", { class: "ctx-overlay" });
    const bandLayer = mk(root, "g", { class: "ctx-bands" });
    const beamLayer = mk(root, "g", { class: "ctx-beams" });
    const pillLayer = mk(root, "g", { class: "ctx-pills" });

    // ---- Bands -------------------------------------------------------------
    if (opts.bands !== false && opts.xOfDate && Array.isArray(overlay.bands)) {
      const tagY = opts.bandTagY !== undefined ? opts.bandTagY : plot.top - 4;
      const placed = [];
      overlay.bands.forEach((b) => {
        const x1 = opts.xOfDate(b.start);
        const x2 = opts.xOfDate(addDays(b.end, 1));
        if (x2 <= plot.left || x1 >= plot.right) return;
        const xa = Math.max(plot.left, x1), xb = Math.min(plot.right, x2);
        const color = b.color || BAND_COLORS[b.kind] || BAND_COLORS.other;
        const g = mk(bandLayer, "g", { opacity: "0" });
        mk(g, "rect", { x: xa.toFixed(1), y: plot.top, width: Math.max(1, xb - xa).toFixed(1), height: plot.bottom - plot.top, fill: color, opacity: "0.11" });
        mk(g, "line", { x1: xa.toFixed(1), y1: plot.top, x2: xa.toFixed(1), y2: plot.bottom, stroke: color, "stroke-width": "1", "stroke-opacity": "0.35" });
        mk(g, "line", { x1: xb.toFixed(1), y1: plot.top, x2: xb.toFixed(1), y2: plot.bottom, stroke: color, "stroke-width": "1", "stroke-opacity": "0.35" });
        const label = b.label;
        const tw = textWidth(label, 10.5, true) + 14;
        if (xb - xa >= tw * 0.8) {
          let tx = (xa + xb) / 2 - tw / 2;
          tx = Math.max(plot.left, Math.min(plot.right - tw, tx));
          // Stack tags that would collide onto a second row.
          let row = 0;
          while (placed.some((p) => p.row === row && tx < p.x + p.w + 4 && tx + tw + 4 > p.x) && row < 2) row++;
          placed.push({ x: tx, w: tw, row });
          const ty = opts.bandTagsInside ? tagY + 3 + row * 17 : tagY - 14 - row * 17;
          mk(g, "rect", { x: tx.toFixed(1), y: ty, width: tw.toFixed(1), height: 15, rx: 7.5, fill: "#0f172a", stroke: color, "stroke-opacity": "0.7" });
          mk(g, "text", { x: (tx + tw / 2).toFixed(1), y: ty + 11, "text-anchor": "middle", fill: "#e2e8f0", "font-size": "10.5", "font-weight": "600" }, label);
        }
        items.push({ g, x: xa, kind: "band" });
      });
    }

    // ---- Event light-beams + callout pills ----------------------------------
    if (opts.events !== false && Array.isArray(overlay.events)) {
      const pillTop = opts.pillTop !== undefined ? opts.pillTop : 6;
      const pillH = 42;
      const evs = overlay.events
        .map((ev) => ({ ev, x: xOf(ev) }))
        .filter((e) => e.x !== null && e.x >= plot.left - 1 && e.x <= plot.right + 1);
      const pillSpecs = evs.map(({ ev, x }) => {
        const sub = ev.liftLabel || (typeof ev.liftPct === "number" ? (ev.liftPct > 0 ? "+" : "") + ev.liftPct + "%" : "");
        const w = Math.max(118, Math.max(textWidth(ev.label, 11.5, true), textWidth(sub, 12, true)) + 24);
        return { cx: x, w, ev, sub };
      });
      const laid = layoutPills(pillSpecs, plot.left, plot.right, 8);
      laid.forEach((p) => {
        const ev = p.ev;
        const color = ev.color || CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.other;
        const g = mk(beamLayer, "g", { opacity: "0" });
        const gid = uid + "-beam-" + items.length;
        const grad = mk(defs, "linearGradient", { id: gid, x1: "0%", y1: "0%", x2: "0%", y2: "100%" });
        mk(grad, "stop", { offset: "0%", "stop-color": color, "stop-opacity": "0.9" });
        mk(grad, "stop", { offset: "100%", "stop-color": color, "stop-opacity": "0.05" });
        const beamTop = opts.beamTop !== undefined ? opts.beamTop : plot.top - 12;
        mk(g, "rect", { x: (p.cx - 10).toFixed(1), y: beamTop, width: 20, height: plot.bottom - beamTop, fill: "url(#" + gid + ")", opacity: "0.22" });
        mk(g, "line", { x1: p.cx.toFixed(1), y1: beamTop, x2: p.cx.toFixed(1), y2: plot.bottom, stroke: color, "stroke-width": "1.6", "stroke-dasharray": "3 3" });
        if (opts.beamDots && opts.yOfDate) {
          const y = opts.yOfDate(ev);
          if (y !== null && y !== undefined) mk(g, "circle", { cx: p.cx.toFixed(1), cy: y.toFixed(1), r: 6, fill: "#070b14", stroke: color, "stroke-width": "2.6" });
        }
        // connector from pill to beam when the pill was nudged sideways
        const pcx = p.x + p.w / 2;
        if (Math.abs(pcx - p.cx) > 2) {
          mk(g, "path", { d: "M " + pcx.toFixed(1) + " " + (pillTop + pillH) + " L " + p.cx.toFixed(1) + " " + beamTop, stroke: color, "stroke-width": "1", "stroke-opacity": "0.6", fill: "none" });
        }
        mk(g, "rect", { x: p.x.toFixed(1), y: pillTop, width: p.w.toFixed(1), height: pillH, rx: 9, fill: "#0f172a", stroke: color, "stroke-width": "1.2" });
        const t1 = mk(g, "text", { x: pcx.toFixed(1), y: pillTop + (p.sub ? 17 : 25), "text-anchor": "middle", fill: "#f8fafc", "font-size": "11.5", "font-weight": "700" }, ev.label);
        if (p.sub) mk(g, "text", { x: pcx.toFixed(1), y: pillTop + 33, "text-anchor": "middle", fill: color, "font-size": "12", "font-weight": "700", "font-family": "var(--font-mono)" }, p.sub);
        if (ev.note || ev.source) {
          const tip = mk(g, "title");
          tip.textContent = [ev.date, ev.label, ev.note, ev.source].filter(Boolean).join(" · ");
        }
        items.push({ g, x: p.cx, kind: "event" });
      });
    }

    // ---- Weather ribbon -------------------------------------------------------
    const cells = [];
    if (opts.weather && overlay.weather && Array.isArray(overlay.weather.points) && overlay.weather.points.length) {
      const wy = opts.weather.y, wh = opts.weather.height || 24;
      const pts = overlay.weather.points;
      const hourly = overlay.weather.granularity === "hourly";
      const layer = mk(root, "g", { class: "ctx-weather" });
      if (opts.weather.title) {
        mk(layer, "text", { x: plot.left, y: wy - 8, fill: "#94a3b8", "font-size": "11", "font-weight": "600" }, opts.weather.title);
      }
      const xs = pts.map((p) => (hourly && opts.xOfHour ? opts.xOfHour(p.hour + 0.5) : opts.xOfDate ? opts.xOfDate(p.date) : null));
      pts.forEach((p, i) => {
        if (xs[i] === null) return;
        const prev = i > 0 && xs[i - 1] !== null ? xs[i - 1] : null;
        const next = i < pts.length - 1 && xs[i + 1] !== null ? xs[i + 1] : null;
        const left = prev !== null ? (prev + xs[i]) / 2 : next !== null ? xs[i] - (next - xs[i]) / 2 : plot.left;
        const right = next !== null ? (xs[i] + next) / 2 : prev !== null ? xs[i] + (xs[i] - prev) / 2 : plot.right;
        const xa = Math.max(plot.left, left), xb = Math.min(plot.right, right);
        if (xb <= xa) return;
        const t = hourly ? p.temp : (p.tempMax ?? p.tempMean);
        const rect = mk(layer, "rect", {
          x: (xa + 1).toFixed(1), y: wy, width: Math.max(1.5, xb - xa - 2).toFixed(1), height: wh, rx: Math.min(4, (xb - xa) / 3).toFixed(1),
          fill: t === null || t === undefined ? "#1e293b" : tempColor(t), opacity: "0"
        });
        if (t !== null && t !== undefined) {
          const tip = mk(rect, "title");
          tip.textContent = (p.time || p.date) + " · " + t + "°C" + (p.precipMm !== null && p.precipMm !== undefined ? " · " + p.precipMm + " mm rain" : "");
        }
        cells.push({ rect, x: xs[i] });
        // precipitation ticks under the ribbon
        if (opts.weather.precip !== false && p.precipMm >= (opts.weather.precipMin || 1)) {
          const ph = Math.min(7, 1.5 + p.precipMm * 0.35);
          const tick = mk(layer, "rect", { x: (xs[i] - 1.5).toFixed(1), y: wy + wh + 2, width: 3, height: ph.toFixed(1), rx: 1.5, fill: "#60a5fa", opacity: "0" });
          cells.push({ rect: tick, x: xs[i], base: 0.85 });
        }
      });
      if (opts.weather.axisLabels !== false) {
        mk(layer, "text", { x: plot.left - 8, y: wy + wh / 2 + 4, "text-anchor": "end", fill: "#64748b", "font-size": "10.5", "font-family": "var(--font-mono)" }, "°C");
      }
    }

    function setReveal(currentX, fade = 36) {
      items.forEach(({ g, x }) => {
        const p = currentX === Infinity ? 1 : clamp01((currentX - x + fade / 2) / fade);
        g.setAttribute("opacity", p.toFixed(3));
      });
      cells.forEach(({ rect, x, base }) => {
        const p = currentX === Infinity ? 1 : clamp01((currentX - x + 20) / 30);
        rect.setAttribute("opacity", (p * (base || 0.9)).toFixed(3));
      });
    }

    const params = new URLSearchParams(global.location.search);
    if (params.get("static") === "1") setReveal(Infinity);

    return { setReveal, items, present: true };
  }

  global.GrokContextOverlay = { create, scaleFromAnchors, parseLabelDate, tempColor, CATEGORY_COLORS, BAND_COLORS, dayNum };
})(window);
