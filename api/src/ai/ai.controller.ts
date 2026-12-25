import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UseGuards
} from "@nestjs/common";
import type { Response } from "express";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { ApiError } from "../common/errors";
import { AiService } from "./ai.service";

@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get("status")
  status() {
    return this.ai.status();
  }

  @UseGuards(AuthGuard)
  @Get("quota")
  quota(@CurrentUser() user: AuthUser) {
    return this.ai.quota(user.id);
  }

  @UseGuards(AuthGuard)
  @Get("conversations")
  conversations(@CurrentUser() user: AuthUser) {
    return this.ai.listConversations(user.id);
  }

  @UseGuards(AuthGuard)
  @Post("conversations")
  createConversation(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown
  ) {
    return this.ai.createConversation(user.id, body);
  }

  @UseGuards(AuthGuard)
  @Get("conversations/:conversationId")
  conversation(
    @CurrentUser() user: AuthUser,
    @Param("conversationId") conversationId: string
  ) {
    return this.ai.getConversation(user.id, conversationId);
  }

  @UseGuards(AuthGuard)
  @Delete("conversations/:conversationId")
  deleteConversation(
    @CurrentUser() user: AuthUser,
    @Param("conversationId") conversationId: string
  ) {
    return this.ai.deleteConversation(user.id, conversationId);
  }

  @UseGuards(AuthGuard)
  @Post("conversations/:conversationId/messages")
  async message(
    @CurrentUser() user: AuthUser,
    @Param("conversationId") conversationId: string,
    @Body() body: unknown,
    @Res() response: Response
  ) {
    // Validate auth/ownership/input/quota BEFORE committing HTTP 200 SSE headers
    const prepared = await this.ai.prepareStreamMessage(
      user.id,
      conversationId,
      body
    );

    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");
    response.flushHeaders();

    const abortController = new AbortController();
    response.on("close", () => {
      if (!response.writableEnded) {
        abortController.abort();
      }
    });
    const send = (event: string, data: unknown) => {
      if (response.destroyed || response.writableEnded) {
        return;
      }
      response.write(`event: ${event}\n`);
      response.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    try {
      await this.ai.executeStreamMessage(
        prepared,
        send,
        abortController.signal
      );
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "AI 服务暂时不可用，请稍后重试。";
      send("error", { message });
    } finally {
      if (!response.writableEnded) {
        response.end();
      }
    }
  }

  @UseGuards(AuthGuard)
  @Post("summaries/:kind")
  summary(
    @CurrentUser() user: AuthUser,
    @Param("kind") kind: "direction" | "weakness"
  ) {
    if (kind !== "direction" && kind !== "weakness") {
      throw new ApiError("INVALID_SUMMARY_KIND", "未知总结类型。", 400);
    }
    return this.ai.summarize(user.id, kind);
  }
}
