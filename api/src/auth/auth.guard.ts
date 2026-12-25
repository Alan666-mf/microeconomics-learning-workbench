import {
  CanActivate,
  ExecutionContext,
  Injectable
} from "@nestjs/common";
import { verify } from "jsonwebtoken";
import type { Response } from "express";
import { config } from "../config";
import { ApiError } from "../common/errors";
import { DatabaseService } from "../database/database.service";
import type { AuthUser, RequestWithUser } from "./auth.types";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = request.cookies?.mw_at;
    if (!token) {
      throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
    }

    let payload: {
      sub: string;
      username: string;
      role: "student" | "admin";
      status: "active" | "suspended" | "deleted";
      ver?: number;
    };
    try {
      payload = verify(token, config.jwtSecret, {
        issuer: "microeconomics-workbench",
        algorithms: ["HS256"]
      }) as typeof payload;
      if (payload.status !== "active") {
        throw new Error("inactive");
      }
    } catch {
      throw new ApiError("AUTH_EXPIRED", "登录状态已过期。", 401);
    }

    const row = await this.database.one<{
      id: string;
      username: string;
      role: "student" | "admin";
      status: "active" | "suspended" | "deleted";
      updated_at: Date;
    }>(
      "SELECT id, username, role, status, updated_at FROM users WHERE id = $1",
      [payload.sub]
    );
    if (
      !row ||
      row.status !== "active" ||
      (payload.ver !== undefined && payload.ver !== row.updated_at.getTime())
    ) {
      throw new ApiError("AUTH_EXPIRED", "登录状态已过期。", 401);
    }

    request.user = {
      id: row.id,
      username: row.username,
      role: row.role,
      status: row.status
    };
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authGuard: AuthGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await this.authGuard.canActivate(context))) {
      return false;
    }
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (request.user?.role !== "admin") {
      throw new ApiError("ADMIN_REQUIRED", "需要管理员权限。", 403);
    }
    return true;
  }
}

export function clearAuthCookies(response: Response) {
  response.clearCookie("mw_at", { path: "/" });
  response.clearCookie("mw_rt", { path: "/api/auth" });
}

export function getAuthUser(request: RequestWithUser): AuthUser {
  if (!request.user) {
    throw new ApiError("AUTH_REQUIRED", "请先登录。", 401);
  }
  return request.user;
}
