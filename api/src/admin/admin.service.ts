import { Injectable } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { recordAudit } from "../common/audit";
import { ApiError, assertUuid } from "../common/errors";
import { DatabaseService } from "../database/database.service";
import { UsersService } from "../users/users.service";
import { AnnouncementsService } from "../announcements/announcements.service";

const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
};

export const userUpdateSchema = z
  .object({
    role: z.enum(["student", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional()
  })
  .refine((value) => value.role !== undefined || value.status !== undefined, {
    message: "至少需要修改一个账号设置。"
  });

export const reportUpdateSchema = z.object({
  status: z.enum(["open", "reviewed", "closed"])
});

export const adminUsersQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().max(80).optional(),
  className: z.string().trim().max(40).optional(),
  role: z.enum(["student", "admin"]).optional(),
  status: z.enum(["active", "suspended"]).optional()
});

const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, "日期无效。");

export const auditLogsQuerySchema = z.object({
  ...paginationFields,
  username: z.string().trim().max(64).optional(),
  action: z.string().trim().max(120).optional(),
  ip: z.string().trim().max(80).optional(),
  dateFrom: calendarDateSchema.optional(),
  dateTo: calendarDateSchema.optional()
});

export const adminQuestionsQuerySchema = z.object({
  ...paginationFields,
  chapter: z.string().trim().max(20).optional(),
  type: z.enum(["term", "single", "judge", "short", "calculation"]).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  search: z.string().trim().max(120).optional()
});

const questionBaseFields = {
  id: z.string().trim().min(2).max(160),
  chapterNumber: z.number().int().min(1).max(11),
  type: z.enum(["term", "single", "judge", "short", "calculation"]),
  stem: z.string().trim().min(2).max(8000),
  options: z
    .array(z.object({ key: z.string().max(20), text: z.string().max(4000) }))
    .default([]),
  answer: z.union([z.string(), z.boolean(), z.null()]),
  answerText: z.string().trim().min(1).max(12000),
  explanation: z.string().trim().min(1).max(20000),
  difficulty: z.enum(["基础", "提高"]).default("基础")
};

export const questionImportSchema = z.array(
  z.object({
    ...questionBaseFields,
    status: z.enum(["draft", "published", "archived"]).default("published")
  })
);
export const questionUpsertSchema = z.object({
  ...questionBaseFields,
  status: z.enum(["draft", "published", "archived"]).default("published")
});
export const questionStatusSchema = z.object({
  status: z.enum(["draft", "published", "archived"])
});

@Injectable()
export class AdminService {
  constructor(
    private readonly database: DatabaseService,
    private readonly usersService: UsersService,
    private readonly announcements: AnnouncementsService
  ) {}

