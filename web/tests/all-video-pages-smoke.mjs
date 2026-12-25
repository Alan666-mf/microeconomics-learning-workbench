import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
const resultsDir = resolve(root, "test-results", "public-videos");
const catalog = JSON.parse(
  await readFile(
    resolve(root, "src", "data", "generated", "video-catalog.json"),
    "utf8"
  )
).videos;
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

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

assert(browserCandidates[0], "No Chromium-based browser found");
await mkdir(resultsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: browserCandidates[0],
  headless: true
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  for (const video of catalog) {
    const mediaResponse = await fetch(
      `${baseUrl}/media/videos/${video.videoId}.mp4`,
      { method: "HEAD" }
    );
    assert(
      mediaResponse.ok,
      `${video.videoId} media returned ${mediaResponse.status}`
    );

    await page.goto(
      `${baseUrl}/book/${video.chapterId}/videos/${video.videoId}`,
      { waitUntil: "domcontentloaded" }
    );
    await page.locator(".node-list-card").waitFor({
      state: "visible",
      timeout: 15000
    });
    await page.waitForFunction(
      (count) =>
        document.querySelectorAll(".node-list-card ol li").length === count,
      video.nodeCount,
      { timeout: 15000 }
    );
    const heading = (await page.locator("h1").textContent())?.trim() ?? "";
    assert(
      heading === video.title,
      `${video.videoId} heading mismatch: ${heading}`
    );
    const listedNodes = await page.locator(".node-list-card ol li").count();
    const timelineNodes = await page.locator(".timeline-node").count();
    assert(
      listedNodes === video.nodeCount && timelineNodes === video.nodeCount,
      `${video.videoId} node mismatch: ${listedNodes}/${timelineNodes}/${video.nodeCount}`
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `${video.videoId} overflows by ${overflow}px`);
    const katexErrors = await page.locator(".katex-error").count();
    assert(!katexErrors, `${video.videoId} has ${katexErrors} KaTeX errors`);
    console.log(`${video.videoId} | ${video.nodeCount} nodes | OK`);
  }

  await page.goto(
    `${baseUrl}/book/ch05/videos/micro-ch05-02`,
    { waitUntil: "domcontentloaded" }
  );
  await page.locator(".node-list-card").waitFor({
    state: "visible",
    timeout: 15000
  });
  await page.waitForFunction(
    (count) =>
      document.querySelectorAll(".node-list-card ol li").length === count,
    5,
    { timeout: 15000 }
  );
  await page.screenshot({
    path: resolve(resultsDir, "short-run-costs.png"),
    fullPage: true
  });
  console.log(`All ${catalog.length} public video pages passed`);
} finally {
  await browser.close();
}
