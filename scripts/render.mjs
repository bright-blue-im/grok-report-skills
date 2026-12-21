#!/usr/bin/env node
/**
 * Zero-external-dependency renderer for Grok Report Skills.
 * Uses installed google-chrome (headless) + ffmpeg to generate:
 *   - graphs/<id>/preview.png  (640x360 supersampled from 1280x720)
 *   - graphs/<id>/preview.gif  (640x360 smooth animated loop < 800 KB)
 *   - outputs/<id>.pdf         (final-frame 16:9 landscape boardroom PDF)
 *
 * Usage:
 *   node scripts/render.mjs --all
 *   node scripts/render.mjs <graph-id> [--data path/to/data.json] [--out outputs/custom-base]
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUTPUTS_DIR = path.join(ROOT, "outputs");
const TMP_DIR = path.join(ROOT, ".render-tmp");
const CHROME_BIN = process.env.CHROME_BIN || "google-chrome";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".gif": "image/gif"
};

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => { err += d.toString(); });
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code}: ${err.slice(-500)}`));
    });
  });
}

function startStaticServer(overrideDataMap) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url, "http://127.0.0.1");
      const reqPath = decodeURIComponent(urlObj.pathname);

      if (overrideDataMap && overrideDataMap.has(reqPath)) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(overrideDataMap.get(reqPath));
        return;
      }

      const fullPath = path.join(ROOT, reqPath);
      if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function chromeShot(url, outPng, width = 1280, height = 720) {
    await run(CHROME_BIN, [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--window-size=${width},${height}`,
      "--virtual-time-budget=1200",
      `--screenshot=${outPng}`,
      url
    ]);
}

async function chromePdf(url, outPdf) {
    await run(CHROME_BIN, [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-pdf-header-footer",
      "--window-size=1280,720", // match the 1280x720 screenshot viewport so canvas graphs lay out (and size their bitmap) identically in PDF
      "--virtual-time-budget=1200",
      `--print-to-pdf=${outPdf}`,
      url
    ]);
}

async function renderGraph(graphId, baseUrl, customOutBase = null) {
  const graphDir = path.join(ROOT, "graphs", graphId);
  if (!fs.existsSync(path.join(graphDir, "render.html"))) {
    throw new Error(`graphs/${graphId}/render.html not found`);
  }

  fs.mkdirSync(OUTPUTS_DIR, { recursive: true });
  const workDir = path.join(TMP_DIR, graphId);
  fs.rmSync(workDir, { recursive: true, force: true });
  fs.mkdirSync(workDir, { recursive: true });

  const pageUrl = `${baseUrl}/graphs/${graphId}/render.html`;
  const hiResFinal = path.join(workDir, "final-1280.png");
  const outPng = customOutBase ? `${customOutBase}.png` : path.join(graphDir, "preview.png");
  const outGif = customOutBase ? `${customOutBase}.gif` : path.join(graphDir, "preview.gif");
  const outPdf = customOutBase ? `${customOutBase}.pdf` : path.join(OUTPUTS_DIR, `${graphId}.pdf`);

  // 1. Capture final-frame PNG (1280x720) + 16:9 PDF sequentially
  await chromeShot(`${pageUrl}?static=1`, hiResFinal, 1280, 720);
  await chromePdf(`${pageUrl}?static=1`, outPdf);

  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-i", hiResFinal,
    "-vf", "scale=640:360:flags=lanczos",
    outPng
  ]);

  // 2. Capture 18 deterministic animation frames (t = 0.00 .. 1.00) + 6 hold frames
  const TOTAL_PROG = 18;
  const tValues = [];
  for (let i = 0; i < TOTAL_PROG; i++) {
    tValues.push((i / (TOTAL_PROG - 1)).toFixed(3));
  }

  for (let i = 0; i < tValues.length; i++) {
    const frameNum = String(i).padStart(3, "0");
    const framePng = path.join(workDir, `f_${frameNum}.png`);
    await chromeShot(`${pageUrl}?t=${tValues[i]}`, framePng, 1280, 720);
  }

  const lastFrame = path.join(workDir, `f_${String(TOTAL_PROG - 1).padStart(3, "0")}.png`);
  for (let h = 0; h < 6; h++) {
    const holdNum = String(TOTAL_PROG + h).padStart(3, "0");
    fs.copyFileSync(lastFrame, path.join(workDir, `f_${holdNum}.png`));
  }

  // 3. Encode compact 640x360 GIF (< 800 KB) with 2-pass palette
  const palettePath = path.join(workDir, "palette.png");
  const pattern = path.join(workDir, "f_%03d.png");
  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-framerate", "8",
    "-i", pattern,
    "-vf", "scale=640:360:flags=lanczos,palettegen=max_colors=96:stats_mode=diff",
    palettePath
  ]);
  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-framerate", "8",
    "-i", pattern,
    "-i", palettePath,
    "-lavfi", "scale=640:360:flags=lanczos [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
    "-loop", "0",
    outGif
  ]);

  const pngKb = (fs.statSync(outPng).size / 1024).toFixed(1);
  const gifKb = (fs.statSync(outGif).size / 1024).toFixed(1);
  const pdfKb = (fs.statSync(outPdf).size / 1024).toFixed(1);
  console.log(`Rendered ${graphId}: PNG=${pngKb}KB, GIF=${gifKb}KB, PDF=${pdfKb}KB`);
}

async function main() {
  const args = process.argv.slice(2);
  let targetAll = false;
  let graphId = null;
  let dataFile = null;
  let outBase = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--all") targetAll = true;
    else if (args[i] === "--data") dataFile = args[++i];
    else if (args[i] === "--out") outBase = args[++i];
    else if (!graphId) graphId = args[i];
  }

  if (!targetAll && !graphId) {
    console.error("Usage: node scripts/render.mjs --all | <graph-id> [--data file.json] [--out basepath]");
    process.exit(1);
  }

  const ids = targetAll
    ? fs.readdirSync(path.join(ROOT, "graphs"), { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(ROOT, "graphs", d.name, "render.html")))
        .map((d) => d.name)
        .sort()
    : [graphId];

  const overrideMap = new Map();
  if (dataFile && graphId) {
    const raw = fs.readFileSync(path.resolve(dataFile), "utf8");
    overrideMap.set(`/graphs/${graphId}/sample-data.json`, raw);
  }

  const { server, baseUrl } = await startStaticServer(overrideMap);
  try {
    for (const id of ids) {
      await renderGraph(id, baseUrl, !targetAll ? outBase : null);
    }
  } finally {
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("Render failed:", err.message);
  process.exit(1);
});
