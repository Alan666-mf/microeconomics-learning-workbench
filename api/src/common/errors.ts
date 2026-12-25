import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus
} from "@nestjs/common";
import type { Response } from "express";
import { ZodError } from "zod";

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ApiError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status = HttpStatus.BAD_REQUEST
  ) {
    super({ code, message }, status);
  }
}

export function assertUuid(
  value: string,
  code = "INVALID_ID",
  message = "请求标识格式不正确。"
) {
  if (!uuidRegex.test(value)) {
    throw new ApiError(code, message, HttpStatus.BAD_REQUEST);
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = response.getHeader("x-request-id")?.toString() ?? "";

    if (exception instanceof ApiError) {
      response.status(exception.getStatus()).json({
        code: exception.code,
        message: exception.message,
        requestId
      });
      return;
    }

    if (exception instanceof ZodError) {
      response.status(HttpStatus.BAD_REQUEST).json({
        code: "VALIDATION_ERROR",
        message: "请求数据不符合要求。",
        details: exception.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        })),
        requestId
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      response.status(status).json(
        typeof payload === "string"
          ? { code: "HTTP_ERROR", message: payload, requestId }
          : { ...(payload as object), requestId }
      );
      return;
    }

    console.error(exception);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: "INTERNAL_ERROR",
      message: "服务器暂时无法处理该请求。",
      requestId
    });
  }
}
