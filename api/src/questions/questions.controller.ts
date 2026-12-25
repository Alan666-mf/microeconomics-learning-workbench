import {
  Controller,
  Get,
  Param,
  Query
} from "@nestjs/common";
import {
  questionQuerySchema,
  QuestionsService
} from "./questions.service";

@Controller("questions")
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.questions.list(questionQuerySchema.parse(query));
  }

  @Get("sets/:chapterId/:kind")
  set(
    @Param("chapterId") chapterId: string,
    @Param("kind") kind: "practice" | "exam"
  ) {
    return this.questions.getSet(chapterId, kind);
  }

  @Get(":questionId")
  one(@Param("questionId") questionId: string) {
    return this.questions.getOne(questionId);
  }
}
