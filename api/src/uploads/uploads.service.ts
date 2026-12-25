import { Injectable } from "@nestjs/common";
import { access, mkdir, unlink, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { config } from "../config";
import { ApiError, assertUuid } from "../common/errors";
import { DatabaseService } from "../database/database.service";

const acceptedExtensions = new Set([".txt", ".md", ".docx", ".pdf"]);

@Injectable()
export class UploadsService {
  constructor(private readonly database: DatabaseService) {}

  async upload(
    userId: string,
    file: Express.Multer.File | undefined,
    conversationId?: string
  ) {
    if (!file) {
      throw new ApiError("UPLOAD_REQUIRED", "请选择要上传的文件。");
    }
    const extension = extname(file.originalname).toLowerCase();
    if (!acceptedExtensions.has(extension)) {
      throw new ApiError(
        "UPLOAD_TYPE_UNSUPPORTED",
        "当前支持 TXT、Markdown、DOCX 和 PDF 文件。",
        415
      );
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError("UPLOAD_TOO_LARGE", "文件不能超过 5 MB。", 413);
    }
    if (conversationId) {
      assertUuid(conversationId, "INVALID_CONVERSATION_ID", "对话标识不正确。");
      const ownsConversation = await this.database.one<{ id: string }>(
        "SELECT id FROM conversations WHERE id = $1 AND user_id = $2",
        [conversationId, userId]
      );
      if (!ownsConversation) {
        throw new ApiError("CONVERSATION_NOT_FOUND", "对话不存在。", 404);
      }
    }
    this.validateHeader(extension, file.buffer);
    const rawExtracted = await this.extractText(extension, file.buffer);
    // PostgreSQL text columns reject NUL bytes (0x00)
    const extractedText = rawExtracted.replace(/\u0000/g, "").slice(0, 60_000);
    await mkdir(config.uploadDir, { recursive: true });
    const id = randomUUID();
    const storagePath = join(config.uploadDir, `${id}${extension}`);
    await writeFile(storagePath, file.buffer);
    try {
      const row = await this.database.one(
        `INSERT INTO attachments (
          id, user_id, conversation_id, filename, mime_type,
          size, storage_path, extracted_text
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        RETURNING id, filename, mime_type, size, created_at`,
        [
          id,
          userId,
          conversationId ?? null,
          file.originalname.replace(/\u0000/g, "").slice(0, 180),
          file.mimetype,
          file.size,
          storagePath,
          extractedText
        ]
      );
      return { ...row, extractedText };
    } catch (error) {
      await unlink(storagePath).catch(() => undefined);
      throw error;
    }
  }

  async get(userId: string, attachmentId: string) {
    assertUuid(attachmentId, "INVALID_UPLOAD_ID", "文件标识不正确。");
    const row = await this.database.one<{
      id: string;
      user_id: string;
      filename: string;
      mime_type: string;
      size: number;
      storage_path: string;
      extracted_text: string | null;
      created_at: Date;
    }>(
      "SELECT * FROM attachments WHERE id = $1 AND user_id = $2",
      [attachmentId, userId]
    );
    if (!row) {
      throw new ApiError("UPLOAD_NOT_FOUND", "文件不存在。", 404);
    }
    const available = await access(row.storage_path)
      .then(() => true)
      .catch(() => false);
    return {
      id: row.id,
      filename: row.filename,
      mimeType: row.mime_type,
      size: row.size,
      extractedText: row.extracted_text,
      available,
      createdAt: row.created_at
    };
  }

  private validateHeader(extension: string, buffer: Buffer) {
    if (extension === ".pdf" && buffer.subarray(0, 4).toString() !== "%PDF") {
      throw new ApiError("UPLOAD_INVALID_HEADER", "PDF 文件头不正确。", 415);
    }
    if (
      extension === ".docx" &&
      !(buffer[0] === 0x50 && buffer[1] === 0x4b)
    ) {
      throw new ApiError("UPLOAD_INVALID_HEADER", "DOCX 文件头不正确。", 415);
    }
  }

  private async extractText(extension: string, buffer: Buffer) {
    if (extension === ".txt" || extension === ".md") {
      return buffer.toString("utf8");
    }
    if (extension === ".docx") {
      const result = await mammoth.extractRawText({ buffer });
      return result.value.trim();
    }
    if (extension === ".pdf") {
      const parser = new PDFParse({ data: buffer });
      try {
        const result = await parser.getText();
        return result.text.trim();
      } finally {
        await parser.destroy();
      }
    }
    return "";
  }
}
