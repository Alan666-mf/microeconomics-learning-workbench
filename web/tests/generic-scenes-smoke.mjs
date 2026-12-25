import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4178;
const baseUrl = `http://127.0.0.1:${port}`;
const resultsDir = resolve(root, "test-results", "generic-scenes");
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

const flagshipPaths = new Set([
  "/lab/tax-incidence",
  "/lab/monopoly",
  "/lab/consumer-choice",
  "/lab/elasticity-revenue"
]);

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

async function documentOverflow(page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
}

async function closeInspector(page) {
  const closeButton = page.locator(".chart-inspector .close-button");
  if (await closeButton.count()) {
    await closeButton.click();
  }
}

async function leaderStart(page) {
  const dot = page
    .locator(".inspector-leader .inspector-leader-dot:not(.end)")
    .first();
  await dot.waitFor({ state: "attached" });
  return dot.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  });
}

async function assertLeaderInsideChart(page, point) {
  const chart = await page.locator(".chart-frame").boundingBox();
  assert(chart, "Chart frame has no bounding box");
  if (!chart) {
    return;
  }
  assert(
    point.x >= chart.x - 2 &&
      point.x <= chart.x + chart.width + 2 &&
      point.y >= chart.y - 2 &&
      point.y <= chart.y + chart.height + 2,
    "Leader start is outside the chart frame"
  );
}

async function assertAreaLeaderInside(page, objectKey, point) {
  const path = page.locator(`[data-chart-object="${objectKey}"] .area-shape`);
  assert((await path.count()) === 1, "Area leader anchor has no area path");
  const inside = await path.evaluate((element, anchor) => {
    const geometry = element;
    const svg = geometry.ownerSVGElement;
    if (!(geometry instanceof SVGGeometryElement) || !svg) {
      return false;
    }
    const screenPoint = svg.createSVGPoint();
    screenPoint.x = anchor.x;
    screenPoint.y = anchor.y;
    const localPoint = screenPoint.matrixTransform(
      svg.getScreenCTM()?.inverse()
    );
    return geometry.isPointInFill(localPoint);
  }, point);
  assert(inside, "Area leader does not start inside the selected area");
}

async function assertLineLeaderOnCurve(page, objectKey, point) {
  const path = page.locator(`[data-chart-object="${objectKey}"] .series-line`);
  assert((await path.count()) === 1, "Line leader anchor has no curve path");
  const distance = await path.evaluate((element, anchor) => {
    const geometry = element;
    const svg = geometry.ownerSVGElement;
    if (!(geometry instanceof SVGGeometryElement) || !svg) {
      return Number.POSITIVE_INFINITY;
    }
    const matrix = svg.getScreenCTM();
    if (!matrix) {
      return Number.POSITIVE_INFINITY;
    }
    const total = geometry.getTotalLength();
    let minimum = Number.POSITIVE_INFINITY;
    for (let index = 0; index <= 400; index += 1) {
      const local = geometry.getPointAtLength((total * index) / 400);
      const screen = local.matrixTransform(matrix);
      minimum = Math.min(
        minimum,
        Math.hypot(screen.x - anchor.x, screen.y - anchor.y)
      );
    }
    return minimum;
  }, point);
  assert(distance <= 4, `Line leader is ${distance.toFixed(1)}px away from its curve`);
}

