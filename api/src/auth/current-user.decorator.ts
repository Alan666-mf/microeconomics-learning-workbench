import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AuthUser, RequestWithUser } from "./auth.types";

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<RequestWithUser>().user
);
