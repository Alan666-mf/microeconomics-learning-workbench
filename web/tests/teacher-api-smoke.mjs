const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
const username = process.env.TEACHER_USERNAME;
const password = process.env.TEACHER_PASSWORD;
const testQuestionId = process.env.TEACHER_TEST_QUESTION_ID;
const cookies = new Map();

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function updateCookies(response) {
  const values =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];
  for (const value of values) {
    const pair = value.split(";", 1)[0];
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }
}

function cookieHeader() {
  return Array.from(cookies, ([key, value]) => `${key}=${value}`).join("; ");
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  headers.set("Origin", baseUrl);
  const cookie = cookieHeader();
  if (cookie) {
    headers.set("Cookie", cookie);
  }
  if (options.body) {
    headers.set("Content-Type", "application/json");
  }
  if ((options.method ?? "GET") !== "GET") {
    const csrf = cookies.get("mw_csrf");
    assert(csrf, "CSRF cookie is missing");
    headers.set("X-CSRF-Token", csrf);
  }
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers
  });
  updateCookies(response);
  return response;
}

async function json(path, options = {}) {
  const response = await request(path, options);
  const payload = await response.json().catch(() => ({}));
  assert(
    response.ok,
    `${path} failed with ${response.status}: ${JSON.stringify(payload)}`
  );
  return payload;
}

assert(username && password, "Teacher credentials are not configured");

await json("/api/auth/csrf");
const login = await json("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ username, password })
});
assert(login.user?.role === "admin", "Teacher login did not return an admin");

let announcementId = "";
try {
  const overview = await json("/api/admin/overview");
  assert(
    Number.isInteger(overview.students) &&
      Array.isArray(overview.attemptTrend),
    "Teacher overview response is invalid"
  );

  const users = await json("/api/admin/users?page=1&pageSize=5");
  assert(
    Array.isArray(users.items) && Number.isInteger(users.total),
    "Teacher user list response is invalid"
  );
  if (users.items[0]?.id) {
    const detail = await json(`/api/admin/users/${users.items[0].id}`);
    assert(detail.user?.id, "Teacher user detail response is invalid");
  }

  const logs = await json("/api/admin/audit-logs?page=1&pageSize=5");
  assert(Array.isArray(logs.items), "Teacher audit log response is invalid");

  const learning = await json("/api/admin/learning/summary");
  assert(
    Array.isArray(learning.chapters) &&
      Array.isArray(learning.classes) &&
      Array.isArray(learning.recentExams),
    "Teacher learning summary response is invalid"
  );

  const questions = await json("/api/admin/questions?page=1&pageSize=5");
  assert(
    Array.isArray(questions.items) && questions.total > 0,
    "Teacher question list response is invalid"
  );
  const exported = await json("/api/admin/questions/export");
  assert(
    Array.isArray(exported) &&
      exported[0]?.chapterNumber &&
      exported[0]?.answerText,
    "Teacher question export is not import compatible"
  );

  const reports = await json("/api/admin/reports");
  assert(Array.isArray(reports), "Teacher report response is invalid");

  if (testQuestionId) {
    const savedQuestion = await json(
      `/api/admin/questions/${encodeURIComponent(testQuestionId)}`,
      {
        method: "PUT",
        body: JSON.stringify({
          id: testQuestionId,
          chapterNumber: 2,
          type: "single",
          stem: "教师端接口验收题：需求曲线表示什么关系？",
          options: [
            { key: "A", text: "价格与需求量的反向关系" },
            { key: "B", text: "价格与供给量的同向关系" }
          ],
          answer: "A",
          answerText: "A",
          explanation: "其他条件不变时，价格下降会使需求量增加。",
          difficulty: "基础",
          status: "draft"
        })
      }
    );
    assert(
      savedQuestion.status === "draft" && savedQuestion.version === 1,
      "Teacher question creation did not return the expected draft"
    );
    const archivedQuestion = await json(
      `/api/admin/questions/${encodeURIComponent(testQuestionId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: "archived" })
      }
    );
    assert(
      archivedQuestion.status === "archived",
      "Teacher question status update was not applied"
    );
  }

  const stamp = Date.now().toString(36);
  const created = await json("/api/admin/announcements", {
    method: "POST",
    body: JSON.stringify({
      title: `接口验收公告 ${stamp}`,
      body: "该公告由自动化验收创建，并在验收结束后删除。",
      pinned: false,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    })
  });
  announcementId = created.id;
  assert(announcementId, "Announcement creation did not return an id");

  const updated = await json(`/api/admin/announcements/${announcementId}`, {
    method: "PATCH",
    body: JSON.stringify({ pinned: true })
  });
  assert(updated.pinned === true, "Announcement update was not applied");

  const announcements = await json("/api/admin/announcements");
  assert(
    announcements.some((item) => item.id === announcementId),
    "Announcement list does not include the created announcement"
  );

  const auditAfter = await json("/api/admin/audit-logs?page=1&pageSize=20");
  assert(
    auditAfter.items.some(
      (item) =>
        item.action === "admin.announcement_created" &&
        item.metadata?.announcementId === announcementId
    ),
    "Announcement creation did not write an audit record"
  );

  console.log(`Teacher API smoke test passed: ${baseUrl}`);
} finally {
  if (announcementId) {
    await request(`/api/admin/announcements/${announcementId}`, {
      method: "DELETE"
    }).catch(() => undefined);
  }
}
