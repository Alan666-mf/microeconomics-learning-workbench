import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4177;
const baseUrl = `http://127.0.0.1:${port}`;
const resultsDir = resolve(root, "test-results", "teacher");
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

const adminUser = {
  id: "admin-1",
  username: "teacher",
  role: "admin",
  status: "active",
  email: null,
  displayName: "教师账号",
  className: "",
  preferences: {
    showChartLabels: true,
    practiceFeedback: "instant"
  }
};

const studentUser = {
  id: "student-1",
  username: "lin_student",
  email: null,
  role: "student",
  status: "active",
  createdAt: "2026-11-10T08:30:00.000Z",
  displayName: "林同学",
  className: "会计学院会计 2603 班",
  attemptCount: 12,
  lastAttemptAt: "2026-11-19T08:20:00.000Z",
  lastChartAt: null,
  lastLoginAt: "2026-11-19T08:00:00.000Z",
  lastActiveAt: "2026-11-19T08:20:00.000Z"
};

const question = {
  id: "ch02-q01",
  chapter_number: 2,
  chapter_id: "ch02",
  type: "single",
  stem: "在其他条件不变时，需求曲线向下倾斜表示什么？",
  options: [
    { key: "A", text: "价格下降时需求量增加" },
    { key: "B", text: "价格下降时需求量减少" }
  ],
  answer: "A",
  answer_text: "A",
  explanation: "价格与需求量反向变动。",
  knowledge_points: ["需求定理"],
  misconception_ids: [],
  scene_id: "market-equilibrium",
  scene_params: null,
  difficulty: "基础",
  version: 2,
  status: "published",
  updated_at: "2026-11-19T07:00:00.000Z"
};

const announcement = {
  id: "announcement-1",
  title: "课程安排",
  body: "本周课堂练习安排已更新。",
  pinned: true,
  audience: "all",
  published_at: "2026-11-19T01:00:00.000Z",
  expires_at: null,
  created_at: "2026-11-19T01:00:00.000Z",
  updated_at: "2026-11-19T01:00:00.000Z",
  created_by_username: "teacher"
};

const adminResponses = {
  "/api/auth/session": { user: adminUser },
  "/api/auth/csrf": { token: "teacher-test-csrf" },
  "/api/ai/status": {
    enabled: false,
    model: "DeepSeek",
    filing: "",
    dailyRequests: 0,
    dailyTokens: 0
  },
  "/api/ai/quota": {
    requestsUsed: 0,
    requestsLimit: 20,
    tokensUsed: 0,
    tokensLimit: 100000
  },
  "/api/admin/overview": {
    students: 24,
    active7d: 18,
    todayLogins: 12,
    openReports: 3,
    attemptTrend: [
      { date: "2026-11-13", count: 9 },
      { date: "2026-11-14", count: 14 },
      { date: "2026-11-15", count: 7 },
      { date: "2026-11-16", count: 22 },
      { date: "2026-11-17", count: 16 },
      { date: "2026-11-18", count: 28 },
      { date: "2026-11-19", count: 19 }
    ],
    recentLogins: [
      {
        id: "login-1",
        userId: studentUser.id,
        username: studentUser.username,
        displayName: studentUser.displayName,
        ip: "10.0.0.8",
        createdAt: "2026-11-19T08:00:00.000Z"
      }
    ],
    recentUsers: [studentUser]
  },
  "/api/admin/users": {
    items: [studentUser],
    total: 1,
    page: 1,
    pageSize: 20
  },
  "/api/admin/audit-logs": {
    items: [
      {
        id: "log-1",
        userId: studentUser.id,
        username: studentUser.username,
        displayName: studentUser.displayName,
        className: studentUser.className,
        action: "auth.login",
        ip: "10.0.0.8",
        metadata: {},
        userAgent: "Mozilla/5.0",
        createdAt: "2026-11-19T08:00:00.000Z"
      }
    ],
    total: 1,
    page: 1,
    pageSize: 25
  },
  "/api/admin/learning/summary": {
    chapters: [
      {
        chapterId: "ch02",
        chapterNumber: 2,
        answered: 18,
        correct: 14,
        accuracy: 78
      }
    ],
    classes: [
      {
        className: "会计学院会计 2603 班",
        students: 24,
        activeStudents: 18,
        accuracy: 78
      }
    ],
    recentExams: [
      {
        id: "attempt-1",
        username: studentUser.username,
        displayName: studentUser.displayName,
        className: studentUser.className,
        chapterId: "ch02",
        mode: "practice",
        score: 78,
        correctCount: 14,
        total: 18,
        finishedAt: "2026-11-19T08:20:00.000Z"
      }
    ]
  },
  "/api/admin/questions": {
    items: [question],
    total: 1,
    page: 1,
    pageSize: 20
  },
  "/api/admin/questions/export": [question],
  "/api/admin/reports": [
    {
      id: "report-1",
      user_id: studentUser.id,
      scene_id: "tax-incidence",
      question_id: null,
      message: "图表说明中的一处数值需要核对。",
      status: "open",
      created_at: "2026-11-19T06:30:00.000Z",
      username: studentUser.username
    }
  ],
  "/api/admin/announcements": [announcement],
  "/api/announcements": [announcement]
};

