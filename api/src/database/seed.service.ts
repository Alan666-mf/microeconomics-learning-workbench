import { Injectable, OnApplicationBootstrap } from "@nestjs/common";
import { readFile } from "node:fs/promises";
import { config } from "../config";
import { sceneIds } from "../common/scene-whitelist";
import { DatabaseService } from "./database.service";

interface SeedQuestion {
  id: string;
  chapter_number: number;
  type: string;
  stem: string;
  options: Array<{ key: string; text: string }>;
  answer: string | boolean | null;
  answer_text: string;
  explanation: string;
  knowledge_points?: string[];
  misconception_ids?: string[];
  scene_id?: string | null;
}

interface SeedChapter {
  id: string;
  number: number;
  title: string;
  pitfalls?: Array<{ id: string; text: string }>;
}

interface SeedCatalog {
  chapters?: SeedChapter[];
  questions: SeedQuestion[];
}

interface ExerciseBookQuestion {
  id: string;
  chapterId: string;
  number: number;
  type: "judge" | "calculation";
  stem: string;
  options: Array<{ key: string; text: string }>;
  answer: boolean | null;
  answerText: string;
  explanation: string;
  conceptTags?: string[];
  relatedSceneId?: string;
}

interface ExerciseBook {
  chapters: Array<{
    chapterId: string;
    number: number;
    title?: string;
    questions: ExerciseBookQuestion[];
  }>;
}

const defaultChapterScene: Record<number, string> = {
  1: "ppf",
  2: "market-equilibrium",
  3: "consumer-choice",
  4: "production-stages",
  5: "short-run-costs",
  6: "perfect-competition",
  7: "monopoly",
  8: "factor-market",
  9: "edgeworth-box",
  10: "payoff-matrix",
  11: "externality"
};

const sceneMatchers: Array<{ pattern: RegExp; sceneId: string; chapter?: number }> = [
  { pattern: /生产可能性|机会成本|PPF/i, sceneId: "ppf", chapter: 1 },
  { pattern: /蛛网/, sceneId: "cobweb", chapter: 2 },
  { pattern: /最高限价|最低限价|价格管制|支持价格|限制价格/, sceneId: "price-control", chapter: 2 },
  { pattern: /从量税|税收|归宿|税楔/, sceneId: "tax-incidence", chapter: 2 },
  { pattern: /弹性|总收益/, sceneId: "elasticity-revenue", chapter: 2 },
  { pattern: /吉芬/, sceneId: "giffen-good", chapter: 3 },
  { pattern: /替代效应|收入效应|希克斯|斯勒茨基/, sceneId: "income-substitution", chapter: 3 },
  { pattern: /价格消费曲线|PCC/, sceneId: "price-consumption-curve", chapter: 3 },
  { pattern: /消费者剩余/, sceneId: "consumer-surplus", chapter: 3 },
  { pattern: /边际效用|总效用/, sceneId: "marginal-utility", chapter: 3 },
  { pattern: /无差异曲线|预算线|消费者均衡|边际替代率/, sceneId: "consumer-choice", chapter: 3 },
  { pattern: /等产量|等成本|边际技术替代率/, sceneId: "isoquant", chapter: 4 },
  { pattern: /规模报酬/, sceneId: "returns-to-scale", chapter: 4 },
  { pattern: /长期平均成本|LAC|SAC|规模经济/, sceneId: "long-run-costs", chapter: 5 },
  { pattern: /进入|退出|长期均衡/, sceneId: "long-run-entry-exit", chapter: 6 },
  { pattern: /短期供给|停产点|停止营业/, sceneId: "short-run-supply", chapter: 6 },
  { pattern: /价格歧视/, sceneId: "price-discrimination", chapter: 7 },
  { pattern: /垄断竞争|多余生产能力/, sceneId: "monopolistic-competition", chapter: 7 },
  { pattern: /古诺|寡头|反应函数/, sceneId: "cournot", chapter: 7 },
  { pattern: /垄断|勒纳/, sceneId: "monopoly", chapter: 7 },
  { pattern: /洛伦兹|基尼/, sceneId: "lorenz-gini", chapter: 8 },
  { pattern: /埃奇沃思|帕累托|契约曲线/, sceneId: "edgeworth-box", chapter: 9 },
  { pattern: /混合策略/, sceneId: "mixed-strategy", chapter: 10 },
  { pattern: /公共物品|搭便车/, sceneId: "public-goods", chapter: 11 },
  { pattern: /正外部性|补贴/, sceneId: "positive-externality", chapter: 11 }
];

