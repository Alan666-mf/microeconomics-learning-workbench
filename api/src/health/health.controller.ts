import { Controller, Get } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";
import { config } from "../config";

@Controller()
export class HealthController {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService
  ) {}

  @Get("health")
  async health() {
    let database = "ok";
    let redis = "ok";
    try {
      await this.database.query("SELECT 1");
    } catch {
      database = "error";
    }
    const redisHealth = await this.redis.health();
    redis = redisHealth.online ? "ok" : "degraded";
    return {
      status: database === "ok" ? "ok" : "degraded",
      database,
      redis,
      aiEnabled: config.aiEnabled,
      model: config.deepseekModel,
      time: new Date().toISOString()
    };
  }
}
