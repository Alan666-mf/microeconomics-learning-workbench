import { defineStore } from "pinia";
import {
  ApiClientError,
  get,
  patch,
  post
} from "@/api/client";
import { useLearningDataStore } from "./learningData";
import { useProgressStore } from "./progress";
import { useVideoProgressStore } from "./videoProgress";

export interface SessionUser {
  id: string;
  username: string;
  role: "student" | "admin";
  status: "active" | "suspended" | "deleted";
  email: string | null;
  displayName: string;
  className: string;
  preferences: {
    showChartLabels: boolean;
    practiceFeedback: "instant" | "after-submit";
  };
}

export interface AiStatus {
  enabled: boolean;
  model: string;
  filing: string;
  dailyRequests: number;
  dailyTokens: number;
}

export interface AiQuota {
  requestsUsed: number;
  requestsLimit: number;
  tokensUsed: number;
  tokensLimit: number;
}

interface AuthState {
  user: SessionUser | null;
  initialized: boolean;
  loading: boolean;
  aiStatus: AiStatus | null;
  aiQuota: AiQuota | null;
}

let restoreInFlight: Promise<void> | null = null;

export const useAuthStore = defineStore("auth", {
  state: (): AuthState => ({
    user: null,
    initialized: false,
    loading: false,
    aiStatus: null,
    aiQuota: null
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.user),
    isAdmin: (state) => state.user?.role === "admin"
  },
  actions: {
    async restore() {
      if (this.initialized) {
        return;
      }
      if (restoreInFlight) {
        await restoreInFlight;
        return;
      }
      this.loading = true;
      restoreInFlight = (async () => {
        try {
          const restored = await get<{ user: SessionUser | null }>(
            "/auth/session"
          );
          this.user = restored?.user?.id ? restored.user : null;
        } catch (error) {
          if (!(error instanceof ApiClientError) || error.status !== 401) {
            this.user = null;
          }
        } finally {
          this.loading = false;
          this.initialized = true;
          restoreInFlight = null;
        }
      })();
      await restoreInFlight;
      void this.loadAiStatus();
      if (this.user) {
        void this.loadAiQuota();
      }
    },
    async loadAiStatus() {
      try {
        this.aiStatus = await get<AiStatus>("/ai/status");
      } catch {
        this.aiStatus = {
          enabled: false,
          model: "DeepSeek",
          filing: "",
          dailyRequests: 0,
          dailyTokens: 0
        };
      }
    },
    async loadAiQuota() {
      if (!this.user) {
        this.aiQuota = null;
        return;
      }
      try {
        this.aiQuota = await get<AiQuota>("/ai/quota");
      } catch {
        this.aiQuota = null;
      }
    },
    async login(username: string, password: string) {
      this.loading = true;
      try {
        const result = await post<{ user: SessionUser }>("/auth/login", {
          username,
          password
        });
        this.user = result.user;
        this.initialized = true;
        await this.loadAiQuota();
        return result.user;
      } finally {
        this.loading = false;
      }
    },
    async register(input: {
      username: string;
      password: string;
      displayName: string;
      className: string;
      email?: string;
      ageConfirmed: true;
      consentVersion: string;
      captchaToken: string;
      captchaAnswer: string;
    }) {
      this.loading = true;
      try {
        const result = await post<{
          user: SessionUser;
          recoveryCode: string;
        }>("/auth/register", input);
        this.user = result.user;
        this.initialized = true;
        await this.loadAiQuota();
        return result;
      } finally {
        this.loading = false;
      }
    },
    async refreshUser() {
      this.user = await get<SessionUser>("/me");
      await this.loadAiQuota();
      return this.user;
    },
    async updatePreferences(preferences: SessionUser["preferences"]) {
      if (!this.user) {
        return null;
      }
      const updated = await patch<SessionUser>("/me", {
        displayName: this.user.displayName,
        className: this.user.className,
        preferences
      }).catch(() => null);
      if (updated) {
        this.user = updated;
        return updated;
      }
      return null;
    },
    async updateProfile(input: {
      displayName: string;
      className: string;
      preferences: SessionUser["preferences"];
    }) {
      if (!this.user) {
        return null;
      }
      const updated = await patch<SessionUser>("/me", input);
      this.user = updated;
      return updated;
    },
    clearAccountCaches() {
      useLearningDataStore().clear();
      useProgressStore().clearServerMastery();
      useVideoProgressStore().clearLocal();
    },
    async changePassword(currentPassword: string, newPassword: string) {
      await post("/auth/change-password", {
        currentPassword,
        newPassword
      });
      this.user = null;
      this.aiQuota = null;
      this.clearAccountCaches();
    },
    async logout() {
      await post("/auth/logout", {}).catch(() => undefined);
      this.user = null;
      this.aiQuota = null;
      this.clearAccountCaches();
    }
  }
});
