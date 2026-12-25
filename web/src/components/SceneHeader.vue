<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { post } from "@/api/client";
import type { SceneMeta } from "@/data/scenes";
import { useProgressStore } from "@/stores/progress";
import { useAuthStore } from "@/stores/auth";
import { useCopyLink } from "@/utils/clipboard";
import AppIcon from "./AppIcon.vue";
import ContentReportButton from "./ContentReportButton.vue";

const props = defineProps<{
  scene: SceneMeta;
  params?: Record<string, number>;
}>();

const progress = useProgressStore();
const auth = useAuthStore();
const route = useRoute();
const { copied, copy } = useCopyLink();
const saveState = ref<"idle" | "saving" | "saved" | "error">("idle");
const moreOpen = ref(false);
const moreAnchor = ref<HTMLElement>();
let serverRecordTimer: ReturnType<typeof setTimeout> | undefined;
let saveFeedbackTimer: ReturnType<typeof setTimeout> | undefined;

function currentParams(): Record<string, number> {
  if (props.params) {
    return Object.fromEntries(
      Object.entries(props.params).filter(([, value]) => Number.isFinite(value))
    );
  }
  return Object.fromEntries(
    Object.entries(route.query).flatMap(([key, value]) => {
      if (value === null || value === undefined || String(value).trim() === "") {
        return [];
      }
      const parsed = Number(value);
      return Number.isFinite(parsed) ? [[key, parsed]] : [];
    })
  );
}

async function saveChart() {
  if (!auth.isAuthenticated || saveState.value === "saving") {
    return;
  }
  saveState.value = "saving";
  try {
    await post("/chart-records", {
      sceneId: props.scene.id,
      title: props.scene.title,
      params: currentParams(),
      saved: true
    });
    saveState.value = "saved";
  } catch {
    saveState.value = "error";
  }
  if (saveFeedbackTimer) {
    clearTimeout(saveFeedbackTimer);
  }
  saveFeedbackTimer = setTimeout(() => {
    saveState.value = "idle";
  }, 2400);
}

async function toggleMastery() {
  await progress.setMastery(
    "chart",
    props.scene.id,
    !progress.isMastered("chart", props.scene.id)
  );
}

function handleOutsideClick(event: PointerEvent) {
  if (!moreOpen.value) {
    return;
  }
  const target = event.target;
  if (target instanceof Node && !moreAnchor.value?.contains(target)) {
    moreOpen.value = false;
  }
}

function handleEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && moreOpen.value) {
    moreOpen.value = false;
  }
}

watch(
  () => route.fullPath,
  (fullPath) => {
    moreOpen.value = false;
    if (fullPath.startsWith(props.scene.path)) {
      progress.recordPath(props.scene.id, fullPath);
      if (auth.isAuthenticated) {
        if (serverRecordTimer) {
          clearTimeout(serverRecordTimer);
        }
        const targetSceneId = props.scene.id;
        const targetSceneTitle = props.scene.title;
        serverRecordTimer = setTimeout(() => {
          void post("/chart-records", {
            sceneId: targetSceneId,
            title: targetSceneTitle,
            params: currentParams(),
            saved: false
          }).catch(() => undefined);
        }, 800);
      }
    }
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener("pointerdown", handleOutsideClick, true);
  window.addEventListener("keydown", handleEscape);
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", handleOutsideClick, true);
  window.removeEventListener("keydown", handleEscape);
  if (serverRecordTimer) {
    clearTimeout(serverRecordTimer);
  }
  if (saveFeedbackTimer) {
    clearTimeout(saveFeedbackTimer);
  }
});
</script>

