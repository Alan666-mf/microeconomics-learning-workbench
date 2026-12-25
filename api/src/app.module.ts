import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AnnouncementsModule } from "./announcements/announcements.module";
import { AiModule } from "./ai/ai.module";
import { AttemptsModule } from "./attempts/attempts.module";
import { AuthModule } from "./auth/auth.module";
import { ChartsModule } from "./charts/charts.module";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health/health.controller";
import { QuestionsModule } from "./questions/questions.module";
import { RedisModule } from "./redis/redis.module";
import { ReportsModule } from "./reports/reports.module";
import { StatusModule } from "./status/status.module";
import { UploadsModule } from "./uploads/uploads.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    DatabaseModule,
    RedisModule,
    AuthModule,
    UsersModule,
    QuestionsModule,
    AttemptsModule,
    ChartsModule,
    AiModule,
    UploadsModule,
    AnnouncementsModule,
    AdminModule,
    ReportsModule,
    StatusModule
  ],
  controllers: [HealthController]
})
export class AppModule {}
