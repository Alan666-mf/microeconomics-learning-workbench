import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Put,
  Query,
  Req,
  Res,
  UseGuards
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { AuthGuard, clearAuthCookies } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { AuthService } from "../auth/auth.service";
import type { AuthUser } from "../auth/auth.types";
import { UsersService } from "./users.service";

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "请输入密码。").max(128)
});

@UseGuards(AuthGuard)
@Controller("me")
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.auth.getSessionUser(user.id);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.users.updateProfile(user.id, body);
  }

  @Get("activity")
  activity(
    @CurrentUser() user: AuthUser,
    @Query("days") days: string | undefined
  ) {
    const parsed = days === undefined ? 84 : Number(days);
    return this.users.activity(user.id, Number.isFinite(parsed) ? parsed : 84);
  }

  @Get("weak-points")
  weakPoints(@CurrentUser() user: AuthUser) {
    return this.users.weakPoints(user.id);
  }

  @Get("practice-summary")
  practiceSummary(@CurrentUser() user: AuthUser) {
    return this.users.practiceSummary(user.id);
  }

  @Get("mastery")
  mastery(@CurrentUser() user: AuthUser) {
    return this.users.listMastery(user.id);
  }

  @Put("mastery")
  updateMastery(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.users.updateMastery(user.id, body);
  }

  @Get("video-progress")
  videoProgress(@CurrentUser() user: AuthUser) {
    return this.users.listVideoProgress(user.id);
  }

  @Put("video-progress")
  updateVideoProgress(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown
  ) {
    return this.users.updateVideoProgress(user.id, body);
  }

  @Get("home")
  home(@CurrentUser() user: AuthUser) {
    return this.users.home(user.id);
  }

  @Get("export")
  export(@CurrentUser() user: AuthUser) {
    return this.auth.export(user.id);
  }

  @Delete()
  async deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const data = deleteAccountSchema.parse(body ?? {});
    await this.auth.deleteAccount(user, data.password, request);
    clearAuthCookies(response);
    return { ok: true };
  }
}
