import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards
} from "@nestjs/common";
import type { Request, Response } from "express";
import { config } from "../config";
import { AuthGuard, clearAuthCookies } from "./auth.guard";
import { CurrentUser } from "./current-user.decorator";
import { AuthService } from "./auth.service";
import type { AuthUser } from "./auth.types";

function setSessionCookies(
  response: Response,
  accessToken: string,
  refreshToken: string
) {
  response.cookie("mw_at", accessToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 15 * 60 * 1000
  });
  response.cookie("mw_rt", refreshToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get("csrf")
  csrf(@Req() request: Request) {
    return { token: request.cookies?.mw_csrf ?? "" };
  }

  @Get("captcha")
  captcha() {
    return this.auth.createCaptcha();
  }

  @Get("session")
  async session(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const current = await this.auth.getSessionUserFromAccessToken(
      request.cookies?.mw_at
    );
    if (current) {
      return { user: current };
    }
    if (request.cookies?.mw_rt) {
      try {
        const refreshed = await this.auth.refresh(request.cookies.mw_rt);
        setSessionCookies(
          response,
          refreshed.accessToken,
          refreshed.refreshToken
        );
        return { user: refreshed.user };
      } catch {
        clearAuthCookies(response);
      }
    }
    return { user: null };
  }

  @Post("register")
  async register(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.auth.register(body, request);
    setSessionCookies(response, result.accessToken, result.refreshToken);
    return {
      user: result.user,
      recoveryCode: result.recoveryCode
    };
  }

  @Post("login")
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.auth.login(body, request);
    setSessionCookies(response, result.accessToken, result.refreshToken);
    return { user: result.user };
  }

  @Post("refresh")
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.auth.refresh(request.cookies?.mw_rt);
    setSessionCookies(response, result.accessToken, result.refreshToken);
    return { user: result.user };
  }

  @Post("logout")
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    await this.auth.logout(request.cookies?.mw_rt);
    clearAuthCookies(response);
    return { ok: true };
  }

  @Post("recover-password")
  async recoverPassword(@Body() body: unknown, @Req() request: Request) {
    return this.auth.recoverPassword(body, request);
  }

  @UseGuards(AuthGuard)
  @Post("change-password")
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    await this.auth.changePassword(user, body, request);
    clearAuthCookies(response);
    return { ok: true };
  }
}
