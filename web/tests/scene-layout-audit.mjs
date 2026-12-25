import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4180;
const baseUrl = `http://127.0.0.1:${port}`;
const resultsDir = resolve(root, "test-results", "scene-layout");
const browserCandidates =
  process.platform === "win32"
    ? [
        process.env.BROWSER_PATH,
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
      ].filter(Boolean)
    : [process.env.BROWSER_PATH, "/usr/bin/chromium", "/usr/bin/google-chrome"].filter(
        Boolean
      );

const viewports = [
  { width: 1440, height: 900 },
  { width: 1024, height: 900 },
  { width: 768, height: 900 },
  { width: 390, height: 844 },
  { width: 320, height: 844 }
].filter(
  (viewport) =>
    !process.env.VIEWPORT_WIDTH ||
    viewport.width === Number(process.env.VIEWPORT_WIDTH)
);

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function waitForServer(url, timeoutMs = 15000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // Retry until the preview server is ready.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`Preview server did not start: ${url}`);
}

await mkdir(resultsDir, { recursive: true });

const viteBin = resolve(root, "node_modules", "vite", "bin", "vite.js");
const server = spawn(
  process.execPath,
  [viteBin, "preview", "--host", "127.0.0.1", "--port", String(port)],
  {
    cwd: root,
    stdio: "ignore",
    windowsHide: true
  }
);

let browser;
try {
  await waitForServer(baseUrl);
  const executablePath = browserCandidates[0];
  if (!executablePath) {
    throw new Error("No Chromium-based browser found");
  }

  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: viewports[0] });
  await page.goto(`${baseUrl}/lab`, { waitUntil: "networkidle" });
  const allScenePaths = await page.locator(".lab-scene-row").evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("href")).filter(Boolean)
  );
  const scenePaths = process.env.SCENE_PATH
    ? allScenePaths.filter((path) => path === process.env.SCENE_PATH)
    : allScenePaths;
  assert(scenePaths.length > 0, `No scene matched ${process.env.SCENE_PATH}`);

  const report = [];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const path of scenePaths) {
      await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(120);
      const metrics = await page.evaluate(() => {
        const visible = (element) => {
          const style = window.getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number(style.opacity) > 0 &&
            rect.width > 0 &&
            rect.height > 0
          );
        };
        const round = (value) => Math.round(value * 10) / 10;
        const describe = (element) => {
          const html = element instanceof SVGElement ? element.outerHTML : element.outerHTML;
          return html.replace(/\s+/g, " ").slice(0, 180);
        };
        const clippedByAncestor = (element) => {
          let parent = element.parentElement;
          while (parent && parent !== document.body) {
            const style = window.getComputedStyle(parent);
            if (
              style.overflowX === "auto" ||
              style.overflowX === "scroll" ||
              style.overflowX === "hidden" ||
              style.overflowX === "clip"
            ) {
              return true;
            }
            parent = parent.parentElement;
          }
          return false;
        };
        const docOverflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const chartRoots = Array.from(
          document.querySelectorAll(
            ".chart-frame, .economic-chart, .matrix-wrap"
          )
        ).filter(visible);
        const pageOverflows = Array.from(document.body.querySelectorAll("*"))
          .filter(visible)
          .filter((element) => !clippedByAncestor(element))
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              element,
              rect
            };
          })
          .filter(
            ({ rect }) =>
              rect.left < -2 || rect.right > window.innerWidth + 2
          )
          .slice(0, 20)
          .map(({ element, rect }) => ({
            tag: element.tagName.toLowerCase(),
            className:
              typeof element.className === "string"
                ? element.className
                : element.getAttribute("class"),
            left: round(rect.left),
            right: round(rect.right),
            html: describe(element)
          }));

        const chartTextOverflows = [];
        const chartTextOverlaps = [];
        const chartBounds = chartRoots.map((rootElement) => {
          const svg = rootElement.matches("svg")
            ? rootElement
            : rootElement.querySelector("svg");
          if (!(svg instanceof SVGSVGElement)) {
            return null;
          }
          const svgRect = svg.getBoundingClientRect();
          const texts = Array.from(svg.querySelectorAll("text")).filter(visible);
          for (const text of texts) {
            const rect = text.getBoundingClientRect();
            if (
              rect.left < svgRect.left - 2 ||
              rect.right > svgRect.right + 2 ||
              rect.top < svgRect.top - 2 ||
              rect.bottom > svgRect.bottom + 2
            ) {
              chartTextOverflows.push({
                text: text.textContent?.replace(/\s+/g, " ").trim() ?? "",
                left: round(rect.left - svgRect.left),
                right: round(rect.right - svgRect.right),
                top: round(rect.top - svgRect.top),
                bottom: round(rect.bottom - svgRect.bottom)
              });
            }
          }
          const textBounds = texts.map((text) => ({
            text,
            rect: text.getBoundingClientRect()
          }));
          for (let firstIndex = 0; firstIndex < textBounds.length; firstIndex += 1) {
            for (
              let secondIndex = firstIndex + 1;
              secondIndex < textBounds.length;
              secondIndex += 1
            ) {
              const first = textBounds[firstIndex];
              const second = textBounds[secondIndex];
              const width = Math.min(first.rect.right, second.rect.right) -
                Math.max(first.rect.left, second.rect.left);
              const height = Math.min(first.rect.bottom, second.rect.bottom) -
                Math.max(first.rect.top, second.rect.top);
              if (width > 2 && height > 2) {
                chartTextOverlaps.push({
                  first: first.text.textContent?.replace(/\s+/g, " ").trim() ?? "",
                  second: second.text.textContent?.replace(/\s+/g, " ").trim() ?? "",
                  width: round(width),
                  height: round(height)
                });
              }
            }
          }
          return {
            width: round(svgRect.width),
            height: round(svgRect.height),
            textCount: texts.length
          };
        }).filter(Boolean);

        return {
          docOverflow,
          pageOverflows,
          chartBounds,
          chartTextOverflows: chartTextOverflows.slice(0, 30),
          chartTextOverlaps: chartTextOverlaps.slice(0, 40)
        };
      });

      report.push({
        path,
        viewport,
        ...metrics
      });

      const issueCount =
        Math.max(0, metrics.docOverflow - 2) +
        metrics.pageOverflows.length +
        metrics.chartTextOverflows.length;
      if (issueCount > 0) {
        console.log(
          `${viewport.width}px ${path}: doc=${metrics.docOverflow}px ` +
            `elements=${metrics.pageOverflows.length} ` +
            `chartText=${metrics.chartTextOverflows.length}`
        );
      }
      if (metrics.chartTextOverlaps.length > 0) {
        console.log(
          `${viewport.width}px ${path}: text overlaps=${metrics.chartTextOverlaps.length}`,
          metrics.chartTextOverlaps
            .slice(0, 8)
            .map(
              (overlap) =>
                `${overlap.first} <> ${overlap.second} (${overlap.width}x${overlap.height})`
            )
            .join(" | ")
        );
      }
    }
  }

  const reportPath = resolve(resultsDir, "report.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
  const issueRows = report.filter(
    (entry) =>
      entry.docOverflow > 2 ||
      entry.pageOverflows.length > 0 ||
      entry.chartTextOverflows.length > 0 ||
      entry.chartTextOverlaps.length > 0
  );
  console.log(`Scenes checked: ${scenePaths.length}`);
  console.log(`Issue rows: ${issueRows.length}`);
  console.log(`Report: ${reportPath}`);
  assert(issueRows.length === 0, `Scene layout audit found ${issueRows.length} issue rows`);
} finally {
  await browser?.close();
  server.kill();
}
