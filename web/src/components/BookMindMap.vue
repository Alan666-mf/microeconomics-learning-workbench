<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
import { allBookSections, bookChapters, type BookChapter } from "@/data/book";
import { scenesByChapter } from "@/data/scenes";
import { useProgressStore } from "@/stores/progress";

interface MindMapModule {
  id: string;
  title: string;
  color: string;
  soft: string;
  chapterNumbers: number[];
}

const MODULES: MindMapModule[] = [
  {
    id: "market",
    title: "市场机制与需求",
    color: "#0F766E",
    soft: "#E6F4F1",
    chapterNumbers: [1, 2, 3]
  },
  {
    id: "production",
    title: "生产与成本",
    color: "#B45309",
    soft: "#FEF3C7",
    chapterNumbers: [4, 5]
  },
  {
    id: "structure",
    title: "市场结构与分配",
    color: "#2563EB",
    soft: "#EFF6FF",
    chapterNumbers: [6, 7, 8]
  },
  {
    id: "welfare",
    title: "均衡博弈与失灵",
    color: "#7C3AED",
    soft: "#F5F3FF",
    chapterNumbers: [9, 10, 11]
  }
];

const progress = useProgressStore();
const selectedChapterId = ref<string | null>(null);
const hoveredModuleId = ref<string | null>(null);

const activeModuleId = computed(() => {
  if (hoveredModuleId.value) {
    return hoveredModuleId.value;
  }
  return selectedBranch.value?.module.id ?? null;
});

const chapterByNumber = new Map<number, BookChapter>(
  bookChapters.map((chapter) => [chapter.number, chapter])
);

const allSections = computed(() => allBookSections());
const masteredTotal = computed(
  () =>
    allSections.value.filter(({ section }) =>
      progress.isMastered("section", section.id)
    ).length
);
const totalSections = computed(() => allSections.value.length);
const overallPercent = computed(() =>
  totalSections.value
    ? Math.round((masteredTotal.value / totalSections.value) * 100)
    : 0
);

function chapterMetrics(chapter: BookChapter) {
  const total = chapter.sections.length;
  const mastered = chapter.sections.filter((section) =>
    progress.isMastered("section", section.id)
  ).length;
  const percent = total ? Math.round((mastered / total) * 100) : 0;
  const state: "done" | "active" | "idle" =
    total > 0 && mastered === total
      ? "done"
      : mastered > 0
        ? "active"
        : "idle";
  const chapterScenes = scenesByChapter[chapter.number] ?? [];
  return { total, mastered, percent, state, sceneCount: chapterScenes.length, scenes: chapterScenes };
}

const moduleBranches = computed(() =>
  MODULES.map((mod, index) => {
    const chapters = mod.chapterNumbers
      .map((num) => chapterByNumber.get(num))
      .filter((ch): ch is BookChapter => Boolean(ch))
      .map((chapter) => ({
        chapter,
        metrics: chapterMetrics(chapter)
      }));
    const total = chapters.reduce((sum, item) => sum + item.metrics.total, 0);
    const mastered = chapters.reduce((sum, item) => sum + item.metrics.mastered, 0);
    const percent = total ? Math.round((mastered / total) * 100) : 0;
    return {
      ...mod,
      index,
      chapters,
      total,
      mastered,
      percent,
      hasProgress: mastered > 0,
      targetX: 125 + index * 250
    };
  })
);

const completedChapters = computed(
  () =>
    bookChapters.filter((chapter) =>
      chapter.sections.every((section) =>
        progress.isMastered("section", section.id)
      )
    ).length
);

const nextChapterId = computed(() => {
  const firstUnfinished = bookChapters.find((chapter) =>
    chapter.sections.some((section) => !progress.isMastered("section", section.id))
  );
  return firstUnfinished?.id ?? bookChapters[0]?.id ?? null;
});

const selectedBranch = computed(() => {
  if (!selectedChapterId.value) {
    return null;
  }
  for (const mod of moduleBranches.value) {
    const match = mod.chapters.find(
      (item) => item.chapter.id === selectedChapterId.value
    );
    if (match) {
      return {
        module: mod,
        chapter: match.chapter,
        metrics: match.metrics
      };
    }
  }
  return null;
});

function toggleChapter(chapterId: string) {
  selectedChapterId.value =
    selectedChapterId.value === chapterId ? null : chapterId;
}

function locateCurrentChapter() {
  if (nextChapterId.value) {
    selectedChapterId.value = nextChapterId.value;
  }
}