<template>
  <header
    class="scene-header"
    :style="{
      '--scene-accent': scene.accent,
      '--scene-accent-soft': scene.accentSoft
    }"
  >
    <div class="scene-head-main">
      <span class="scene-index mono-number" aria-hidden="true">{{ scene.number }}</span>
      <div class="scene-title-copy">
        <h1 id="scene-title">{{ scene.title }}</h1>
        <p class="scene-summary">{{ scene.summary }}</p>
      </div>
    </div>

    <div class="scene-actions">
      <button
        type="button"
        class="button button-small mastery-toggle"
        :class="{ mastered: progress.isMastered('chart', scene.id) }"
        :aria-pressed="progress.isMastered('chart', scene.id)"
        :aria-label="
          progress.isMastered('chart', scene.id) ? '取消已掌握' : '标记已掌握'
        "
        @click="toggleMastery"
      >
        <AppIcon
          :name="progress.isMastered('chart', scene.id) ? 'check' : 'plus'"
          :size="14"
        />
        <span>
          {{ progress.isMastered("chart", scene.id) ? "已掌握" : "标记已掌握" }}
        </span>
      </button>

      <div ref="moreAnchor" class="more-menu-anchor">
        <button
          type="button"
          class="more-trigger"
          :aria-expanded="moreOpen"
          aria-haspopup="menu"
          aria-label="更多图表操作"
          @click="moreOpen = !moreOpen"
        >
          <span>更多</span>
          <AppIcon :name="moreOpen ? 'chevron-up' : 'chevron-down'" :size="13" />
        </button>

        <div v-if="moreOpen" class="more-popover" role="menu" aria-label="更多图表操作">
          <button
            type="button"
            class="more-item"
            role="menuitem"
            @click="copy"
          >
            <AppIcon :name="copied ? 'check' : 'copy'" :size="14" />
            <span>{{ copied ? "链接已复制" : "复制图表链接" }}</span>
          </button>

          <button
            v-if="auth.isAuthenticated"
            type="button"
            class="more-item"
            role="menuitem"
            :disabled="saveState === 'saving'"
            @click="saveChart"
          >
            <AppIcon :name="saveState === 'saved' ? 'check' : 'save'" :size="14" />
            <span>
              {{
                saveState === "saving"
                  ? "保存中"
                  : saveState === "saved"
                    ? "已保存"
                    : saveState === "error"
                      ? "保存失败"
                      : "保存我的图"
              }}
            </span>
          </button>

          <div class="more-report-wrap" role="none">
            <ContentReportButton :scene-id="scene.id" compact />
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.scene-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 0 12px;
  border-bottom: 1px solid var(--line);
}

.scene-head-main {
  display: grid;
  min-width: 0;
  flex: 1;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}

.scene-index {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  color: var(--scene-accent);
  background: var(--scene-accent-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  font-weight: 700;
}

.scene-title-copy {
  min-width: 0;
}

h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(20px, 2vw, 25px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.scene-summary {
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.mastery-toggle {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 12.5px;
}

.mastery-toggle.mastered {
  color: var(--forest);
  background: var(--mint-pale);
  border: 1px solid var(--mint);
}

.more-menu-anchor {
  position: relative;
}

.more-trigger {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  color: var(--ink-soft);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.more-trigger:hover {
  color: var(--ink);
  border-color: var(--line-strong);
}

.more-popover {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  right: 0;
  display: grid;
  min-width: 158px;
  gap: 2px;
  padding: 6px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}

.more-item {
  display: flex;
  width: 100%;
  min-height: 34px;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  color: var(--ink-soft);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}

.more-item:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.more-report-wrap {
  padding-top: 2px;
  margin-top: 2px;
  border-top: 1px solid var(--line);
}

.more-report-wrap :deep(.report-link) {
  display: flex;
  width: 100%;
  min-height: 34px;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  color: var(--ink-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  font-weight: 500;
}

.more-report-wrap :deep(.report-link:hover) {
  color: var(--ink);
  background: var(--surface-muted);
}

@media (max-width: 720px) {
  .scene-header {
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 10px;
  }

  .scene-summary {
    white-space: normal;
  }

  .scene-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
