import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useAuthStore } from "../src/stores/auth";
import {
  masteryKey,
  useProgressStore
} from "../src/stores/progress";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn()
}));

vi.mock("@/api/client", () => ({
  get: api.get,
  put: api.put
}));

describe("mastery state", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    api.get.mockReset();
    api.put.mockReset();
  });

  it("uses local mastery while signed out", () => {
    const progress = useProgressStore();
    progress.localMastery[masteryKey("section", "ch01-section-1")] = 1;

    expect(progress.isMastered("section", "ch01-section-1")).toBe(true);
    expect(progress.masteredCountByType("section")).toBe(1);
  });

  it("uses server mastery while signed in", () => {
    const auth = useAuthStore();
    const progress = useProgressStore();
    auth.user = {
      id: "user-1",
      username: "student",
      role: "student",
      status: "active",
      email: null,
      displayName: "学生",
      className: "测试班",
      preferences: {
        showChartLabels: true,
        practiceFeedback: "instant"
      }
    };
    progress.localMastery[masteryKey("section", "ch01-section-1")] = 1;
    progress.serverMastery[masteryKey("term", "ch01-001")] = 1;

    expect(progress.isMastered("section", "ch01-section-1")).toBe(false);
    expect(progress.isMastered("term", "ch01-001")).toBe(true);
    expect(progress.masteredCountByType("section")).toBe(0);
    expect(progress.masteredCountByType("term")).toBe(1);
  });

  it("does not revive a removed server record from stale local data", async () => {
    const auth = useAuthStore();
    const progress = useProgressStore();
    auth.user = {
      id: "user-1",
      username: "student",
      role: "student",
      status: "active",
      email: null,
      displayName: "学生",
      className: "测试班",
      preferences: {
        showChartLabels: true,
        practiceFeedback: "instant"
      }
    };
    const key = masteryKey("chart", "tax-incidence");
    progress.localMastery[key] = 1;
    progress.serverMastery[key] = 1;
    api.put.mockResolvedValue({
      itemType: "chart",
      itemId: "tax-incidence",
      mastered: false
    });

    await expect(
      progress.setMastery("chart", "tax-incidence", false)
    ).resolves.toBe(true);
    expect(progress.isMastered("chart", "tax-incidence")).toBe(false);
    expect(progress.localMastery[key]).toBeUndefined();
    expect(progress.serverMastery[key]).toBeUndefined();
  });
});
