import { defineStore } from "pinia";
import { get, put } from "@/api/client";
import { useAuthStore } from "./auth";

export interface VideoProgressRecord {
  videoId: string;
  positionSec: number;
  durationSec: number;
  completedNodeIds: string[];
  updatedAt: number;
}

interface ServerVideoProgress {
  videoId: string;
  positionSec: number;
  durationSec: number;
  completedNodeIds: string[];
  updatedAt: string;
}

const STORAGE_KEY = "microecon-video-progress-v1";

function readRecords(): Record<string, VideoProgressRecord> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "{}"
    ) as Record<string, VideoProgressRecord>;
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([videoId, record]) =>
          videoId.startsWith("micro-") &&
          Number.isFinite(record.positionSec) &&
          Array.isArray(record.completedNodeIds)
      )
    );
  } catch {
    return {};
  }
}

export const useVideoProgressStore = defineStore("video-progress", {
  state: () => ({
    records: readRecords(),
    loaded: false,
    saving: false
  }),
  getters: {
    recordFor: (state) => (videoId: string) =>
      state.records[videoId] ?? null,
    completedNodeIds: (state) => (videoId: string) =>
      state.records[videoId]?.completedNodeIds ?? [],
    percentFor:
      (state) =>
      (videoId: string, nodeCount: number): number => {
        if (!nodeCount) {
          return 0;
        }
        const count = state.records[videoId]?.completedNodeIds.length ?? 0;
        return Math.min(100, Math.round((count / nodeCount) * 100));
      }
  },
  actions: {
    async load() {
      const auth = useAuthStore();
      if (!auth.isAuthenticated) {
        this.loaded = true;
        return;
      }
      try {
        const remote = await get<ServerVideoProgress[]>("/me/video-progress");
        for (const row of remote) {
          const updatedAt = new Date(row.updatedAt).getTime();
          const local = this.records[row.videoId];
          const mergedCompleted = Array.from(
            new Set([
              ...(local?.completedNodeIds ?? []),
              ...row.completedNodeIds
            ])
          );
          if (!local || updatedAt >= local.updatedAt) {
            this.records[row.videoId] = {
              videoId: row.videoId,
              positionSec: row.positionSec,
              durationSec: row.durationSec,
              completedNodeIds: mergedCompleted,
              updatedAt
            };
          } else {
            this.records[row.videoId] = {
              ...local,
              completedNodeIds: mergedCompleted
            };
          }
        }
        this.persist();
      } catch {
        // Local progress remains usable when the account API is unavailable.
      } finally {
        this.loaded = true;
      }
    },
    record(
      videoId: string,
      positionSec: number,
      durationSec: number,
      completedNodeIds: string[]
    ) {
      const previous = this.records[videoId];
      const completed = new Set([
        ...(previous?.completedNodeIds ?? []),
        ...completedNodeIds
      ]);
      this.records[videoId] = {
        videoId,
        positionSec: Math.max(0, Math.round(positionSec)),
        durationSec: Math.max(0, Math.round(durationSec)),
        completedNodeIds: Array.from(completed),
        updatedAt: Date.now()
      };
      this.persist();
    },
    async sync(videoId: string) {
      const auth = useAuthStore();
      const record = this.records[videoId];
      if (!auth.isAuthenticated || !record) {
        return true;
      }
      this.saving = true;
      try {
        await put("/me/video-progress", {
          videoId: record.videoId,
          positionSec: record.positionSec,
          durationSec: record.durationSec,
          completedNodeIds: record.completedNodeIds
        });
        return true;
      } catch {
        return false;
      } finally {
        this.saving = false;
      }
    },
    clearLocal() {
      this.records = {};
      this.loaded = false;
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
        JSON.stringify(this.records)
      );
    }
  }
});
