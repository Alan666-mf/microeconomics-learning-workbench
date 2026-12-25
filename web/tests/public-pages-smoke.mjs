import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
const resultsDir = resolve(root, "test-results", "public-pages");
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

async function assertRoute(page, path, heading, width) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
  await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("h1").first().textContent())?.includes(heading),
    `Unexpected public heading at ${path}`
  );

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  assert(overflow <= 2, `Public page ${path} overflows at ${width}px`);

  const bodyText = (await page.locator("body").textContent()) ?? "";
  for (const bannedCharacter of ["\u00B7", "\u2014", "\u300C", "\u300D"]) {
    assert(
      !bodyText.includes(bannedCharacter),
      `Public page ${path} contains a banned punctuation character`
    );
  }
  for (const legacyCopy of [
    "专项练习",
    "本机入口",
    "已探索",
    "实时读数",
    "你掌握",
    "最近发生了什么",
    "交卷"
  ]) {
    assert(
      !bodyText.includes(legacyCopy),
      `Public page ${path} still contains legacy interface copy: ${legacyCopy}`
    );
  }

  if (path === "/login" || path === "/register") {
    assert(
      !(await page.locator(".desktop-rail").isVisible()) &&
        (await page.locator(".auth-card").isVisible()),
      `Public authentication page did not use the minimal centered layout at ${path}`
    );
  }

  if (path === "/status") {
    assert(
      !(await page.locator(".desktop-rail").isVisible()) &&
        (await page.locator(".status-page").isVisible()) &&
        (await page.locator(".architecture-section").isVisible()),
      "Public status page is missing its standalone layout or architecture"
    );
  }
}

await mkdir(resultsDir, { recursive: true });
const executablePath = browserCandidates[0];
assert(executablePath, "No Chromium-based browser found");

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  for (const [path, heading] of routes) {
    await assertRoute(page, path, heading, 1440);
  }

  await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await page.waitForURL(/\/login/, { timeout: 5000 });
  assert(
    (await page.locator("h1").first().textContent())?.includes("账号登录"),
    "Public guest access to the teacher console did not redirect to login"
  );

  await page.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
  await page.locator("#settings-name").fill("公网验收同学");
  await page.locator("#settings-class").fill("会计学院会计 2603 班");
  await page.getByRole("button", { name: "保存设置" }).click();
  await page.goto(`${baseUrl}/me`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".identity-panel").textContent())?.includes("公网验收同学"),
    "Public local profile creation failed"
  );

  await page.goto(`${baseUrl}/bank/ch02/practice`, {
    waitUntil: "networkidle"
  });
  await page.locator(".question-card .option-row").first().click();
  await page.locator(".answer-note").waitFor({ state: "visible" });
  assert(
    (await page.locator(".answer-note").textContent())?.includes("答案与解析"),
    "Public practice feedback did not render"
  );
  await page.screenshot({
    path: resolve(resultsDir, "practice-feedback.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/search`, { waitUntil: "networkidle" });
  await page.locator("#knowledge-query").fill("税收归宿");
  await page.getByRole("button", { name: "检索内容" }).click();
  await page.locator(".ask-page .search-results").waitFor({ state: "visible" });
  assert(
    (await page.locator(".scene-results li").count()) > 0,
    "Public local knowledge search returned no scene"
  );

  await page.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
  await page.locator("#settings-labels").uncheck();
  await page.getByRole("button", { name: "保存设置" }).click();
  await page.goto(`${baseUrl}/lab/monopoly`, { waitUntil: "networkidle" });
  assert(
    (await page.locator(".area-callouts").count()) === 0,
    "Public chart-label preference did not reach the scene"
  );

  for (const [path, heading] of routes) {
    await assertRoute(page, path, heading, 390);
  }

  assert(consoleErrors.length === 0, `Public browser errors: ${consoleErrors.join(" | ")}`);
  console.log(`Public page smoke test passed: ${baseUrl}`);
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser.close();
}
