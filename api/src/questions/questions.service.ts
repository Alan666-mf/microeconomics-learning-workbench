import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { ApiError } from "../common/errors";
import { DatabaseService } from "../database/database.service";

export const questionQuerySchema = z.object({
  chapter: z.string().optional(),
  type: z.string().optional(),
  scene: z.string().optional()
});

// 匿名可访问的题目接口只暴露题干、选项与关联元信息，不下发答案与解析
const publicQuestionColumns = `id, chapter_number, chapter_id, type, stem, options,
  knowledge_points, scene_id, scene_params, difficulty`;

@Injectable()
export class QuestionsService {
  constructor(private readonly database: DatabaseService) {}

  async list(input: z.infer<typeof questionQuerySchema>) {
    const values: unknown[] = [];
    const conditions = ["status = 'published'"];
    if (input.chapter) {
      values.push(input.chapter);
      conditions.push(`chapter_id = $${values.length}`);
    }
    if (input.type) {
      values.push(input.type);
      conditions.push(`type = $${values.length}`);
    }
    if (input.scene) {
      values.push(input.scene);
      conditions.push(`scene_id = $${values.length}`);
    }
    return this.database.query(
      `SELECT ${publicQuestionColumns} FROM questions
       WHERE ${conditions.join(" AND ")}
       ORDER BY chapter_number, type, id`,
      values
    );
  }

  async getSet(chapterId: string, kind: "practice" | "exam") {
    const set = await this.database.one<{
      id: string;
      chapter_id: string;
      kind: string;
      question_ids: string[];
    }>("SELECT * FROM question_sets WHERE chapter_id = $1 AND kind = $2", [
      chapterId,
      kind
    ]);
    if (!set) {
      throw new ApiError("QUESTION_SET_NOT_FOUND", "题库集合不存在。", 404);
    }
    const rows = await this.database.query(
      `SELECT ${publicQuestionColumns} FROM questions
       WHERE id = ANY($1::text[]) AND status = 'published'
       ORDER BY array_position($1::text[], id)`,
      [set.question_ids]
    );
    return { ...set, questions: rows };
  }

  async getOne(questionId: string) {
    const row = await this.database.one(
      `SELECT ${publicQuestionColumns} FROM questions
       WHERE id = $1 AND status = 'published'`,
      [questionId]
    );
    if (!row) {
      throw new ApiError("QUESTION_NOT_FOUND", "题目不存在。", 404);
    }
    return row;
  }
}
