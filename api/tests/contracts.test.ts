import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loginSchema,
  recoverySchema,
  registerSchema
} from "../src/auth/auth.service";
import { messageSchema } from "../src/ai/ai.service";
import {
  adminUsersQuerySchema,
  auditLogsQuerySchema,
  questionStatusSchema,
  questionUpsertSchema
} from "../src/admin/admin.service";
import {
  announcementCreateSchema,
  announcementUpdateSchema
} from "../src/announcements/announcements.service";
import { questionQuerySchema } from "../src/questions/questions.service";
import {
  masteryUpdateSchema,
  profileUpdateSchema,
  videoProgressSchema
} from "../src/users/users.service";
import { deleteAccountSchema } from "../src/users/users.controller";
import { assertUuid } from "../src/common/errors";
import { sceneIds } from "../src/common/scene-whitelist";

describe("API contracts", () => {
  it("keeps the complete source question and scene counts", () => {
    const catalog = JSON.parse(
      readFileSync(
        resolve(
          process.cwd(),
          "../web/src/data/generated/content-catalog.json"
        ),
        "utf8"
      )
    ) as {
      chapters: unknown[];
      questions: unknown[];
      questionTypeCounts: Record<string, number>;
    };
    expect(catalog.chapters).toHaveLength(11);
    expect(catalog.questions).toHaveLength(179);
    expect(catalog.questionTypeCounts).toEqual({
      term: 36,
      single: 55,
      judge: 44,
      short: 22,
      calculation: 22
    });
    expect(sceneIds.size).toBe(32);
  });

  it("includes the extended exercise book in the seeded bank", () => {
    const exerciseBook = JSON.parse(
      readFileSync(
        resolve(
          process.cwd(),
          "../web/src/data/generated/exercise-book.json"
        ),
        "utf8"
      )
    ) as {
      chapters: Array<{
        questions: Array<{ type: string; solutionSteps: unknown[] }>;
      }>;
    };
    const questions = exerciseBook.chapters.flatMap(
      (chapter) => chapter.questions
    );
    expect(questions).toHaveLength(100);
    expect(questions.filter((question) => question.type === "judge")).toHaveLength(
      60
    );
    expect(
      questions.filter((question) => question.type === "calculation")
    ).toHaveLength(40);
    expect(
      questions
        .filter((question) => question.type === "calculation")
        .every((question) => question.solutionSteps.length >= 2)
    ).toBe(true);
  });

  it("validates account inputs", () => {
    expect(
      registerSchema.parse({
        username: "student_01",
        password: "long-password-123",
        displayName: "林同学",
        className: "会计 2603 班",
        email: "",
        ageConfirmed: true,
        consentVersion: "2026-11-18-v1",
        captchaToken: "captcha-token",
        captchaAnswer: "9"
      }).username
    ).toBe("student_01");
    expect(() =>
      loginSchema.parse({ username: "", password: "" })
    ).toThrow();
    expect(() =>
      recoverySchema.parse({
        username: "student",
        recoveryCode: "short",
        newPassword: "tiny"
      })
    ).toThrow();
  });

  it("limits AI and query input sizes", () => {
    expect(messageSchema.parse({ content: "解释税收归宿" }).content).toBe(
      "解释税收归宿"
    );
    expect(() =>
      messageSchema.parse({ content: "x".repeat(4001) })
    ).toThrow();
    expect(questionQuerySchema.parse({ chapter: "ch02" }).chapter).toBe(
      "ch02"
    );
  });

  it("accepts only known mastery item types", () => {
    expect(
      masteryUpdateSchema.parse({
        itemType: "section",
        itemId: "ch02-section-1",
        mastered: true
      })
    ).toEqual({
      itemType: "section",
      itemId: "ch02-section-1",
      mastered: true
    });
    expect(() =>
      masteryUpdateSchema.parse({
        itemType: "question",
        itemId: "q01",
        mastered: true
      })
    ).toThrow();
    expect(() =>
      masteryUpdateSchema.parse({
        itemType: "term",
        itemId: "",
        mastered: false
      })
    ).toThrow();
  });

  it("validates video progress payloads", () => {
    expect(
      videoProgressSchema.parse({
        videoId: "micro-ch01-01",
        positionSec: 182,
        durationSec: 1311,
        completedNodeIds: ["micro-ch01-01-n01"]
      })
    ).toEqual({
      videoId: "micro-ch01-01",
      positionSec: 182,
      durationSec: 1311,
      completedNodeIds: ["micro-ch01-01-n01"]
    });
    expect(() =>
      videoProgressSchema.parse({
        videoId: "video/../../secret",
        positionSec: -1,
        durationSec: 0,
        completedNodeIds: []
      })
    ).toThrow();
  });

  it("validates teacher portal list queries", () => {
    expect(
      adminUsersQuerySchema.parse({
        page: "2",
        pageSize: "25",
        search: "林同学",
        status: "active"
      })
    ).toMatchObject({
      page: 2,
      pageSize: 25,
      search: "林同学",
      status: "active"
    });
    expect(
      auditLogsQuerySchema.parse({
        dateFrom: "2026-11-01",
        dateTo: "2026-11-19",
        action: "admin."
      })
    ).toMatchObject({
      page: 1,
      pageSize: 20,
      action: "admin."
    });
    expect(() =>
      auditLogsQuerySchema.parse({ pageSize: "101" })
    ).toThrow();
  });

  it("validates teacher question editing", () => {
    expect(
      questionUpsertSchema.parse({
        id: "teacher-test-01",
        chapterNumber: 2,
        type: "single",
        stem: "需求曲线向下倾斜说明了什么？",
        options: [
          { key: "A", text: "价格下降时需求量增加" },
          { key: "B", text: "收入增加时需求量减少" }
        ],
        answer: "A",
        answerText: "A",
        explanation: "在其他条件不变时，价格与需求量反向变动。",
        difficulty: "基础",
        status: "draft"
      })
    ).toMatchObject({
      status: "draft",
      chapterNumber: 2
    });
    expect(questionStatusSchema.parse({ status: "archived" })).toEqual({
      status: "archived"
    });
    expect(() =>
      questionStatusSchema.parse({ status: "deleted" })
    ).toThrow();
  });

  it("validates announcement publishing", () => {
    expect(
      announcementCreateSchema.parse({
        title: "课程安排",
        body: "本周课堂练习安排已更新。",
        pinned: true,
        publishedAt: "2026-11-19T01:00:00.000Z",
        expiresAt: "2026-12-01T00:00:00.000Z"
      })
    ).toMatchObject({
      pinned: true,
      title: "课程安排"
    });
    expect(
      announcementUpdateSchema.parse({ pinned: false })
    ).toEqual({ pinned: false });
    expect(() => announcementUpdateSchema.parse({})).toThrow();
  });

  it("enforces security and validation hardening contracts", () => {
    expect(() => assertUuid("not-a-uuid", "BAD_ID", "无效编号")).toThrow();
    expect(() =>
      assertUuid("550e8400-e29b-41d4-a716-446655440000", "BAD_ID", "无效编号")
    ).not.toThrow();

    expect(() =>
      auditLogsQuerySchema.parse({ dateFrom: "2026-02-31" })
    ).toThrow();
    expect(() =>
      auditLogsQuerySchema.parse({ dateTo: "2026-13-01" })
    ).toThrow();

    const parsedQuestionQuery = questionQuerySchema.parse({
      chapter: "ch02",
      includeAnswers: "true"
    } as Record<string, unknown>);
    expect("includeAnswers" in parsedQuestionQuery).toBe(false);

    expect(() => deleteAccountSchema.parse({ password: "" })).toThrow();
    expect(deleteAccountSchema.parse({ password: "secret" })).toEqual({
      password: "secret"
    });

    const partialProfile = profileUpdateSchema.parse({
      displayName: "林同学"
    });
    expect(partialProfile.className).toBeUndefined();
  });
});