async function assertPointLeaderAtPoint(page, objectKey, point) {
  const object = page.locator(
    `[data-chart-object="${objectKey}"][data-chart-object-kind="point"]`
  );
  assert((await object.count()) === 1, "Point leader anchor has no point object");
  const center = await object.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  });
  assert(
    Math.hypot(center.x - point.x, center.y - point.y) <= 4,
    "Point leader does not start at the selected point"
  );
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
  assert(executablePath, "No Chromium-based browser found");
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route("**/api/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}"
    });
  });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.goto(`${baseUrl}/lab`, { waitUntil: "networkidle" });
  const allScenePaths = await page.locator(".lab-scene-row").evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("href")).filter(Boolean)
  );
  const genericPaths = allScenePaths.filter((path) => !flagshipPaths.has(path));
  assert(genericPaths.length === 28, `Expected 28 generic scenes, found ${genericPaths.length}`);
  const selectedPaths = process.env.SCENE_PATH
    ? genericPaths.filter((path) => path === process.env.SCENE_PATH)
    : genericPaths;
  assert(selectedPaths.length > 0, `No generic scene matched ${process.env.SCENE_PATH}`);

  for (const path of selectedPaths) {
    console.log(`Checking ${path}`);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    assert((await documentOverflow(page)) <= 2, `${path} has desktop overflow`);
    assert(
      await page.locator(".generic-workspace").isVisible(),
      `${path} is missing the generic workspace`
    );
    await page.screenshot({
      path: resolve(resultsDir, `${path.split("/").at(-1)}-desktop-clean.png`)
    });

    const matrixCells = page.locator(".matrix-wrap td[role='button']");
    const chartObjects = page.locator("[data-chart-object-kind]");
    const selectableCount = (await matrixCells.count()) + (await chartObjects.count());
    assert(selectableCount > 0, `${path} has no selectable chart object`);

    if (await page.locator(".economic-chart svg").count()) {
      const axesBefore = await page
        .locator(".chart-axes text")
        .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
      const pathsBefore = await page
        .locator(".economic-chart .series-line")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("d")));
      const firstSlider = page.locator('.generic-params input[type="range"]').first();
      const sliderValue = await firstSlider.evaluate((element) => {
        const minimum = Number(element.getAttribute("min"));
        const maximum = Number(element.getAttribute("max"));
        const current = Number(element.value);
        return current === minimum ? maximum : minimum;
      });
      await firstSlider.evaluate((element, value) => {
        element.value = String(value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
      }, sliderValue);
      await page.waitForTimeout(220);
      const axesAfter = await page
        .locator(".chart-axes text")
        .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
      const pathsAfter = await page
        .locator(".economic-chart .series-line")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("d")));
      assert(
        JSON.stringify(axesAfter) === JSON.stringify(axesBefore),
        `${path} changes axes when a parameter changes`
      );
      assert(
        JSON.stringify(pathsAfter) !== JSON.stringify(pathsBefore),
        `${path} does not move any curve when a parameter changes`
      );
    }

    await page.locator(".generic-chart-column").scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => window.scrollY);
    let selectionKind = "matrix";
    if ((await matrixCells.count()) > 0) {
      await matrixCells.first().dispatchEvent("click");
    } else {
      const area = page.locator("[data-chart-object-kind='area']").first();
      const point = page.locator("[data-chart-object-kind='point']").first();
      const line = page.locator("[data-chart-object-kind='line']").first();
      if (await area.count()) {
        selectionKind = "area";
        await area.dispatchEvent("click");
      } else if (await point.count()) {
        selectionKind = "point";
        await point.dispatchEvent("click");
      } else {
        selectionKind = "line";
        await line.dispatchEvent("click");
      }
    }
    const inspector = page.locator(".chart-inspector");
    await inspector.waitFor({ state: "visible" });
    const oversizedIcons = await inspector.locator(".app-icon").evaluateAll(
      (nodes) =>
        nodes
          .map((node) => node.getBoundingClientRect())
          .filter((rect) => rect.width > 40 || rect.height > 40).length
    );
    assert(
      oversizedIcons === 0,
      `${path} inspector contains stretched interface icons`
    );
    assert(
      (await inspector.locator("h3").textContent())?.trim().length > 0,
      `${path} inspector has no object heading`
    );
    assert(
      (await inspector.getByText("本图相关公式").count()) === 1,
      `${path} inspector is missing related formulas`
    );
    assert(
      (await inspector.locator(".katex-error, .formula-render-error").count()) === 0,
      `${path} inspector contains a formula rendering error`
    );
    await page.screenshot({
      path: resolve(
        resultsDir,
        `${path.split("/").at(-1)}-inspector-desktop.png`
      )
    });
    if (selectionKind !== "matrix") {
      const objectKey = await inspector.getAttribute("data-active-object");
      assert(objectKey, `${path} inspector has no active object key`);
      let start = await leaderStart(page);
      await assertLeaderInsideChart(page, start);
      if (selectionKind === "area") {
        await assertAreaLeaderInside(page, objectKey, start);
      } else if (selectionKind === "line") {
        await assertLineLeaderOnCurve(page, objectKey, start);
      } else if (selectionKind === "point") {
        await assertPointLeaderAtPoint(page, objectKey, start);
      }

      const firstSlider = page
        .locator('.generic-params input[type="range"]')
        .first();
      const nextSliderValue = await firstSlider.evaluate((element) => {
        const minimum = Number(element.getAttribute("min"));
        const maximum = Number(element.getAttribute("max"));
        const current = Number(element.value);
        return current === minimum ? maximum : minimum;
      });
      await firstSlider.evaluate((element, value) => {
        element.value = String(value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
      }, nextSliderValue);
      await page.waitForTimeout(260);
      start = await leaderStart(page);
      await assertLeaderInsideChart(page, start);
      if (selectionKind === "area") {
        await assertAreaLeaderInside(page, objectKey, start);
      } else if (selectionKind === "line") {
        await assertLineLeaderOnCurve(page, objectKey, start);
      } else if (selectionKind === "point") {
        await assertPointLeaderAtPoint(page, objectKey, start);
      }
    }
    const scrollAfter = await page.evaluate(() => window.scrollY);
    assert(
      Math.abs(scrollAfter - scrollBefore) <= 2,
      `${path} scrolls the page when selecting a chart object`
    );
    await closeInspector(page);

    await page.getByRole("button", { name: "公式", exact: true }).click();
    if ((await page.locator("[data-chart-object-kind='line']").count()) > 0) {
      assert(
        (await page.locator(".curve-relation-card").count()) > 0,
        `${path} formulas tab is missing curve equation cards`
      );
    }
    assert(
      (await page.locator(".formula-card-button").count()) > 0,
      `${path} formulas tab is missing clickable formula cards`
    );
    await page.locator(".formula-card-button").first().click();
    await inspector.waitFor({ state: "visible" });
    assert(
      (await inspector.locator(".formula-block").count()) === 1,
      `${path} formula card does not open a formula inspector`
    );
    await closeInspector(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    assert((await documentOverflow(page)) <= 2, `${path} has mobile overflow`);
    const chartBounds = await page.locator(".economic-chart svg, .matrix-wrap").first().evaluate(
      (element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, width: rect.width };
      }
    );
    assert(
      chartBounds.left >= -1 && chartBounds.right <= 391,
      `${path} chart escapes the mobile viewport`
    );
    await page.screenshot({
      path: resolve(resultsDir, `${path.split("/").at(-1)}-mobile-clean.png`)
    });

    await page.locator(".generic-chart-column").scrollIntoViewIfNeeded();
    if ((await page.locator(".matrix-wrap td[role='button']").count()) > 0) {
      await page.locator(".matrix-wrap td[role='button']").first().dispatchEvent("click");
    } else {
      const area = page.locator("[data-chart-object-kind='area']").first();
      const point = page.locator("[data-chart-object-kind='point']").first();
      const line = page.locator("[data-chart-object-kind='line']").first();
      if (await area.count()) {
        await area.dispatchEvent("click");
      } else if (await point.count()) {
        await point.dispatchEvent("click");
      } else {
        await line.dispatchEvent("click");
      }
    }
    await inspector.waitFor({ state: "visible" });
    const inspectorWidth = await inspector.evaluate(
      (element) => element.getBoundingClientRect().width
    );
    assert(inspectorWidth <= 390, `${path} inspector escapes the mobile viewport`);
    await page.screenshot({
      path: resolve(resultsDir, `${path.split("/").at(-1)}-mobile.png`)
    });
    await closeInspector(page);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/lab/ppf`, { waitUntil: "networkidle" });
  await page.locator(".generic-chart-column").scrollIntoViewIfNeeded();
  const scrollBeforeStory = await page.evaluate(() => window.scrollY);
  await page.getByRole("button", { name: "分步演示" }).click();
  const storyDrawer = page.locator(".story-drawer");
  await storyDrawer.waitFor({ state: "visible" });
  const storyBounds = await storyDrawer.boundingBox();
  assert(
    storyBounds &&
      storyBounds.y >= 0 &&
      storyBounds.y + storyBounds.height <= 900,
    "Story playback is not visible beside the chart"
  );
  await page.waitForTimeout(220);
  await page.screenshot({
    path: resolve(resultsDir, "ppf-story.png")
  });
  const firstStoryTitle = await storyDrawer.locator("h2").textContent();
  const storyNextBounds = await storyDrawer
    .getByRole("button", { name: "下一步" })
    .boundingBox();
  assert(storyNextBounds, "Story next button has no bounding box");
  if (!storyNextBounds) {
    throw new Error("Story next button has no bounding box");
  }
  await page.mouse.click(
    storyNextBounds.x + storyNextBounds.width / 2,
    storyNextBounds.y + storyNextBounds.height / 2
  );
  await page.waitForTimeout(120);
  assert(
    (await storyDrawer.locator("h2").textContent()) !== firstStoryTitle,
    "Story playback did not advance"
  );
  const scrollAfterStory = await page.evaluate(() => window.scrollY);
  assert(
    Math.abs(scrollAfterStory - scrollBeforeStory) <= 2,
    "Story playback moved the page away from the chart"
  );
  await storyDrawer.getByRole("button", { name: "关闭" }).click();
  assert(
    (await page.locator(".story-drawer").count()) === 0,
    "Story playback did not close"
  );

  assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
  console.log("Generic scene standard smoke test passed");
  console.log(`Scenes checked: ${selectedPaths.length}`);
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser?.close();
  server.kill();
}
