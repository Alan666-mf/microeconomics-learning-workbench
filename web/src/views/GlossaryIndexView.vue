<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from "vue";
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import {
  glossaryChapters,
  glossaryTerms,
  searchGlossaryTerms,
  shortDefinition
} from "@/data/glossary";

type GlossaryFilter = "all" | "formula" | "chart";

const route = useRoute();
const query = ref("");
const requestedChapter = String(route.query.chapter ?? "");
const chapterId = ref(
  glossaryChapters.some((chapter) => chapter.id === requestedChapter)
    ? requestedChapter
    : "all"
);
const filter = ref<GlossaryFilter>("all");
const currentChapterId = ref("all");
const filters: Array<{ id: GlossaryFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "formula", label: "含公式" },
  { id: "chart", label: "关联图表" }
];

const filteredTerms = computed(() => {
  const results = searchGlossaryTerms(query.value, chapterId.value);
  if (filter.value === "formula") {
    return results.filter((term) => term.formulas.length > 0);
  }
  if (filter.value === "chart") {
    return results.filter((term) => term.relatedSceneIds.length > 0);
  }
  return results;
});

const groupedTerms = computed(() => {
  const groups = new Map<string, typeof glossaryTerms>();
  for (const term of filteredTerms.value) {
    const items = groups.get(term.chapterId) ?? [];
    items.push(term);
    groups.set(term.chapterId, items);
  }
  return Array.from(groups, ([id, terms]) => ({
    chapter: glossaryChapters.find((chapter) => chapter.id === id),
    terms
  }));
});

function chapterCount(id: string): number {
  return id === "all"
    ? glossaryTerms.length
    : glossaryTerms.filter((term) => term.chapterId === id).length;
}

function setFilter(value: string) {
  filter.value = value as GlossaryFilter;
}

function updateCurrentChapter() {
  const groups = Array.from(
    document.querySelectorAll<HTMLElement>("[data-glossary-chapter]")
  );
  if (!groups.length) {
    currentChapterId.value = chapterId.value === "all" ? "all" : chapterId.value;
    return;
  }
  let currentId = groups[0]?.dataset.glossaryChapter ?? "";
  for (const group of groups) {
    if (group.getBoundingClientRect().top <= 160) {
      currentId = group.dataset.glossaryChapter ?? currentId;
    } else {
      break;
    }
  }
  if (chapterId.value !== "all") {
    currentId = chapterId.value;
  }
  currentChapterId.value = currentId || "all";
}

watch(
  () => route.query.chapter,
  (value) => {
    const requested = String(value ?? "");
    chapterId.value = glossaryChapters.some(
      (chapter) => chapter.id === requested
    )
      ? requested
      : "all";
  }
);

watch([query, filter, chapterId], async () => {
  await nextTick();
  updateCurrentChapter();
});

onMounted(() => {
  window.addEventListener("scroll", updateCurrentChapter, { passive: true });
  window.addEventListener("resize", updateCurrentChapter);
  void nextTick(updateCurrentChapter);
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", updateCurrentChapter);
  window.removeEventListener("resize", updateCurrentChapter);
});
</script>

