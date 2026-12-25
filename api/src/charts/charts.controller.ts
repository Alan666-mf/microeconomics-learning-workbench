import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards
} from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { ChartsService } from "./charts.service";

@UseGuards(AuthGuard)
@Controller("chart-records")
export class ChartsController {
  constructor(private readonly charts: ChartsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query("savedOnly") savedOnly: string | undefined
  ) {
    return this.charts.list(user.id, savedOnly === "true");
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.charts.create(user.id, body);
  }

  @Delete(":recordId")
  delete(
    @CurrentUser() user: AuthUser,
    @Param("recordId") recordId: string
  ) {
    return this.charts.delete(user.id, recordId);
  }
}
