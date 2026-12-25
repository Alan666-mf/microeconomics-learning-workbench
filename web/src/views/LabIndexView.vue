<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import SceneThumbnail from "@/components/SceneThumbnail.vue";
import { catalogChapterById } from "@/data/contentCatalog";
import { findBankChapter } from "@/data/questions";
import { scenes, type SceneMeta } from "@/data/scenes";
import { useProgressStore } from "@/stores/progress";

const progress = useProgressStore();
const query = ref("");
const activeChapter = ref("all");

const chapterGroups = computed(() => {
  const groups = new Map<string, SceneMeta[]>();
  for (const scene of scenes) {
    const items = groups.get(scene.chapterId) ?? [];
    items.push(scene);
    groups.set(scene.chapterId, items);
  }
  return Array.from(groups, ([chapterId, items]) => {
    const content = catalogChapterById.get(chapterId);
    const bankChapter = findBankChapter(chapterId);
    return {
      chapterId,
      chapterNumber: items[0]?.chapterNumber ?? 0,
      chapter: items[0]?.chapter ?? "",
      title: content?.title ?? items[0]?.chapter ?? "",
      accent: bankChapter?.accent ?? items[0]?.accent ?? "var(--forest)",
      accentSoft: bankChapter?.accentSoft ?? items[0]?.accentSoft ?? "var(--mint-pale)",
      items
    };
  });
});

const filteredGroups = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase("zh-CN");
  return chapterGroups.value
    .filter(
      (group) =>
        activeChapter.value === "all" ||
        group.chapterId === activeChapter.value
    )
    .map((group) => ({
      ...group,
      items: group.items.filter((scene) => {
        if (!keyword) {
          return true;
        }
        return [
          scene.title,
          scene.shortTitle,
          scene.kicker,
          scene.summary,
          scene.concepts.join(" ")
        ]
          .join(" ")
          .toLocaleLowerCase("zh-CN")
          .includes(keyword);
      })
    }))
    .filter((group) => group.items.length > 0);
});

const resultCount = computed(() =>
  filteredGroups.value.reduce((total, group) => total + group.items.length, 0)
);

const masteredCharts = computed(() => progress.masteredCountByType("chart"));

function clearFilters() {
  query.value = "";
  activeChapter.value = "all";
}
</script>

<template>
  <main id="main-content" class="app-page lab-page">
    <PageHeader title="图表">
      <template #meta>
        <p class="lab-mastery-inline mono-number">
          已掌握 {{ masteredCharts }} / {{ scenes.length }}
        </p>
      </template>
    </PageHeader>

    <section class="lab-toolbar" aria-label="图表筛选">
      <label class="search-field">
        <AppIcon class="search-icon" name="search" :size="15" />
        <input
          v-model="query"
          type="search"
          placeholder="搜索标题、概念或主题"
          aria-label="搜索图表"
        >
        <button
          v-if="query"
          type="button"
          aria-label="清除搜索"
          @click="query = ''"
        >
          <AppIcon name="close" :size="14" />
        </button>
      </label>

      <label class="chapter-select-wrap">
        <select
          v-model="activeChapter"
          class="chapter-select"
          aria-label="按章节筛选"
        >
          <option value="all">全部章节</option>
          <option
            v-for="group in chapterGroups"
            :key="group.chapterId"
            :value="group.chapterId"
          >
            第 {{ group.chapterNumber }} 章 {{ group.title }}
          </option>
        </select>
      </label>

      <span class="result-count mono-number">{{ resultCount }} 张</span>
    </section>

    <div v-if="filteredGroups.length" class="chapter-stack">
      <section
        v-for="group in filteredGroups"
        :key="group.chapterId"
        class="chapter-block"
        :style="{
          '--chapter-accent': group.accent,
          '--chapter-soft': group.accentSoft
        }"
        :aria-labelledby="`lab-${group.chapterId}`"
      >
        <header class="chapter-head">
          <div class="chapter-head-title">
            <span class="chapter-badge">第 {{ group.chapterNumber }} 章</span>
            <h2 :id="`lab-${group.chapterId}`">{{ group.title }}</h2>
          </div>
          <span class="mono-number">{{ group.items.length }} 张</span>
        </header>

        <ol class="lab-scene-list">
          <li v-for="scene in group.items" :key="scene.id">
            <RouterLink class="lab-scene-row" :to="scene.path">
              <div class="scene-thumb-wrap">
                <SceneThumbnail :scene-id="scene.id" />
                <span class="scene-index mono-number">{{ scene.number }}</span>
                <span
                  v-if="progress.isMastered('chart', scene.id)"
                  class="scene-status-badge mastered"
                >
                  已掌握
                </span>
                <span
                  v-else-if="progress.isVisited(scene.id)"
                  class="scene-status-badge visited"
                >
                  已查看
                </span>
              </div>
              <div class="scene-copy">
                <strong class="scene-title">{{ scene.shortTitle }}</strong>
                <span class="scene-summary">{{ scene.kicker }}</span>
              </div>
            </RouterLink>
          </li>
        </ol>
      </section>
    </div>

    <section v-else class="empty-lab">
      <strong>没有匹配的图表</strong>
      <p>尝试使用更短的关键词，或切换到全部章节。</p>
      <button type="button" class="button button-secondary" @click="clearFilters">
        清除筛选
      </button>
    </section>
  </main>