<template>
  <main id="main-content" class="app-page glossary-page">
    <PageHeader
      title="术语库"
    >
      <template #actions>
        <RouterLink class="button button-secondary" to="/reference">知识手册</RouterLink>
        <RouterLink class="button" to="/book">进入整书学习</RouterLink>
      </template>
    </PageHeader>

    <section class="glossary-toolbar" aria-label="术语筛选">
      <label class="search-field">
        <AppIcon class="search-icon" name="search" :size="15" />
        <input
          v-model="query"
          type="search"
          placeholder="搜索术语、英文名或定义"
          aria-label="搜索术语"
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
      <label class="chapter-select">
        <span>章节</span>
        <select v-model="chapterId" aria-label="按章节筛选">
          <option value="all">全部章节</option>
          <option
            v-for="chapter in glossaryChapters"
            :key="chapter.id"
            :value="chapter.id"
          >
            第 {{ chapter.number }} 章 {{ chapter.title }}
          </option>
        </select>
      </label>
      <div class="filter-tabs" role="group" aria-label="术语类型筛选">
        <button
          v-for="item in filters"
          :key="item.id"
          type="button"
          :class="{ active: filter === item.id }"
          @click="setFilter(item.id)"
        >
          {{ item.label }}
        </button>
      </div>
    </section>

    <div class="glossary-layout">
      <aside class="chapter-index" aria-label="章节筛选">
        <button
          data-chapter-id="all"
          type="button"
          :class="{
            active: chapterId === 'all',
            reading: currentChapterId === 'all'
          }"
          @click="chapterId = 'all'"
        >
          <span>全部章节</span>
          <strong>{{ chapterCount("all") }}</strong>
        </button>
        <button
          v-for="chapter in glossaryChapters"
          :key="chapter.id"
          :data-chapter-id="chapter.id"
          type="button"
          :class="{
            active: chapterId === chapter.id,
            reading: currentChapterId === chapter.id
          }"
          @click="chapterId = chapter.id"
        >
          <span>
            <small>第 {{ chapter.number }} 章</small>
            {{ chapter.title }}
          </span>
          <strong>{{ chapterCount(chapter.id) }}</strong>
        </button>
      </aside>

      <section class="glossary-results" aria-live="polite">
        <header class="results-head">
          <div>
            <p>检索结果</p>
            <h2>{{ filteredTerms.length }} 个术语</h2>
          </div>
          <button
            v-if="query || chapterId !== 'all' || filter !== 'all'"
            type="button"
            class="text-link"
            @click="
              query = '';
              chapterId = 'all';
              filter = 'all';
            "
          >
            清除筛选
          </button>
        </header>

        <div v-if="groupedTerms.length" class="term-groups">
          <section
            v-for="group in groupedTerms"
            :key="group.chapter?.id"
            class="term-group"
            :data-glossary-chapter="group.chapter?.id"
          >
            <header>
              <span>第 {{ group.chapter?.number }} 章</span>
              <h3>{{ group.chapter?.title }}</h3>
              <small>{{ group.terms.length }} 个术语</small>
            </header>
            <div class="term-grid">
              <RouterLink
                v-for="term in group.terms"
                :key="term.id"
                class="term-card"
                :to="{ name: 'glossary-term', params: { termId: term.id } }"
              >
                <span class="term-number">{{ String(term.number).padStart(3, "0") }}</span>
                <span class="term-copy">
                  <strong>{{ term.title }}</strong>
                  <small><RichMathText :text="term.english" /></small>
                  <span><RichMathText :text="shortDefinition(term)" /></span>
                </span>
                <span class="term-meta">
                  <span v-if="term.formulas.length">公式 {{ term.formulas.length }}</span>
                  <span>图表 {{ term.relatedSceneIds.length }}</span>
                </span>
              </RouterLink>
            </div>
          </section>
        </div>

        <div v-else class="empty-results">
          <strong>没有匹配的术语</strong>
          <p>尝试缩短关键词，或切换到全部章节。</p>
          <button
            type="button"
            class="button button-secondary"
            @click="
              query = '';
              chapterId = 'all';
              filter = 'all';
            "
          >
            清除筛选
          </button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.glossary-page {
  max-width: var(--content-max);
}

