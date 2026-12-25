import { defineStore } from "pinia";
import { get, put } from "@/api/client";
import { useAuthStore } from "./auth";

export type MasteryType = "section" | "chart" | "term";

interface MasteryRecord {
  itemType: MasteryType;
  itemId: string;
  masteredAt: string;
}

interface PersistedProgress {
  visited: Record<string, number>;
  lastPath: string | null;
  localMastery: Record<string, number>;
  serverMastery: Record<string, number>;
}

const STORAGE_KEY = "microecon-progress-v1";

export function masteryKey(type: MasteryType, id: string): string {
  return `${type}:${id}`;
}

function readProgress(): PersistedProgress {
  if (typeof window === "undefined") {
    return {
      visited: {},
      lastPath: null,
      localMastery: {},
      serverMastery: {}
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        visited: {},
        lastPath: null,
        localMastery: {},
        serverMastery: {}
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    return {
      visited: parsed.visited ?? {},
      lastPath: typeof parsed.lastPath === "string" ? parsed.lastPath : null,
      localMastery: parsed.localMastery ?? {},
      serverMastery: {}
    };
  } catch {
    return {
      visited: {},
      lastPath: null,
      localMastery: {},
      serverMastery: {}
    };
  }
}

export const useProgressStore = defineStore("progress", {
  state: (): PersistedProgress => readProgress(),
  getters: {
    visitedCount: (state) => Object.keys(state.visited).length,
    isVisited: (state) => (sceneId: string) => Boolean(state.visited[sceneId]),
    isMastered:
      (state) =>
      (type: MasteryType, id: string): boolean => {
        const auth = useAuthStore();
        const key = masteryKey(type, id);
        const records = auth.isAuthenticated
          ? state.serverMastery
          : state.localMastery;
        return Boolean(records[key]);
      },
    masteryKeys: (state) => {
      const auth = useAuthStore();
      const keys = new Set([
        ...(auth.isAuthenticated
          ? Object.keys(state.serverMastery)
          : Object.keys(state.localMastery))
      ]);
      return Array.from(keys);
    },
    masteredCount(): number {
      return this.masteryKeys.length;
    },
    masteredCountByType(): (type: MasteryType) => number {
      return (type: MasteryType) =>
        this.masteryKeys.filter((key) => key.startsWith(`${type}:`)).length;
    }
  },
  actions: {
    recordVisit(sceneId: string) {
      this.visited[sceneId] = Date.now();
      this.persist();
    },
    recordPath(sceneId: string, path: string) {
      this.visited[sceneId] = Date.now();
      this.lastPath = path;
      this.persist();
    },
    async setMastery(
      type: MasteryType,
      id: string,
      mastered: boolean
    ): Promise<boolean> {
      const auth = useAuthStore();
      const key = masteryKey(type, id);
      if (auth.isAuthenticated) {
        const previous = this.serverMastery[key];
        const previousLocal = this.localMastery[key];
        if (mastered) {
          this.serverMastery[key] = Date.now();
        } else {
          delete this.serverMastery[key];
          delete this.localMastery[key];
          this.persist();
        }
        try {
          await put("/me/mastery", {
            itemType: type,
            itemId: id,
            mastered
          });
          return true;
        } catch {
          if (previous) {
            this.serverMastery[key] = previous;
          } else {
            delete this.serverMastery[key];
          }
          if (previousLocal) {
            this.localMastery[key] = previousLocal;
            this.persist();
          }
          return false;
        }
      }

      if (mastered) {
        this.localMastery[key] = Date.now();
      } else {
        delete this.localMastery[key];
      }
      this.persist();
      return true;
    },
    async loadServerMastery() {
      const auth = useAuthStore();
      if (!auth.isAuthenticated) {
        this.serverMastery = {};
        return [];
      }

      const localEntries = Object.keys(this.localMastery);
      if (localEntries.length) {
        await Promise.all(
          localEntries.map((key) => {
            const separator = key.indexOf(":");
            const itemType = key.slice(0, separator) as MasteryType;
            const itemId = key.slice(separator + 1);
            return put("/me/mastery", {
              itemType,
              itemId,
              mastered: true
            }).catch(() => undefined);
          })
        );
        // Clear migrated anonymous mastery so it cannot leak into another user or revive un-mastered records
        this.localMastery = {};
        this.persist();
      }

      try {
        const records = await get<MasteryRecord[]>("/me/mastery");
        this.serverMastery = Object.fromEntries(
          records.map((record) => [
            masteryKey(record.itemType, record.itemId),
            new Date(record.masteredAt).getTime()
          ])
        );
        return records;
      } catch {
        return [];
      }
    },
    clearServerMastery() {
      this.serverMastery = {};
    },
    resetProgress() {
      this.visited = {};
      this.lastPath = null;
      this.localMastery = {};
      this.serverMastery = {};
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
        JSON.stringify({
          visited: this.visited,
          lastPath: this.lastPath,
          localMastery: this.localMastery
        })
      );
    }
  }
});