async function toggleSectionMastery(sectionId: string) {
  await progress.setMastery(
    "section",
    sectionId,
    !progress.isMastered("section", sectionId)
  );
}
</script>

<template>
  <section class="mindmap-board" aria-labelledby="mindmap-board-title">
    <header class="mindmap-topbar">
      <div class="mindmap-title-group">
        <h2 id="mindmap-board-title">全书学习导图</h2>
        <span class="mindmap-meta mono-number">
          {{ completedChapters }} / {{ bookChapters.length }} 章完成
        </span>
      </div>

      <div class="mindmap-tools">
        <div class="mindmap-legend" aria-label="节点状态图例">
          <span><i class="dot done" />已完成</span>
          <span><i class="dot active" />学习中</span>
          <span><i class="dot idle" />未开始</span>
        </div>
        <button
          type="button"
          class="locate-btn"
          @click="locateCurrentChapter"
        >
          定位当前章
        </button>
      </div>
    </header>

    <div class="mindmap-canvas">
      <div class="mindmap-root-wrap">
        <div class="mindmap-root">
          <span class="root-title">微观经济学知识体系</span>
          <span class="root-stat mono-number">
            {{ masteredTotal }} / {{ totalSections }} ({{ overallPercent }}%)
          </span>
        </div>
      </div>

      <svg
        class="mindmap-trunk-svg"
        viewBox="0 0 1000 52"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          v-for="branch in moduleBranches"
          :key="`trunk-${branch.id}`"
          :d="`M 500 0 C 500 28, ${branch.targetX} 18, ${branch.targetX} 52`"
          class="trunk-path"
          :class="{
            lit: branch.hasProgress || activeModuleId === branch.id,
            dimmed: Boolean(activeModuleId && activeModuleId !== branch.id)
          }"
          :style="{ '--branch-color': branch.color }"
        />
        <circle
          v-for="branch in moduleBranches"
          :key="`dot-${branch.id}`"
          :cx="branch.targetX"
          cy="49"
          r="3.2"
          class="trunk-dot"
          :class="{
            lit: branch.hasProgress || activeModuleId === branch.id,
            dimmed: Boolean(activeModuleId && activeModuleId !== branch.id)
          }"
          :style="{ '--branch-color': branch.color }"
        />
      </svg>

      <div class="mindmap-columns">
        <section
          v-for="branch in moduleBranches"
          :key="branch.id"
          class="mindmap-module"
          :style="{
            '--mod-color': branch.color,
            '--mod-soft': branch.soft
          }"
          :aria-label="branch.title"
          @mouseenter="hoveredModuleId = branch.id"
          @mouseleave="hoveredModuleId = null"
        >
          <header class="module-pill">
            <span class="module-dot" aria-hidden="true" />
            <h3>{{ branch.title }}</h3>
            <span class="module-count mono-number">
              {{ branch.mastered }}/{{ branch.total }}
            </span>
          </header>

          <ol class="branch-chapters">
            <li
              v-for="{ chapter, metrics } in branch.chapters"
              :key="chapter.id"
              class="branch-chapter-item"
            >
              <button
                type="button"
                class="chapter-node"
                :class="[
                  `state-${metrics.state}`,
                  {
                    selected: selectedChapterId === chapter.id,
                    'is-next': !selectedChapterId && nextChapterId === chapter.id
                  }
                ]"
                :aria-expanded="selectedChapterId === chapter.id"
                @click="toggleChapter(chapter.id)"
              >
                <div class="node-top">
                  <span class="node-badge mono-number" aria-hidden="true">
                    <AppIcon v-if="metrics.state === 'done'" name="check" :size="12" />
                    <template v-else>{{ String(chapter.number).padStart(2, "0") }}</template>
                  </span>
                  <strong class="node-title">{{ chapter.title }}</strong>
                  <span class="node-ratio mono-number">
                    {{ metrics.mastered }}/{{ metrics.total }}
                  </span>
                </div>
                <ProgressMeter
                  class="node-meter"
                  :value="metrics.percent"
                  :color="branch.color"
                  size="sm"
                />
              </button>
            </li>
          </ol>
        </section>
      </div>

      <Transition name="drawer-fade">
        <section
          v-if="selectedBranch"
          class="branch-detail-panel"
          :style="{
            '--mod-color': selectedBranch.module.color,
            '--mod-soft': selectedBranch.module.soft
          }"
          aria-label="章节知识点分支"
        >
          <header class="detail-head">
            <div class="detail-head-copy">
              <span class="detail-kicker">
                第 {{ selectedBranch.chapter.number }} 章
              </span>
              <h3>{{ selectedBranch.chapter.title }}</h3>
            </div>
            <button
              type="button"
              class="detail-close"
              aria-label="收起章节分支"
              @click="selectedChapterId = null"
            >
              收起
            </button>
          </header>

          <ol class="section-leaves">
            <li
              v-for="(section, idx) in selectedBranch.chapter.sections"
              :key="section.id"
              class="section-leaf"
              :class="{ mastered: progress.isMastered('section', section.id) }"
            >
              <button
                type="button"
                class="leaf-check"
                :aria-pressed="progress.isMastered('section', section.id)"
                :aria-label="
                  progress.isMastered('section', section.id)
                    ? `取消掌握 ${section.title}`
                    : `标记已掌握 ${section.title}`
                "
                @click="toggleSectionMastery(section.id)"
              >
                <AppIcon
                  v-if="progress.isMastered('section', section.id)"
                  name="check"
                  :size="12"
                />
              </button>
              <RouterLink
                class="leaf-link"
                :to="`/book/${selectedBranch.chapter.id}#${section.id}`"
              >
                <span class="leaf-index mono-number">{{ idx + 1 }}</span>
                <span class="leaf-title">{{ section.title }}</span>
                <AppIcon class="leaf-arrow" name="arrow-right" :size="13" />
              </RouterLink>
            </li>
          </ol>

          <footer class="detail-foot">
            <div class="detail-actions">
              <RouterLink
                class="button button-secondary button-small"
                :to="`/book/${selectedBranch.chapter.id}`"
              >
                进入本章学习
              </RouterLink>
              <RouterLink
                class="button button-secondary button-small"
                :to="`/bank/${selectedBranch.chapter.id}/practice`"
              >
                本章练习
              </RouterLink>
            </div>

            <div
              v-if="selectedBranch.metrics.scenes.length"
              class="detail-scenes"
            >
              <span>关联图表</span>
              <RouterLink
                v-for="scene in selectedBranch.metrics.scenes"
                :key="scene.id"
                :to="scene.path"
              >
                {{ scene.shortTitle }}
              </RouterLink>
            </div>
          </footer>
        </section>
      </Transition>
    </div>
  </section>
