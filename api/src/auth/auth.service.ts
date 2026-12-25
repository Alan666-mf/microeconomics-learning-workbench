import { Injectable } from "@nestjs/common";
import {
  createHash,
  randomBytes
} from "node:crypto";
import { unlink } from "node:fs/promises";
import { hash as argonHash, verify as argonVerify, argon2id } from "argon2";
import { sign, verify as verifyJwt } from "jsonwebtoken";
import type { Request } from "express";
import { ZodError, z } from "zod";
import { config } from "../config";
import { clientIp, recordAudit } from "../common/audit";
import { ApiError } from "../common/errors";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";
import type { AuthUser, SessionUser } from "./auth.types";

const usernameSchema = z
  .string()
  .trim()
  .min(3, "用户名至少 3 个字符。")
  .max(24, "用户名最多 24 个字符。")
  .regex(
    /^[A-Za-z0-9_\u4e00-\u9fff]+$/,
    "用户名只能包含中文、字母、数字和下划线。"
  );
const passwordSchema = z
  .string()
  .min(10, "密码至少 10 个字符。")
  .max(128, "密码最多 128 个字符。");

export const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(24),
  className: z.string().trim().max(40).default(""),
  email: z.string().trim().email().optional().or(z.literal("")),
  ageConfirmed: z.literal(true),
  consentVersion: z.string().min(1),
  captchaToken: z.string().min(8),
  captchaAnswer: z.string().trim().min(1).max(12)
});

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128)
});

export const recoverySchema = z.object({
  username: z.string().trim().min(1).max(64),
  recoveryCode: z.string().trim().min(8).max(64),
  newPassword: passwordSchema
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema
});

const dummyPasswordHash =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$4p6x9Ag6J5TqY0yhn1YHCaJkYQoHqF8cW6Fq7xQ2F8s";

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  email: string | null;
  email_verified: boolean;
  role: "student" | "admin";
  status: "active" | "suspended" | "deleted";
  recovery_code_hash: string | null;
  updated_at: Date;
  display_name: string | null;
  class_name: string | null;
  preferences: SessionUser["preferences"] | null;
}