  async overview() {
    const [
      students,
      active7d,
      todayLogins,
      openReports,
      attemptTrend,
      recentLogins,
      recentUsers
    ] = await Promise.all([
      this.database.one<{ count: number }>(
        `SELECT count(*)::int AS count
         FROM users WHERE role = 'student' AND status <> 'deleted'`
      ),
      this.database.one<{ count: number }>(
        `WITH active AS (
           SELECT user_id FROM attempts
           WHERE finished_at >= now() - interval '7 days'
           UNION
           SELECT user_id FROM chart_records
           WHERE created_at >= now() - interval '7 days'
           UNION
           SELECT user_id FROM audit_log
           WHERE action = 'auth.login'
             AND created_at >= now() - interval '7 days'
             AND user_id IS NOT NULL
         )
         SELECT count(DISTINCT a.user_id)::int AS count
         FROM active a
         JOIN users u ON u.id = a.user_id
         WHERE u.role = 'student' AND u.status <> 'deleted'`
      ),
      this.database.one<{ count: number }>(
        `SELECT count(*)::int AS count
         FROM audit_log
         WHERE action = 'auth.login'
           AND created_at >= current_date`
      ),
      this.database.one<{ count: number }>(
        `SELECT count(*)::int AS count
         FROM content_reports WHERE status = 'open'`
      ),
      this.database.query<{ date: string; count: number }>(
        `WITH dates AS (
           SELECT generate_series(
             current_date - 6,
             current_date,
             interval '1 day'
           )::date AS date
         )
         SELECT d.date::text AS date, count(a.id)::int AS count
         FROM dates d
         LEFT JOIN attempts a ON a.finished_at::date = d.date
         GROUP BY d.date
         ORDER BY d.date`
      ),
      this.database.query(
        `SELECT l.id, l.user_id AS "userId", u.username,
                p.display_name AS "displayName", l.ip,
                l.created_at AS "createdAt"
         FROM audit_log l
         LEFT JOIN users u ON u.id = l.user_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE l.action = 'auth.login'
         ORDER BY l.created_at DESC
         LIMIT 8`
      ),
      this.database.query(
        `SELECT u.id, u.username, p.display_name AS "displayName",
                p.class_name AS "className", u.created_at AS "createdAt"
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE u.role = 'student' AND u.status <> 'deleted'
         ORDER BY u.created_at DESC
         LIMIT 8`
      )
    ]);
    return {
      students: students?.count ?? 0,
      active7d: active7d?.count ?? 0,
      todayLogins: todayLogins?.count ?? 0,
      openReports: openReports?.count ?? 0,
      attemptTrend,
      recentLogins,
      recentUsers
    };
  }

