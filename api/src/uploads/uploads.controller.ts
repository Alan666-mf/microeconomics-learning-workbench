import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { UploadsService } from "./uploads.service";

@UseGuards(AuthGuard)
@Controller("uploads")
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 }
    })
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query("conversationId") conversationId?: string
  ) {
    return this.uploads.upload(user.id, file, conversationId);
  }

  @Get(":attachmentId")
  get(
    @CurrentUser() user: AuthUser,
    @Param("attachmentId") attachmentId: string
  ) {
    return this.uploads.get(user.id, attachmentId);
  }
}
