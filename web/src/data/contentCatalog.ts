import rawCatalog from "./generated/content-catalog.json";

export type CatalogQuestionType =
  | "term"
  | "single"
  | "judge"
  | "short"
  | "calculation";

export interface CatalogConcept {
  term: string;
  definition: string;
  hint: string;
}

export interface CatalogFormula {
  id: string;
  chapter: string;
  expression: string;
  note: string;
}

export interface CatalogFigure {
  title: string;
}

export interface CatalogPitfall {
  id: string;
  text: string;
}

export interface CatalogChapter {
  id: string;
  number: number;
  title: string;
  short_title: string;
  mainline: string;
  accent: string;
  accent_soft: string;
  concepts: CatalogConcept[];
  formulas: CatalogFormula[];
  figures: CatalogFigure[];
  pitfalls: CatalogPitfall[];
  exam_hint: string;
}

export interface CatalogQuestionOption {
  key: string;
  text: string;
}

export interface RawCatalogQuestion {
  id: string;
  chapter_number: number;
  type: CatalogQuestionType;
  number: number;
  stem: string;
  options: CatalogQuestionOption[];
  answer: string | boolean | null;
  answer_text: string;
  explanation: string;
}

export interface CatalogQuestion extends RawCatalogQuestion {
  chapterId: string;
  sceneId?: string;
}

interface RawContentCatalog {
  source: string;
  chapterCount: number;
  formulaCount: number;
  questionCount: number;
  questionTypeCounts: Partial<Record<CatalogQuestionType, number>>;
  chapters: CatalogChapter[];
  questions: RawCatalogQuestion[];
}

const catalog = rawCatalog as RawContentCatalog;

export const contentSourceName = catalog.source;
export const contentChapterCount = catalog.chapterCount;
export const contentFormulaCount = catalog.formulaCount;
export const contentQuestionCount = catalog.questionCount;
export const contentQuestionTypeCounts = catalog.questionTypeCounts;

export const catalogChapters = catalog.chapters;
export const catalogQuestions: CatalogQuestion[] = catalog.questions.map(
  (question) => ({
    ...question,
    chapterId: `ch${String(question.chapter_number).padStart(2, "0")}`
  })
);

export const catalogFormulaById = new Map(
  catalog.chapters.flatMap((chapter) =>
    chapter.formulas.map((formula) => [formula.id, formula] as const)
  )
);

export const catalogChapterById = new Map(
  catalog.chapters.map((chapter) => [chapter.id, chapter] as const)
);

export function getCatalogChapter(chapterId: string): CatalogChapter {
  const chapter = catalogChapterById.get(chapterId);
  if (!chapter) {
    throw new Error(`Unknown content chapter: ${chapterId}`);
  }
  return chapter;
}

export const catalogQuestionTypeLabels: Record<CatalogQuestionType, string> = {
  term: "名词解释",
  single: "单项选择",
  judge: "判断题",
  short: "简答题",
  calculation: "计算题"
};
