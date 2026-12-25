import { Injectable } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { recordAudit } from "../common/audit";
import { ApiError, assertUuid } from "../common/errors";
import { DatabaseService } from "../database/database.service";

const announcementTitle = z.string().trim().min(2).max(120);
const announcementBody = z.string().trim().min(2).max(8000);
const publishedAt = z.string().datetime().optional();
const expiresAt = z.string().datetime().nullable().optional();

export const announcementCreateSchema = z.object({
  title: announcementTitle,
  body: announcementBody,
  pinned: z.boolean().default(false),
  publishedAt,
  expiresAt
});
export const announcementUpdateSchema = z
  .object({
    title: announcementTitle.optional(),
    body: announcementBody.optional(),
    pinned: z.boolean().optional(),
    publishedAt,
    expiresAt
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "至少需要修改一个字段。"
  });

@Injectable()
export class AnnouncementsService {
  constructor(private readonly database: DatabaseService) {}

  published() {
    return this.database.query(
      `SELECT id, title, body, pinned, published_at, expires_at,
              created_at, updated_at
       FROM announcements
       WHERE audience = 'all'
         AND published_at <= now()
         AND (expires_at IS NULL OR expires_at > now())
       ORDER BY pinned DESC, published_at DESC`
    );
  }

  adminList() {
    return this.database.query(
      `SELECT a.id, a.title, a.body, a.pinned, a.published_at,
              a.expires_at, a.created_at, a.updated_at,
              u.username AS created_by_username
       FROM announcements a
       LEFT JOIN users u ON u.id = a.created_by
       ORDER BY a.pinned DESC, a.published_at DESC`
    );
  }

  async create(adminId: string, input: unknown, request: Request) {
    const data = announcementCreateSchema.parse(input);
    const row = await this.database.one(
      `INSERT INTO announcements (
         title, body, pinned, audience, published_at, expires_at, created_by
       ) VALUES ($1,$2,$3,'all',COALESCE($4::timestamptz,now()),$5,$6)
       RETURNING *`,
      [
        data.title,
        data.body,
        data.pinned,
        data.publishedAt ?? null,
        data.expiresAt ?? null,
        adminId
      ]
    );
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.announcement_created",
      request,
      metadata: {
        announcementId: row?.id,
        title: data.title,
        pinned: data.pinned
      }
    });
    return row;
  }

  async update(
    adminId: string,
    announcementId: string,
    input: unknown,
    request: Request
  ) {
    assertUuid(announcementId, "INVALID_ANNOUNCEMENT_ID", "公告标识不正确。");
    const data = announcementUpdateSchema.parse(input);
    const current = await this.database.one<{
      id: string;
      title: string;
      body: string;
      pinned: boolean;
      published_at: Date;
      expires_at: Date | null;
    }>("SELECT * FROM announcements WHERE id = $1", [announcementId]);
    if (!current) {
      throw new ApiError("ANNOUNCEMENT_NOT_FOUND", "公告不存在。", 404);
    }
    const row = await this.database.one(
      `UPDATE announcements
       SET title = COALESCE($2, title),
           body = COALESCE($3, body),
           pinned = COALESCE($4, pinned),
           published_at = COALESCE($5::timestamptz, published_at),
           expires_at = CASE
             WHEN $6::boolean THEN $7::timestamptz
             ELSE expires_at
           END,
           updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        announcementId,
        data.title ?? null,
        data.body ?? null,
        data.pinned ?? null,
        data.publishedAt ?? null,
        data.expiresAt !== undefined,
        data.expiresAt ?? null
      ]
    );
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.announcement_updated",
      request,
      metadata: {
        announcementId,
        title: row?.title,
        changed: Object.keys(data)
      }
    });
    return row;
  }

  async remove(
    adminId: string,
    announcementId: string,
    request: Request
  ) {
    assertUuid(announcementId, "INVALID_ANNOUNCEMENT_ID", "公告标识不正确。");
    const row = await this.database.one<{ id: string; title: string }>(
      "DELETE FROM announcements WHERE id = $1 RETURNING id, title",
      [announcementId]
    );
    if (!row) {
      throw new ApiError("ANNOUNCEMENT_NOT_FOUND", "公告不存在。", 404);
    }
    await recordAudit(this.database, {
      userId: adminId,
      action: "admin.announcement_deleted",
      request,
      metadata: {
        announcementId,
        title: row.title
      }
    });
    return { ok: true };
  }
}