function inferSceneId(chapterNumber: number, text: string, explicit?: string): string | null {
  if (explicit && sceneIds.has(explicit)) {
    return explicit;
  }
  for (const matcher of sceneMatchers) {
    if (matcher.chapter && matcher.chapter !== chapterNumber) {
      continue;
    }
    if (matcher.pattern.test(text)) {
      return matcher.sceneId;
    }
  }
  return defaultChapterScene[chapterNumber] ?? null;
}

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  constructor(private readonly database: DatabaseService) {}

  async onApplicationBootstrap() {
    const catalog = JSON.parse(
      await readFile(config.contentCatalogPath, "utf8")
    ) as SeedCatalog;
    const exerciseBook = JSON.parse(
      await readFile(config.exerciseBookPath, "utf8")
    ) as ExerciseBook;
    const chapterTitles = new Map(
      (catalog.chapters ?? []).map((chapter) => [chapter.number, chapter.title])
    );
    const chapterPitfalls = new Map(
      (catalog.chapters ?? []).map((chapter) => [
        chapter.number,
        chapter.pitfalls?.[0]?.id ? [chapter.pitfalls[0].id] : []
      ])
    );
    const catalogQuestions: SeedQuestion[] = catalog.questions.map((question) => {
      const text = `${question.stem} ${question.explanation}`;
      const title = chapterTitles.get(question.chapter_number) ?? `第 ${question.chapter_number} 章`;
      return {
        ...question,
        knowledge_points:
          question.knowledge_points?.length
            ? question.knowledge_points
            : [title],
        misconception_ids:
          question.misconception_ids?.length
            ? question.misconception_ids
            : chapterPitfalls.get(question.chapter_number) ?? [],
        scene_id: inferSceneId(question.chapter_number, text, question.scene_id ?? undefined)
      };
    });
    const exerciseQuestions: SeedQuestion[] = exerciseBook.chapters.flatMap(
      (chapter) =>
        chapter.questions.map((question) => {
          const text = `${question.stem} ${question.explanation}`;
          const tags =
            question.conceptTags?.filter(Boolean) ??
            [chapter.title || chapterTitles.get(chapter.number) || `第 ${chapter.number} 章`];
          return {
            id: question.id,
            chapter_number: chapter.number,
            type: question.type,
            stem: question.stem,
            options: question.options,
            answer: question.answer,
            answer_text: question.answerText,
            explanation: question.explanation,
            knowledge_points: tags,
            misconception_ids: chapterPitfalls.get(chapter.number) ?? [],
            scene_id: inferSceneId(chapter.number, text, question.relatedSceneId)
          };
        })
    );
    await this.seedQuestions([...catalogQuestions, ...exerciseQuestions]);
  }

  private async seedQuestions(questions: SeedQuestion[]) {
    await this.database.transaction(async (client) => {
      for (const question of questions) {
        const chapterId = `ch${String(question.chapter_number).padStart(2, "0")}`;
        const knowledgePoints = question.knowledge_points ?? [];
        const misconceptionIds = question.misconception_ids ?? [];
        const sceneId = question.scene_id ?? null;
        await client.query(
          `INSERT INTO questions (
            id, chapter_number, chapter_id, type, stem, options, answer,
            answer_text, explanation, knowledge_points, misconception_ids,
            scene_id, difficulty, status
          ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10::text[],$11::text[],$12,$13,'published')
          ON CONFLICT (id) DO UPDATE SET
            knowledge_points = CASE
              WHEN cardinality(questions.knowledge_points) = 0
                THEN EXCLUDED.knowledge_points
              ELSE questions.knowledge_points
            END,
            misconception_ids = CASE
              WHEN cardinality(questions.misconception_ids) = 0
                THEN EXCLUDED.misconception_ids
              ELSE questions.misconception_ids
            END,
            scene_id = COALESCE(questions.scene_id, EXCLUDED.scene_id)`,
          [
            question.id,
            question.chapter_number,
            chapterId,
            question.type,
            question.stem,
            JSON.stringify(question.options),
            JSON.stringify(question.answer),
            question.answer_text,
            question.explanation,
            knowledgePoints,
            misconceptionIds,
            sceneId,
            question.type === "calculation" ? "提高" : "基础"
          ]
        );
      }

      for (let chapter = 1; chapter <= 11; chapter += 1) {
        const chapterId = `ch${String(chapter).padStart(2, "0")}`;
        const objective = await client.query<{ id: string }>(
          `SELECT id FROM questions
           WHERE chapter_id = $1
             AND type IN ('single', 'judge')
             AND status = 'published'
           ORDER BY type, id`,
          [chapterId]
        );
        const questionIds = objective.rows.map((row) => row.id);
        await client.query(
          `INSERT INTO question_sets (id, chapter_id, kind, question_ids)
           VALUES ($1,$2,'practice',$3)
           ON CONFLICT (id) DO UPDATE SET
             question_ids = EXCLUDED.question_ids,
             updated_at = now()`,
          [`${chapterId}-practice`, chapterId, questionIds]
        );
        await client.query(
          `INSERT INTO question_sets (id, chapter_id, kind, question_ids)
           VALUES ($1,$2,'exam',$3)
           ON CONFLICT (id) DO UPDATE SET
             question_ids = EXCLUDED.question_ids,
             updated_at = now()`,
          [`${chapterId}-exam`, chapterId, questionIds]
        );
      }
    });
  }
}
