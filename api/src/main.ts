import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { json, urlencoded } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/errors";
import { requestContext } from "./common/security.middleware";
import { assertProductionConfig, config } from "./config";

async function bootstrap() {
  assertProductionConfig();
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true
  });
  app.setGlobalPrefix("api");
  app.use(cookieParser());
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "same-site" }
    })
  );
  app.use(json({ limit: "2mb" }));
  app.use(urlencoded({ extended: false, limit: "256kb" }));
  app.use(requestContext);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  const express = app.getHttpAdapter().getInstance();
  express.set("trust proxy", 1);
  await app.listen(config.port, "0.0.0.0");
  console.log(`API listening on ${config.port}`);
}

void bootstrap();
