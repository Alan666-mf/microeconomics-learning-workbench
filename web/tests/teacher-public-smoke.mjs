import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
const username = process.env.TEACHER_USERNAME;
const password = process.env.TEACHER_PASSWORD;
const resultsDir = resolve(root, "test-results", "teacher-public");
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

assert(username && password, "Teacher credentials are not configured");
assert(browserCandidates[0], "No Chromium-based browser found");
await mkdir(resultsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: browserCandidates[0],
  headless: true
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.goto(`${baseUrl}/login?next=/admin/dashboard`, {
    waitUntil: "networkidle"
  });
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.waitForURL(
    (url) => url.pathname === "/admin/dashboard",
    { timeout: 10000 }
  );

  const routes = [
    ["/admin/dashboard", "教学总览"],
    ["/admin/students", "学生管理"],
    ["/admin/logs", "日志"],
    ["/admin/learning", "学习分析"],
    ["/admin/content", "题库管理"],
    ["/admin/reports", "内容反馈"],
    ["/admin/announcements", "公告"]
  ];

  for (const [path, heading] of routes) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    const actualHeading =
      (await page.locator("h1").first().textContent())?.trim() ?? "";
    assert(
      actualHeading.includes(heading),
      `Unexpected public teacher heading at ${page.url()}: ${actualHeading}`
    );
    assert(
      (await page.locator("h1").count()) === 1,
      `${path} must expose exactly one h1`
    );
    assert(
      (await page.locator(".teacher-console-nav a.active").count()) === 1,
      `${path} must expose one active teacher navigation item`
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `${path} overflows horizontally by ${overflow}px`);
  }

  await page.goto(`${baseUrl}/admin/dashboard`, { waitUntil: "networkidle" });
  assert(
    (await page
      .locator(".desktop-rail .primary-nav .nav-link.active")
      .textContent())?.includes("教师工作台"),
    "Public teacher console did not highlight the sidebar entry"
  );
  await page.screenshot({
    path: resolve(resultsDir, "dashboard.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/admin/students`, { waitUntil: "networkidle" });
  const detailLink = page.locator(".teacher-row-actions a").first();
  if (await detailLink.count()) {
    await detailLink.click();
    await page.waitForURL(/\/admin\/students\//, { timeout: 5000 });
    await page.locator(".teacher-detail-grid").waitFor({
      state: "visible",
      timeout: 10000
    });
    assert(
      (await page.locator(".teacher-detail-grid").count()) === 1,
      "Public student detail did not render"
    );
  }

  await page.goto(`${baseUrl}/admin/content`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "编辑" }).first().click();
  await page.locator(".teacher-question-dialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "关闭题目编辑" }).click();

  await page.goto(`${baseUrl}/admin/announcements`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "新建公告" }).click();
  await page.locator(".teacher-dialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "关闭公告编辑" }).click();

  assert(
    consoleErrors.length === 0,
    `Public teacher browser errors: ${consoleErrors.join(" | ")}`
  );
  console.log(`Public teacher console smoke test passed: ${baseUrl}`);
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser.close();
}
