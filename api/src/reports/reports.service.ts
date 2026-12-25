import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { DatabaseService } from "../database/database.service";

export const reportSchema = z.object({
  sceneId: z.string().max(64).optional(),
  questionId: z.string().max(80).optional(),
  message: z.string().trim().min(5).max(1000)
});

@Injectable()
export class ReportsService {
  constructor(private readonly database: DatabaseService) {}

  async create(userId: string, input: unknown) {
    const data = reportSchema.parse(input);
    return this.database.one(
      `INSERT INTO content_reports (user_id, scene_id, question_id, message)
       VALUES ($1,$2,$3,$4)
       RETURNING id, status, created_at`,
      [userId, data.sceneId ?? null, data.questionId ?? null, data.message]
    );
  }
}
