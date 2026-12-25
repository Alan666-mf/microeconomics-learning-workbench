import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
const resultsDir = resolve(root, "test-results", "public");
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

async function assertFormulasRendered(page, label, requireFormulas = true) {
  const failures = await page.locator(".katex-error, .formula-render-error").count();
  assert(failures === 0, `${label} has ${failures} formula failures`);

  const formulaCount = await page.locator(".formula-text").count();
  assert(!requireFormulas || formulaCount > 0, `${label} has no rendered formulas`);

  const emptyFormulas = await page.locator(".formula-text").evaluateAll((nodes) =>
    nodes.filter((node) => !node.querySelector(".katex")).length
  );
  assert(emptyFormulas === 0, `${label} has ${emptyFormulas} empty formulas`);
}

async function assertLegacyQuestionUiRemoved(page, label) {
  const legacyCount = await page
    .locator(".prediction-card, .quiz-panel, .chart-object-index, .question")
    .count();
  assert(legacyCount === 0, `${label} still serves legacy question UI`);
}

async function waitForQueryValue(page, key, value) {
  await page.waitForFunction(
    ([expectedKey, expectedValue]) =>
      new URLSearchParams(window.location.search).get(expectedKey) === expectedValue,
    [key, value],
    { timeout: 4000 }
  );
}

await mkdir(resultsDir, { recursive: true });
const health = await fetch(`${baseUrl}/healthz`);
assert(health.ok && (await health.text()).trim() === "ok", "Public health check failed");

