import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { ApiError, assertUuid } from "../common/errors";
import { DatabaseService } from "../database/database.service";

const answerValueSchema = z.union([z.string(), z.boolean(), z.null()]);

export const startAttemptSchema = z.object({
  chapterId: z.string().min(2).max(16),
  mode: z.enum(["practice", "exam"])
});

export const answerSchema = z.object({
  questionId: z.string().min(2),
  answer: answerValueSchema,
  timeSpent: z.number().int().min(0).max(3600).default(0)
});

export const completeAttemptSchema = z.object({
  chapterId: z.string().min(2).max(16),
  mode: z.enum(["practice", "exam"]),
  startedAt: z.number().optional(),
  answers: z.record(z.string(), answerValueSchema)
});

interface QuestionRow {
  id: string;
  chapter_id: string;
  type: string;
  answer: string | boolean | null;
  answer_text: string;
  explanation: string;
  knowledge_points: string[];
  misconception_ids: string[];
  scene_id: string | null;
}

interface AttemptRow {
  id: string;
  user_id: string;
  chapter_id: string;
  mode: "practice" | "exam";
  started_at: Date;
  finished_at: Date;
  score: number;
  correct_count: number;
  total: number;
  duration_seconds: number;
}

@Injectable()
export class AttemptsService {
  constructor(private readonly database: DatabaseService) {}

  async start(userId: string, input: unknown) {
    const data = startAttemptSchema.parse(input);
    const set = await this.database.one<{
      id: string;
      question_ids: string[];
    }>(
      "SELECT id, question_ids FROM question_sets WHERE chapter_id = $1 AND kind = $2",
      [data.chapterId, data.mode]
    );
    if (!set) {
      throw new ApiError("QUESTION_SET_NOT_FOUND", "题库集合不存在。", 404);
    }
    const published = await this.database.query<{ id: string }>(
      `SELECT id FROM questions
       WHERE id = ANY($1::text[]) AND status = 'published'
       ORDER BY array_position($1::text[], id)`,
      [set.question_ids]
    );
    const questionIds = published.map((row) => row.id);
    const attempt = await this.database.one<AttemptRow>(
      `INSERT INTO attempts (
        user_id, chapter_id, mode, started_at, finished_at,
        score, correct_count, total, duration_seconds
      ) VALUES ($1,$2,$3,now(),now(),0,0,$4,0)
      RETURNING *`,
      [userId, data.chapterId, data.mode, questionIds.length]
    );
    return {
      attempt,
      questionIds
    };
  }

  async answer(userId: string, attemptId: string, input: unknown) {
    const data = answerSchema.parse(input);
    assertUuid(attemptId, "INVALID_ATTEMPT_ID", "答题记录标识不正确。");
    const attempt = await this.getAttempt(userId, attemptId);
    if (attempt.duration_seconds > 0) {
      throw new ApiError("ATTEMPT_SUBMITTED", "试卷已经提交。", 409);
    }
    const belongs = await this.database.one<{ matched: boolean }>(
      `SELECT ($3 = ANY(question_ids)) AS matched
       FROM question_sets
       WHERE chapter_id = $1 AND kind = $2`,
      [attempt.chapter_id, attempt.mode, data.questionId]
    );
    if (!belongs?.matched) {
      throw new ApiError("QUESTION_NOT_IN_SET", "题目不属于当前练习集合。", 400);
    }
    const question = await this.getQuestion(data.questionId);
    const isCorrect =
      question.type === "single" || question.type === "judge"
        ? question.answer === data.answer
        : false;
    await this.database.query(
      `INSERT INTO attempt_answers (
        attempt_id, question_id, answer, is_correct, time_spent, misconception_id
      ) VALUES ($1,$2,$3::jsonb,$4,$5,$6)
      ON CONFLICT (attempt_id, question_id) DO UPDATE SET
        answer = EXCLUDED.answer,
        is_correct = EXCLUDED.is_correct,
        time_spent = EXCLUDED.time_spent,
        misconception_id = EXCLUDED.misconception_id`,
      [
        attemptId,
        data.questionId,
        JSON.stringify(data.answer),
        isCorrect,
        data.timeSpent,
        isCorrect ? null : question.misconception_ids[0] ?? null
      ]
    );
    if (attempt.mode === "practice") {
      return {
        recorded: true,
        revealed: true,
        isCorrect,
        answer: question.answer,
        answerText: question.answer_text,
        explanation: question.explanation
      };
    }
    return { recorded: true, revealed: false };
  }

