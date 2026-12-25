import {
  bankChapters,
  bankQuestions,
  isAutomaticallyGraded,
  type BankQuestion
} from "@/data/questions";

export type CustomPracticeOrder = "shuffle" | "ordered";
export type CustomPracticeScope = "all" | "unanswered" | "mistakes" | "starred";
export type CustomPracticeType = "all" | "single" | "judge";
export type CustomPracticeLimit = "10" | "20" | "30" | "all";

export interface CustomPracticeConfig {
  chapters: string[];
  order: CustomPracticeOrder;
  scope: CustomPracticeScope;
  type: CustomPracticeType;
  limit: CustomPracticeLimit;
}

export interface CustomPracticeContext {
  answeredIds?: ReadonlySet<string>;
  wrongIds?: ReadonlySet<string>;
  starredIds?: ReadonlySet<string>;
  rng?: () => number;
}

const VALID_CHAPTER_IDS = new Set(bankChapters.map((chapter) => chapter.id));
const VALID_ORDERS = new Set<CustomPracticeOrder>(["shuffle", "ordered"]);
const VALID_SCOPES = new Set<CustomPracticeScope>([
  "all",
  "unanswered",
  "mistakes",
  "starred"
]);
const VALID_TYPES = new Set<CustomPracticeType>(["all", "single", "judge"]);
const VALID_LIMITS = new Set<CustomPracticeLimit>(["10", "20", "30", "all"]);

export function defaultCustomPracticeConfig(): CustomPracticeConfig {
  return {
    chapters: bankChapters.map((chapter) => chapter.id),
    order: "shuffle",
    scope: "all",
    type: "all",
    limit: "20"
  };
}

export function parseCustomPracticeQuery(
  query: Record<string, unknown>
): CustomPracticeConfig {
  const defaults = defaultCustomPracticeConfig();
  const rawChapters = typeof query.chapters === "string" ? query.chapters : "";
  const parsedChapters = rawChapters
    .split(",")
    .map((item) => item.trim())
    .filter((id) => VALID_CHAPTER_IDS.has(id));
  const chapters = parsedChapters.length ? parsedChapters : defaults.chapters;

  const order = VALID_ORDERS.has(query.order as CustomPracticeOrder)
    ? (query.order as CustomPracticeOrder)
    : defaults.order;
  const scope = VALID_SCOPES.has(query.scope as CustomPracticeScope)
    ? (query.scope as CustomPracticeScope)
    : defaults.scope;
  const type = VALID_TYPES.has(query.type as CustomPracticeType)
    ? (query.type as CustomPracticeType)
    : defaults.type;
  const limit = VALID_LIMITS.has(query.limit as CustomPracticeLimit)
    ? (query.limit as CustomPracticeLimit)
    : defaults.limit;

  return { chapters, order, scope, type, limit };
}

export function serializeCustomPracticeQuery(
  config: CustomPracticeConfig
): Record<string, string> {
  return {
    chapters: config.chapters.join(","),
    order: config.order,
    scope: config.scope,
    type: config.type,
    limit: config.limit
  };
}

export function filterCustomPracticePool(
  config: CustomPracticeConfig,
  context: CustomPracticeContext = {}
): BankQuestion[] {
  const chapterSet = new Set(config.chapters);
  if (chapterSet.size === 0) {
    return [];
  }

  return bankQuestions.filter((question) => {
    if (!isAutomaticallyGraded(question)) {
      return false;
    }
    if (!chapterSet.has(question.chapterId)) {
      return false;
    }
    if (config.type !== "all" && question.type !== config.type) {
      return false;
    }
    if (config.scope === "unanswered") {
      return !context.answeredIds?.has(question.id);
    }
    if (config.scope === "mistakes") {
      return Boolean(context.wrongIds?.has(question.id));
    }
    if (config.scope === "starred") {
      return Boolean(context.starredIds?.has(question.id));
    }
    return true;
  });
}

export function buildCustomPracticeQueue(
  config: CustomPracticeConfig,
  context: CustomPracticeContext = {}
): BankQuestion[] {
  const pool = [...filterCustomPracticePool(config, context)];
  if (config.order === "shuffle") {
    const rng = context.rng ?? Math.random;
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(rng() * (index + 1));
      [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
    }
  }
  if (config.limit === "all") {
    return pool;
  }
  const maxCount = Math.max(1, Number.parseInt(config.limit, 10) || 20);
  return pool.slice(0, maxCount);
}
