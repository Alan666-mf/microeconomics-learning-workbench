import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { ApiError } from "../common/errors";
import { DatabaseService } from "../database/database.service";
import type { SessionUser } from "../auth/auth.types";

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(24),
  className: z.string().trim().max(40).optional(),
  preferences: z
    .object({
      showChartLabels: z.boolean(),
      practiceFeedback: z.enum(["instant", "after-submit"])
    })
    .optional()
});

export const masteryUpdateSchema = z.object({
  itemType: z.enum(["section", "chart", "term"]),
  itemId: z.string().trim().min(1).max(160),
  mastered: z.boolean()
});

export const videoProgressSchema = z.object({
  videoId: z.string().trim().regex(/^micro-ch\d{2}-\d{2}$/),
  positionSec: z.number().int().min(0).max(24 * 60 * 60),
  durationSec: z.number().int().min(0).max(24 * 60 * 60),
  completedNodeIds: z.array(z.string().trim().min(1).max(120)).max(80)
});

@Injectable()
export class UsersService {
  constructor(private readonly database: DatabaseService) {}

  async updateProfile(userId: string, input: unknown): Promise<SessionUser> {
    const data = profileUpdateSchema.parse(input);
    const current = await this.database.one<{
      preferences: SessionUser["preferences"];
      class_name: string;
      username: string;
      role: "student" | "admin";
      status: "active" | "suspended" | "deleted";
      email: string | null;
    }>(
      `SELECT u.username, u.role, u.status, u.email, p.class_name, p.preferences
       FROM users u JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    if (!current) {
      throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
    }
    const nextClassName =
      data.className !== undefined ? data.className : current.class_name;
    const preferences = {
      ...current.preferences,
      ...(data.preferences ?? {})
    };
    await this.database.query(
      `UPDATE profiles
       SET display_name = $2, class_name = $3, preferences = $4::jsonb,
           updated_at = now()
       WHERE user_id = $1`,
      [
        userId,
        data.displayName,
        nextClassName,
        JSON.stringify(preferences)
      ]
    );
    return {
      id: userId,
      username: current.username,
      role: current.role,
      status: current.status,
      email: current.email,
      displayName: data.displayName,
      className: nextClassName,
      preferences
    };
  }

  async activity(userId: string, days = 84) {
    const normalized = Number.isFinite(days) ? Math.trunc(days) : 84;
    const safeDays = Math.min(365, Math.max(7, normalized));
    return this.database.query(
      `WITH dates AS (
         SELECT generate_series(
           current_date - ($2::int - 1),
           current_date,
           interval '1 day'
         )::date AS date
       ),
       attempt_activity AS (
         SELECT created_at::date AS date, count(*)::int AS count
         FROM attempts WHERE user_id = $1 GROUP BY 1
       ),
       chart_activity AS (
         SELECT created_at::date AS date, count(*)::int AS count
         FROM chart_records WHERE user_id = $1 GROUP BY 1
       )
       SELECT d.date,
              COALESCE(a.count, 0) + COALESCE(c.count, 0) AS count
       FROM dates d
       LEFT JOIN attempt_activity a ON a.date = d.date
       LEFT JOIN chart_activity c ON c.date = d.date
       ORDER BY d.date`,
      [userId, safeDays]
    );
  }

  async listMastery(userId: string) {
    return this.database.query(
      `SELECT item_type AS "itemType", item_id AS "itemId",
              mastered_at AS "masteredAt"
       FROM mastery_records
       WHERE user_id = $1
       ORDER BY mastered_at DESC`,
      [userId]
    );
  }

  async practiceSummary(userId: string) {
    const chapters = await this.database.query<{
      chapterId: string;
      total: number;
      answered: number;
      correct: number;
    }>(
      `WITH practice_questions AS (
         SELECT id, chapter_id
         FROM questions
         WHERE type IN ('single', 'judge') AND status = 'published'
       ),
       latest_answers AS (
         SELECT DISTINCT ON (aa.question_id)
                aa.question_id, aa.is_correct
         FROM attempt_answers aa
         JOIN attempts a ON a.id = aa.attempt_id
         JOIN practice_questions pq ON pq.id = aa.question_id
         WHERE a.user_id = $1
         ORDER BY aa.question_id, a.finished_at DESC, aa.created_at DESC
       )
       SELECT pq.chapter_id AS "chapterId",
              count(*)::int AS total,
              count(la.question_id)::int AS answered,
              count(*) FILTER (WHERE la.is_correct)::int AS correct
       FROM practice_questions pq
       LEFT JOIN latest_answers la ON la.question_id = pq.id
       GROUP BY pq.chapter_id
       ORDER BY pq.chapter_id`,
      [userId]
    );
    const total = chapters.reduce((sum, chapter) => sum + chapter.total, 0);
    const answered = chapters.reduce(
      (sum, chapter) => sum + chapter.answered,
      0
    );
    const correct = chapters.reduce(
      (sum, chapter) => sum + chapter.correct,
      0
    );
    return {
      total,
      answered,
      correct,
      wrong: Math.max(0, answered - correct),
      accuracy: answered ? Math.round((correct / answered) * 100) : 0,
      chapters: chapters.map((chapter) => ({
        ...chapter,
        wrong: Math.max(0, chapter.answered - chapter.correct),
        accuracy: chapter.answered
          ? Math.round((chapter.correct / chapter.answered) * 100)
          : 0
      }))
    };
  }

  async updateMastery(userId: string, input: unknown) {
    const data = masteryUpdateSchema.parse(input);
    if (data.mastered) {
      const row = await this.database.one(
        `INSERT INTO mastery_records (user_id, item_type, item_id)
         VALUES ($1,$2,$3)
         ON CONFLICT (user_id, item_type, item_id) DO UPDATE
           SET mastered_at = now()
         RETURNING item_type AS "itemType", item_id AS "itemId",
                   mastered_at AS "masteredAt"`,
        [userId, data.itemType, data.itemId]
      );
      return {
        itemType: data.itemType,
        itemId: data.itemId,
        mastered: true,
        record: row
      };
    }
    await this.database.query(
      `DELETE FROM mastery_records
       WHERE user_id = $1 AND item_type = $2 AND item_id = $3`,
      [userId, data.itemType, data.itemId]
    );
    return {
      itemType: data.itemType,
      itemId: data.itemId,
      mastered: false,
      record: null
    };
  }

  async listVideoProgress(userId: string) {
    return this.database.query(
      `SELECT video_id AS "videoId",
              position_sec AS "positionSec",
              duration_sec AS "durationSec",
              completed_node_ids AS "completedNodeIds",
              updated_at AS "updatedAt"
       FROM video_progress
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId]
    );
  }

  async updateVideoProgress(userId: string, input: unknown) {
    const data = videoProgressSchema.parse(input);
    const completedNodeIds = Array.from(new Set(data.completedNodeIds));
    const row = await this.database.one(
      `INSERT INTO video_progress (
         user_id, video_id, position_sec, duration_sec,
         completed_node_ids, updated_at
       ) VALUES ($1,$2,$3,$4,$5::text[],now())
       ON CONFLICT (user_id, video_id) DO UPDATE SET
         position_sec = EXCLUDED.position_sec,
         duration_sec = EXCLUDED.duration_sec,
         completed_node_ids = EXCLUDED.completed_node_ids,
         updated_at = now()
       RETURNING video_id AS "videoId",
                 position_sec AS "positionSec",
                 duration_sec AS "durationSec",
                 completed_node_ids AS "completedNodeIds",
                 updated_at AS "updatedAt"`,
      [
        userId,
        data.videoId,
        data.positionSec,
        data.durationSec,
        completedNodeIds
      ]
    );
    return row;
  }

  async weakPoints(userId: string, days = 90) {
    return this.database.query(
      `SELECT q.scene_id,
              unnest(q.knowledge_points) AS topic,
              count(*) FILTER (WHERE aa.is_correct = false)::int AS wrong_count,
              count(*)::int AS attempts
       FROM attempt_answers aa
       JOIN attempts a ON a.id = aa.attempt_id
       JOIN questions q ON q.id = aa.question_id
       WHERE a.user_id = $1
         AND a.created_at >= now() - ($2::int * interval '1 day')
       GROUP BY q.scene_id, topic
       HAVING count(*) FILTER (WHERE aa.is_correct = false) > 0
       ORDER BY wrong_count DESC, attempts DESC
       LIMIT 8`,
      [userId, days]
    );
  }

  async home(userId: string) {
    const [
      profile,
      attempts,
      charts,
      weakPoints,
      activity,
      stats,
      mastery,
      videoProgress,
      practiceSummary
    ] =
      await Promise.all([
      this.database.one(
        `SELECT u.id, u.username, u.role, u.status, u.email,
                p.display_name, p.class_name, p.preferences
         FROM users u JOIN profiles p ON p.user_id = u.id
         WHERE u.id = $1`,
        [userId]
      ),
      this.database.query(
        `SELECT id, chapter_id, mode, score, correct_count, total,
                duration_seconds, finished_at
         FROM attempts WHERE user_id = $1
         ORDER BY finished_at DESC LIMIT 5`,
        [userId]
      ),
      this.database.query(
        `SELECT id, scene_id, params, title, saved, created_at
         FROM chart_records WHERE user_id = $1
         ORDER BY created_at DESC LIMIT 8`,
        [userId]
      ),
      this.weakPoints(userId),
      this.activity(userId, 84),
      this.database.one<{
        attempts: number;
        correct_total: number;
        answered_total: number;
        answered_questions: number;
        correct_questions: number;
      }>(
        `SELECT
           (SELECT count(*)::int FROM attempts WHERE user_id = $1) AS attempts,
           (SELECT COALESCE(sum(correct_count), 0)::int FROM attempts WHERE user_id = $1) AS correct_total,
           (SELECT COALESCE(sum(total), 0)::int FROM attempts WHERE user_id = $1) AS answered_total,
           (SELECT count(DISTINCT aa.question_id)::int
            FROM attempt_answers aa
            JOIN attempts a ON a.id = aa.attempt_id
            WHERE a.user_id = $1) AS answered_questions,
           (SELECT count(DISTINCT aa.question_id)::int
            FROM attempt_answers aa
            JOIN attempts a ON a.id = aa.attempt_id
            WHERE a.user_id = $1 AND aa.is_correct = true) AS correct_questions`,
        [userId]
      ),
      this.listMastery(userId),
      this.listVideoProgress(userId),
      this.practiceSummary(userId)
    ]);
    return {
      profile,
      attempts,
      chartRecords: charts,
      weakPoints,
      activity,
      stats,
      mastery,
      videoProgress,
      practiceSummary
    };
  }
}
