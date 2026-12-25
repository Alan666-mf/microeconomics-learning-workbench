import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { statusFixture } from "./status-fixture.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4176;
const baseUrl = `http://127.0.0.1:${port}`;
const resultsDir = resolve(root, "test-results", "pages");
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

const routes = [
  ["/", "总览"],
  ["/book", "整书学习"],
  ["/book/ch02", "需求、供给和均衡价格"],
  ["/book/ch02/videos/micro-ch02-02", "需求弹性和供给弹性"],
  ["/book/ch05/videos/micro-ch05-02", "短期成本曲线"],
  ["/book/ch09/videos/micro-ch09-03", "经济效率的实现条件"],
  ["/lab", "图表"],
  ["/glossary", "术语库"],
  ["/glossary/ch02-012", "需求的价格弹性"],
  ["/bank", "练习"],
  ["/practice", "练习"],
  ["/practice/mistakes", "错题重练"],
  ["/practice/starred", "收藏练习"],
  ["/bank/ch02/questions", "需求、供给和均衡价格"],
  ["/bank/ch02/practice", "需求、供给和均衡价格"],
  ["/bank/ch02/exam", "需求、供给和均衡价格"],
  ["/ask", "AI 助教"],
  ["/search", "知识检索"],
  ["/me", "学习档案"],
  ["/login", "账号登录"],
  ["/register", "创建账号"],
  ["/account", "账号中心"],
  ["/settings", "设置"],
  ["/sources", "内容来源"],
  ["/reference", "概念与公式"],
  ["/terms", "用户协议"],
  ["/privacy", "隐私说明"],
  ["/status", "站点状态"]
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function primaryNavLabelFor(path) {
  if (path === "/") return "总览";
  if (path.startsWith("/book")) return "整书学习";
  if (path.startsWith("/lab")) return "图表";
  if (path.startsWith("/practice") || path.startsWith("/bank")) return "练习";
  if (path.startsWith("/glossary")) return "术语库";
  if (path.startsWith("/ask")) return "AI 助教";
  return "";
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

async function assertPageContract(page, path, heading, width) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
  await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.includes(heading),
    `Unexpected heading at ${path}`
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  assert(overflow <= 2, `${path} overflows at ${width}px: ${overflow}px`);

  const bodyText = (await page.locator("body").textContent()) ?? "";
  for (const bannedCharacter of ["\u00B7", "\u2014", "\u300C", "\u300D"]) {
    assert(
      !bodyText.includes(bannedCharacter),
      `${path} contains banned punctuation U+${bannedCharacter
        .codePointAt(0)
        ?.toString(16)
        .toUpperCase()}`
    );
  }
  for (const legacyCopy of [
    "专项练习",
    "本机入口",
    "已探索",
    "实时读数",
    "你掌握",
    "最近发生了什么",
    "交卷",
    "图表沙盒",
    "自选乱序刷题",
    "交互沙盒",
    "教材如何展开这个概念",
    "概念怎样发挥作用",
    "如何用于解题与解释现实",
    "哪些前提不能被省略"
  ]) {
    assert(
      !bodyText.includes(legacyCopy),
      `${path} still contains legacy interface copy: ${legacyCopy}`
    );
  }

  assert(
    (await page.locator("h1").count()) === 1,
    `${path} must expose exactly one h1`
  );

  const expectedNavLabel = primaryNavLabelFor(path);
  if (width > 1060 && expectedNavLabel) {
    const activeLinks = page.locator(
      ".desktop-rail .primary-nav .nav-link.active"
    );
    assert(
      (await activeLinks.count()) === 1,
      `${path} must expose exactly one active primary navigation item`
    );
    assert(
      (await activeLinks.first().textContent())?.trim() === expectedNavLabel,
      `${path} highlights the wrong primary navigation item`
    );
  }

  if (path === "/login" || path === "/register") {
    assert(
      !(await page.locator(".desktop-rail").isVisible()),
      `${path} should use the minimal authentication layout`
    );
    assert(
      (await page.locator(".site-footer").count()) === 0,
      `${path} should not render the workbench footer`
    );
    assert(
      await page.locator(".auth-card").isVisible(),
      `${path} should expose the centered local-profile form`
    );
  }

  if (path === "/status") {
    assert(
      !(await page.locator(".desktop-rail").isVisible()),
      "Status page should not render the learning sidebar"
    );
    assert(
      (await page.locator(".site-footer").count()) === 0,
      "Status page should not render the workbench footer"
    );
    assert(
      await page.locator(".status-page").isVisible(),
      "Status page layout is missing"
    );
  }
}

async function bookChartOverlaps(page) {
  return page.evaluate(() => {
    const overlaps = [];
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0
      );
    };
    for (const frame of document.querySelectorAll(".book-chart-frame")) {
      const texts = Array.from(frame.querySelectorAll("svg text"))
        .filter(visible)
        .map((text) => ({
          text: text.textContent?.replace(/\s+/g, " ").trim() ?? "",
          rect: text.getBoundingClientRect()
        }));
      for (let firstIndex = 0; firstIndex < texts.length; firstIndex += 1) {
        for (
          let secondIndex = firstIndex + 1;
          secondIndex < texts.length;
          secondIndex += 1
        ) {
          const first = texts[firstIndex];
          const second = texts[secondIndex];
          const width =
            Math.min(first.rect.right, second.rect.right) -
            Math.max(first.rect.left, second.rect.left);
          const height =
            Math.min(first.rect.bottom, second.rect.bottom) -
            Math.max(first.rect.top, second.rect.top);
          if (width > 2 && height > 2) {
            overlaps.push(`${first.text} / ${second.text}`);
          }
        }
      }
    }
    return overlaps.slice(0, 20);
  });
}

