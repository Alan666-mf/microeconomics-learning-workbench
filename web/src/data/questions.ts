import {
  catalogChapters,
  catalogQuestions,
  getCatalogChapter,
  type CatalogQuestion,
  type CatalogQuestionOption,
  type CatalogQuestionType
} from "./contentCatalog";
import exerciseBook from "./generated/exercise-book.json";
import { getScene, scenes, scenesByChapter } from "./scenes";

export type QuestionType = CatalogQuestionType;
export type QuestionDifficulty = "基础" | "提高";
export type QuestionAnswer = string | boolean | null;

export interface BankQuestion {
  id: string;
  chapterId: string;
  type: QuestionType;
  stem: string;
  options: CatalogQuestionOption[];
  answer: QuestionAnswer;
  answerText: string;
  explanation: string;
  topics: string[];
  difficulty: QuestionDifficulty;
  sceneId?: string;
  misconceptionId?: string;
  solutionSteps?: ExerciseSolutionStep[];
  visualKind?: ExerciseVisualKind;
}

export interface ExerciseSolutionStep {
  label: string;
  text: string;
  formulaTex: string;
  resultText: string;
}

export type ExerciseVisualKind =
  | "ppf"
  | "comparative-advantage"
  | "market-equilibrium"
  | "elasticity-revenue"
  | "tax-incidence"
  | "surplus"
  | "consumer-choice"
  | "production"
  | "isoquant-cost"
  | "cost-curves"
  | "perfect-competition"
  | "monopoly"
  | "price-discrimination"
  | "cournot"
  | "factor-market"
  | "lorenz"
  | "edgeworth"
  | "general-equilibrium"
  | "payoff-matrix"
  | "mixed-strategy"
  | "externality"
  | "public-goods"
  | "positive-externality"
  | "adverse-selection";

interface ExerciseBookQuestion {
  id: string;
  chapterId: string;
  number: number;
  type: "judge" | "calculation";
  stem: string;
  options: CatalogQuestionOption[];
  answer: boolean | null;
  answerText: string;
  explanation: string;
  solutionSteps: ExerciseSolutionStep[];
  conceptTags: string[];
  visualKind: ExerciseVisualKind;
  relatedSceneId: string;
  difficulty: QuestionDifficulty;
}

interface ExerciseBookChapter {
  chapterId: string;
  number: number;
  title: string;
  questions: ExerciseBookQuestion[];
}

interface ExerciseBook {
  source: string;
  chapters: ExerciseBookChapter[];
}

export interface BankChapter {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  summary: string;
  description: string;
  accent: string;
  accentSoft: string;
  sceneIds: string[];
  questionIds: string[];
  available: boolean;
}

function questionSceneId(question: CatalogQuestion): string | undefined {
  const text = `${question.stem} ${question.explanation}`;
  const chapterScenes = scenesByChapter[question.chapter_number] ?? [];

  const keywordGroups: Array<[RegExp, string]> = [
    [/税收|税负|征税|从量税/, "tax-incidence"],
    [/限价|最高限价|最低限价|价格管制|短缺|过剩/, "price-control"],
    [/弹性|总收益|销售收入/, "elasticity-revenue"],
    [/蛛网|跨期/, "cobweb"],
    [/消费者剩余/, "consumer-surplus"],
    [/吉芬/, "giffen-good"],
    [/替代效应|收入效应/, "income-substitution"],
    [/价格消费曲线/, "price-consumption-curve"],
    [/边际效用|总效用/, "marginal-utility"],
    [/生产三阶段|平均产量|边际产量/, "production-stages"],
    [/等产量|等成本|要素最优组合/, "isoquant"],
    [/规模报酬/, "returns-to-scale"],
    [/长期平均成本|包络线/, "long-run-costs"],
    [/完全竞争|停业点|收支相抵/, "perfect-competition"],
    [/价格歧视/, "price-discrimination"],
    [/垄断竞争/, "monopolistic-competition"],
    [/古诺|反应函数/, "cournot"],
    [/洛伦兹|基尼/, "lorenz-gini"],
    [/埃奇沃思|契约曲线/, "edgeworth-box"],
    [/混合策略|随机化/, "mixed-strategy"],
    [/支付矩阵|纳什均衡|占优策略/, "payoff-matrix"],
    [/公共物品|搭便车/, "public-goods"],
    [/正外部性|补贴/, "positive-externality"],
    [/外部性|庇古税/, "externality"]
  ];

  for (const [pattern, sceneId] of keywordGroups) {
    if (pattern.test(text) && chapterScenes.some((scene) => scene.id === sceneId)) {
      return sceneId;
    }
  }

  return chapterScenes[0]?.id;
}