  async users(input: unknown) {
    const data = adminUsersQuerySchema.parse(input);
    const values: unknown[] = [];
    const conditions = ["u.status <> 'deleted'"];
    if (data.search) {
      values.push(`%${data.search}%`);
      conditions.push(
        `(u.username ILIKE $${values.length} OR p.display_name ILIKE $${values.length} OR p.class_name ILIKE $${values.length})`
      );
    }
    if (data.className) {
      values.push(data.className);
      conditions.push(`p.class_name = $${values.length}`);
    }
    if (data.role) {
      values.push(data.role);
      conditions.push(`u.role = $${values.length}`);
    }
    if (data.status) {
      values.push(data.status);
      conditions.push(`u.status = $${values.length}`);
    }
    const from = `FROM users u
                  LEFT JOIN profiles p ON p.user_id = u.id
                  WHERE ${conditions.join(" AND ")}`;
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count ${from}`,
      values
    );
    const offset = (data.page - 1) * data.pageSize;
    const items = await this.database.query(
      `SELECT u.id, u.username, u.email, u.role, u.status,
              u.created_at AS "createdAt",
              p.display_name AS "displayName",
              p.class_name AS "className",
              (SELECT count(*)::int FROM attempts a
               WHERE a.user_id = u.id) AS "attemptCount",
              (SELECT max(a.finished_at) FROM attempts a
               WHERE a.user_id = u.id) AS "lastAttemptAt",
              (SELECT max(c.created_at) FROM chart_records c
               WHERE c.user_id = u.id) AS "lastChartAt",
              (SELECT max(l.created_at) FROM audit_log l
               WHERE l.user_id = u.id AND l.action = 'auth.login') AS "lastLoginAt"
       ${from}
       ORDER BY u.created_at DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, data.pageSize, offset]
    );
    return {
      items: items.map((row) => {
        const timestamps = [row.lastAttemptAt, row.lastChartAt, row.lastLoginAt]
          .filter((value): value is Date | string => Boolean(value))
          .map((value) => (value instanceof Date ? value : new Date(value)));
        const latest = timestamps.length
          ? new Date(Math.max(...timestamps.map((date) => date.getTime())))
          : null;
        return {
          ...row,
          lastActiveAt: latest
        };
      }),
      total: total?.count ?? 0,
      page: data.page,
      pageSize: data.pageSize
    };
  }

  async userDetail(userId: string) {
    assertUuid(userId, "INVALID_USER_ID", "用户标识不正确。");
    const user = await this.database.one(
      `SELECT u.id, u.username, u.email, u.role, u.status,
              u.created_at AS "createdAt", u.updated_at AS "updatedAt",
              p.display_name AS "displayName",
              p.class_name AS "className"
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1 AND u.status <> 'deleted'`,
      [userId]
    );
    if (!user) {
      throw new ApiError("USER_NOT_FOUND", "用户不存在。", 404);
    }
    const [
      practiceSummary,
      weakPoints,
      activity,
      mastery,
      recentAttempts,
      loginRecords
    ] = await Promise.all([
      this.usersService.practiceSummary(userId),
      this.usersService.weakPoints(userId),
      this.usersService.activity(userId, 30),
      this.usersService.listMastery(userId),
      this.database.query(
        `SELECT id, chapter_id, mode, score, correct_count, total,
                duration_seconds, finished_at
         FROM attempts
         WHERE user_id = $1
         ORDER BY finished_at DESC
         LIMIT 20`,
        [userId]
      ),
      this.database.query(
        `SELECT id, action, ip, metadata,
                metadata->>'userAgent' AS "userAgent",
                created_at AS "createdAt"
         FROM audit_log
         WHERE user_id = $1 AND action = 'auth.login'
         ORDER BY created_at DESC
         LIMIT 30`,
        [userId]
      )
    ]);
    return {
      user,
      practiceSummary,
      weakPoints,
      activity,
      mastery,
      recentAttempts,
      loginRecords
    };
  }

  async auditLogs(input: unknown) {
    const data = auditLogsQuerySchema.parse(input);
    const values: unknown[] = [];
    const conditions: string[] = [];
    if (data.username) {
      values.push(`%${data.username}%`);
      conditions.push(
        `(u.username ILIKE $${values.length} OR p.display_name ILIKE $${values.length})`
      );
    }
    if (data.action) {
      values.push(`%${data.action}%`);
      conditions.push(`l.action ILIKE $${values.length}`);
    }
    if (data.ip) {
      values.push(`%${data.ip}%`);
      conditions.push(`l.ip ILIKE $${values.length}`);
    }
    if (data.dateFrom) {
      values.push(data.dateFrom);
      conditions.push(`l.created_at >= $${values.length}::date`);
    }
    if (data.dateTo) {
      values.push(data.dateTo);
      conditions.push(
        `l.created_at < $${values.length}::date + interval '1 day'`
      );
    }
    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";
    const from = `FROM audit_log l
                  LEFT JOIN users u ON u.id = l.user_id
                  LEFT JOIN profiles p ON p.user_id = u.id
                  ${where}`;
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count ${from}`,
      values
    );
    const offset = (data.page - 1) * data.pageSize;
    const items = await this.database.query(
      `SELECT l.id, l.user_id AS "userId", u.username,
              p.display_name AS "displayName",
              p.class_name AS "className",
              l.action, l.ip, l.metadata,
              l.metadata->>'userAgent' AS "userAgent",
              l.created_at AS "createdAt"
       ${from}
       ORDER BY l.created_at DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, data.pageSize, offset]
    );
    return {
      items,
      total: total?.count ?? 0,
      page: data.page,
      pageSize: data.pageSize
    };
  }

  async learningSummary() {
    const latestAnswers = `
      latest AS (
        SELECT DISTINCT ON (a.user_id, aa.question_id)
               a.user_id, aa.question_id, aa.is_correct,
               q.chapter_id, q.chapter_number
        FROM attempt_answers aa
        JOIN attempts a ON a.id = aa.attempt_id
        JOIN users u ON u.id = a.user_id AND u.role = 'student' AND u.status <> 'deleted'
        JOIN questions q ON q.id = aa.question_id AND q.status = 'published'
        ORDER BY a.user_id, aa.question_id,
                 a.finished_at DESC, aa.created_at DESC
      )`;
    const activeUsers = `
      active AS (
        SELECT user_id FROM attempts
        WHERE finished_at >= now() - interval '7 days'
        UNION
        SELECT user_id FROM chart_records
        WHERE created_at >= now() - interval '7 days'
        UNION
        SELECT user_id FROM audit_log
        WHERE action = 'auth.login'
          AND created_at >= now() - interval '7 days'
          AND user_id IS NOT NULL
      )`;
    const [chapters, classes, recentExams] = await Promise.all([
      this.database.query(
        `WITH ${latestAnswers}
         SELECT chapter_id AS "chapterId",
                chapter_number AS "chapterNumber",
                count(*)::int AS answered,
                count(*) FILTER (WHERE is_correct)::int AS correct,
                round(100.0 * count(*) FILTER (WHERE is_correct) /
                  NULLIF(count(*), 0))::int AS accuracy
         FROM latest
         GROUP BY chapter_id, chapter_number
         ORDER BY chapter_number`
      ),
      this.database.query(
        `WITH ${latestAnswers}, ${activeUsers}
         SELECT COALESCE(NULLIF(p.class_name, ''), '未填写班级') AS "className",
                count(DISTINCT u.id)::int AS students,
                count(DISTINCT active.user_id)::int AS "activeStudents",
                COALESCE(
                  round(100.0 * count(l.question_id)
                    FILTER (WHERE l.is_correct) /
                    NULLIF(count(l.question_id), 0)),
                  0
                )::int AS accuracy
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         LEFT JOIN latest l ON l.user_id = u.id
         LEFT JOIN active ON active.user_id = u.id
         WHERE u.role = 'student' AND u.status <> 'deleted'
         GROUP BY COALESCE(NULLIF(p.class_name, ''), '未填写班级')
         ORDER BY students DESC, "className"`
      ),
      this.database.query(
        `SELECT a.id, u.username,
                p.display_name AS "displayName",
                p.class_name AS "className",
                a.chapter_id AS "chapterId",
                a.mode, a.score, a.correct_count AS "correctCount",
                a.total, a.finished_at AS "finishedAt"
         FROM attempts a
         JOIN users u ON u.id = a.user_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE a.mode = 'exam'
         ORDER BY a.finished_at DESC
         LIMIT 20`
      )
    ]);
    return { chapters, classes, recentExams };
  }

  async reports() {
    return this.database.query(
      `SELECT r.*, u.username
       FROM content_reports r
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC
       LIMIT 200`
    );
  }

  async questions(input: unknown) {
    const data = adminQuestionsQuerySchema.parse(input);
    const values: unknown[] = [];
    const conditions: string[] = [];
    if (data.chapter) {
      values.push(data.chapter);
      conditions.push(`chapter_id = $${values.length}`);
    }
    if (data.type) {
      values.push(data.type);
      conditions.push(`type = $${values.length}`);
    }
    if (data.status) {
      values.push(data.status);
      conditions.push(`status = $${values.length}`);
    }
    if (data.search) {
      values.push(`%${data.search}%`);
      conditions.push(
        `(id ILIKE $${values.length} OR stem ILIKE $${values.length} OR explanation ILIKE $${values.length})`
      );
    }
    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count FROM questions ${where}`,
      values
    );
    const offset = (data.page - 1) * data.pageSize;
    const items = await this.database.query(
      `SELECT * FROM questions
       ${where}
       ORDER BY chapter_number, type, id
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, data.pageSize, offset]
    );
    return {
      items,
      total: total?.count ?? 0,
      page: data.page,
      pageSize: data.pageSize
    };
  }

  async questionOne(questionId: string) {
    const row = await this.database.one(
      "SELECT * FROM questions WHERE id = $1",
      [questionId]
    );
    if (!row) {
      throw new ApiError("QUESTION_NOT_FOUND", "题目不存在。", 404);
    }
    return row;
  }

  async upsertQuestion(
    adminId: string,
    questionId: string,
    input: unknown,
    request: Request
  ) {
    const data = questionUpsertSchema.parse(input);
    if (data.id !== questionId) {
      throw new ApiError(
        "QUESTION_ID_MISMATCH",
        "题目编号与请求地址不一致。",
        400
      );
    }
    const previousChapter = await this.database.one<{ chapter_id: string }>(
      "SELECT chapter_id FROM questions WHERE id = $1",
      [questionId]
    );
    const chapterId = `ch${String(data.chapterNumber).padStart(2, "0")}`;
    const row = await this.database.one(
      `INSERT INTO questions (
         id, chapter_number, chapter_id, type, stem, options, answer,
         answer_text, explanation, difficulty, status
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         chapter_number = EXCLUDED.chapter_number,
         chapter_id = EXCLUDED.chapter_id,
         type = EXCLUDED.type,
         stem = EXCLUDED.stem,
         options = EXCLUDED.options,
         answer = EXCLUDED.answer,
         answer_text = EXCLUDED.answer_text,
         explanation = EXCLUDED.explanation,
         difficulty = EXCLUDED.difficulty,
         status = EXCLUDED.status,
         version = questions.version + 1,
         updated_at = now()
       RETURNING *`,
      [
        data.id,
        data.chapterNumber,
        chapterId,
        data.type,
        data.stem,
        JSON.stringify(data.options),
        JSON.stringify(data.answer),
        data.answerText,
        data.explanation,
        data.difficulty,
        data.status
      ]
    );
    await this.syncQuestionSets([
      chapterId,
      ...(previousChapter?.chapter_id && previousChapter.chapter_id !== chapterId
        ? [previousChapter.chapter_id]
        : [])
    ]);
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.question_updated",
      request,
      metadata: {
        questionId,
        status: data.status
      }
    });
    return row;
  }

  async updateQuestionStatus(
    adminId: string,
    questionId: string,
    input: unknown,
    request: Request
  ) {
    const data = questionStatusSchema.parse(input);
    const row = await this.database.one<{ chapter_id: string } & Record<string, unknown>>(
      `UPDATE questions
       SET status = $2, version = version + 1, updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [questionId, data.status]
    );
    if (!row) {
      throw new ApiError("QUESTION_NOT_FOUND", "题目不存在。", 404);
    }
    await this.syncQuestionSets([row.chapter_id]);
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.question_status_updated",
      request,
      metadata: {
        questionId,
        status: data.status
      }
    });
    return row;
  }

  async updateUser(
    adminId: string,
    userId: string,
    input: unknown,
    request: Request
  ) {
    assertUuid(userId, "INVALID_USER_ID", "用户标识不正确。");
    if (adminId === userId) {
      throw new ApiError(
        "SELF_ADMIN_CHANGE",
        "不能修改自己的管理员角色或状态。"
      );
    }
    const data = userUpdateSchema.parse(input);
    const previous = await this.database.one(
      `SELECT id, username, role, status
       FROM users WHERE id = $1 AND status <> 'deleted'`,
      [userId]
    );
    if (!previous) {
      throw new ApiError("USER_NOT_FOUND", "用户不存在。", 404);
    }
    const row = await this.database.one(
      `UPDATE users
       SET role = COALESCE($2, role),
           status = COALESCE($3, status),
           updated_at = now()
       WHERE id = $1
       RETURNING id, username, role, status`,
      [userId, data.role ?? null, data.status ?? null]
    );
    if (data.role !== undefined || data.status === "suspended") {
      await this.database.query(
        `UPDATE refresh_tokens
         SET revoked_at = now()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId]
      );
    }
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.user_updated",
      request,
      metadata: {
        targetUserId: userId,
        username: previous.username,
        previousRole: previous.role,
        previousStatus: previous.status,
        role: data.role,
        status: data.status
      }
    });
    return row;
  }

  async updateReport(
    adminId: string,
    reportId: string,
    input: unknown,
    request: Request
  ) {
    assertUuid(reportId, "INVALID_REPORT_ID", "反馈标识不正确。");
    const data = reportUpdateSchema.parse(input);
    const previous = await this.database.one<{
      status: string;
      question_id: string | null;
      scene_id: string | null;
    }>(
      `SELECT status, question_id, scene_id
       FROM content_reports WHERE id = $1`,
      [reportId]
    );
    if (!previous) {
      throw new ApiError("REPORT_NOT_FOUND", "反馈记录不存在。", 404);
    }
    const row = await this.database.one(
      "UPDATE content_reports SET status = $2 WHERE id = $1 RETURNING *",
      [reportId, data.status]
    );
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.report_updated",
      request,
      metadata: {
        reportId,
        previousStatus: previous.status,
        status: data.status,
        questionId: previous.question_id,
        sceneId: previous.scene_id
      }
    });
    return row;
  }

  exportQuestions() {
    return this.database.query(
      `SELECT id, chapter_number AS "chapterNumber", type, stem, options,
              answer, answer_text AS "answerText", explanation, difficulty,
              status, version, updated_at AS "updatedAt"
       FROM questions
       ORDER BY chapter_number, type, id`
    );
  }

  async importQuestions(
    adminId: string,
    input: unknown,
    request: Request
  ) {
    const questions = questionImportSchema.parse(input);
    const affectedChapters = new Set<string>();
    await this.database.transaction(async (client) => {
      for (const question of questions) {
        const chapterId = `ch${String(question.chapterNumber).padStart(2, "0")}`;
        affectedChapters.add(chapterId);
        await client.query(
          `INSERT INTO questions (
            id, chapter_number, chapter_id, type, stem, options, answer,
            answer_text, explanation, difficulty, status
          ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11)
          ON CONFLICT (id) DO UPDATE SET
            chapter_number = EXCLUDED.chapter_number,
            chapter_id = EXCLUDED.chapter_id,
            type = EXCLUDED.type,
            stem = EXCLUDED.stem,
            options = EXCLUDED.options,
            answer = EXCLUDED.answer,
            answer_text = EXCLUDED.answer_text,
            explanation = EXCLUDED.explanation,
            difficulty = EXCLUDED.difficulty,
            status = EXCLUDED.status,
            version = questions.version + 1,
            updated_at = now()`,
          [
            question.id,
            question.chapterNumber,
            chapterId,
            question.type,
            question.stem,
            JSON.stringify(question.options),
            JSON.stringify(question.answer),
            question.answerText,
            question.explanation,
            question.difficulty,
            question.status
          ]
        );
      }
    });
    await this.syncQuestionSets(Array.from(affectedChapters));
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.questions_imported",
      request,
      metadata: { count: questions.length }
    });
    return { imported: questions.length };
  }

  private async syncQuestionSets(chapterIds: string[]) {
    for (const chapterId of new Set(chapterIds)) {
      const objective = await this.database.query<{ id: string }>(
        `SELECT id FROM questions
         WHERE chapter_id = $1
           AND type IN ('single', 'judge')
           AND status = 'published'
         ORDER BY type, id`,
        [chapterId]
      );
      const questionIds = objective.map((item) => item.id);
      for (const kind of ["practice", "exam"] as const) {
        await this.database.query(
          `INSERT INTO question_sets (id, chapter_id, kind, question_ids)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (id) DO UPDATE SET
             question_ids = EXCLUDED.question_ids,
             version = question_sets.version + 1,
             updated_at = now()`,
          [`${chapterId}-${kind}`, chapterId, kind, questionIds]
        );
      }
    }
  }

  listAnnouncements() {
    return this.announcements.adminList();
  }

  createAnnouncement(
    adminId: string,
    input: unknown,
    request: Request
  ) {
    return this.announcements.create(adminId, input, request);
  }

  updateAnnouncement(
    adminId: string,
    announcementId: string,
    input: unknown,
    request: Request
  ) {
    return this.announcements.update(
      adminId,
      announcementId,
      input,
      request
    );
  }

  removeAnnouncement(
    adminId: string,
    announcementId: string,
    request: Request
  ) {
    return this.announcements.remove(adminId, announcementId, request);
  }
}
