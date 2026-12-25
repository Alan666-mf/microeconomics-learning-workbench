import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  bankQuestions,
  getChapterQuestions,
  isAutomaticallyGraded
} from "../src/data/questions";
import { useQuestionBankStore } from "../src/stores/questionBank";

describe("practice summary", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("counts only automatically graded questions", () => {
    const bank = useQuestionBankStore();
    expect(bank.practiceSummary.total).toBe(
      bankQuestions.filter(isAutomaticallyGraded).length
    );
    expect(bank.practiceSummary.total).toBeLessThan(bankQuestions.length);
  });

  it("derives latest mistakes and persisted favorites", () => {
    const bank = useQuestionBankStore();
    const questions = getChapterQuestions("ch02")
      .filter(isAutomaticallyGraded)
      .slice(0, 2);
    const [correctQuestion, wrongQuestion] = questions;

    bank.recordAttempt({
      chapterId: "ch02",
      mode: "practice",
      startedAt: Date.now() - 1000,
      questions,
      answers: {
        [correctQuestion.id]: correctQuestion.answer,
        [wrongQuestion.id]:
          wrongQuestion.type === "judge"
            ? !wrongQuestion.answer
            : wrongQuestion.options.find(
                (option) => option.key !== wrongQuestion.answer
              )?.key ?? ""
      },
      syncToServer: false
    });

    expect(bank.practiceSummary.answered).toBe(2);
    expect(bank.practiceSummary.correct).toBe(1);
    expect(bank.practiceSummary.wrong).toBe(1);
    expect(bank.wrongQuestions.map((question) => question.id)).toEqual([
      wrongQuestion.id
    ]);
    expect(bank.chapterPracticeStats("ch02").wrong).toBe(1);

    bank.toggleStar(wrongQuestion.id);
    expect(bank.isStarred(wrongQuestion.id)).toBe(true);
    expect(bank.starredQuestions.map((question) => question.id)).toEqual([
      wrongQuestion.id
    ]);

    bank.toggleStar(wrongQuestion.id);
    expect(bank.isStarred(wrongQuestion.id)).toBe(false);
  });
});