const catalogBankQuestions: BankQuestion[] = catalogQuestions.map((question) => {
  const sceneId = questionSceneId(question);
  const scene = sceneId ? getScene(sceneId) : undefined;
  return {
    id: question.id,
    chapterId: question.chapterId,
    type: question.type,
    stem: question.stem,
    options:
      question.type === "judge"
        ? [
            { key: "true", text: "正确" },
            { key: "false", text: "错误" }
          ]
        : question.options,
    answer: question.answer,
    answerText: question.answer_text,
    explanation: question.explanation,
    topics: scene?.concepts.slice(0, 3) ?? [],
    difficulty: question.type === "calculation" ? "提高" : "基础",
    sceneId,
    misconceptionId: scene
      ? `m-${String(question.chapter_number).padStart(2, "0")}-01`
      : undefined
  };
});

const exerciseBank = exerciseBook as ExerciseBook;

const extendedBankQuestions: BankQuestion[] = exerciseBank.chapters.flatMap(
  (chapter) =>
    chapter.questions.map((question) => ({
      id: question.id,
      chapterId: question.chapterId,
      type: question.type,
      stem: question.stem,
      options:
        question.type === "judge"
          ? [
              { key: "true", text: "正确" },
              { key: "false", text: "错误" }
            ]
          : [],
      answer: question.type === "judge" ? question.answer : null,
      answerText: question.answerText,
      explanation: question.explanation,
      topics: question.conceptTags,
      difficulty: question.difficulty,
      sceneId: question.relatedSceneId || undefined,
      solutionSteps:
        question.type === "calculation" ? question.solutionSteps : undefined,
      visualKind:
        question.type === "calculation" ? question.visualKind : undefined
    }))
);

export const bankQuestions: BankQuestion[] = [
  ...catalogBankQuestions,
  ...extendedBankQuestions
];
export const exerciseQuestionSource = exerciseBank.source;

export const bankChapters: BankChapter[] = catalogChapters.map((chapter) => {
  const chapterScenes = scenesByChapter[chapter.number] ?? [];
  const questions = bankQuestions.filter(
    (question) => question.chapterId === chapter.id
  );
  return {
    id: chapter.id,
    number: `第 ${chapter.number} 章`,
    title: chapter.title,
    shortTitle: chapter.short_title,
    summary: chapter.exam_hint,
    description: chapter.mainline,
    accent: chapter.accent,
    accentSoft: chapter.accent_soft,
    sceneIds: chapterScenes.map((scene) => scene.id),
    questionIds: questions.map((question) => question.id),
    available: true
  };
});

export const allScenes = scenes;

const chapterAliases: Record<string, string> = {
  "demand-supply": "ch02",
  "consumer-choice": "ch03",
  "market-structure": "ch07"
};

export function findBankChapter(
  chapterId: string | undefined
): BankChapter | null {
  if (!chapterId) {
    return null;
  }
  const resolved = chapterAliases[chapterId] ?? chapterId;
  return (
    bankChapters.find((candidate) => candidate.id === resolved) ??
    bankChapters.find((candidate) => candidate.number === resolved) ??
    null
  );
}

export function getBankChapter(chapterId: string): BankChapter {
  const chapter = findBankChapter(chapterId);

  if (!chapter) {
    throw new Error(`Unknown chapter: ${chapterId}`);
  }

  return chapter;
}

export function getChapterQuestions(chapterId: string): BankQuestion[] {
  const chapter = getBankChapter(chapterId);
  const byId = new Map(bankQuestions.map((question) => [question.id, question]));

  return chapter.questionIds.map((questionId) => {
    const question = byId.get(questionId);

    if (!question) {
      throw new Error(`Unknown question: ${questionId}`);
    }

    return question;
  });
}

export function getQuestion(questionId: string): BankQuestion {
  const question = bankQuestions.find((candidate) => candidate.id === questionId);

  if (!question) {
    throw new Error(`Unknown question: ${questionId}`);
  }

  return question;
}

export function getChapterContent(chapterId: string) {
  return getCatalogChapter(chapterId);
}

export function getSceneQuestions(sceneId: string): BankQuestion[] {
  return bankQuestions.filter((question) => question.sceneId === sceneId);
}

export function isAutomaticallyGraded(question: BankQuestion): boolean {
  return question.type === "single" || question.type === "judge";
}

export function isAnswerCorrect(
  question: BankQuestion,
  answer: string | boolean | undefined | null
): boolean {
  if (answer === undefined || answer === null) {
    return false;
  }
  return question.answer === answer;
}
