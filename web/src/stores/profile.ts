import { defineStore } from "pinia";

export interface ProfilePreferences {
  showChartLabels: boolean;
  practiceFeedback: "instant" | "after-submit";
}

export interface LocalProfile {
  displayName: string;
  className: string;
  createdAt: number;
  preferences: ProfilePreferences;
}

interface PersistedProfile {
  profile: LocalProfile | null;
}

const STORAGE_KEY = "microecon-profile-v1";

const defaultPreferences: ProfilePreferences = {
  showChartLabels: true,
  practiceFeedback: "instant"
};

function createProfile(displayName = "", className = ""): LocalProfile {
  return {
    displayName,
    className,
    createdAt: Date.now(),
    preferences: { ...defaultPreferences }
  };
}

function readProfile(): PersistedProfile {
  if (typeof window === "undefined") {
    return { profile: null };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { profile: null };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedProfile>;
    if (!parsed.profile) {
      return { profile: null };
    }

    return {
      profile: {
        displayName: parsed.profile.displayName ?? "",
        className: parsed.profile.className ?? "",
        createdAt: parsed.profile.createdAt ?? Date.now(),
        preferences: {
          showChartLabels:
            parsed.profile.preferences?.showChartLabels ??
            defaultPreferences.showChartLabels,
          practiceFeedback:
            parsed.profile.preferences?.practiceFeedback ??
            defaultPreferences.practiceFeedback
        }
      }
    };
  } catch {
    return { profile: null };
  }
}

export const useProfileStore = defineStore("profile", {
  state: (): PersistedProfile => readProfile(),
  getters: {
    hasProfile: (state) => Boolean(state.profile),
    displayName: (state) => state.profile?.displayName || "未命名档案",
    className: (state) => state.profile?.className || "尚未填写班级",
    initial: (state) =>
      (state.profile?.displayName || "学").trim().slice(0, 1) || "学",
    preferences: (state) => state.profile?.preferences ?? { ...defaultPreferences }
  },
  actions: {
    saveProfile(displayName: string, className: string) {
      const existing = this.profile;
      this.profile = {
        ...(existing ?? createProfile()),
        displayName: displayName.trim(),
        className: className.trim(),
        preferences: {
          ...defaultPreferences,
          ...existing?.preferences
        }
      };
      this.persist();
    },
    updatePreferences(preferences: Partial<ProfilePreferences>) {
      if (!this.profile) {
        this.profile = createProfile();
      }

      this.profile.preferences = {
        ...this.profile.preferences,
        ...preferences
      };
      this.persist();
    },
    clearProfile() {
      this.profile = null;
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    },
    persist() {
      if (typeof window === "undefined") {
        return;
      }

      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ profile: this.profile })
      );
    }
  }
});