  async submit(userId: string, attemptId: string) {
    assertUuid(attemptId, "INVALID_ATTEMPT_ID", "答题记录标识不正确。");
    const attempt = await this.getAttempt(userId, attemptId);
    if (attempt.duration_seconds > 0) {
      return this.result(userId, attemptId);
    }
    const questions = await this.database.query<QuestionRow>(
      `SELECT q.*
       FROM questions q
       WHERE q.status = 'published'
         AND q.id IN (
           SELECT unnest(s.question_ids)
           FROM question_sets s
           WHERE s.chapter_id = $1 AND s.kind = $2
         )
       ORDER BY q.chapter_number, q.type, q.id`,
      [attempt.chapter_id, attempt.mode]
    );
    const answers = await this.database.query<{
      question_id: string;
      answer: string | boolean | null;
      is_correct: boolean;
    }>(
      "SELECT question_id, answer, is_correct FROM attempt_answers WHERE attempt_id = $1",
      [attemptId]
    );
    const answerMap = new Map(answers.map((row) => [row.question_id, row]));
    let correct = 0;
    for (const question of questions) {
      const selected = answerMap.get(question.id)?.answer ?? null;
      const isCorrect =
        question.type === "single" || question.type === "judge"
          ? question.answer === selected
          : false;
      if (isCorrect) {
        correct += 1;
      }
      if (!answerMap.has(question.id)) {
        await this.database.query(
          `INSERT INTO attempt_answers (
            attempt_id, question_id, answer, is_correct
          ) VALUES ($1,$2,NULL,false)
          ON CONFLICT (attempt_id, question_id) DO NOTHING`,
          [attemptId, question.id]
        );
      }
    }
    const updated = await this.database.one<AttemptRow>(
      `UPDATE attempts
       SET finished_at = now(),
           score = $2,
           correct_count = $3,
           total = $4,
           duration_seconds = GREATEST(
             1,
             EXTRACT(EPOCH FROM (now() - started_at))::int
           )
       WHERE id = $1
       RETURNING *`,
      [attemptId, Math.round((correct / Math.max(1, questions.length)) * 100), correct, questions.length]
    );
    await this.database.query(
      `INSERT INTO daily_activity (user_id, date, count)
       VALUES ($1, current_date, 1)
       ON CONFLICT (user_id, date) DO UPDATE SET count = daily_activity.count + 1`,
      [userId]
    );
    return this.result(userId, updated?.id ?? attemptId);
  }

