import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards
} from "@nestjs/common";
import type { Request } from "express";
import { AdminGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { AdminService } from "./admin.service";

@UseGuards(AdminGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("overview")
  overview() {
    return this.admin.overview();
  }

  @Get("users")
  users(@Query() query: unknown) {
    return this.admin.users(query);
  }

  @Get("users/:userId")
  userDetail(@Param("userId") userId: string) {
    return this.admin.userDetail(userId);
  }

  @Patch("users/:userId")
  updateUser(
    @CurrentUser() current: AuthUser,
    @Param("userId") userId: string,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.updateUser(current.id, userId, body, request);
  }

  @Get("audit-logs")
  auditLogs(@Query() query: unknown) {
    return this.admin.auditLogs(query);
  }

  @Get("learning/summary")
  learningSummary() {
    return this.admin.learningSummary();
  }

  @Get("questions")
  questions(@Query() query: unknown) {
    return this.admin.questions(query);
  }

  @Get("questions/export")
  exportQuestions() {
    return this.admin.exportQuestions();
  }

  @Post("questions/import")
  importQuestions(
    @CurrentUser() current: AuthUser,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.importQuestions(current.id, body, request);
  }

  @Get("questions/:questionId")
  question(@Param("questionId") questionId: string) {
    return this.admin.questionOne(questionId);
  }

  @Put("questions/:questionId")
  upsertQuestion(
    @CurrentUser() current: AuthUser,
    @Param("questionId") questionId: string,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.upsertQuestion(current.id, questionId, body, request);
  }

  @Patch("questions/:questionId/status")
  updateQuestionStatus(
    @CurrentUser() current: AuthUser,
    @Param("questionId") questionId: string,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.updateQuestionStatus(
      current.id,
      questionId,
      body,
      request
    );
  }

  @Get("reports")
  reports() {
    return this.admin.reports();
  }

  @Patch("reports/:reportId")
  updateReport(
    @CurrentUser() current: AuthUser,
    @Param("reportId") reportId: string,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.updateReport(current.id, reportId, body, request);
  }

  @Get("announcements")
  announcements() {
    return this.admin.listAnnouncements();
  }

  @Post("announcements")
  createAnnouncement(
    @CurrentUser() current: AuthUser,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.createAnnouncement(current.id, body, request);
  }

  @Patch("announcements/:announcementId")
  updateAnnouncement(
    @CurrentUser() current: AuthUser,
    @Param("announcementId") announcementId: string,
    @Body() body: unknown,
    @Req() request: Request
  ) {
    return this.admin.updateAnnouncement(
      current.id,
      announcementId,
      body,
      request
    );
  }

  @Delete("announcements/:announcementId")
  removeAnnouncement(
    @CurrentUser() current: AuthUser,
    @Param("announcementId") announcementId: string,
    @Req() request: Request
  ) {
    return this.admin.removeAnnouncement(
      current.id,
      announcementId,
      request
    );
  }
}
