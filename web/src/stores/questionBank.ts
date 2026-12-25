import { defineStore } from "pinia";
import {
  bankQuestions,
  isAutomaticallyGraded,
  isAnswerCorrect,
  type BankQuestion,
  type QuestionAnswer
} from "@/data/questions";
import { post } from "@/api/client";
import { useAuthStore } from "./auth";
import { useLearningDataStore } from "./learningData";

export type QuizMode = "practice" | "exam";

export interface QuizAttempt {
  id: string;
  chapterId: string;
  mode: QuizMode;
  startedAt: number;
  finishedAt: number;
  answers: Record<string, QuestionAnswer>;
  correctCount: number;
  total: number;
  durationSeconds: number;
}

interface PersistedBankState {
  attempts: QuizAttempt[];
  starredQuestionIds: string[];
}

const STORAGE_KEY = "microecon-question-bank-v1";

function readState(): PersistedBankState {
  if (typeof window === "undefined") {
    return { attempts: [], starredQuestionIds: [] };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { attempts: [], starredQuestionIds: [] };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedBankState>;
    return {
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      starredQuestionIds: Array.isArray(parsed.starredQuestionIds)
        ? parsed.starredQuestionIds.filter((id) => typeof id === "string")
        : []
    };
  } catch {
    return { attempts: [], starredQuestionIds: [] };
  }
}

function latestAnswerMap(
  attempts: QuizAttempt[]
): Record<string, QuestionAnswer> {
  const answers: Record<string, QuestionAnswer> = {};
  for (const attempt of [...attempts].sort(
    (left, right) => left.finishedAt - right.finishedAt
  )) {
    Object.assign(answers, attempt.answers);
  }
  return answers;
}

export function scoreAnswers(
  questions: BankQuestion[],
  answers: Record<string, QuestionAnswer>
): number {
  return questions.reduce(
    (total, question) =>
      total + (isAnswerCorrect(question, answers[question.id]) ? 1 : 0),
    0
  );
}

export const useQuestionBankStore = defineStore("question-bank", {
  state: (): PersistedBankState => readState(),
  getters: {
    completedCount: (state) => state.attempts.length,
    chapterAttempts: (state) => (chapterId: string) =>
      state.attempts.filter((attempt) => attempt.chapterId === chapterId),
    latestAttempt: (state) => (chapterId?: string) => {
      const attempts = chapterId
        ? state.attempts.filter((attempt) => attempt.chapterId === chapterId)
        : state.attempts;
      return [...attempts].sort((left, right) => right.finishedAt - left.finishedAt)[0] ?? null;
    },
    isStarred: (state) => (questionId: string) =>
      state.starredQuestionIds.includes(questionId),
    latestAnswers: (state) => latestAnswerMap(state.attempts),
    wrongQuestions(): BankQuestion[] {
      const answers = latestAnswerMap(this.attempts);
      return bankQuestions.filter(
        (question) =>
          answers[question.id] !== undefined &&
          !isAnswerCorrect(question, answers[question.id])
      );
    },
    starredQuestions: (state) =>
      bankQuestions.filter((question) =>
        state.starredQuestionIds.includes(question.id)
      ),
    practiceSummary(): {
      total: number;
      answered: number;
      correct: number;
      wrong: number;
      accuracy: number;
      starred: number;
      completed: number;
      recent: QuizAttempt | null;
    } {
      const answers = latestAnswerMap(this.attempts);
      const practiceQuestions = bankQuestions.filter(isAutomaticallyGraded);
      const ids = new Set(practiceQuestions.map((question) => question.id));
      const answeredIds = Object.keys(answers).filter((id) => ids.has(id));
      const correct = answeredIds.filter((id) => {
        const question = practiceQuestions.find((item) => item.id === id);
        return question ? isAnswerCorrect(question, answers[id]) : false;
      }).length;
      const recent =
        [...this.attempts].sort(
          (left, right) => right.finishedAt - left.finishedAt
        )[0] ?? null;
      return {
        total: practiceQuestions.length,
        answered: answeredIds.length,
        correct,
        wrong: answeredIds.length - correct,
        accuracy: answeredIds.length
          ? Math.round((correct / answeredIds.length) * 100)
          : 0,
        starred: this.starredQuestions.length,
        completed: this.attempts.length,
        recent
      };
    },
    chapterPracticeStats: (state) => (chapterId: string) => {
      const answers = latestAnswerMap(state.attempts);
      const questions = bankQuestions.filter(
        (question) =>
          question.chapterId === chapterId && isAutomaticallyGraded(question)
      );
      const answered = questions.filter(
        (question) => answers[question.id] !== undefined
      );
      const correct = answered.filter((question) =>
        isAnswerCorrect(question, answers[question.id])
      ).length;
      return {
        total: questions.length,
        answered: answered.length,
        correct,
        wrong: answered.length - correct,
        accuracy: answered.length
          ? Math.round((correct / answered.length) * 100)
          : 0
      };
    }
  },
  actions: {
    recordAttempt(input: {
      chapterId: string;
      mode: QuizMode;
      startedAt: number;
      questions: BankQuestion[];
      answers: Record<string, QuestionAnswer>;
      syncToServer?: boolean;
    }) {
      const finishedAt = Date.now();
      const attempt: QuizAttempt = {
        id: `${input.mode}-${input.chapterId}-${finishedAt}`,
        chapterId: input.chapterId,
        mode: input.mode,
        startedAt: input.startedAt,
        finishedAt,
        answers: { ...input.answers },
        correctCount: scoreAnswers(input.questions, input.answers),
        total: input.questions.length,
        durationSeconds: Math.max(1, Math.round((finishedAt - input.startedAt) / 1000))
      };

      this.attempts.push(attempt);
      this.attempts = this.attempts.slice(-80);
      this.persist();
      const auth = useAuthStore();
      if (auth.isAuthenticated && input.syncToServer !== false) {
        void post("/attempts", {
          chapterId: input.chapterId,
          mode: input.mode,
          startedAt: input.startedAt,
          answers: { ...input.answers }
        })
          .then(() => useLearningDataStore().load(true))
          .catch(() => undefined);
      }
      return attempt;
    },
    clearAttempts() {
      this.attempts = [];
      this.persist();
    },
    toggleStar(questionId: string) {
      const index = this.starredQuestionIds.indexOf(questionId);
      if (index >= 0) {
        this.starredQuestionIds.splice(index, 1);
      } else {
        this.starredQuestionIds.push(questionId);
      }
      this.persist();
    },
    clearStarred() {
      this.starredQuestionIds = [];
      this.persist();
    },
    persist() {
      if (typeof window === "undefined") {
        return;
      }

      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          attempts: this.attempts,
          starredQuestionIds: this.starredQuestionIds
        })
      );
    }
  }
});