const detail = {
  user: {
    id: studentUser.id,
    username: studentUser.username,
    email: null,
    role: "student",
    status: "active",
    createdAt: studentUser.createdAt,
    updatedAt: studentUser.createdAt,
    displayName: studentUser.displayName,
    className: studentUser.className
  },
  practiceSummary: {
    total: 18,
    answered: 12,
    correct: 9,
    wrong: 3,
    accuracy: 75,
    chapters: [
      {
        chapterId: "ch02",
        total: 18,
        answered: 12,
        correct: 9,
        wrong: 3,
        accuracy: 75
      }
    ]
  },
  weakPoints: [
    {
      scene_id: "tax-incidence",
      topic: "税负分担",
      wrong_count: 2,
      attempts: 3
    }
  ],
  activity: Array.from({ length: 30 }, (_, index) => ({
    date: `2026-10-${String(21 + index).padStart(2, "0")}`,
    count: index % 5
  })),
  mastery: [
    {
      itemType: "chart",
      itemId: "tax-incidence",
      masteredAt: "2026-11-18T09:00:00.000Z"
    }
  ],
  recentAttempts: [
    {
      id: "attempt-1",
      chapter_id: "ch02",
      mode: "practice",
      score: 75,
      correct_count: 9,
      total: 12,
      duration_seconds: 320,
      finished_at: "2026-11-19T08:20:00.000Z"
    }
  ],
  loginRecords: [
    {
      id: "log-1",
      action: "auth.login",
      ip: "10.0.0.8",
      metadata: {},
      userAgent: "Mozilla/5.0",
      createdAt: "2026-11-19T08:00:00.000Z"
    }
  ]
};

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
      // The preview server is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`Preview server did not start: ${url}`);
}

async function mockApi(route) {
  const url = new URL(route.request().url());
  const path = url.pathname;
  let body = adminResponses[path] ?? {};
  if (path === `/api/admin/users/${studentUser.id}`) {
    body = detail;
  }
  await route.fulfill({
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": "mw_csrf=teacher-test-csrf; Path=/"
    },
    body: JSON.stringify(body)
  });
}

const routes = [
  ["/admin/dashboard", "教学总览"],
  ["/admin/students", "学生管理"],
  [`/admin/students/${studentUser.id}`, "林同学"],
  ["/admin/logs", "日志"],
  ["/admin/learning", "学习分析"],
  ["/admin/content", "题库管理"],
  ["/admin/reports", "内容反馈"],
  ["/admin/announcements", "公告"]
];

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
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.route("**/api/**", mockApi);
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  for (const [path, heading] of routes) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    assert(
      (await page.locator("h1").first().textContent())?.includes(heading),
      `Unexpected teacher heading at ${path}`
    );
    assert(
      (await page.locator("h1").count()) === 1,
      `${path} must expose exactly one h1`
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert(overflow <= 2, `${path} overflows horizontally by ${overflow}px`);
    assert(
      (await page.locator(".teacher-console-nav a.active").count()) === 1,
      `${path} must expose one active teacher navigation item`
    );
    const bodyText = (await page.locator("body").textContent()) ?? "";
    for (const bannedCharacter of ["\u00B7", "\u2014", "\u300C", "\u300D"]) {
      assert(
        !bodyText.includes(bannedCharacter),
        `${path} contains banned punctuation`
      );
    }
  }

  await page.goto(`${baseUrl}/admin/dashboard`, { waitUntil: "networkidle" });
  assert(
    (await page
      .locator(".desktop-rail .primary-nav .nav-link.active")
      .textContent())?.includes("教师工作台"),
    "Teacher console did not highlight the sidebar entry"
  );
  await page.screenshot({
    path: resolve(resultsDir, "dashboard.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/admin/content`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "编辑" }).first().click();
  await page.locator(".teacher-question-dialog").waitFor({ state: "visible" });
  assert(
    (await page.locator("#question-dialog-title").textContent())?.includes("编辑题目"),
    "Question editor did not open"
  );
  await page.getByRole("button", { name: "关闭题目编辑" }).click();
  await page.screenshot({
    path: resolve(resultsDir, "content.png"),
    fullPage: true
  });

  await page.goto(`${baseUrl}/admin/announcements`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "新建公告" }).click();
  await page.locator(".teacher-dialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "关闭公告编辑" }).click();

  assert(
    consoleErrors.length === 0,
    `Teacher browser console errors: ${consoleErrors.join(" | ")}`
  );
  console.log("Teacher pages smoke test passed");
  console.log(`Screenshots: ${resultsDir}`);
} finally {
  await browser?.close();
  server.kill();
}