async function completePractice(page) {
  await page.goto(`${baseUrl}/bank/ch02/practice`, {
    waitUntil: "networkidle"
  });
  const progressText =
    (await page.locator(".practice-toolbar strong").first().textContent()) ?? "";
  const total = Number(progressText.split("/")[1]?.trim() ?? "0");
  assert(total > 0, "Practice total could not be read");

  for (let index = 0; index < total; index += 1) {
    await page.locator(".question-card .option-row").first().click();
    await page.locator(".answer-note").waitFor({ state: "visible" });
    const actionLabel = index === total - 1 ? "查看本次结果" : "下一题";
    await page
      .locator(".practice-actions")
      .getByRole("button", { name: actionLabel })
      .click();
  }

  const result = page.locator(".practice-result");
  await result.waitFor({ state: "visible" });
  assert(
    (await result.textContent())?.includes("练习结果"),
    "Practice summary is missing after the last question"
  );
}

async function completeExam(page) {
  await page.goto(`${baseUrl}/bank/ch02/exam`, {
    waitUntil: "networkidle"
  });
  const gateText = (await page.locator(".gate-main").textContent()) ?? "";
  const totalMatch = gateText.match(/本次测试共\s*(\d+)\s*道题/);
  const total = Number(totalMatch?.[1] ?? "0");
  assert(total > 0, "Exam total could not be read");
  await page.getByRole("button", { name: "开始章节测试" }).click();
  await page.locator(".exam-toolbar").waitFor({ state: "visible" });
  await page.locator(".question-card .option-row").first().click();
  await page.getByRole("button", { name: "下一题" }).click();
  await page.getByRole("button", { name: "提前提交" }).click();
  const dialog = page.locator(".submit-dialog");
  await dialog.waitFor({ state: "visible" });
  await page.getByRole("button", { name: "提交试卷" }).click();
  await page.locator(".exam-result").waitFor({ state: "visible" });
  assert(
    (await page.locator(".review-list .question-card").count()) === total,
    "Exam review does not include all questions"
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

  browser = await chromium.launch({
    executablePath,
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith("/auth/csrf")
      ? { token: "pages-test-csrf" }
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
        "set-cookie": "mw_csrf=pages-test-csrf; Path=/"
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

  for (const [path, heading] of routes) {
    await assertPageContract(page, path, heading, 1440);
  }

  await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await page.waitForURL(/\/login/, { timeout: 5000 });
  assert(
    (await page.locator("h1").first().textContent())?.includes("账号登录"),
    "Guest access to the teacher console did not redirect to login"
  );

  await page.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
  await page.locator("#settings-name").fill("林同学");
  await page.locator("#settings-class").fill("会计学院会计 2603 班");
  await page.getByRole("button", { name: "保存设置" }).click();
  await page.goto(`${baseUrl}/me`, { waitUntil: "networkidle" });
  await page.waitForURL(/\/me/, { timeout: 4000 });
  assert(
    (await page.locator(".identity-panel").textContent())?.includes("林同学"),
    "Local profile name did not persist into the profile page"
  );

  await completePractice(page);
  await page.screenshot({
    path: resolve(resultsDir, "practice-result.png"),
    fullPage: true
  });
  await completeExam(page);
  await page.screenshot({
    path: resolve(resultsDir, "exam-result.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/search`, { waitUntil: "networkidle" });
  await page.locator("#knowledge-query").fill("税收归宿");
  await page.getByRole("button", { name: "检索内容" }).click();
  await page.locator(".ask-page .search-results").waitFor({ state: "visible" });
  assert(
    (await page.locator(".scene-results li").count()) > 0,
    "Local knowledge search returned no matching scene"
  );
  await page.screenshot({
    path: resolve(resultsDir, "ask-results.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
  await page.locator("#settings-labels").uncheck();
  await page.getByRole("button", { name: "保存设置" }).click();
  assert(
    (await page.locator(".save-status").textContent())?.includes("已保存"),
    "Settings save confirmation is missing"
  );
  await page.goto(`${baseUrl}/lab/monopoly`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".area-callouts").count()) === 0,
    "Chart-label preference did not reach the scene"
  );

  await page.goto(`${baseUrl}/me`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".heat-day.level-1, .heat-day.level-2, .heat-day.level-3").count()) > 0,
    "Profile heatmap did not record completed activity"
  );
  assert(
    (await page.locator(".event-list li").count()) >= 2,
    "Profile timeline did not record scene and quiz activity"
  );

  for (const [path, heading] of routes) {
    await assertPageContract(page, path, heading, 390);
  }
  for (const width of [320, 768, 1024]) {
    for (const [path, heading] of routes) {
      await assertPageContract(page, path, heading, width);
    }
  }

  for (const width of [1440]) {
    await page.setViewportSize({
      width,
      height: width < 600 ? 844 : 960
    });
    await page.goto(`${baseUrl}/book/ch02`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    const overlaps = await bookChartOverlaps(page);
    assert(
      overlaps.length === 0,
      `Book charts overlap at ${width}px: ${overlaps.join(" | ")}`
    );
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/bank`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "打开导航" }).click();
  await page.locator("#mobile-navigation").waitFor({ state: "visible" });
  assert(
    (await page.locator("#mobile-navigation .primary-nav .nav-link").count()) === 6,
    "Mobile drawer does not expose all six primary links"
  );
  await page.getByRole("button", { name: "关闭导航" }).click();
  await page.screenshot({
    path: resolve(resultsDir, "bank-mobile.png"),
    fullPage: true
  });

  assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
  console.log("Pages smoke test passed");
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser?.close();
  server.kill();
}
