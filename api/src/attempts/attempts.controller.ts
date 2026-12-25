import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards
} from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { AttemptsService } from "./attempts.service";

@UseGuards(AuthGuard)
@Controller("attempts")
export class AttemptsController {
  constructor(private readonly attempts: AttemptsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.attempts.list(user.id);
  }

  @Post()
  complete(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.attempts.complete(user.id, body);
  }

  @Post("start")
  start(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.attempts.start(user.id, body);
  }

  @Post(":attemptId/answers")
  answer(
    @CurrentUser() user: AuthUser,
    @Param("attemptId") attemptId: string,
    @Body() body: unknown
  ) {
    return this.attempts.answer(user.id, attemptId, body);
  }

  @Post(":attemptId/submit")
  submit(
    @CurrentUser() user: AuthUser,
    @Param("attemptId") attemptId: string
  ) {
    return this.attempts.submit(user.id, attemptId);
  }

  @Get(":attemptId")
  result(
    @CurrentUser() user: AuthUser,
    @Param("attemptId") attemptId: string
  ) {
    return this.attempts.result(user.id, attemptId);
  }
}