.glossary-toolbar {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(180px, 240px) auto;
  gap: 10px;
  align-items: end;
  padding: 15px;
  margin-top: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.search-field {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.search-field:focus-within {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.search-icon {
  flex: none;
  color: var(--muted);
  transition:
    color 140ms ease,
    transform 160ms var(--ease-out);
}

.search-field:focus-within .search-icon {
  color: var(--forest);
  transform: rotate(-4deg) scale(1.04);
}

.search-field input {
  min-width: 0;
  flex: 1;
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  outline: 0;
  font-size: 14px;
}

.search-field button {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 18px;
}

.chapter-select {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.chapter-select > span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chapter-select select {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 8px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.filter-tabs {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  padding: 3px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.filter-tabs button {
  min-height: 36px;
  padding: 5px 10px;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  transition:
    color 140ms ease,
    background-color 140ms ease;
}

.filter-tabs button:hover {
  color: var(--ink);
}

.filter-tabs button.active {
  transform: translateY(-1px);
}

.filter-tabs button.active {
  color: var(--ink);
  background: var(--paper-strong);
  box-shadow: 0 1px 3px rgba(22, 30, 26, 0.08);
  font-weight: 650;
}

.glossary-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  margin-top: 16px;
}

.chapter-index {
  position: sticky;
  top: 18px;
  display: grid;
  overflow: hidden;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-index button {
  position: relative;
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  color: var(--ink-soft);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  text-align: left;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    padding-left 140ms var(--ease-out);
}

.chapter-index button::before {
  position: absolute;
  left: 0;
  width: 0;
  height: 22px;
  content: "";
  background: var(--forest);
  border-radius: 0 99px 99px 0;
  transition: width 160ms var(--ease-out);
}

.chapter-index button:last-child {
  border-bottom: 0;
}

.chapter-index button:hover,
.chapter-index button.active {
  color: var(--ink);
  background: var(--surface-muted);
  padding-left: 14px;
}

.chapter-index button.reading::before {
  width: 3px;
}

.chapter-index button > span {
  display: grid;
  min-width: 0;
  gap: 2px;
  font-size: 12.5px;
  line-height: 1.35;
}

.chapter-index small {
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}

.chapter-index strong {
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.results-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
  padding: 0 0 10px;
  border-bottom: 1px solid var(--line);
}

.results-head p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.results-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
}

.term-groups {
  display: grid;
  gap: 24px;
  margin-top: 15px;
}

.term-group > header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-bottom: 8px;
}

.term-group > header span,
.term-group > header small {
  color: var(--muted);
  font-size: 12px;
}

.term-group > header h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.term-group > header small {
  margin-left: auto;
}

.term-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.term-card {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  gap: 9px;
  min-width: 0;
  padding: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 10px;
  transition:
    border-color 130ms ease,
    box-shadow 130ms ease,
    transform 130ms ease;
}

.term-card:hover {
  border-color: var(--forest);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.term-number {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.term-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.term-copy strong {
  color: var(--ink);
  font-size: 14.5px;
  line-height: 1.35;
}

.term-copy small {
  overflow: hidden;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.term-copy > span {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 3px;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.term-meta {
  display: flex;
  grid-column: 2;
  flex-wrap: wrap;
  gap: 5px;
}

.term-meta span {
  padding: 2px 7px;
  color: var(--muted);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.empty-results {
  display: grid;
  justify-items: start;
  gap: 8px;
  padding: 38px 20px;
  margin-top: 16px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.empty-results strong {
  font-family: var(--font-display);
  font-size: 22px;
}

.empty-results p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

@media (max-width: 900px) {
  .glossary-toolbar {
    grid-template-columns: 1fr 220px;
  }

  .filter-tabs {
    grid-column: 1 / -1;
    width: max-content;
  }

  .glossary-layout {
    grid-template-columns: 1fr;
  }

  .chapter-index {
    position: static;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .chapter-index button {
    border-right: 1px solid var(--line);
  }
}

@media (max-width: 640px) {
  .glossary-toolbar {
    grid-template-columns: 1fr;
  }

  .filter-tabs {
    grid-column: auto;
    width: 100%;
    overflow-x: auto;
  }

  .chapter-index {
    grid-template-columns: 1fr 1fr;
  }

  .term-grid {
    grid-template-columns: 1fr;
  }
}
</style>
