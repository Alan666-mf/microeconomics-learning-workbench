import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { statusFixture } from "./status-fixture.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4175;
const baseUrl = `http://127.0.0.1:${port}`;
const resultsDir = resolve(root, "test-results", "ui");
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

const scenes = [
  {
    name: "tax",
    path: "/lab/tax-incidence",
    objectId: "tax-revenue",
    objectHeading: "税收收入",
    otherObjectId: "consumer-surplus",
    otherObjectHeading: "消费者剩余",
    chipFormulaId: "taxRevenue",
    objectCount: 4,
    variables: ["a", "b", "c", "s", "t"],
    tones: ["cs", "ps", "tax", "dwl"],
    sliderValue: "30",
    queryKey: "t",
    resultText: "225"
  },
  {
    name: "monopoly",
    path: "/lab/monopoly",
    objectId: "profit",
    objectHeading: "经济利润",
    otherObjectId: "consumer-surplus",
    otherObjectHeading: "消费者剩余",
    chipFormulaId: "monopolyProfit",
    objectCount: 3,
    variables: ["a", "b", "MC"],
    tones: ["mr", "profit", "cs", "profit", "dwl"],
    sliderValue: "40",
    queryKey: "c",
    resultText: "450"
  },
  {
    name: "consumer",
    path: "/lab/consumer-choice",
    objectId: "tangency",
    objectHeading: "最优切点",
    otherObjectId: "affordable-set",
    otherObjectHeading: "可负担集合",
    otherClickPosition: { x: 30, y: 120 },
    chipFormulaId: "consumerMrs",
    objectCount: 4,
    variables: ["I", "Px", "Py", "α"],
    tones: ["budget", "ps", "profit", "profit"],
    sliderValue: "0.8",
    queryKey: "a",
    resultText: "32"
  },
  {
    name: "elasticity",
    path: "/lab/elasticity-revenue",
    objectId: "elasticity-point",
    objectHeading: "当前需求点",
    otherObjectId: "revenue-area",
    otherObjectHeading: "总收益矩形",
    chipFormulaId: "elasticityPoint",
    objectCount: 6,
    variables: ["a", "b", "Q"],
    tones: ["demand", "supply", "profit", "profit", "profit"],
    sliderValue: "60",
    queryKey: "q",
    resultText: "2,400"
  }
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function assertFormulasRendered(page, label) {
  const failures = await page.locator(".katex-error, .formula-render-error").count();
  assert(failures === 0, `${label} has ${failures} formula rendering failures`);

  const formulaCount = await page.locator(".formula-text").count();
  assert(formulaCount > 0, `${label} does not render any formulas`);

  const emptyFormulas = await page.locator(".formula-text").evaluateAll((nodes) =>
    nodes.filter((node) => !node.querySelector(".katex")).length
  );
  assert(emptyFormulas === 0, `${label} has ${emptyFormulas} empty formulas`);
}

async function assertInspector(page, objectId, expectedHeading) {
  const inspector = page.locator(".chart-inspector");
  await inspector.waitFor({ state: "visible" });
  assert((await inspector.count()) === 1, "Inspector is not rendered");
  assert(
    (await inspector.getAttribute("data-active-object")) === objectId,
    `Inspector did not select ${objectId}`
  );
  assert(
    (await inspector.locator("h3").textContent())?.includes(expectedHeading),
    `Inspector heading does not describe ${expectedHeading}`
  );
  assert(
    (await inspector.textContent())?.includes("代入当前参数"),
    "Inspector is missing the current-value substitution"
  );
  assert(
    (await inspector.locator(".formula-result").count()) > 0,
    "Inspector has no calculated formula result"
  );
  const substitution = inspector
    .locator("details")
    .filter({ hasText: "代入当前参数" })
    .first();
  assert(
    (await substitution.count()) === 1 &&
      !(await substitution.evaluate((element) => element.hasAttribute("open"))),
    "Inspector substitution details should be collapsed by default"
  );
  await assertFormulasRendered(page, `inspector ${objectId}`);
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

async function assertLeaderAnchor(page, objectId) {
  const chart = await page.locator(".chart-frame").boundingBox();
  const start = await leaderStart(page);
  assert(chart, "Chart frame has no bounding box");
  if (!chart) {
    return start;
  }
  assert(
    start.x >= chart.x - 2 &&
      start.x <= chart.x + chart.width + 2 &&
      start.y >= chart.y - 2 &&
      start.y <= chart.y + chart.height + 2,
    `Leader for ${objectId} starts outside the chart`
  );

  const source = page.locator(
    `.chart-frame [data-chart-object="${objectId}"]`
  );
  assert((await source.count()) === 1, `Missing leader source for ${objectId}`);
  const result = await source.evaluate((element, anchor) => {
    if (element instanceof SVGCircleElement) {
      const rect = element.getBoundingClientRect();
      return {
        kind: "point",
        distance: Math.hypot(
          rect.left + rect.width / 2 - anchor.x,
          rect.top + rect.height / 2 - anchor.y
        )
      };
    }
    if (
      element instanceof SVGGeometryElement &&
      window.getComputedStyle(element).fill !== "none" &&
      typeof element.isPointInFill === "function"
    ) {
      const svg = element.ownerSVGElement;
      const matrix = svg?.getScreenCTM();
      if (!svg || !matrix) {
        return { kind: "area", inside: false };
      }
      const point = svg.createSVGPoint();
      point.x = anchor.x;
      point.y = anchor.y;
      return {
        kind: "area",
        inside: element.isPointInFill(point.matrixTransform(matrix.inverse()))
      };
    }
    const rect = element.getBoundingClientRect();
    return {
      kind: "object",
      inside:
        anchor.x >= rect.left - 2 &&
        anchor.x <= rect.right + 2 &&
        anchor.y >= rect.top - 2 &&
        anchor.y <= rect.bottom + 2
    };
  }, start);
  if (result.kind === "area") {
    assert(result.inside, `Leader for ${objectId} does not start inside its area`);
  } else if (result.kind === "point") {
    assert(result.distance <= 4, `Leader for ${objectId} misses its point`);
  } else {
    assert(result.inside, `Leader for ${objectId} misses its object`);
  }
  return start;
}

async function assertLegacyQuestionUiRemoved(page, label) {
  for (const selector of [
    ".prediction-card",
    ".quiz-panel",
    ".chart-object-index",
    ".question"
  ]) {
    assert(
      (await page.locator(selector).count()) === 0,
      `${label} still contains legacy UI: ${selector}`
    );
  }

  const bodyText = (await page.locator("body").textContent()) ?? "";
  assert(!bodyText.includes("先别拖滑块"), `${label} still contains the prediction card copy`);
  assert(!bodyText.includes("提交判断"), `${label} still contains quiz actions`);
}

async function waitForQueryValue(page, key, value) {
  await page.waitForFunction(
    ([expectedKey, expectedValue]) =>
      new URLSearchParams(window.location.search).get(expectedKey) === expectedValue,
    [key, value],
    { timeout: 4000 }
  );
}

async function scrollWorkspaceIntoView(page) {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    const workspace = document.querySelector(".scene-workspace");
    if (workspace) {
      window.scrollTo(
        0,
        workspace.getBoundingClientRect().top + window.scrollY - 92
      );
    }
  });
  await page.waitForTimeout(80);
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
  assert(executablePath, "No Chromium-based browser found");

  browser = await chromium.launch({
    executablePath,
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith("/auth/csrf")
      ? { token: "ui-test-csrf" }
      : path.endsWith("/ai/status")
        ? {
            enabled: false,
            model: "DeepSeek",
            filing: "",
            dailyRequests: 0,
            dailyTokens: 0
          }
        : path.endsWith("/status")
          ? statusFixture
        : {};
    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/json",
        "set-cookie": "mw_csrf=ui-test-csrf; Path=/"
      },
      body: JSON.stringify(body)
    });
  });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 872 });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  assert((await page.locator("h1").first().textContent())?.includes("总览"), "Home overview heading missing");
  assert(await page.locator(".desktop-rail").isVisible(), "Desktop chart rail is missing");
  assert(
    (await page.locator(".desktop-topbar").count()) === 0,
    "Top-level overview page should not render a redundant breadcrumb topbar"
  );
  assert(
    (await page.locator(".scene-card").count()) === 0,
    "Overview should not contain chart cards"
  );
  assert(
    (await page.locator(".continue-card").count()) === 1 &&
      (await page.locator(".mastery-progress .progress-meter").count()) === 1 &&
      (await page.locator(".entry-cards .entry-card").count()) === 3 &&
      (await page.locator(".hero-demo").count()) === 0,
    "Overview is missing its continue card, progress meter, or three entry cards, or still renders the chart demo"
  );
  assert(
    (await page.locator(".mindmap-board").count()) === 1 &&
      (await page.locator(".mindmap-module").count()) === 4 &&
      (await page.locator(".mindmap-board .chapter-node").count()) === 11,
    "Overview book progress mind map is incomplete"
  );
  assert(
    (await page.locator(".mastery-overview, .practice-overview").count()) === 0,
    "Overview should not render legacy duplicate summary blocks"
  );
  const overviewMetrics = await page.evaluate(() => {
    const cta = document.querySelector(".continue-cta")?.getBoundingClientRect();
    const meter = document.querySelector(".mastery-progress .progress-meter")?.getBoundingClientRect();
    const cards = Array.from(document.querySelectorAll(".entry-cards .entry-card")).map((el) =>
      el.getBoundingClientRect()
    );
    const mindmap = document.querySelector(".mindmap-board")?.getBoundingClientRect();
    const solidButtons = Array.from(
      document.querySelectorAll("main .button:not(.button-secondary)")
    ).filter((el) => {
      const style = getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    }).length;
    return {
      ctaBottom: cta ? Math.round(cta.bottom) : 9999,
      meterBottom: meter ? Math.round(meter.bottom) : 9999,
      cardsMaxBottom: cards.length ? Math.round(Math.max(...cards.map((r) => r.bottom))) : 9999,
      mindmapTop: mindmap ? Math.round(mindmap.top) : 9999,
      solidButtons
    };
  });
  assert(
    overviewMetrics.ctaBottom <= 872 &&
      overviewMetrics.meterBottom <= 872 &&
      overviewMetrics.cardsMaxBottom <= 872 &&
      overviewMetrics.mindmapTop < 520,
    `Overview key elements or mind map exceed 872px fold: ${JSON.stringify(overviewMetrics)}`
  );
  assert(
    overviewMetrics.solidButtons === 1,
    `Overview should have exactly 1 solid primary button, found ${overviewMetrics.solidButtons}`
  );
  await page.locator(".mindmap-board .chapter-node").nth(1).click();
  await page.locator(".branch-detail-panel").waitFor({ state: "visible" });
  assert(
    (await page.locator(".branch-detail-panel .section-leaf").count()) > 0,
    "Clicking a chapter node did not expand its knowledge-point leaves"
  );
  await page.locator(".branch-detail-panel .detail-close").click();
  await page.locator(".branch-detail-panel").waitFor({ state: "hidden" });
  assert(
    (await page.locator(".desktop-rail .primary-nav .nav-link").count()) === 6,
    "Primary sidebar should expose six navigation links"
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  assert(
    (await page.locator(".scene-nav-link").count()) === 0,
    "Sidebar should not duplicate the chart catalog"
  );
  assert(
    (await page.locator(".question-progress").count()) === 0,
    "Legacy question progress should not remain on the overview"
  );
  assert(
    (await page.locator(".rail-progress").count()) === 0,
    "Legacy sidebar progress should be removed"
  );
  assert(
    (await page.locator(".desktop-rail .secondary-nav").count()) === 0 &&
      (await page.locator(".desktop-rail .local-warning").count()) === 0,
    "Legacy sidebar links or local warning are still rendered"
  );
  const railLayout = await page.locator(".desktop-rail .workbench-nav").evaluate(
    (element) => ({
      overflow: getComputedStyle(element).overflow,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight
    })
  );
  assert(
    railLayout.overflow === "visible" && railLayout.scrollHeight <= railLayout.clientHeight + 1,
    "Sidebar still creates an internal scrollbar or overflow strip"
  );
  const railFill = await page.locator(".desktop-rail").evaluate((element) => {
    const rail = element.getBoundingClientRect();
    const nav = element.querySelector(".workbench-nav")?.getBoundingClientRect();
    return {
      overflow: element.scrollWidth - element.clientWidth,
      unusedRight: nav ? Math.round(rail.right - nav.right) : -1
    };
  });
  assert(
    railFill.overflow <= 1 && railFill.unusedRight <= 16,
    "Sidebar navigation does not fill the rail width"
  );
  assert(
    (await page.locator(".desktop-rail .rail-toggle svg rect").count()) === 1 &&
      (await page.locator(".desktop-rail .rail-toggle svg path").count()) === 1,
    "Rail toggle does not use the sidebar panel icon"
  );
  assert(
    (await page.locator(".desktop-rail .brand-logo").count()) === 1 &&
      (await page.locator(".desktop-rail .brand-logo").evaluate(
        (element) =>
          element.complete &&
          element.naturalWidth > 0 &&
          getComputedStyle(element).objectFit === "contain"
      )),
    "Sidebar brand logo is missing or not rendered at full resolution"
  );
  const homeTitleSize = await page.locator("h1").first().evaluate(
    (element) => Number.parseFloat(getComputedStyle(element).fontSize)
  );
  assert(homeTitleSize <= 40, `Home title is still poster-sized: ${homeTitleSize}px`);
  const homeText = (await page.locator("body").textContent()) ?? "";
  assert(!homeText.includes("已掌握判断"), "Home still exposes quiz progress");
  assert(!homeText.includes("EconLearn"), "Workbench still uses the reference site brand");
  assert(!homeText.includes("沙盒"), "Home still uses legacy sandbox copy");
  assert(
    (await page.locator(".app-icon").evaluateAll((nodes) =>
      nodes.filter(
        (node) => !node.querySelector("path, rect, circle, polyline, polygon")
      ).length
    )) === 0,
    "One or more interface icons have no vector geometry"
  );
  await page.screenshot({ path: resolve(resultsDir, "home-desktop.png"), fullPage: true });

  const railWidthBefore = await page.locator(".desktop-rail").evaluate(
    (element) => element.getBoundingClientRect().width
  );
  await page.locator(".desktop-rail .rail-toggle").click();
  await page.waitForTimeout(220);
  const railWidthCollapsed = await page.locator(".desktop-rail").evaluate(
    (element) => element.getBoundingClientRect().width
  );
  assert(
    railWidthCollapsed < railWidthBefore - 100,
    "Sidebar did not collapse"
  );
  await page.reload({ waitUntil: "networkidle" });
  assert(
    (await page.locator(".desktop-rail").evaluate(
      (element) => element.getBoundingClientRect().width
    )) < 120,
    "Collapsed sidebar state did not persist"
  );
  const collapsedLinkLabels = await page
    .locator(".desktop-rail .primary-nav .nav-link")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("aria-label") ?? "")
    );
  assert(
    collapsedLinkLabels.length === 6 &&
      collapsedLinkLabels.every((label) => label.trim().length > 0),
    "Collapsed sidebar navigation lost its accessible names"
  );
  await page.locator(".desktop-rail .rail-toggle").click();
  await page.waitForTimeout(220);
  assert(
    (await page.locator(".desktop-rail").evaluate(
      (element) => element.getBoundingClientRect().width
    )) > 220,
    "Sidebar did not expand"
  );

  const accountTrigger = page.locator(".desktop-rail .rail-profile");
  await accountTrigger.click();
  const accountMenu = page.locator(".desktop-rail #account-menu");
  await accountMenu.waitFor({ state: "visible" });
  assert(
    (await accountMenu.getByRole("menuitem").count()) >= 5 &&
      (await accountMenu.getByRole("menuitem", { name: "学习档案" }).count()) === 1 &&
      (await accountMenu.getByRole("menuitem", { name: "知识手册" }).count()) === 1 &&
      (await accountMenu.getByRole("menuitem", { name: "内容来源" }).count()) === 1,
    "Account menu is missing profile or resource entries"
  );
  await page.locator(".overview-heading").click();
  await accountMenu.waitFor({ state: "hidden" });

  await page.locator(".desktop-rail .search-trigger").click();
  const searchDialog = page.locator("dialog.search-dialog");
  await searchDialog.waitFor({ state: "visible" });
  await searchDialog.locator("#global-search-input").fill("从量税");
  assert(
    (await searchDialog.locator(".search-results button").count()) > 0,
    "Global search returned no matching content"
  );
  await searchDialog
    .locator(".search-results section")
    .filter({ has: page.locator("h3", { hasText: "图表" }) })
    .locator("button")
    .filter({ hasText: "从量税" })
    .first()
    .click();
  await page.waitForURL(/\/lab\/tax-incidence/, { timeout: 4000 });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.keyboard.press("Control+K");
  await searchDialog.waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await searchDialog.waitFor({ state: "hidden" });

  await page.goto(`${baseUrl}/lab/tax-incidence?t=12`, { waitUntil: "networkidle" });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".scene-card, .continue-panel").count()) === 0,
    "Overview started showing charts again after visiting a scene"
  );

  await page.goto(`${baseUrl}/glossary`, { waitUntil: "networkidle" });
  await page.locator('input[aria-label="搜索术语"]').fill("吉芬");
  const giffenCard = page.locator(".term-card").filter({
    has: page.locator(".term-copy strong", { hasText: "吉芬品" })
  });
  await giffenCard.first().waitFor({ state: "visible" });
  assert(
    (await giffenCard.count()) >= 1,
    "Glossary search did not expose the Giffen term"
  );
  await giffenCard.first().click();
  await page.waitForURL(/\/glossary\/ch03-017/);
  await page.getByRole("heading", { name: /吉芬品/ }).waitFor();
  assert(
    (await page.locator("h1").first().textContent())?.includes("吉芬品"),
    "Glossary detail did not open"
  );
  await page.locator("#term-textbook").waitFor({ state: "visible" });
  assert(
    (await page.locator(".term-toc a").count()) >= 7 &&
      (await page.locator("#term-textbook, #term-mechanism, #term-application, #term-boundaries, #term-questions").count()) ===
        5,
    "Glossary detail is missing its long-form sections"
  );
  assert(
    ((await page.locator(".term-article").textContent()) ?? "").length > 900,
    "Glossary detail is still too short"
  );

  await page.goto(`${baseUrl}/book/ch02`, { waitUntil: "networkidle" });
  const inlineTerm = page.locator(".inline-term").first();
  await inlineTerm.click();
  const termPreview = page.locator(".term-preview");
  await termPreview.waitFor({ state: "visible" });
  assert(
    (await termPreview.locator("h2").textContent())?.trim().length > 0,
    "Inline term preview has no heading"
  );
  await termPreview.getByRole("link", { name: /查看详细解析/ }).click();
  await page.waitForURL(/\/glossary\//);
  await page
    .getByRole("link", { name: "返回章节学习" })
    .first()
    .waitFor({ state: "visible" });
  assert(
    await page.getByRole("link", { name: "返回章节学习" }).first().isVisible(),
    "Glossary detail is missing the return-to-chapter action"
  );
  await page.getByRole("link", { name: "返回章节学习" }).first().click();
  await page.waitForURL(/\/book\/ch02/);

  const firstKnowledge = page.locator(".knowledge-section").first();
  await firstKnowledge.locator(".book-chart-frame").waitFor({
    state: "visible"
  });
  assert(
    (await firstKnowledge.locator('.book-chart-frame input[type="range"]').count()) === 0,
    "Knowledge chart should not expose parameter controls"
  );
  assert(
    ((await firstKnowledge.textContent()) ?? "").length > 700,
    "Knowledge section content is too short"
  );
  assert(
    (await firstKnowledge.locator(".concept-card").count()) > 0,
    "Knowledge section has no concept cards"
  );
  assert(
    (await firstKnowledge.locator(".formula-card").count()) > 0,
    "Knowledge section has no formula cards"
  );
  assert(
    (await firstKnowledge.locator(".katex-error, .formula-render-error").count()) === 0,
    "Knowledge section contains a formula rendering error"
  );
  await firstKnowledge
    .locator('.book-chart-frame [data-chart-object-kind="line"]')
    .first()
    .dispatchEvent("click");
  const minimalInspector = page.locator(".chart-inspector.is-minimal");
  await minimalInspector.waitFor({ state: "visible" });
  assert(
    (await minimalInspector.locator(".formula-block, .inspector-details").count()) === 0,
    "Knowledge chart inspector contains unrelated detail sections"
  );
  await page.locator(".inspector-leader-line").waitFor({ state: "visible" });
  await minimalInspector.locator(".close-button").click();
  assert(
    (await page.getByRole("link", { name: "开始章节练习" }).count()) > 0,
    "Chapter learning page is missing the chapter practice entry"
  );

  await firstKnowledge.locator(".mastery-button").click();
  await page.waitForTimeout(120);
  assert(
    await firstKnowledge.locator(".mastery-button.mastered").isVisible(),
    "Knowledge point mastery did not update"
  );

  await page.goto(`${baseUrl}/lab`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".scene-thumbnail").count()) > 0,
    "Chart catalog should render engine-driven thumbnails"
  );
  await page.locator('input[aria-label="搜索图表"]').fill("税收");
  assert(
    (await page.locator(".lab-scene-row").count()) === 1,
    "Chart catalog search did not filter the chapter list"
  );
  const sceneTitleSize = await page
    .locator(".scene-title")
    .first()
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  assert(
    sceneTitleSize >= 16.5,
    "Chart catalog scene titles are still too small"
  );
  await page.screenshot({
    path: resolve(resultsDir, "lab-desktop.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/lab/externality`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "易错" }).click();
  assert(
    (await page.locator(".pitfall-card").count()) > 0 &&
      (await page.locator(".pitfall-card > span").count()) === 0,
    "Pitfall cards still expose internal mistake codes"
  );
  await page.screenshot({
    path: resolve(resultsDir, "pitfall-tab.png"),
    fullPage: true
  });

  for (const scenePath of [
    "/lab/consumer-choice",
    "/lab/tax-incidence",
    "/lab/monopoly",
    "/lab/elasticity-revenue"
  ]) {
    await page.goto(`${baseUrl}${scenePath}`, { waitUntil: "networkidle" });
    assert(
      (await page.locator(".chart-card h2").count()) === 0 &&
        (await page.locator(".chart-card .chart-kicker").count()) === 0 &&
        (await page.locator(".chart-card .chart-status-row").count()) === 1,
      `${scenePath} still repeats the scene title inside the chart card`
    );
    if (scenePath === "/lab/consumer-choice") {
      await page.screenshot({
        path: resolve(resultsDir, "consumer-choice-header.png"),
        fullPage: true
      });
    }
  }

  await page.goto(`${baseUrl}/practice`, { waitUntil: "networkidle" });
  const practiceChapterRows = page.locator(".chapter-item");
  assert(
    (await page.locator("h1").first().textContent())?.includes("练习") &&
      (await page.locator(".practice-summary-bar").count()) === 1 &&
      (await practiceChapterRows.count()) === 11,
    "Practice hub is missing its summary bar or 11 chapter rows"
  );
  assert(
    (await page.locator(".practice-ring, .practice-kpis, .builder-chapter-chip").count()) === 0,
    "Practice hub still renders legacy progress ring, KPI cards, or duplicate chapter chips"
  );
  const practiceSolidButtons = await page.locator("main .button:not(.button-secondary)").count();
  assert(
    practiceSolidButtons <= 1,
    `Practice page has too many solid primary buttons: ${practiceSolidButtons}`
  );
  await page.getByRole("button", { name: "自选组卷" }).click();
  await page.locator("#custom-builder-panel").waitFor({ state: "visible" });
  assert(
    (await page.locator(".chapter-item .chapter-check input[type='checkbox']").count()) === 11,
    "Custom builder did not reuse the chapter list checkboxes"
  );
  const builderSolidButtons = await page.locator("main .button:not(.button-secondary)").count();
  assert(
    builderSolidButtons <= 1,
    `Practice page with open builder has too many solid primary buttons: ${builderSolidButtons}`
  );
  await page.getByRole("button", { name: "收起自选组卷" }).click();
  await page.screenshot({
    path: resolve(resultsDir, "practice-chapters.png"),
    fullPage: true
  });
  await practiceChapterRows.first().getByRole("link", { name: /练习/ }).click();
  await page.waitForURL(/\/bank\/ch01\/practice/, { timeout: 5000 });
  await page.goBack({ waitUntil: "networkidle" });

  await page.goto(`${baseUrl}/bank/ch02/practice`, { waitUntil: "networkidle" });
  const practiceToolbarPosition = await page
    .locator(".practice-toolbar")
    .evaluate((element) => getComputedStyle(element).position);
  assert(
    practiceToolbarPosition === "sticky",
    "Practice command bar is not sticky"
  );
  await page.locator(".question-card .option-row").first().click();
  await page.locator(".answer-note").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "重答本题" }).click();
  assert(
    (await page.locator(".answer-note").count()) === 0,
    "Answer reset did not clear the revealed state"
  );
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.keyboard.press("a");
  await page.locator(".answer-note").waitFor({ state: "visible" });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => {
    const text = document.querySelector(".practice-toolbar strong")?.textContent ?? "";
    return text.trim().startsWith("2 /");
  });
  await page.getByRole("button", { name: "收藏", exact: true }).click();
  await page.getByText("已收藏本题。").waitFor();
  assert(
    (await page
      .getByRole("button", { name: "已收藏" })
      .getAttribute("aria-pressed")) === "true",
    "Question bookmark did not update"
  );

  await page.goto(`${baseUrl}/practice/starred`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.includes("收藏练习") &&
      (await page.locator(".question-card").count()) === 1,
    "Starred review did not load the bookmarked question"
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/bank/ch02/practice`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "答题卡" }).click();
  const navigatorDialog = page.locator(".practice-navigator-dialog");
  await navigatorDialog.waitFor({ state: "visible" });
  assert(
    (await navigatorDialog.locator(".question-nav button").count()) > 0,
    "Mobile question navigator has no question buttons"
  );
  await page.getByRole("button", { name: "关闭答题卡" }).click();
  await navigatorDialog.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/practice`, { waitUntil: "networkidle" });
  const practiceSummaryText =
    (await page.locator(".practice-summary-bar").textContent()) ?? "";
  assert(
    practiceSummaryText.includes("收藏") &&
      practiceSummaryText.includes("1"),
    "Practice summary bar did not receive the saved bookmark"
  );

  for (const scene of scenes) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}${scene.path}`, { waitUntil: "networkidle" });
    await assertFormulasRendered(page, `${scene.name} scene`);
    await assertLegacyQuestionUiRemoved(page, `${scene.name} scene`);
    await page.screenshot({
      path: resolve(resultsDir, `${scene.name}-header-desktop.png`)
    });

    assert(
      (await page.locator("[data-chart-shape]").count()) === scene.objectCount,
      `${scene.name} interactive chart object count is incomplete`
    );
    assert(
      (await page.locator(".formula-chip").evaluateAll((nodes) =>
        nodes.map((node) => node.dataset.tone)
      )).join(",") === scene.tones.join(","),
      `${scene.name} formula-chip tones do not match the chart`
    );
    const formulaTypography = await page.locator(".formula-chip").first().evaluate(
      (element) => {
        const card = element.getBoundingClientRect();
        const formula = element.querySelector(".katex");
        return {
          cardHeight: card.height,
          formulaFontSize: formula
            ? Number.parseFloat(getComputedStyle(formula).fontSize)
            : 0
        };
      }
    );
    assert(
      formulaTypography.cardHeight >= 58 && formulaTypography.formulaFontSize >= 14.5,
      `${scene.name} formula cards are too small: ${JSON.stringify(formulaTypography)}`
    );
    const sceneLayoutOrder = await page.evaluate(() => {
      const chart = document.querySelector(".chart-frame")?.getBoundingClientRect();
      const formulas = document.querySelector(".formula-row")?.getBoundingClientRect();
      return {
        chartTop: chart ? Math.round(chart.top) : null,
        formulasTop: formulas ? Math.round(formulas.top) : null
      };
    });
    assert(
      sceneLayoutOrder.chartTop !== null &&
        sceneLayoutOrder.formulasTop !== null &&
        sceneLayoutOrder.chartTop < 460 &&
        sceneLayoutOrder.formulasTop > sceneLayoutOrder.chartTop,
      `${scene.name} does not put the chart before the formula shelf: ${JSON.stringify(sceneLayoutOrder)}`
    );

    const variables = await page
      .locator('input[type="number"][data-variable]')
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.variable));
    assert(
      variables.join(",") === scene.variables.join(","),
      `${scene.name} custom variable inputs are incomplete`
    );

    await page.locator(".formula-chip").first().focus();
    await page.waitForTimeout(40);
    assert(
      (await page.locator(".chart-inspector").count()) === 0,
      `${scene.name} opened the inspector on focus instead of click`
    );

    await scrollWorkspaceIntoView(page);
    const viewportMetrics = await page.evaluate(() => {
      const chart = document.querySelector(".chart-frame")?.getBoundingClientRect();
      const controls = document.querySelector(".control-card")?.getBoundingClientRect();
      return {
        viewportHeight: window.innerHeight,
        scrollY: Math.round(window.scrollY),
        chart: chart
          ? { top: Math.round(chart.top), bottom: Math.round(chart.bottom) }
          : null,
        controls: controls
          ? { top: Math.round(controls.top), bottom: Math.round(controls.bottom) }
          : null
      };
    });
    const fitsViewport = Boolean(
      viewportMetrics.chart &&
        viewportMetrics.controls &&
        viewportMetrics.chart.top >= 0 &&
        viewportMetrics.chart.bottom <= viewportMetrics.viewportHeight &&
        viewportMetrics.controls.top >= 0 &&
        viewportMetrics.controls.bottom <= viewportMetrics.viewportHeight
    );
    assert(
      fitsViewport,
      `${scene.name} chart and all controls do not fit one desktop viewport: ${JSON.stringify(viewportMetrics)}`
    );

    const scrollBeforeSlider = await page.evaluate(() => window.scrollY);
    await page.locator('input[type="range"]').last().evaluate((element, value) => {
      element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, scene.sliderValue);
    await waitForQueryValue(page, scene.queryKey, scene.sliderValue);
    await page.waitForTimeout(320);
    const scrollAfterSlider = await page.evaluate(() => window.scrollY);
    assert(
      Math.abs(scrollAfterSlider - scrollBeforeSlider) <= 8,
      `${scene.name} slider update moved the page: ${scrollBeforeSlider} -> ${scrollAfterSlider}`
    );
    assert(
      (await page.locator(".result-card").textContent())?.includes(scene.resultText),
      `${scene.name} result did not update after slider input`
    );

    const labelsToggle = page.locator(".chart-label-toggle");
    assert(await labelsToggle.isVisible(), `${scene.name} chart label toggle is missing`);
    assert(
      (await labelsToggle.getAttribute("aria-pressed")) === "true",
      `${scene.name} chart labels should be visible initially`
    );
    await labelsToggle.click();
    await page.waitForTimeout(30);
    assert(
      (await page.locator(".area-callouts").count()) === 0,
      `${scene.name} chart labels did not hide`
    );
    assert(
      (await labelsToggle.textContent())?.trim() === "图内文字" &&
        (await labelsToggle.getAttribute("aria-pressed")) === "false" &&
        (await labelsToggle.getAttribute("data-visible")) === "false",
      "Label toggle state did not update"
    );
    await labelsToggle.click();
    assert(
      (await page.locator(".area-callouts").count()) > 0,
      `${scene.name} chart labels did not reappear`
    );

    await scrollWorkspaceIntoView(page);
    const scrollBeforeArea = await page.evaluate(() => window.scrollY);
    await page.locator(`[data-chart-shape="${scene.objectId}"]`).click();
    await assertInspector(page, scene.objectId, scene.objectHeading);
    const initialLeader = await assertLeaderAnchor(page, scene.objectId);
    await page.waitForTimeout(180);
    const activeAreaStroke = await page
      .locator(`[data-chart-shape="${scene.objectId}"]`)
      .evaluate((element) => ({
        isArea: element.classList.contains("chart-area"),
        stroke: getComputedStyle(element).stroke,
        width: getComputedStyle(element).strokeWidth,
        outline: getComputedStyle(element).outlineStyle
      }));
    if (activeAreaStroke.isArea) {
      assert(
        activeAreaStroke.stroke === "rgb(22, 24, 29)" &&
          activeAreaStroke.width === "3px" &&
          activeAreaStroke.outline === "none",
        `${scene.name} selected area outline is incomplete`
      );
      assert(
        (await page.locator(".chart-frame .active-area-outline").count()) === 1,
        `${scene.name} selected area is missing its foreground outline`
      );
    }
    const otherObject = page.locator(`[data-chart-shape="${scene.otherObjectId}"]`);
    if (scene.otherClickPosition) {
      await otherObject.click({ position: scene.otherClickPosition });
    } else {
      await otherObject.click();
    }
    await assertInspector(page, scene.otherObjectId, scene.otherObjectHeading);
    await assertLeaderAnchor(page, scene.otherObjectId);
    if (scene.name === "tax") {
      const inspector = page.locator(".chart-inspector");
      assert(
        (await page.locator(".inspector-leader").count()) === 1,
        "Inspector is missing its dashed leader line"
      );
      const leaderStyle = await page.locator(".inspector-leader-line").evaluate(
        (element) => ({
          dash: getComputedStyle(element).strokeDasharray,
          width: getComputedStyle(element).strokeWidth
        })
      );
      assert(
        leaderStyle.dash !== "none" && leaderStyle.width === "2.2px",
        `Inspector leader line is not dashed: ${JSON.stringify(leaderStyle)}`
      );
      const beforeDrag = await inspector.boundingBox();
      const header = inspector.locator(".inspector-header");
      const headerBox = await header.boundingBox();
      assert(beforeDrag && headerBox, "Draggable inspector bounds are missing");
      await page.mouse.move(headerBox.x + 80, headerBox.y + 22);
      await page.mouse.down();
      await page.mouse.move(headerBox.x + 320, headerBox.y + 160, {
        steps: 8
      });
      await page.mouse.up();
      const afterDrag = await inspector.boundingBox();
      assert(afterDrag, "Inspector disappeared while dragging");
      assert(
        Math.abs(afterDrag.x - beforeDrag.x) > 40 ||
          Math.abs(afterDrag.y - beforeDrag.y) > 40,
        `Inspector did not move after dragging: ${JSON.stringify({
          beforeDrag,
          afterDrag
        })}`
      );
      assert(
        Math.abs(afterDrag.height - beforeDrag.height) <= 5,
        `Inspector changed height while dragging: ${beforeDrag.height} -> ${afterDrag.height}`
      );
    }
    const scrollAfterArea = await page.evaluate(() => window.scrollY);
    assert(
      Math.abs(scrollAfterArea - scrollBeforeArea) <= 8,
      `${scene.name} area click moved the page: ${scrollBeforeArea} -> ${scrollAfterArea}`
    );

    await page.locator(".chart-inspector .close-button").click();
    assert(
      (await page.locator(".chart-inspector").count()) === 0,
      `${scene.name} close button did not dismiss the inspector`
    );

    await page.locator(`[data-formula-chip="${scene.chipFormulaId}"]`).click();
    await assertInspector(page, scene.objectId, scene.objectHeading);
    await page.keyboard.press("Escape");
    assert(
      (await page.locator(".chart-inspector").count()) === 0,
      `${scene.name} Escape did not dismiss the inspector`
    );

    await scrollWorkspaceIntoView(page);
    await page.locator(`[data-chart-shape="${scene.objectId}"]`).click();
    const firstRange = page.locator('.control-card input[type="range"]').first();
    const nextRangeValue = await firstRange.evaluate((element) => {
      const minimum = Number(element.getAttribute("min"));
      const maximum = Number(element.getAttribute("max"));
      const current = Number(element.value);
      return current === minimum ? maximum : minimum;
    });
    await firstRange.evaluate((element, value) => {
      element.value = String(value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, nextRangeValue);
    await page.waitForTimeout(280);
    const updatedLeader = await assertLeaderAnchor(page, scene.objectId);
    assert(
      Math.hypot(
        updatedLeader.x - initialLeader.x,
        updatedLeader.y - initialLeader.y
      ) > 1,
      `${scene.name} leader did not move with the selected object`
    );
    await assertInspector(page, scene.objectId, scene.objectHeading);
    await page.waitForTimeout(180);
    await page.screenshot({
      path: resolve(resultsDir, `${scene.name}-desktop.png`)
    });
  }

  for (const genericScene of [
    "/lab/ppf",
    "/lab/market-equilibrium",
    "/lab/short-run-costs",
    "/lab/cournot",
    "/lab/edgeworth-box",
    "/lab/payoff-matrix"
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}${genericScene}`, { waitUntil: "networkidle" });
    assert(
      (await page.locator(".generic-workspace").count()) === 1,
      `${genericScene} is missing its generic scene workspace`
    );
    assert(
      (await page.locator(".metric-item").count()) > 0,
      `${genericScene} has no calculation metrics`
    );
    assert(
      (await page.locator(".economic-chart, .matrix-wrap").count()) > 0,
      `${genericScene} has no interactive chart`
    );
    await page.getByRole("button", { name: "公式", exact: true }).click();
    assert(
      (await page.locator(".formula-card").count()) > 0,
      `${genericScene} has no formula cards`
    );
    await assertFormulasRendered(page, `generic scene ${genericScene}`);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/lab/tax-incidence`, { waitUntil: "networkidle" });
  const taxNumberInput = page.locator('input[type="number"][data-variable="t"]');
  await taxNumberInput.fill("12");
  await taxNumberInput.press("Enter");
  await waitForQueryValue(page, "t", "12");
  await page.waitForTimeout(320);
  assert(
    (await taxNumberInput.inputValue()) === "12",
    "Custom tax input did not retain the typed value"
  );
  assert(
    (await page.locator('input[type="range"]').last().inputValue()) === "12",
    "Custom tax input did not synchronize the range slider"
  );
  const taxResultText = (await page.locator(".result-card").textContent()) ?? "";
  assert(
    taxResultText.includes("36"),
    `Custom tax input did not update the calculated result: ${taxResultText.replace(/\s+/g, " ").trim()}`
  );
  await page.getByRole("button", { name: "恢复默认值" }).click();
  await waitForQueryValue(page, "t", "20");
  assert(
    (await taxNumberInput.inputValue()) === "20",
    "Reset did not restore the default tax"
  );

  for (const scene of [
    {
      path: "/lab/tax-incidence",
      key: "a",
      value: "110",
      curve: ".demand-line"
    },
    {
      path: "/lab/monopoly",
      key: "a",
      value: "110",
      curve: ".demand-line"
    },
    {
      path: "/lab/consumer-choice",
      key: "i",
      value: "130",
      curve: ".budget-line"
    },
    {
      path: "/lab/elasticity-revenue",
      key: "a",
      value: "120",
      curve: ".demand-segment"
    }
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}${scene.path}`, { waitUntil: "networkidle" });
    const axesBefore = await page
      .locator(".chart-axes text")
      .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
    const curveBefore = await page.locator(scene.curve).first().getAttribute("d");
    await page.locator('input[type="range"]').first().evaluate((element, value) => {
      element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, scene.value);
    await waitForQueryValue(page, scene.key, scene.value);
    await page.waitForTimeout(220);
    const axesAfter = await page
      .locator(".chart-axes text")
      .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
    const curveAfter = await page.locator(scene.curve).first().getAttribute("d");
    assert(
      JSON.stringify(axesAfter) === JSON.stringify(axesBefore),
      `${scene.path} rescaled its axes after a curve parameter changed`
    );
    assert(
      curveBefore && curveAfter && curveBefore !== curveAfter,
      `${scene.path} did not move its curve after a parameter changed`
    );
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of [
    "/",
    "/book",
    "/lab",
    "/practice",
    "/glossary",
    "/ask",
    "/me",
    "/settings",
    "/sources",
    "/reference"
  ]) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    assert(
      (await page.locator(".page-label, .page-lead, .hero-edition, .hero-lead").count()) === 0,
      `${path} still renders a page eyebrow or lead paragraph`
    );
  }

  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".overview-heading > p, .overview-heading > span, .learning-shortcuts").count()) === 0,
    "Overview still renders removed eyebrow, lead, or bottom shortcuts"
  );

  await page.goto(`${baseUrl}/book`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".page-actions a").count()) === 1 &&
      (await page.locator(".page-actions a").textContent())?.includes("浏览术语库") &&
      (await page.locator(".page-actions").textContent())?.includes("浏览图表") === false,
    "Book page still exposes the extra chart entry"
  );
  assert(
    (await page.locator(".book-meta").count()) === 0 &&
      (await page.locator(".chapter-title-line > span:not(.chapter-video-count)").count()) === 0 &&
      (await page.locator(".chapter-video-count").count()) === 9 &&
      (await page.locator(".chapter-copy > p").count()) === 0 &&
      (await page.locator(".chapter-overview-link").count()) === 0 &&
      (await page.locator("#chapter-list-title").textContent())?.trim() === "章节学习",
    "Book index still contains redundant chapter metadata"
  );

  await page.goto(`${baseUrl}/book/ch02`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".chapter-header-copy > p").count()) === 0 &&
      (await page.locator(".knowledge-section header p").count()) === 0,
    "Book chapter still renders redundant ordinal labels"
  );
  assert(
    (await page.locator(".chapter-outline nav a").first().locator("span").first().textContent())?.trim() ===
      "1",
    "Book outline still uses a leading zero"
  );
  await page.locator("#ch02-section-3").scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  assert(
    (await page.locator(".chapter-outline nav a.active").first().textContent())?.includes(
      "供给"
    ),
    "Book outline scroll spy did not follow the current section"
  );

  await page.goto(`${baseUrl}/lab`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.trim() === "图表" &&
      (await page.locator(".header-status, .lab-page .page-actions, .lab-mastery, .scene-concepts, .scene-open").count()) === 0 &&
      (await page.locator(".lab-mastery-inline").count()) === 1 &&
      (await page.locator(".chapter-select").count()) === 1,
    "Chart directory header, inline mastery, or chapter dropdown is incorrect"
  );
  const labHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  assert(
    labHeight <= 4500,
    `/lab desktop page height exceeds 4500px target: ${labHeight}px`
  );

  await page.setViewportSize({ width: 1440, height: 872 });
  await page.goto(`${baseUrl}/lab/market-equilibrium`, { waitUntil: "networkidle" });
  const workspaceCheck = await page.evaluate(() => {
    const header = document.querySelector(".scene-header")?.getBoundingClientRect();
    const chart = document.querySelector(".chart-frame")?.getBoundingClientRect();
    const firstParam = document.querySelector(".generic-params .parameter")?.getBoundingClientRect();
    const detail = document.querySelector(".generic-detail-column");
    return {
      headerHeight: header ? Math.round(header.height) : 999,
      chartBottom: chart ? Math.round(chart.bottom) : 9999,
      firstParamTop: firstParam ? Math.round(firstParam.top) : 9999,
      detailOverflowY: detail ? getComputedStyle(detail).overflowY : "missing"
    };
  });
  assert(
    workspaceCheck.headerHeight <= 120,
    `Scene header exceeds 120px: ${workspaceCheck.headerHeight}px`
  );
  assert(
    workspaceCheck.chartBottom <= 872 && workspaceCheck.firstParamTop < 872,
    `Generic scene workspace does not fit chart and first parameter above fold: ${JSON.stringify(workspaceCheck)}`
  );
  assert(
    workspaceCheck.detailOverflowY !== "auto",
    `Generic detail column still uses nested overflow-y: ${workspaceCheck.detailOverflowY}`
  );
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(`${baseUrl}/bank`, { waitUntil: "networkidle" });
  assert(
    new URL(page.url()).pathname === "/practice" &&
      (await page.locator("h1").first().textContent())?.trim() === "练习" &&
      (await page.locator(".chapter-item").count()) === 11,
    "/bank did not redirect to the merged /practice view"
  );
  await page.screenshot({
    path: resolve(resultsDir, "bank-desktop.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/bank/ch01/questions`, { waitUntil: "networkidle" });
  const judgeQuestion = page
    .locator(".library-list > li")
    .filter({ hasText: "判断题" })
    .first();
  await judgeQuestion.locator("summary").click();
  const judgeOptionsText = (await judgeQuestion.locator(".option-list").textContent()) ?? "";
  assert(
    !/\btrue\b|\bfalse\b/i.test(judgeOptionsText) &&
      judgeOptionsText.includes("正确") &&
      judgeOptionsText.includes("错误"),
    "Judge options still expose English true or false prefixes"
  );

  await page.goto(`${baseUrl}/glossary`, { waitUntil: "networkidle" });
  await page.locator("[data-glossary-chapter='ch03']").scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  assert(
    (await page.locator(".chapter-index button.reading").first().textContent())?.includes(
      "消费者选择"
    ),
    "Glossary chapter index scroll spy did not update"
  );

  await page.goto(`${baseUrl}/ask`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.trim() === "AI 助教" &&
      (await page.locator(".ai-gate > div > p:first-child").count()) === 0,
    "AI page still uses the old title or account eyebrow"
  );
  assert(
    (await page.locator(".footer-links a").evaluateAll((nodes) =>
      nodes.map((node) => node.textContent?.trim())
    )).join(",") === "知识手册,内容来源,站点状态" &&
      (await page.locator(".footer-brand small").count()) === 0 &&
      !((await page.locator(".site-footer").textContent()) ?? "").includes(
        "班级公开使用"
      ),
    "Footer still contains the removed columns or copy"
  );

  await page.goto(`${baseUrl}/status`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.trim() === "站点状态" &&
      (await page.locator(".status-page").count()) === 1 &&
      (await page.locator(".desktop-rail").count()) === 0,
    "Status page did not use the standalone runtime layout"
  );
  assert(
    (await page.locator(".metric-card").count()) === 4 &&
      (await page.locator(".service-panel li").count()) === 6 &&
      (await page.locator(".traffic-line").count()) === 2 &&
      (await page.locator(".architecture-section").count()) === 1 &&
      (await page.locator(".tree-row").count()) > 20 &&
      (await page.locator(".certificate-list li").count()) === 2,
    "Status page is missing runtime metrics, chart, services or architecture"
  );
  assert(
    (await page.locator(".status-page").evaluate(
      (element) => getComputedStyle(element).backgroundColor
    )) === "rgb(246, 244, 238)",
    "Status page did not render its light content theme"
  );
  assert(
    await page.evaluate(() => {
      const architecture = document.querySelector(".architecture-section");
      const metrics = document.querySelector(".metric-grid");
      return Boolean(
        architecture &&
          metrics &&
          architecture.compareDocumentPosition(metrics) &
            Node.DOCUMENT_POSITION_FOLLOWING
      );
    }),
    "Project architecture is not placed before the runtime metrics"
  );
  await page.screenshot({
    path: resolve(resultsDir, "status-desktop.png"),
    fullPage: true
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "打开导航" }).click();
  assert(
    await page.locator("#mobile-navigation").isVisible(),
    "Mobile navigation did not open"
  );
  assert(
    (await page.locator("#mobile-navigation .primary-nav .nav-link").count()) === 6,
    "Mobile navigation is missing primary links"
  );
  assert(
    (await page.locator("#mobile-navigation .rail-toggle").count()) === 0,
    "Mobile navigation exposes a non-functional desktop collapse control"
  );
  await page.screenshot({
    path: resolve(resultsDir, "home-mobile-menu.png")
  });
  await page.getByRole("button", { name: "关闭导航" }).click();
  assert(
    !(await page.locator("#mobile-navigation").isVisible()),
    "Mobile navigation did not close"
  );
  await page.getByRole("button", { name: "打开导航" }).click();
  await page
    .locator("#mobile-navigation .primary-nav .nav-link")
    .filter({ hasText: "图表" })
    .click();
  await page.waitForURL(/\/lab$/, { timeout: 4000 });
  assert(
    !(await page.locator("#mobile-navigation").isVisible()),
    "Mobile navigation stayed open after navigation"
  );
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  const mobileHomeMetrics = await page.evaluate(() => {
    const cta = document.querySelector(".continue-cta")?.getBoundingClientRect();
    const meter = document.querySelector(".mastery-progress .progress-meter")?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      height: document.documentElement.scrollHeight,
      ctaBottom: cta ? Math.round(cta.bottom) : 9999,
      meterBottom: meter ? Math.round(meter.bottom) : 9999
    };
  });
  assert(mobileHomeMetrics.overflow <= 2, `Home has horizontal overflow: ${mobileHomeMetrics.overflow}px`);
  assert(
    mobileHomeMetrics.ctaBottom <= 844 && mobileHomeMetrics.meterBottom <= 844,
    `Mobile home does not show continue CTA and progress above fold: ${JSON.stringify(mobileHomeMetrics)}`
  );
  assert(
    mobileHomeMetrics.height <= 2200,
    `Mobile home height exceeds 2200px target: ${mobileHomeMetrics.height}px`
  );
  await page.screenshot({ path: resolve(resultsDir, "home-mobile.png"), fullPage: true });

  for (const scene of scenes) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}${scene.path}`, { waitUntil: "networkidle" });
    await assertFormulasRendered(page, `${scene.name} mobile scene`);
    await assertLegacyQuestionUiRemoved(page, `${scene.name} mobile scene`);
    const mobileChartTop = await page.locator(".chart-frame").evaluate(
      (element) => Math.round(element.getBoundingClientRect().top)
    );
    assert(
      mobileChartTop < 520,
      `${scene.name} pushes the chart too far down on mobile: ${mobileChartTop}px`
    );
    await page.locator(".chart-frame").scrollIntoViewIfNeeded();
    await page.waitForTimeout(80);
    await page.locator(`[data-chart-shape="${scene.objectId}"]`).dispatchEvent("click");
    await assertInspector(page, scene.objectId, scene.objectHeading);

    const inspectorWidth = await page.locator(".chart-inspector").evaluate(
      (element) => element.getBoundingClientRect().width
    );
    assert(inspectorWidth <= 390, `${scene.name} mobile inspector overflows the viewport`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `${scene.name} has horizontal overflow: ${overflow}px`);
    await page.waitForTimeout(180);
    await page.screenshot({
      path: resolve(resultsDir, `${scene.name}-mobile.png`)
    });
  }

  for (const scenePath of [
    "/lab/ppf",
    "/lab/market-equilibrium",
    "/lab/payoff-matrix"
  ]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}${scenePath}`, { waitUntil: "networkidle" });
    const chartTop = await page.locator(".generic-chart-column").evaluate(
      (element) => Math.round(element.getBoundingClientRect().top)
    );
    assert(
      chartTop < 380,
      `${scenePath} pushes the interactive chart too far down on mobile`
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `${scenePath} has horizontal overflow: ${overflow}px`);
  }

  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `Home overflows at ${width}px: ${overflow}px`);
    assert(
      await page.locator(".mobile-bar").isVisible(),
      `Mobile navigation bar is hidden at ${width}px`
    );
    assert(
      !(await page.locator(".desktop-rail").isVisible()),
      `Desktop rail should be hidden at ${width}px`
    );
    if (width === 1024) {
      await page.screenshot({
        path: resolve(resultsDir, "home-tablet.png"),
        fullPage: true
      });
    }
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${baseUrl}/bank/ch02/questions`, {
    waitUntil: "networkidle"
  });
  const exercise = page.locator(
    'details[data-question-id="ext-ch02-c-09"]'
  );
  await exercise.locator("summary").click();
  await exercise.locator(".solution-toggle").click();
  await exercise.locator(".exercise-figure").waitFor({ state: "visible" });
  assert(
    (await exercise.locator(".exercise-figure svg").count()) === 1 &&
      (await exercise.locator(".solution-steps > li").count()) === 3,
    "Extended calculation question did not render its complete step figure"
  );
  assert(
    (await exercise.locator(".katex-error, .formula-render-error").count()) === 0,
    "Extended calculation question contains formula rendering errors"
  );
  const exerciseOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  assert(
    exerciseOverflow <= 2,
    `Extended calculation question overflows horizontally: ${exerciseOverflow}px`
  );
  await page.screenshot({
    path: resolve(resultsDir, "exercise-calculation.png"),
    fullPage: false
  });

  await page.goto(`${baseUrl}/book/ch02`, { waitUntil: "networkidle" });
  await page.locator(".chapter-video-grid > a").first().waitFor({
    state: "visible"
  });
  assert(
    (await page.locator(".chapter-video-grid > a").count()) === 3,
    "Chapter page does not expose the three processed videos"
  );
  await page.locator(".chapter-video-grid > a").first().click();
  await page.locator(".video-stage video").waitFor({ state: "visible" });
  assert(
    (await page.locator("h1").first().textContent())?.includes(
      "需求弹性和供给弹性"
    ) &&
      (await page.locator(".node-list-card li").count()) === 6,
    "Course video page did not render its title and knowledge nodes"
  );
  const secondNode = page.locator(".node-list-card li button").nth(1);
  await secondNode.click();
  await page.waitForTimeout(80);
  assert(
    (await page.locator(".node-detail h2").textContent())?.includes(
      "弹性的概念与弹性系数"
    ),
    "Clicking a video node did not open the matching explanation"
  );
  await page.screenshot({
    path: resolve(resultsDir, "course-video.png"),
    fullPage: false
  });

  const accountPage = await browser.newPage({
    viewport: { width: 1280, height: 900 }
  });
  accountPage.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  accountPage.on("pageerror", (error) => consoleErrors.push(error.message));
  const accountUser = {
    id: "account-test-user",
    username: "student_01",
    role: "student",
    status: "active",
    email: null,
    displayName: "测试同学",
    className: "会计 2603 班",
    preferences: {
      showChartLabels: true,
      practiceFeedback: "instant"
    }
  };
  await accountPage.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let body = {};
    if (path.endsWith("/auth/csrf")) {
      body = { token: "account-csrf" };
    } else if (path.endsWith("/auth/session")) {
      body = { user: accountUser };
    } else if (path.endsWith("/ai/status")) {
      body = {
        enabled: false,
        model: "DeepSeek",
        filing: "",
        dailyRequests: 0,
        dailyTokens: 0
      };
    } else if (path.endsWith("/ai/quota")) {
      body = {
        requestsUsed: 0,
        requestsLimit: 30,
        tokensUsed: 0,
        tokensLimit: 60000
      };
    } else if (path.endsWith("/me/mastery")) {
      body = [];
    } else if (path.endsWith("/me") && request.method() === "PATCH") {
      const payload = request.postDataJSON();
      body = { ...accountUser, ...payload };
    } else if (path.endsWith("/auth/change-password")) {
      body = { ok: true };
    } else if (path.endsWith("/auth/logout")) {
      body = { ok: true };
    }
    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/json",
        "set-cookie": "mw_csrf=account-csrf; Path=/"
      },
      body: JSON.stringify(body)
    });
  });
  await accountPage.goto(`${baseUrl}/account`, { waitUntil: "networkidle" });
  assert(
    (await accountPage.locator("h1").first().textContent())?.includes(
      "账号中心"
    ),
    "Account center heading is missing"
  );
  assert(
    (await accountPage.locator('input[autocomplete="nickname"]').inputValue()) ===
      "测试同学",
    "Account center did not load the signed-in profile"
  );
  await accountPage
    .locator('input[autocomplete="nickname"]')
    .fill("林同学");
  await accountPage.getByRole("button", { name: "保存资料" }).click();
  await accountPage.getByText("账号资料已保存。").waitFor();
  await accountPage
    .locator('input[autocomplete="current-password"]')
    .fill("current-password");
  await accountPage
    .locator('input[autocomplete="new-password"]')
    .first()
    .fill("new-password-123");
  await accountPage
    .locator('input[autocomplete="new-password"]')
    .nth(1)
    .fill("different-password-456");
  await accountPage.getByRole("button", { name: "修改密码" }).click();
  await accountPage
    .getByText("两次输入的新密码不一致。")
    .waitFor();
  await accountPage.getByRole("button", { name: "退出当前账号" }).click();
  await accountPage.waitForURL(/\/login/, { timeout: 4000 });
  await accountPage.locator(".auth-card").waitFor({ state: "visible" });
  assert(
    !(await accountPage.locator(".desktop-rail").isVisible()) &&
      (await accountPage.locator(".auth-card").isVisible()),
    "Account logout did not return to the minimal login layout"
  );
  await accountPage.close();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(80);
  const reducedMotionState = await page.locator(".entry-card").first().evaluate(
    (element) => ({
      opacity: Number.parseFloat(getComputedStyle(element).opacity),
      animationDuration: getComputedStyle(element).animationDuration
    })
  );
  assert(
    reducedMotionState.opacity === 1 &&
      Number.parseFloat(reducedMotionState.animationDuration) <= 0.001,
    `Reduced-motion mode leaves animated content hidden: ${JSON.stringify(
      reducedMotionState
    )}`
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });

  assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
  console.log("UI smoke test passed");
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser?.close();
  server.kill();
}
