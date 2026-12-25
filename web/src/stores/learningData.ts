import { defineStore } from "pinia";
import { get } from "@/api/client";
import { useAuthStore } from "./auth";

export interface ServerAttempt {
  id: string;
  chapter_id: string;
  mode: "practice" | "exam";
  score: number;
  correct_count: number;
  total: number;
  duration_seconds: number;
  finished_at: string;
}

export interface ServerChartRecord {
  id: string;
  scene_id: string;
  params: Record<string, number>;
  title: string;
  saved: boolean;
  created_at: string;
}

export interface ServerActivityDay {
  date: string;
  count: number;
}

export interface ServerWeakPoint {
  scene_id: string | null;
  topic: string;
  wrong_count: number;
  attempts: number;
}

export interface ServerMasteryRecord {
  itemType: "section" | "chart" | "term";
  itemId: string;
  masteredAt: string;
}

export interface ServerVideoProgress {
  videoId: string;
  positionSec: number;
  durationSec: number;
  completedNodeIds: string[];
  updatedAt: string;
}

export interface ServerPracticeChapter {
  chapterId: string;
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
}

export interface ServerPracticeSummary {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
  chapters: ServerPracticeChapter[];
}

export interface ServerHome {
  profile: {
    id: string;
    username: string;
    role: "student" | "admin";
    status: string;
    email: string | null;
    display_name: string;
    class_name: string;
    preferences: {
      showChartLabels: boolean;
      practiceFeedback: "instant" | "after-submit";
    };
  };
  attempts: ServerAttempt[];
  chartRecords: ServerChartRecord[];
  weakPoints: ServerWeakPoint[];
  activity: ServerActivityDay[];
  mastery: ServerMasteryRecord[];
  videoProgress?: ServerVideoProgress[];
  practiceSummary: ServerPracticeSummary;
  stats: {
    attempts: number;
    correct_total: number;
    answered_total: number;
    answered_questions: number;
    correct_questions: number;
  } | null;
}

let learningDataInFlight: Promise<ServerHome | null> | null = null;

export const useLearningDataStore = defineStore("learning-data", {
  state: () => ({
    data: null as ServerHome | null,
    loading: false,
    error: ""
  }),
  getters: {
    hasData: (state) => Boolean(state.data)
  },
  actions: {
    async load(force = false) {
      const auth = useAuthStore();
      if (!auth.isAuthenticated) {
        this.data = null;
        return null;
      }
      if (this.data && !force) {
        return this.data;
      }
      if (learningDataInFlight && !force) {
        return learningDataInFlight;
      }
      this.loading = true;
      this.error = "";
      learningDataInFlight = (async () => {
        try {
          this.data = await get<ServerHome>("/me/home");
          return this.data;
        } catch (error) {
          this.error =
            error instanceof Error ? error.message : "无法加载服务器学习记录。";
          return null;
        } finally {
          this.loading = false;
          learningDataInFlight = null;
        }
      })();
      return learningDataInFlight;
    },
    clear() {
      this.data = null;
      this.error = "";
    }
  }
});