const executablePath = browserCandidates[0];
assert(executablePath, "No Chromium-based browser found");
const browser = await chromium.launch({ executablePath, headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  for (const [path, heading] of [
    ["/", "总览"],
    ["/lab/tax-incidence", "税收归宿"],
    ["/lab/monopoly", "垄断与无谓损失"],
    ["/lab/consumer-choice", "消费者均衡"],
    ["/lab/elasticity-revenue", "弹性与总收益"]
  ]) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    assert(
      (await page.locator("h1").first().textContent())?.includes(heading),
      `Unexpected public heading at ${path}`
    );
    await assertFormulasRendered(page, path, path !== "/");
    await assertLegacyQuestionUiRemoved(page, path);
  }

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".scene-card").count()) === 0,
    "Public homepage still exposes the chart catalog"
  );
  assert(
    (await page.locator(".continue-card").count()) === 1 &&
      (await page.locator(".entry-cards .entry-card").count()) === 3 &&
      (await page.locator(".mindmap-board .chapter-node").count()) === 11 &&
      (await page.locator(".hero-demo").count()) === 0,
    "Public homepage is missing its continue card, entry cards, or book mind map"
  );
  assert(
    (await page.locator(".desktop-rail .nav-link").filter({ hasText: "练习" }).count()) ===
      1,
    "Public sidebar is missing the practice entry"
  );
  assert(
    !((await page.locator("body").textContent()) ?? "").includes("EconLearn"),
    "Public homepage still uses the reference site brand"
  );
  await page.locator(".desktop-rail .search-trigger").click();
  const publicSearch = page.locator("dialog.search-dialog");
  await publicSearch.waitFor({ state: "visible" });
  await publicSearch.locator("#global-search-input").fill("税收");
  assert(
    (await publicSearch.locator(".search-results button").count()) > 0,
    "Public global search returned no matching content"
  );
  await page.keyboard.press("Escape");
  await publicSearch.waitFor({ state: "hidden" });

  await page.goto(`${baseUrl}/lab/ppf`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".generic-workspace").count()) === 1 &&
      (await page.locator(".metric-item").count()) > 0,
    "Public generic scene workspace is missing"
  );
  await page.getByRole("button", { name: "公式", exact: true }).click();
  await assertFormulasRendered(page, "public PPF formulas");

  await page.goto(`${baseUrl}/glossary/ch03-017`, { waitUntil: "networkidle" });
  await page.locator("#term-textbook").waitFor({ state: "visible" });
  assert(
    ((await page.locator(".term-article").textContent()) ?? "").length > 900 &&
      (await page.locator(".term-toc a").count()) === 8,
    "Public glossary detail is missing its long-form explanation"
  );

  await page.goto(`${baseUrl}/lab/tax-incidence?t=30`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".result-card").textContent())?.includes("225"),
    "Public query parameters did not restore the scene state"
  );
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
  await page.waitForTimeout(100);
  const fitsViewport = await page.evaluate(() => {
    const chart = document.querySelector(".chart-frame")?.getBoundingClientRect();
    const controls = document.querySelector(".control-card")?.getBoundingClientRect();
    return Boolean(
      chart &&
        controls &&
        chart.top >= 0 &&
        chart.bottom <= window.innerHeight &&
        controls.top >= 0 &&
        controls.bottom <= window.innerHeight
    );
  });
  assert(fitsViewport, "Public tax chart and all controls do not fit one desktop viewport");

  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.locator('input[type="range"]').last().evaluate((element) => {
    element.value = "25";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await waitForQueryValue(page, "t", "25");
  await page.waitForTimeout(320);
  const scrollAfter = await page.evaluate(() => window.scrollY);
  assert(
    Math.abs(scrollAfter - scrollBefore) <= 8,
    `Public slider update moved the page: ${scrollBefore} -> ${scrollAfter}`
  );

  await page.locator('[data-chart-shape="tax-revenue"]').click();
  const inspector = page.locator(".chart-inspector");
  await inspector.waitFor({ state: "visible" });
  assert(
    (await inspector.getAttribute("data-active-object")) === "tax-revenue",
    "Public chart-area click did not select tax revenue"
  );
  assert(
    (await inspector.textContent())?.includes("代入当前参数") &&
      (await inspector.locator(".formula-result").count()) > 0,
    "Public area inspector is missing its calculated formula"
  );
  await assertFormulasRendered(page, "public tax inspector");

  await page.locator(".chart-inspector .close-button").click();
  assert(
    (await page.locator(".chart-inspector").count()) === 0,
    "Public inspector close button failed"
  );
  await page.getByRole("button", { name: "打开税收收入详情" }).click();
  await inspector.waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  assert(
    (await page.locator(".chart-inspector").count()) === 0,
    "Public inspector Escape handling failed"
  );

  const labelToggle = page.locator(".chart-label-toggle");
  await labelToggle.click();
  assert(
    (await page.locator(".area-callouts").count()) === 0,
    "Public chart-label toggle failed to hide area text"
  );
  assert(
    (await labelToggle.textContent())?.trim() === "图内文字" &&
      (await labelToggle.getAttribute("aria-pressed")) === "false",
    "Public chart-label toggle state did not update"
  );
  await labelToggle.click();

  const taxNumberInput = page.locator('input[type="number"][data-variable="t"]');
  await taxNumberInput.fill("12");
  await taxNumberInput.press("Enter");
  await waitForQueryValue(page, "t", "12");
  await page.waitForTimeout(320);
  assert(
    (await taxNumberInput.inputValue()) === "12" &&
      (await page.locator('input[type="range"]').last().inputValue()) === "12",
    "Public custom variable input did not synchronize with the slider"
  );
  assert(
    (await page.locator(".result-card").textContent())?.includes("36"),
    "Public custom variable input did not update the result"
  );

  await page.locator('[data-chart-shape="tax-revenue"]').click();
  await page.waitForTimeout(180);
  await page.screenshot({
    path: resolve(resultsDir, "tax-incidence.png")
  });

  await page.goto(`${baseUrl}/lab/elasticity-revenue`, { waitUntil: "networkidle" });
  assert(
    (await page.locator('input[type="number"][data-variable]').count()) === 3,
    "Public elasticity scene is missing custom variables"
  );
  await page.locator('[data-chart-shape="elasticity-point"]').click();
  await inspector.waitFor({ state: "visible" });
  assert(
    (await inspector.getAttribute("data-active-object")) === "elasticity-point",
    "Public elasticity scene did not open the demand-point inspector"
  );
  assert(
    (await inspector.textContent())?.includes("点弹性"),
    "Public elasticity inspector is missing its elasticity formula"
  );
  await assertFormulasRendered(page, "public elasticity inspector");
  await page.waitForTimeout(180);
  await page.screenshot({
    path: resolve(resultsDir, "elasticity-revenue.png")
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "打开导航" }).click();
  assert(
    await page.locator("#mobile-navigation").isVisible(),
    "Public mobile navigation did not open"
  );
  await page.getByRole("button", { name: "关闭导航" }).click();

  await page.goto(`${baseUrl}/lab/tax-incidence`, { waitUntil: "networkidle" });
  await page.locator('[data-chart-shape="tax-revenue"]').dispatchEvent("click");
  await inspector.waitFor({ state: "visible" });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  assert(overflow <= 2, `Public mobile page has horizontal overflow: ${overflow}px`);
  await page.waitForTimeout(180);
  await page.screenshot({
    path: resolve(resultsDir, "tax-incidence-mobile.png")
  });

  assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
  console.log(`Public smoke test passed: ${baseUrl}`);
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser.close();
}
