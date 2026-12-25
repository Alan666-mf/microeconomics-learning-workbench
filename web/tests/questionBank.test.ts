import { describe, expect, it } from "vitest";
import {
  bankChapters,
  bankQuestions,
  getBankChapter,
  getChapterQuestions,
  getQuestion,
  isAutomaticallyGraded
} from "../src/data/questions";
import { buildExerciseFigure } from "../src/content/exerciseVisuals";
import { scenes } from "../src/data/scenes";
import { scoreAnswers } from "../src/stores/questionBank";
import {
  buildCustomPracticeQueue,
  parseCustomPracticeQuery,
  serializeCustomPracticeQuery
} from "../src/utils/customPractice";
import { safeFormulaHtml } from "../src/utils/formulaRender";

describe("question bank content", () => {
  it("keeps chapter and question identifiers unique", () => {
    const chapterIds = bankChapters.map((chapter) => chapter.id);
    const questionIds = bankQuestions.map((question) => question.id);

    expect(new Set(chapterIds).size).toBe(chapterIds.length);
    expect(new Set(questionIds).size).toBe(questionIds.length);
  });

  it("links every chapter question to the same chapter and a known scene", () => {
    const sceneIds = new Set(scenes.map((scene) => scene.id));

    for (const chapter of bankChapters) {
      const questions = getChapterQuestions(chapter.id);
      expect(questions).toHaveLength(chapter.questionIds.length);
      expect(questions.length).toBeGreaterThanOrEqual(10);

      for (const question of questions) {
        expect(question.chapterId).toBe(chapter.id);
        if (question.sceneId) {
          expect(sceneIds.has(question.sceneId)).toBe(true);
        }
      }
    }
  });

  it("uses valid objective answers and non-empty subjective answers", () => {
    for (const question of bankQuestions) {
      if (question.type === "single") {
        expect(question.options).toHaveLength(4);
        expect(
          question.options.some((option) => option.key === question.answer)
        ).toBe(true);
      } else if (question.type === "judge") {
        expect(question.options).toHaveLength(2);
        expect(typeof question.answer).toBe("boolean");
      } else {
        expect(question.answerText.trim().length).toBeGreaterThan(10);
      }
      expect(question.topics.length).toBeGreaterThan(0);
      expect(question.explanation.trim().length).toBeGreaterThan(10);
    }
  });

  it("scores selected answers without mutating the source data", () => {
    const questions = getChapterQuestions("ch02")
      .filter(isAutomaticallyGraded)
      .slice(0, 6);
    const answers = Object.fromEntries(
      questions.map((question, index) => {
        if (index % 2 === 0) {
          return [question.id, question.answer];
        }
        if (question.type === "judge") {
          return [question.id, !question.answer];
        }
        const wrong = question.options.find(
          (option) => option.key !== question.answer
        );
        return [question.id, wrong?.key ?? ""];
      })
    );

    expect(scoreAnswers(questions, answers)).toBe(3);
    expect(getQuestion(questions[0].id)).toBe(questions[0]);
    expect(getBankChapter("demand-supply").id).toBe("ch02");
    expect(getBankChapter("ch02").available).toBe(true);
    expect(bankQuestions).toHaveLength(279);
    expect(bankQuestions.filter(isAutomaticallyGraded)).toHaveLength(159);
    expect(bankChapters).toHaveLength(11);
  });

  it("provides complete calculation solutions with interactive figures", () => {
    const calculations = bankQuestions.filter(
      (question) =>
        question.type === "calculation" && question.id.startsWith("ext-")
    );
    expect(calculations).toHaveLength(40);

    for (const question of calculations) {
      expect(question.solutionSteps?.length).toBeGreaterThanOrEqual(2);
      expect(question.visualKind).toBeTruthy();
      for (const step of question.solutionSteps ?? []) {
        expect(step.text.length).toBeGreaterThan(8);
        expect(step.resultText.length).toBeGreaterThan(2);
        expect(step.formulaTex.length).toBeGreaterThan(2);
        expect(safeFormulaHtml(step.formulaTex)).not.toContain(
          "formula-render-error"
        );
      }
      const figure = buildExerciseFigure(question.id);
      expect(figure.focus.length).toBeGreaterThanOrEqual(
        question.solutionSteps?.length ?? 0
      );
      expect(Boolean(figure.panels || figure.matrix || figure.bars)).toBe(true);
      const chartKeys = new Set<string>([
        ...(figure.panels ?? []).flatMap((panel) => [
          ...panel.series.map((series) => `${panel.id}::line::${series.id}`),
          ...(panel.points ?? []).map(
            (point) => `${panel.id}::point::${point.id}`
          ),
          ...(panel.areas ?? []).map(
            (area) => `${panel.id}::area::${area.id}`
          )
        ]),
        ...(figure.matrix?.cells.map(
          (cell) => `matrix::${cell.row}-${cell.column}`
        ) ?? [])
      ]);
      for (const focus of figure.focus) {
        if (focus.includes("::bar::")) {
          const barId = focus.split("::bar::").at(-1);
          expect(figure.bars?.some((bar) => bar.id === barId)).toBe(true);
        } else {
          expect(chartKeys.has(focus)).toBe(true);
        }
      }
    }
  });

  it("keeps imported question math in renderable TeX", () => {
    const imported = bankQuestions.filter((question) =>
      question.id.startsWith("ext-")
    );
    expect(imported).toHaveLength(100);

    for (const question of imported) {
      const values = [
        question.stem,
        question.answerText,
        question.explanation,
        ...(question.solutionSteps ?? []).flatMap((step) => [
          step.text,
          step.formulaTex,
          step.resultText
        ])
      ];
      for (const value of values) {
        const formulaParts = [...value.matchAll(/\$([^$]+)\$/g)];
        expect((value.match(/\$/g) ?? []).length % 2).toBe(0);
        for (const part of formulaParts) {
          expect(safeFormulaHtml(part[1])).not.toContain(
            "formula-render-error"
          );
        }
        expect(value).not.toMatch(/[\u00b7\u2014\u300c\u300d]/);
      }
    }
  });

  it("builds multi-chapter shuffled custom practice queues cleanly", () => {
    const config = parseCustomPracticeQuery(
      serializeCustomPracticeQuery({
        chapters: ["ch02", "ch03"],
        order: "shuffle",
        scope: "all",
        type: "single",
        limit: "10"
      })
    );
    expect(config.chapters).toEqual(["ch02", "ch03"]);
    expect(config.order).toBe("shuffle");

    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const shuffled = buildCustomPracticeQueue(config, { rng });
    const ordered = buildCustomPracticeQueue({ ...config, order: "ordered" });

    expect(shuffled).toHaveLength(10);
    expect(
      shuffled.every(
        (question) =>
          (question.chapterId === "ch02" || question.chapterId === "ch03") &&
          question.type === "single"
      )
    ).toBe(true);
    expect(shuffled.map((q) => q.id)).not.toEqual(ordered.map((q) => q.id));

    const unansweredOnly = buildCustomPracticeQueue(
      { ...config, scope: "unanswered", limit: "all" },
      { answeredIds: new Set(ordered.slice(0, 5).map((q) => q.id)) }
    );
    expect(
      unansweredOnly.some((q) => ordered.slice(0, 5).some((a) => a.id === q.id))
    ).toBe(false);
  });
});