  async complete(userId: string, input: unknown) {
    const data = completeAttemptSchema.parse(input);
    const set = await this.database.one<{
      question_ids: string[];
    }>(
      "SELECT question_ids FROM question_sets WHERE chapter_id = $1 AND kind = $2",
      [data.chapterId, data.mode]
    );
    if (!set) {
      throw new ApiError("QUESTION_SET_NOT_FOUND", "题库集合不存在。", 404);
    }
    const questions = await this.database.query<QuestionRow>(
      `SELECT * FROM questions WHERE id = ANY($1::text[]) AND status = 'published'`,
      [set.question_ids]
    );
    let correct = 0;
    for (const question of questions) {
      const selected = data.answers[question.id];
      if (
        (question.type === "single" || question.type === "judge") &&
        question.answer === selected
      ) {
        correct += 1;
      }
    }
    const nowMs = Date.now();
    const rawStarted =
      typeof data.startedAt === "number" && Number.isFinite(data.startedAt)
        ? data.startedAt
        : nowMs;
    const clampedStarted = Math.min(
      nowMs,
      Math.max(nowMs - 24 * 60 * 60 * 1000, rawStarted)
    );
    const startedAt = new Date(clampedStarted);
    const duration = Math.min(
      24 * 60 * 60,
      Math.max(1, Math.round((nowMs - startedAt.getTime()) / 1000))
    );
    const attempt = await this.database.transaction(async (client) => {
      const inserted = await client.query<AttemptRow>(
        `INSERT INTO attempts (
          user_id, chapter_id, mode, started_at, finished_at,
          score, correct_count, total, duration_seconds
        ) VALUES ($1,$2,$3,$4,now(),$5,$6,$7,$8)
        RETURNING *`,
        [
          userId,
          data.chapterId,
          data.mode,
          startedAt,
          Math.round((correct / Math.max(1, questions.length)) * 100),
          correct,
          questions.length,
          duration
        ]
      );
      const attemptId = inserted.rows[0].id;
      for (const question of questions) {
        const answer = data.answers[question.id] ?? null;
        const isCorrect =
          (question.type === "single" || question.type === "judge") &&
          question.answer === answer;
        await client.query(
          `INSERT INTO attempt_answers (
            attempt_id, question_id, answer, is_correct, misconception_id
          ) VALUES ($1,$2,$3::jsonb,$4,$5)`,
          [
            attemptId,
            question.id,
            JSON.stringify(answer),
            isCorrect,
            isCorrect ? null : question.misconception_ids[0] ?? null
          ]
        );
      }
      await client.query(
        `INSERT INTO daily_activity (user_id, date, count)
         VALUES ($1, current_date, 1)
         ON CONFLICT (user_id, date) DO UPDATE SET count = daily_activity.count + 1`,
        [userId]
      );
      return inserted.rows[0];
    });
    return this.result(userId, attempt.id);
  }

  async list(userId: string) {
    return this.database.query<AttemptRow>(
      `SELECT * FROM attempts WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 100`,
      [userId]
    );
  }

  async result(userId: string, attemptId: string) {
    assertUuid(attemptId, "INVALID_ATTEMPT_ID", "答题记录标识不正确。");
    const attempt = await this.getAttempt(userId, attemptId);
    // 未交卷的测验不泄露判分结果与答案解析
    if (attempt.mode === "exam" && attempt.duration_seconds === 0) {
      const pendingAnswers = await this.database.query(
        `SELECT aa.id, aa.attempt_id, aa.question_id, aa.answer, aa.time_spent, aa.created_at,
                q.stem, q.type, q.knowledge_points, q.scene_id
         FROM attempt_answers aa
         JOIN questions q ON q.id = aa.question_id
         WHERE aa.attempt_id = $1
         ORDER BY q.chapter_number, q.type, q.id`,
        [attemptId]
      );
      return { attempt, answers: pendingAnswers };
    }
    const answers = await this.database.query(
      `SELECT aa.*, q.stem, q.type, q.answer_text, q.explanation,
              q.knowledge_points, q.scene_id
       FROM attempt_answers aa
       JOIN questions q ON q.id = aa.question_id
       WHERE aa.attempt_id = $1
       ORDER BY q.chapter_number, q.type, q.id`,
      [attemptId]
    );
    return { attempt, answers };
  }

  private async getAttempt(userId: string, attemptId: string) {
    const attempt = await this.database.one<AttemptRow>(
      "SELECT * FROM attempts WHERE id = $1 AND user_id = $2",
      [attemptId, userId]
    );
    if (!attempt) {
      throw new ApiError("ATTEMPT_NOT_FOUND", "答题记录不存在。", 404);
    }
    return attempt;
  }

  private async getQuestion(questionId: string) {
    const question = await this.database.one<QuestionRow>(
      "SELECT * FROM questions WHERE id = $1 AND status = 'published'",
      [questionId]
    );
    if (!question) {
      throw new ApiError("QUESTION_NOT_FOUND", "题目不存在。", 404);
    }
    return question;
  }
}
