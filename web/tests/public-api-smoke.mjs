const baseUrl = process.env.BASE_URL ?? "https://115.29.188.27";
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
  if (options.body && !(options.body instanceof FormData)) {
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

async function stream(path, body) {
  const response = await request(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
  assert(response.ok && response.body, `${path} stream failed`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let error = "";
  while (true) {
    const read = await reader.read();
    if (read.done) {
      break;
    }
    buffer += decoder.decode(read.value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const event =
        block
          .split("\n")
          .find((line) => line.startsWith("event: "))
          ?.slice(7) ?? "message";
      const dataText =
        block
          .split("\n")
          .find((line) => line.startsWith("data: "))
          ?.slice(6) ?? "";
      if (!dataText) {
        continue;
      }
      const data = JSON.parse(dataText);
      if (event === "delta") {
        content += data.content ?? "";
      } else if (event === "error") {
        error = data.message ?? "AI stream error";
      }
    }
  }
  assert(!error, `AI stream returned an error: ${error}`);
  assert(content.trim().length > 0, "AI stream returned empty content");
  return content;
}

const username = `verify_${Date.now().toString(36)}`;
let password = `Verify-${crypto.randomUUID()}-A1`;
const nextPassword = `Changed-${crypto.randomUUID()}-B2`;
let created = false;

try {
  const health = await json("/api/health");
  assert(health.status === "ok", "API health check is not ok");
  assert(health.database === "ok", "Database health check failed");
  const siteStatus = await json("/api/status");
  assert(
    ["operational", "degraded"].includes(siteStatus.overallStatus),
    "Site status endpoint returned an invalid overall state"
  );
  assert(
    Array.isArray(siteStatus.services) &&
      siteStatus.services.length >= 5 &&
      siteStatus.system?.memory &&
      siteStatus.network?.samples,
    "Site status endpoint is missing runtime metrics"
  );
  const statusPayload = JSON.stringify(siteStatus);
  for (const forbiddenField of [
    "password",
    "secret",
    "apiKey",
    "databaseUrl",
    "token"
  ]) {
    assert(
      !statusPayload.includes(forbiddenField),
      `Site status endpoint leaked a sensitive field: ${forbiddenField}`
    );
  }

  const csrf = await json("/api/auth/csrf");
  assert(csrf.token, "CSRF token was not returned");
  const guestAdmin = await request("/api/admin/overview");
  assert(
    guestAdmin.status === 401,
    "Guest access to teacher APIs did not return 401"
  );

  const captcha = await json("/api/auth/captcha");
  const captchaMatch = String(captcha.prompt).match(/(\d+)\s*\+\s*(\d+)/);
  assert(captchaMatch, "Captcha prompt is not readable");
  const answer = String(Number(captchaMatch[1]) + Number(captchaMatch[2]));

  const registration = await json("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
      displayName: "接口验收同学",
      className: "会计学院会计 2603 班",
      email: "",
      ageConfirmed: true,
      consentVersion: "2026-11-18-v1",
      captchaToken: captcha.token,
      captchaAnswer: answer
    })
  });
  created = true;
  assert(registration.user?.id, "Registration did not return a user");
  assert(registration.recoveryCode, "Registration did not return a recovery code");

  const session = await json("/api/auth/session");
  assert(session.user?.username === username, "Session did not persist login");
  const studentAdmin = await request("/api/admin/overview");
  assert(
    studentAdmin.status === 403,
    "Student access to teacher APIs did not return 403"
  );
  const announcements = await json("/api/announcements");
  assert(
    Array.isArray(announcements),
    "Student announcement endpoint did not return an array"
  );

  const updated = await json("/api/me", {
    method: "PATCH",
    body: JSON.stringify({
      displayName: "接口验收同学",
      className: "会计学院会计 2603 班",
      preferences: {
        showChartLabels: true,
        practiceFeedback: "instant"
      }
    })
  });
  assert(updated.displayName === "接口验收同学", "Profile update failed");

  const attempt = await json("/api/attempts", {
    method: "POST",
    body: JSON.stringify({
      chapterId: "ch02",
      mode: "practice",
      startedAt: Date.now() - 2000,
      answers: {}
    })
  });
  assert(attempt.attempt?.id, "Attempt submission failed");

  await json("/api/chart-records", {
    method: "POST",
    body: JSON.stringify({
      sceneId: "tax-incidence",
      title: "税收归宿",
      params: { a: 100, b: 1, c: 20, s: 1, t: 20 },
      saved: true
    })
  });

  const report = await json("/api/content-reports", {
    method: "POST",
    body: JSON.stringify({
      sceneId: "tax-incidence",
      message: "接口验收内容反馈。"
    })
  });
  assert(report.id, "Content report submission failed");

  const home = await json("/api/me/home");
  assert(home.stats?.attempts >= 1, "Server home has no attempt summary");
  assert(home.chartRecords.length >= 1, "Server home has no chart record");

  const masteryUpdate = await json("/api/me/mastery", {
    method: "PUT",
    body: JSON.stringify({
      itemType: "section",
      itemId: "ch02-section-1",
      mastered: true
    })
  });
  assert(masteryUpdate.mastered === true, "Mastery update was not saved");

  const mastery = await json("/api/me/mastery");
  assert(
    mastery.some(
      (record) =>
        record.itemType === "section" &&
        record.itemId === "ch02-section-1"
    ),
    "Mastery list does not contain the saved knowledge point"
  );

  const videoProgressUpdate = await json("/api/me/video-progress", {
    method: "PUT",
    body: JSON.stringify({
      videoId: "micro-ch02-02",
      positionSec: 683,
      durationSec: 1623,
      completedNodeIds: [
        "micro-ch02-02-n01",
        "micro-ch02-02-n02",
        "micro-ch02-02-n03"
      ]
    })
  });
  assert(
    videoProgressUpdate.videoId === "micro-ch02-02" &&
      videoProgressUpdate.positionSec === 683,
    "Video progress update was not saved"
  );

  const videoProgress = await json("/api/me/video-progress");
  assert(
    videoProgress.some(
      (record) =>
        record.videoId === "micro-ch02-02" &&
        record.completedNodeIds.includes("micro-ch02-02-n03")
    ),
    "Video progress list does not contain the saved lesson"
  );

  const homeWithMastery = await json("/api/me/home");
  assert(
    homeWithMastery.mastery.some(
      (record) =>
        record.itemType === "section" &&
        record.itemId === "ch02-section-1"
    ),
    "Server home does not expose mastery records"
  );
  assert(
    homeWithMastery.videoProgress?.some(
      (record) => record.videoId === "micro-ch02-02"
    ),
    "Server home does not expose video progress"
  );
  const practiceSummary = await json("/api/me/practice-summary");
  assert(
    practiceSummary.total > 0 &&
      practiceSummary.answered >= 0 &&
      practiceSummary.accuracy >= 0,
    "Practice summary did not return valid aggregate data"
  );
  assert(
    homeWithMastery.practiceSummary?.total === practiceSummary.total,
    "Server home does not expose the practice summary"
  );

  const aiStatus = await json("/api/ai/status");
  assert(aiStatus.model, "AI model is not configured");
  if (process.env.EXPECT_AI === "1") {
    assert(aiStatus.enabled, "Public AI status is disabled");
  }
  if (aiStatus.enabled) {
    const conversation = await json("/api/ai/conversations", {
      method: "POST",
      body: JSON.stringify({
        title: "接口验收 AI 对话",
        sceneContext: {
          scene: "tax-incidence",
          params: { a: 100, b: 1, c: 20, s: 1, t: 20 }
        }
      })
    });
    assert(conversation.id, "AI conversation creation failed");
    await stream(`/api/ai/conversations/${conversation.id}/messages`, {
      content: "用一句话解释税负为什么会落在相对缺乏弹性的一方。",
      sceneContext: {
        scene: "tax-incidence",
        params: { a: 100, b: 1, c: 20, s: 1, t: 20 }
      }
    });
    const videoContext = {
      source: "video",
      videoId: "micro-ch02-02",
      videoTitle: "需求弹性和供给弹性",
      chapterId: "ch02",
      chapterTitle: "需求、供给和均衡价格",
      sourcePart: "P05",
      nodeId: "micro-ch02-02-n04",
      nodeTitle: "弹性大小的三种计算公式",
      startSec: 682.64,
      endSec: 1142.8,
      summary:
        "本节点讲解需求价格弹性的定义式、弧弹性公式和点弹性公式。",
      keyPoints: [
        "定义式衡量需求量变化百分比与价格变化百分比之比",
        "弧弹性使用两点价格与数量的平均值",
        "点弹性用导数和当前点价格数量计算"
      ],
      formulaHints: [
        {
          plain: "点弹性公式",
          tex: "E_d=\\frac{dQ_d}{dP}\\times\\frac{P}{Q_d}",
          meaning: "已知需求函数时计算某一点的精确弹性"
        }
      ]
    };
    const videoConversation = await json("/api/ai/conversations", {
      method: "POST",
      body: JSON.stringify({
        sceneContext: videoContext
      })
    });
    assert(
      String(videoConversation.title).includes("需求弹性和供给弹性"),
      "Video context did not name the AI conversation"
    );
    await stream(
      `/api/ai/conversations/${videoConversation.id}/messages`,
      {
        content: "根据当前视频节点，点弹性公式适用于什么情况？",
        sceneContext: videoContext
      }
    );
  } else {
    console.warn("AI is disabled; account and data APIs were still verified.");
  }

  await json("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword: password,
      newPassword: nextPassword
    })
  });
  const signedOut = await request("/api/me");
  assert(
    signedOut.status === 401,
    "Password change did not invalidate the current session"
  );
  await json("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username,
      password: nextPassword
    })
  });
  password = nextPassword;

  const deletion = await request("/api/me", {
    method: "DELETE",
    body: JSON.stringify({ password })
  });
  assert(deletion.ok, `Account deletion failed with ${deletion.status}`);
  created = false;
  console.log(`Public API smoke test passed: ${baseUrl}`);
} finally {
  if (created) {
    await request("/api/me", {
      method: "DELETE",
      body: JSON.stringify({ password })
    }).catch(() => undefined);
  }
}
