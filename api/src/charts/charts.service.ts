import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { ApiError, assertUuid } from "../common/errors";
import { sceneIds } from "../common/scene-whitelist";
import { DatabaseService } from "../database/database.service";

export const chartRecordSchema = z.object({
  sceneId: z.string().refine((value) => sceneIds.has(value), "未知图表场景。"),
  title: z.string().trim().max(80).default(""),
  params: z.record(z.string(), z.number().finite()),
  saved: z.boolean().default(false)
});

@Injectable()
export class ChartsService {
  constructor(private readonly database: DatabaseService) {}

  async create(userId: string, input: unknown) {
    const data = chartRecordSchema.parse(input);
    const row = await this.database.one(
      `INSERT INTO chart_records (user_id, scene_id, params, title, saved)
       VALUES ($1,$2,$3::jsonb,$4,$5)
       RETURNING *`,
      [userId, data.sceneId, JSON.stringify(data.params), data.title, data.saved]
    );
    return row;
  }

  async list(userId: string, savedOnly: boolean) {
    return this.database.query(
      `SELECT * FROM chart_records
       WHERE user_id = $1 AND ($2::boolean = false OR saved = true)
       ORDER BY created_at DESC LIMIT 100`,
      [userId, savedOnly]
    );
  }

  async delete(userId: string, recordId: string) {
    assertUuid(recordId, "INVALID_CHART_RECORD_ID", "图表记录标识不正确。");
    const row = await this.database.one<{ id: string }>(
      "DELETE FROM chart_records WHERE id = $1 AND user_id = $2 RETURNING id",
      [recordId, userId]
    );
    if (!row) {
      throw new ApiError("CHART_RECORD_NOT_FOUND", "图表记录不存在。", 404);
    }
    return { ok: true };
  }
}