</template>

<style scoped>
.mindmap-board {
  display: grid;
  gap: 14px;
}

.mindmap-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.mindmap-title-group {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.mindmap-title-group h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 700;
}

.mindmap-meta {
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 500;
}

.mindmap-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.mindmap-legend {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
}

.mindmap-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.mindmap-legend .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.mindmap-legend .dot.done {
  background: var(--forest);
}

.mindmap-legend .dot.active {
  background: var(--mint-pale);
  border: 2px solid var(--forest);
}

.mindmap-legend .dot.idle {
  background: var(--line-strong);
}

.locate-btn {
  min-height: 30px;
  padding: 4px 10px;
  color: var(--forest);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.locate-btn:hover {
  background: var(--mint-pale);
  border-color: var(--mint);
}

.mindmap-canvas {
  padding: 20px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.mindmap-root-wrap {
  display: flex;
  justify-content: center;
}

.mindmap-root {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 7px 18px;
  color: #ffffff;
  background: var(--forest);
  border-radius: 999px;
}

.root-title {
  font-family: var(--font-display);
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.root-stat {
  padding: 2px 8px;
  color: #e6f4f1;
  background: rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.mindmap-trunk-svg {
  display: block;
  width: 100%;
  height: 46px;
}

.trunk-path {
  fill: none;
  stroke: var(--line-strong);
  stroke-width: 1.75;
  vector-effect: non-scaling-stroke;
  transition:
    stroke 180ms ease,
    stroke-width 180ms ease,
    opacity 180ms ease;
}

.trunk-path.lit {
  stroke: var(--branch-color);
  stroke-width: 2.35;
}

.trunk-path.dimmed {
  opacity: 0.38;
}

.trunk-dot {
  fill: var(--line-strong);
  transition:
    fill 180ms ease,
    opacity 180ms ease;
}

.trunk-dot.lit {
  fill: var(--branch-color);
}

.trunk-dot.dimmed {
  opacity: 0.38;
}

.mindmap-columns {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

.mindmap-module {
  display: grid;
  min-width: 0;
  gap: 10px;
}

.module-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 11px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-top: 2.5px solid var(--mod-color);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-xs);
}

.module-dot {
  width: 8px;
  height: 8px;
  flex: none;
  background: var(--mod-color);
  border-radius: 50%;
}

.module-pill h3 {
  min-width: 0;
  flex: 1;
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.module-count {
  flex: none;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.branch-chapters {
  position: relative;
  display: grid;
  gap: 9px;
  padding: 2px 0 2px 13px;
  margin: 0;
  list-style: none;
}

.branch-chapters::before {
  position: absolute;
  top: 0;
  bottom: 18px;
  left: 5px;
  width: 1.5px;
  content: "";
  background: var(--line-strong);
}

.branch-chapter-item {
  position: relative;
  min-width: 0;
}

.branch-chapter-item::before {
  position: absolute;
  top: 22px;
  left: -8px;
  width: 8px;
  height: 1.5px;
  content: "";
  background: var(--line-strong);
}

.chapter-node {
  display: grid;
  width: 100%;
  min-width: 0;
  gap: 8px;
  padding: 10px 11px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease,
    transform 140ms var(--ease-out),
    background-color 140ms ease;
}

.chapter-node:hover {
  border-color: var(--mod-color);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.chapter-node.selected {
  background: var(--mod-soft);
  border-color: var(--mod-color);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--mod-color) 16%, transparent);
}

.chapter-node.state-done {
  border-color: color-mix(in srgb, var(--mod-color) 45%, var(--line));
}

.node-top {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
}

.node-badge {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
}

.chapter-node.state-active .node-badge {
  color: var(--mod-color);
  background: var(--mod-soft);
  border-color: var(--mod-color);
}

.chapter-node.state-done .node-badge {
  color: #ffffff;
  background: var(--mod-color);
  border-color: var(--mod-color);
}

.node-title {
  min-width: 0;
  flex: 1;
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.3;
}

.node-ratio {
  flex: none;
  color: var(--muted);
  font-size: 12px;
}

.branch-detail-panel {
  display: grid;
  gap: 14px;
  padding: 16px 18px;
  margin-top: 16px;
  background: var(--paper-strong);
  border: 1px solid var(--mod-color);
  border-left-width: 3px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.detail-head-copy {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.detail-kicker {
  color: var(--mod-color);
  font-size: 12px;
  font-weight: 700;
}

.detail-head h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.detail-thesis {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
}

.detail-close {
  flex: none;
  min-height: 28px;
  min-block-size: 0;
  padding: 4px 10px;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.detail-close:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.section-leaves {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.section-leaf {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.section-leaf:hover {
  border-color: var(--mod-color);
  background: var(--paper-strong);
}

.section-leaf.mastered {
  background: var(--mod-soft);
  border-color: color-mix(in srgb, var(--mod-color) 40%, var(--line));
}

.leaf-check {
  display: grid;
  width: 20px;
  height: 20px;
  min-height: 0;
  min-block-size: 0;
  aspect-ratio: 1;
  flex: none;
  place-items: center;
  padding: 0;
  color: #ffffff;
  background: var(--paper-strong);
  border: 1.5px solid var(--line-strong);
  border-radius: 50%;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    transform 160ms var(--ease-out);
}

.leaf-check:hover {
  border-color: var(--mod-color);
  transform: scale(1.08);
}

.section-leaf.mastered .leaf-check {
  background: var(--mod-color);
  border-color: var(--mod-color);
  animation: check-pop 220ms var(--ease-out) both;
}

@keyframes check-pop {
  0% {
    transform: scale(0.84);
  }
  55% {
    transform: scale(1.14);
  }
  100% {
    transform: scale(1);
  }
}

.leaf-link {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: baseline;
  gap: 7px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 550;
}

.leaf-index {
  flex: none;
  min-width: 14px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.leaf-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.leaf-arrow {
  flex: none;
  color: var(--muted);
  transition: transform 130ms ease;
}

.leaf-link:hover .leaf-arrow {
  color: var(--mod-color);
  transform: translateX(2px);
}

.detail-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-scenes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 12.5px;
}

.detail-scenes > span {
  color: var(--muted);
  font-weight: 600;
}

.detail-scenes a {
  color: var(--mod-color);
  font-weight: 600;
}

.detail-scenes a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 160ms ease, transform 160ms var(--ease-out);
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 1120px) {
  .mindmap-trunk-svg {
    display: none;
  }

  .mindmap-root-wrap {
    margin-bottom: 14px;
  }

  .mindmap-columns {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .section-leaves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .mindmap-canvas {
    padding: 14px;
  }

  .mindmap-columns,
  .section-leaves {
    grid-template-columns: 1fr;
  }

  .mindmap-legend {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer-fade-enter-active,
  .drawer-fade-leave-active,
  .chapter-node {
    transition: none;
  }
}
</style>
