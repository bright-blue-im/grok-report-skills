/**
 * Grok Report Skills — Deterministic Animation & Data Runtime
 *
 * Supports:
 *   - Data injection via window.__GRAPH_DATA__ or fetching ./sample-data.json
 *   - Interactive playback with Replay button & progress bar
 *   - Deterministic frame capture via query parameters:
 *       ?static=1       -> renders final frame (t = 1.0) immediately
 *       ?t=0.45         -> renders exact normalized timeline position t in [0, 1]
 *   - Programmatic hooks for headless renderers:
 *       window.__GR_SET_T__(t)
 *       window.__GR_FREEZE_FINAL__()
 */
(function (global) {
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function fmtNum(n) {
    return Math.round(n).toLocaleString("en-GB");
  }

  function fmtGBP(n) {
    return "£" + Math.round(n).toLocaleString("en-GB");
  }

  function fmtPct(n, digits = 1) {
    return Number(n).toFixed(digits) + "%";
  }

  async function loadData(fallbackUrl = "./sample-data.json") {
    if (global.__GRAPH_DATA__) return global.__GRAPH_DATA__;
    const res = await fetch(fallbackUrl);
    if (!res.ok) throw new Error("Failed to load " + fallbackUrl + ": " + res.status);
    return res.json();
  }

  function initGraph({ durationMs = 4200, render, replayBtnId = "gr-replay", progressId = "gr-progress" }) {
    const params = new URLSearchParams(global.location.search);
    const isStatic = params.get("static") === "1";
    const fixedTParam = params.get("t");
    const hasFixedT = fixedTParam !== null && fixedTParam !== "";
    const fixedT = hasFixedT ? clamp01(parseFloat(fixedTParam)) : null;

    const progressEl = document.getElementById(progressId);
    const replayBtn = document.getElementById(replayBtnId);

    let rafId = null;
    let startTs = null;
    let currentT = 0;

    function applyT(t) {
      currentT = clamp01(t);
      if (progressEl) progressEl.style.width = (currentT * 100).toFixed(1) + "%";
      render(currentT);
    }

    function stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function play() {
      stop();
      startTs = null;
      function step(ts) {
        if (startTs === null) startTs = ts;
        const elapsed = ts - startTs;
        const t = clamp01(elapsed / durationMs);
        applyT(t);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          rafId = null;
        }
      }
      rafId = requestAnimationFrame(step);
    }

    if (replayBtn) {
      replayBtn.addEventListener("click", () => play());
    }

    global.__GR_SET_T__ = (t) => {
      stop();
      applyT(t);
    };
    global.__GR_FREEZE_FINAL__ = () => {
      stop();
      applyT(1);
    };
    global.addEventListener("beforeprint", () => {
      stop();
      applyT(1);
    });

    if (isStatic) {
      applyT(1);
      global.__GR_READY__ = true;
    } else if (hasFixedT && !Number.isNaN(fixedT)) {
      applyT(fixedT);
      global.__GR_READY__ = true;
    } else {
      play();
      global.__GR_READY__ = true;
    }

    return { play, stop, setT: applyT, getT: () => currentT };
  }

  global.GrokReport = {
    clamp01,
    easeOutCubic,
    easeInOutCubic,
    fmtNum,
    fmtGBP,
    fmtPct,
    loadData,
    initGraph
  };
})(window);
