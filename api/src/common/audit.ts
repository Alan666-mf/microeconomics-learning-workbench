import type { Request } from "express";
import { DatabaseService } from "../database/database.service";

export function clientIp(request: Request): string {
  // Rely on Express trust-proxy-aware request.ip so spoofed X-Forwarded-For headers
  // cannot bypass rate limits or forge audit log IPs.
  return request.ip || request.socket?.remoteAddress || "unknown";
}

export async function recordAudit(
  database: DatabaseService,
  input: {
    userId: string | null;
    action: string;
    request: Request;
    metadata?: Record<string, unknown>;
  }
) {
  await database.query(
    `INSERT INTO audit_log (user_id, action, ip, metadata)
     VALUES ($1,$2,$3,$4::jsonb)`,
    [
      input.userId,
      input.action,
      clientIp(input.request),
      JSON.stringify({
        userAgent: input.request.header("user-agent") ?? "",
        ...(input.metadata ?? {})
      })
    ]
  );
}
