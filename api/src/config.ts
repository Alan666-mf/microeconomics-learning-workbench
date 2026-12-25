import { resolve } from "node:path";

function booleanValue(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }
  return value === "1" || value.toLowerCase() === "true";
}

function numberValue(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = {
  port: numberValue(process.env.PORT, 3000),
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgresql://microecon:microecon@127.0.0.1:5432/microecon",
  redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  jwtSecret: process.env.JWT_SECRET ?? "development-only-jwt-secret",
  refreshSecret:
    process.env.REFRESH_SECRET ?? "development-only-refresh-secret",
  cookieSecure: booleanValue(process.env.COOKIE_SECURE, false),
  appOrigins: (process.env.APP_ORIGINS ?? "http://127.0.0.1:5173,http://127.0.0.1:4177")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  aiEnabled: booleanValue(process.env.AI_ENABLED, false),
  deepseekApiKey: process.env.DEEPSEEK_API_KEY ?? "",
  deepseekBaseUrl:
    process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
  deepseekModel: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  deepseekFiling: process.env.DEEPSEEK_FILING ?? "",
  aiDailyRequests: numberValue(process.env.AI_DAILY_REQUESTS, 30),
  aiDailyTokens: numberValue(process.env.AI_DAILY_TOKENS, 60000),
  aiGlobalDailyRequests: numberValue(process.env.AI_GLOBAL_DAILY_REQUESTS, 300),
  uploadDir: resolve(process.env.UPLOAD_DIR ?? "./data/uploads"),
  contentCatalogPath: resolve(
    process.env.CONTENT_CATALOG_PATH ??
      "./content/content-catalog.json"
  ),
  exerciseBookPath: resolve(
    process.env.EXERCISE_BOOK_PATH ??
      "./content/exercise-book.json"
  ),
  migrationsDir: resolve(process.env.MIGRATIONS_DIR ?? "./migrations"),
  allowBootstrapEndpoint: booleanValue(
    process.env.ALLOW_BOOTSTRAP_ENDPOINT,
    false
  )
} as const;

export function assertProductionConfig() {
  if (
    process.env.NODE_ENV === "production" &&
    config.jwtSecret === "development-only-jwt-secret"
  ) {
    throw new Error("JWT_SECRET must be set in production");
  }
  if (config.aiEnabled && !config.deepseekApiKey) {
    throw new Error("DEEPSEEK_API_KEY is required when AI_ENABLED is true");
  }
}