interface RefreshRow extends UserRow {
  token_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService
  ) {}

  async createCaptcha() {
    const left = Math.floor(2 + Math.random() * 9);
    const right = Math.floor(2 + Math.random() * 8);
    const answer = String(left + right);
    const token = randomBytes(18).toString("base64url");
    await this.redis.set(`captcha:${token}`, answer, 300);
    return {
      token,
      prompt: `${left} + ${right} = ?`
    };
  }

  async register(
    input: unknown,
    request: Request
  ): Promise<{
    user: SessionUser;
    accessToken: string;
    refreshToken: string;
    recoveryCode: string;
  }> {
    const data = registerSchema.parse(input);
    await this.enforceRateLimit(
      `register:${clientIp(request)}`,
      10,
      60 * 60
    );
    await this.verifyCaptcha(data.captchaToken, data.captchaAnswer);

    const existing = await this.database.one<{ id: string }>(
      "SELECT id FROM users WHERE lower(username) = lower($1)",
      [data.username]
    );
    if (existing) {
      throw new ApiError("USERNAME_TAKEN", "该用户名已被使用。", 409);
    }

    const passwordHash = await argonHash(data.password, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });
    const recoveryCode = this.generateRecoveryCode();
    const recoveryHash = await argonHash(recoveryCode, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });

    const user = await this.database.transaction(async (client) => {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (
          username, password_hash, email, recovery_code_hash,
          consent_version, consented_at
        ) VALUES ($1,$2,$3,$4,$5,now())
        RETURNING id`,
        [
          data.username,
          passwordHash,
          data.email || null,
          recoveryHash,
          data.consentVersion
        ]
      );
      const userId = inserted.rows[0].id;
      await client.query(
        `INSERT INTO profiles (user_id, display_name, class_name)
         VALUES ($1,$2,$3)`,
        [userId, data.displayName, data.className]
      );
      return userId;
    });

    await this.audit(user, "auth.register", request);
    const session = await this.createSession(user);
    return { ...session, recoveryCode };
  }

  async login(
    input: unknown,
    request: Request
  ): Promise<{
    user: SessionUser;
    accessToken: string;
    refreshToken: string;
  }> {
    const data = loginSchema.parse(input);
    const ip = clientIp(request);
    await this.enforceRateLimit(`login:${ip}:${data.username.toLowerCase()}`, 20, 15 * 60);
    const user = await this.findUserByUsername(data.username);
    const valid = await argonVerify(
      user?.password_hash ?? dummyPasswordHash,
      data.password
    ).catch(() => false);
    if (!user || !valid || user.status !== "active") {
      throw new ApiError(
        "INVALID_CREDENTIALS",
        "用户名或密码不正确。",
        401
      );
    }
    await this.audit(user.id, "auth.login", request);
    return this.createSession(user.id).then(async (session) => ({
      ...session,
      user: await this.getSessionUser(user.id)
    }));
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new ApiError("REFRESH_REQUIRED", "登录状态已失效。", 401);
    }
    const tokenHash = this.hashToken(refreshToken);
    const row = await this.database.one<RefreshRow>(
      `SELECT rt.id AS token_id, rt.expires_at, rt.revoked_at,
              u.*, p.display_name, p.class_name, p.preferences
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE rt.token_hash = $1`,
      [tokenHash]
    );
    if (
      !row ||
      row.revoked_at ||
      row.expires_at.getTime() <= Date.now() ||
      row.status !== "active"
    ) {
      throw new ApiError("REFRESH_INVALID", "登录状态已失效。", 401);
    }
    // Atomic single-use token rotation prevents concurrent refresh race conditions
    const revoked = await this.database.one<{ id: string }>(
      `UPDATE refresh_tokens
       SET revoked_at = now()
       WHERE id = $1 AND revoked_at IS NULL
       RETURNING id`,
      [row.token_id]
    );
    if (!revoked) {
      throw new ApiError("REFRESH_INVALID", "登录状态已失效。", 401);
    }
    const session = await this.createSession(row.id);
    return {
      ...session,
      user: await this.getSessionUser(row.id)
    };
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) {
      return;
    }
    await this.database.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [this.hashToken(refreshToken)]
    );
  }

  async getSessionUser(userId: string): Promise<SessionUser> {
    const row = await this.findUserById(userId);
    if (!row || row.status !== "active") {
      throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
    }
    return this.toSessionUser(row);
  }

  async getSessionUserFromAccessToken(token: string | undefined) {
    if (!token) {
      return null;
    }
    try {
      const payload = verifyAccessToken(token);
      const row = await this.findUserById(payload.sub);
      if (
        !row ||
        row.status !== "active" ||
        (payload.ver !== undefined && payload.ver !== row.updated_at.getTime())
      ) {
        return null;
      }
      return this.toSessionUser(row);
    } catch {
      return null;
    }
  }

  async changePassword(user: AuthUser, input: unknown, request: Request) {
    const data = changePasswordSchema.parse(input);
    const row = await this.findUserById(user.id);
    if (!row) {
      throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
    }
    const valid = await argonVerify(row.password_hash, data.currentPassword);
    if (!valid) {
      throw new ApiError("CURRENT_PASSWORD_INVALID", "当前密码不正确。", 400);
    }
    await this.setPassword(row.id, data.newPassword);
    await this.audit(row.id, "auth.password_changed", request);
  }

  async recoverPassword(input: unknown, request: Request) {
    const data = recoverySchema.parse(input);
    const ip = clientIp(request);
    await this.enforceRateLimit(`recover:${ip}`, 8, 60 * 60);
    await this.enforceRateLimit(
      `recover:${ip}:${data.username.toLowerCase()}`,
      5,
      60 * 60
    );
    const row = await this.findUserByUsername(data.username);
    // Equalize timing even when username does not exist or has no recovery code
    const valid = await argonVerify(
      row?.recovery_code_hash ?? dummyPasswordHash,
      data.recoveryCode
    ).catch(() => false);
    if (!row || !row.recovery_code_hash || row.status !== "active" || !valid) {
      throw new ApiError("RECOVERY_INVALID", "恢复码不正确。", 400);
    }
    const nextRecoveryCode = this.generateRecoveryCode();
    const nextRecoveryHash = await argonHash(nextRecoveryCode, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });
    await this.setPassword(row.id, data.newPassword, nextRecoveryHash);
    await this.audit(row.id, "auth.password_recovered", request);
    return { ok: true, recoveryCode: nextRecoveryCode };
  }

  async export(userId: string) {
    const user = await this.getSessionUser(userId);
    const [
      attempts,
      attemptAnswers,
      charts,
      conversations,
      messages,
      reports,
      mastery,
      videoProgress
    ] = await Promise.all([
      this.database.query(
        "SELECT * FROM attempts WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      ),
      this.database.query(
        `SELECT aa.*
         FROM attempt_answers aa
         JOIN attempts a ON a.id = aa.attempt_id
         WHERE a.user_id = $1
         ORDER BY aa.created_at DESC`,
        [userId]
      ),
      this.database.query(
        "SELECT * FROM chart_records WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      ),
      this.database.query(
        "SELECT * FROM conversations WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      ),
      this.database.query(
        `SELECT m.id, m.conversation_id, m.role, m.content, m.tokens, m.model, m.created_at
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         WHERE c.user_id = $1
         ORDER BY m.created_at ASC`,
        [userId]
      ),
      this.database.query(
        "SELECT * FROM content_reports WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      ),
      this.database.query(
        "SELECT * FROM mastery_records WHERE user_id = $1 ORDER BY mastered_at DESC",
        [userId]
      ),
      this.database.query(
        "SELECT * FROM video_progress WHERE user_id = $1 ORDER BY updated_at DESC",
        [userId]
      )
    ]);
    return {
      exportedAt: new Date().toISOString(),
      user,
      attempts,
      attemptAnswers,
      chartRecords: charts,
      conversations,
      messages,
      reports,
      mastery,
      videoProgress
    };
  }

  async deleteAccount(
    user: AuthUser,
    password: string,
    request: Request
  ) {
    const row = await this.findUserById(user.id);
    if (!row || !(await argonVerify(row.password_hash, password))) {
      throw new ApiError("PASSWORD_INVALID", "密码不正确。", 400);
    }
    const files = await this.database.query<{ storage_path: string }>(
      "SELECT storage_path FROM attachments WHERE user_id = $1",
      [user.id]
    );
    const passwordHash = await argonHash(randomBytes(32).toString("hex"));
    await this.database.transaction(async (client) => {
      await client.query("DELETE FROM attempts WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM chart_records WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM conversations WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM attachments WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM ai_summaries WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM usage_quota WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM daily_activity WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM mastery_records WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM video_progress WHERE user_id = $1", [user.id]);
      await client.query("DELETE FROM profiles WHERE user_id = $1", [user.id]);
      await client.query(
        "UPDATE content_reports SET user_id = NULL WHERE user_id = $1",
        [user.id]
      );
      await client.query(
        "UPDATE audit_log SET user_id = NULL WHERE user_id = $1",
        [user.id]
      );
      await client.query(
        "DELETE FROM refresh_tokens WHERE user_id = $1",
        [user.id]
      );
      await client.query(
        `UPDATE users
         SET status = 'deleted',
             username = concat('deleted_', id::text),
             email = NULL,
             password_hash = $2,
             recovery_code_hash = NULL,
             consent_version = NULL,
             consented_at = NULL,
             updated_at = now()
         WHERE id = $1`,
        [user.id, passwordHash]
      );
    });
    await Promise.all(
      files.map((file) => unlink(file.storage_path).catch(() => undefined))
    );
    await this.audit(null, "auth.account_deleted", request);
  }

  private async createSession(userId: string) {
    const row = await this.findUserById(userId);
    if (!row || row.status !== "active") {
      throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
    }
    const user = this.toSessionUser(row);
    const accessToken = sign(
      {
        sub: user.id,
        username: user.username,
        role: user.role,
        status: user.status,
        ver: row.updated_at.getTime()
      },
      config.jwtSecret,
      { expiresIn: "15m", issuer: "microeconomics-workbench", algorithm: "HS256" }
    );
    const refreshToken = randomBytes(40).toString("base64url");
    await this.database.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1,$2,now() + interval '30 days')`,
      [userId, this.hashToken(refreshToken)]
    );
    return { user, accessToken, refreshToken };
  }

  private async setPassword(
    userId: string,
    password: string,
    nextRecoveryHash?: string
  ) {
    const passwordHash = await argonHash(password, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });
    if (nextRecoveryHash) {
      await this.database.query(
        `UPDATE users
         SET password_hash = $2, recovery_code_hash = $3, updated_at = now()
         WHERE id = $1`,
        [userId, passwordHash, nextRecoveryHash]
      );
    } else {
      await this.database.query(
        "UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1",
        [userId, passwordHash]
      );
    }
    await this.database.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
      [userId]
    );
  }

  private async findUserByUsername(username: string) {
    return this.database.one<UserRow>(
      `SELECT u.*, p.display_name, p.class_name, p.preferences
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE lower(u.username) = lower($1)`,
      [username]
    );
  }

  private async findUserById(userId: string) {
    return this.database.one<UserRow>(
      `SELECT u.*, p.display_name, p.class_name, p.preferences
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
  }

  private toSessionUser(row: UserRow): SessionUser {
    return {
      id: row.id,
      username: row.username,
      role: row.role,
      status: row.status,
      email: row.email,
      displayName: row.display_name || row.username,
      className: row.class_name || "",
      preferences: row.preferences ?? {
        showChartLabels: true,
        practiceFeedback: "instant"
      }
    };
  }

  private hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  private generateRecoveryCode() {
    const raw = randomBytes(9).toString("base64url").toUpperCase();
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  }

  private async verifyCaptcha(token: string, answer: string) {
    const key = `captcha:${token}`;
    const expected = await this.redis.get(key);
    await this.redis.delete(key);
    if (!expected || expected !== answer.trim()) {
      throw new ApiError(
        "CAPTCHA_INVALID",
        "验证码不正确，请重新获取。",
        400
      );
    }
  }

  private async enforceRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ) {
    const count = await this.redis.increment(
      `rate:${key}`,
      windowSeconds
    );
    if (count > limit) {
      throw new ApiError(
        "RATE_LIMITED",
        "操作过于频繁，请稍后再试。",
        429
      );
    }
  }

  private async audit(
    userId: string | null,
    action: string,
    request: Request
  ) {
    await recordAudit(this.database, {
      userId,
      action,
      request
    });
  }
}

export function normalizeAuthError(error: unknown): never {
  if (error instanceof ZodError) {
    throw new ApiError("VALIDATION_ERROR", error.issues[0]?.message ?? "请求数据无效。");
  }
  throw error;
}

function verifyAccessToken(token: string) {
  return verifyJwt(token, config.jwtSecret, {
    issuer: "microeconomics-workbench",
    algorithms: ["HS256"]
  }) as {
    sub: string;
    username: string;
    role: "student" | "admin";
    status: "active" | "suspended" | "deleted";
    ver?: number;
  };
}
