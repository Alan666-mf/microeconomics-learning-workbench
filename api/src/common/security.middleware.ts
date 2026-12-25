import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config";

const mutatingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const requestIdRegex = /^[A-Za-z0-9._-]{1,64}$/;

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function requestContext(
  request: Request,
  response: Response,
  next: NextFunction
) {
  const incomingId = request.header("x-request-id") ?? "";
  const requestId = requestIdRegex.test(incomingId) ? incomingId : randomUUID();
  response.setHeader("x-request-id", requestId);

  if (!request.cookies?.mw_csrf) {
    const token = randomBytes(24).toString("base64url");
    response.cookie("mw_csrf", token, {
      httpOnly: false,
      secure: config.cookieSecure,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000
    });
    request.cookies = {
      ...(request.cookies ?? {}),
      mw_csrf: token
    };
  }

  if (
    mutatingMethods.has(request.method) &&
    request.path !== "/api/health" &&
    request.path !== "/healthz"
  ) {
    const cookieToken = request.cookies?.mw_csrf;
    const headerToken = request.header("x-csrf-token");
    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      !cookieToken ||
      !headerToken ||
      !tokensEqual(cookieToken, headerToken)
    ) {
      response.status(403).json({
        code: "CSRF_FAILED",
        message: "请求校验失败，请刷新页面后重试。",
        requestId
      });
      return;
    }

    const origin = request.header("origin");
    if (origin && !config.appOrigins.includes(origin)) {
      let parsedOrigin: URL | null = null;
      try {
        parsedOrigin = new URL(origin);
      } catch {
        parsedOrigin = null;
      }
      const originHostname = parsedOrigin?.hostname.toLowerCase() ?? "";
      const requestHostname = (request.hostname ?? "").toLowerCase();
      const expectedProto = config.cookieSecure ? "https:" : `${request.protocol}:`;
      const protocolMatches =
        parsedOrigin?.protocol === expectedProto ||
        (!config.cookieSecure &&
          (parsedOrigin?.protocol === "http:" ||
            parsedOrigin?.protocol === "https:"));
      if (
        !originHostname ||
        !requestHostname ||
        originHostname !== requestHostname ||
        !protocolMatches
      ) {
        response.status(403).json({
          code: "ORIGIN_REJECTED",
          message: "请求来源不受信任。",
          requestId
        });
        return;
      }
    }
  }

  next();
}