</template>

<style scoped>
.lab-page {
  max-width: var(--content-max);
}

.lab-mastery-inline {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.lab-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  margin-top: 12px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

.search-field {
  display: flex;
  flex: 1 1 260px;
  max-width: 360px;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.search-field:focus-within {
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.search-icon {
  flex: none;
  color: var(--muted);
}

.search-field input {
  min-width: 0;
  flex: 1;
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  outline: 0;
  font-size: 13.5px;
}

.search-field button {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.chapter-select-wrap {
  display: inline-flex;
  flex: 0 1 260px;
}

.chapter-select {
  width: 100%;
  min-height: 38px;
  padding: 0 10px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13.5px;
}

.chapter-select:focus-visible {
  outline: none;
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.result-count {
  margin-left: auto;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
}

.chapter-stack {
  display: grid;
  gap: 20px;
  margin-top: 18px;
}

.chapter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}

.chapter-head-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.chapter-badge {
  flex: none;
  color: var(--chapter-accent, var(--forest));
  font-size: 12px;
  font-weight: 700;
}

.chapter-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.chapter-head > span {
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.lab-scene-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding: 10px 0 0;
  margin: 0;
  list-style: none;
}

.lab-scene-list > li {
  display: flex;
  min-width: 0;
}

.lab-scene-row {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  gap: 8px;
  padding: 9px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-top: 2px solid var(--chapter-accent, var(--forest));
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-xs);
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease,
    transform 140ms var(--ease-out);
}

.lab-scene-row:hover {
  border-color: var(--chapter-accent, var(--forest));
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.scene-thumb-wrap {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface-muted);
}

.scene-index {
  position: absolute;
  top: 6px;
  left: 6px;
  display: grid;
  min-width: 24px;
  height: 22px;
  padding: 0 5px;
  place-items: center;
  color: var(--ink);
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 650;
}

.scene-status-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.scene-status-badge.visited {
  color: var(--ink-soft);
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid var(--line);
}

.scene-status-badge.mastered {
  color: var(--profit);
  background: var(--profit-soft);
  border: 1px solid rgba(21, 128, 61, 0.2);
}

.scene-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.scene-title {
  overflow: hidden;
  font-family: var(--font-display);
  font-size: 16.5px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-summary {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-lab {
  display: grid;
  justify-items: start;
  gap: 8px;
  padding: 40px 0;
}

.empty-lab strong {
  font-family: var(--font-display);
  font-size: 20px;
}

.empty-lab p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

@media (max-width: 1180px) {
  .lab-scene-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .lab-toolbar {
    flex-wrap: wrap;
  }

  .search-field {
    max-width: none;
    flex-basis: 100%;
  }

  .chapter-select-wrap {
    flex: 1 1 auto;
  }

  .lab-scene-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .lab-scene-list {
    grid-template-columns: 1fr;
  }
}
</style>
