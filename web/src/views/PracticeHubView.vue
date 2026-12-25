<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
import { bankChapters, bankQuestions } from "@/data/questions";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";
import { useQuestionBankStore } from "@/stores/questionBank";
import {
  defaultCustomPracticeConfig,
  filterCustomPracticePool,
  serializeCustomPracticeQuery,
  type CustomPracticeConfig,
  type CustomPracticeLimit,
  type CustomPracticeOrder,
  type CustomPracticeScope,
  type CustomPracticeType
} from "@/utils/customPractice";

const router = useRouter();
const auth = useAuthStore();
const learningData = useLearningDataStore();
const bank = useQuestionBankStore();

const BUILDER_STORAGE_KEY = "mw_custom_practice_prefs_v1";

function loadBuilderPrefs(): CustomPracticeConfig {
  const defaults = defaultCustomPracticeConfig();
  if (typeof window === "undefined") {
    return defaults;
  }
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(BUILDER_STORAGE_KEY) ?? "null"
    ) as Partial<CustomPracticeConfig> | null;
    if (!raw) {
      return defaults;
    }
    const validIds = new Set(bankChapters.map((item) => item.id));
    const chapters = Array.isArray(raw.chapters)
      ? raw.chapters.filter((id) => typeof id === "string" && validIds.has(id))
      : defaults.chapters;
    return {
      chapters,
      order: raw.order === "ordered" ? "ordered" : "shuffle",
      scope:
        raw.scope === "unanswered" ||
        raw.scope === "mistakes" ||
        raw.scope === "starred"
          ? raw.scope
          : "all",
      type:
        raw.type === "single" || raw.type === "judge" ? raw.type : "all",
      limit:
        raw.limit === "10" ||
        raw.limit === "20" ||
        raw.limit === "30" ||
        raw.limit === "all"
          ? raw.limit
          : "20"
    };
  } catch {
    return defaults;
  }
}

const initialBuilder = loadBuilderPrefs();
const builderOpen = ref(false);
const selectedChapterIds = ref<string[]>(initialBuilder.chapters);
const customOrder = ref<CustomPracticeOrder>(initialBuilder.order);
const customScope = ref<CustomPracticeScope>(initialBuilder.scope);
const customType = ref<CustomPracticeType>(initialBuilder.type);
const customLimit = ref<CustomPracticeLimit>(initialBuilder.limit);

const customConfig = computed<CustomPracticeConfig>(() => ({
  chapters: selectedChapterIds.value,
  order: customOrder.value,
  scope: customScope.value,
  type: customType.value,
  limit: customLimit.value
}));

const answeredIdSet = computed(() => new Set(Object.keys(bank.latestAnswers)));
const wrongIdSet = computed(
  () => new Set(bank.wrongQuestions.map((question) => question.id))
);
const starredIdSet = computed(() => new Set(bank.starredQuestionIds));

const customPoolCount = computed(
  () =>
    filterCustomPracticePool(customConfig.value, {
      answeredIds: answeredIdSet.value,
      wrongIds: wrongIdSet.value,
      starredIds: starredIdSet.value
    }).length
);

const customPlannedCount = computed(() => {
  if (customLimit.value === "all") {
    return customPoolCount.value;
  }
  const limitNum = Number.parseInt(customLimit.value, 10) || 20;
  return Math.min(customPoolCount.value, limitNum);
});

watch(
  customConfig,
  (next) => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      window.localStorage.setItem(BUILDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  },
  { deep: true }
);

function toggleBuilderChapter(chapterId: string) {
  if (selectedChapterIds.value.includes(chapterId)) {
    selectedChapterIds.value = selectedChapterIds.value.filter(
      (id) => id !== chapterId
    );
  } else {
    selectedChapterIds.value = [...selectedChapterIds.value, chapterId];
  }
}

function selectAllBuilderChapters() {
  selectedChapterIds.value = bankChapters.map((chapter) => chapter.id);
}

function invertBuilderChapters() {
  const current = new Set(selectedChapterIds.value);
  selectedChapterIds.value = bankChapters
    .map((chapter) => chapter.id)
    .filter((id) => !current.has(id));
}

function clearBuilderChapters() {
  selectedChapterIds.value = [];
}

function startCustomPractice() {
  if (customPoolCount.value === 0) {
    return;
  }
  void router.push({
    path: "/practice/custom",
    query: serializeCustomPracticeQuery(customConfig.value)
  });
}

const summary = computed(() => {
  const local = bank.practiceSummary;
  const server = auth.isAuthenticated
    ? learningData.data?.practiceSummary
    : null;
  if (!server) {
    return local;
  }
  return {
    ...local,
    total: server.total,
    answered: server.answered,
    correct: server.correct,
    wrong: server.wrong,
    accuracy: server.accuracy,
    completed: learningData.data?.stats?.attempts ?? local.completed
  };
});

function chapterStats(chapterId: string) {
  const serverChapter = auth.isAuthenticated
    ? learningData.data?.practiceSummary?.chapters.find(
        (chapter) => chapter.chapterId === chapterId
      )
    : null;
  return serverChapter ?? bank.chapterPracticeStats(chapterId);
}

const chapterRows = computed(() =>
  bankChapters.map((chapter) => {
    const stats = chapterStats(chapter.id);
    const percent = stats.total
      ? Math.round((stats.answered / stats.total) * 100)
      : 0;
    return {
      chapter,
      stats,
      percent
    };
  })
);

const nextChapter = computed(
  () =>
    chapterRows.value.find(({ stats }) => stats.answered < stats.total)
      ?.chapter ?? bankChapters[0]
);
const recentAttempt = computed(() => {
  const recent = summary.value.recent;
  return recent && bankChapters.some((chapter) => chapter.id === recent.chapterId)
    ? recent
    : null;
});
const continueChapter = computed(
  () =>
    (recentAttempt.value
      ? bankChapters.find(
          (chapter) => chapter.id === recentAttempt.value?.chapterId
        )
      : undefined) ?? nextChapter.value
);
const continueTarget = computed(
  () => `/bank/${continueChapter.value.id}/practice`
);
const progressPercent = computed(() =>
  summary.value.total
    ? Math.round((summary.value.answered / summary.value.total) * 100)
    : 0
);

function chapterDigits(chapterId: string): string {
  return (chapterId.match(/\d+/)?.[0] ?? "").padStart(2, "0");
}

onMounted(() => {
  void learningData.load();
});
</script>

<template>
  <main id="main-content" class="app-page practice-hub-page">
    <PageHeader title="练习">
      <template #actions>
        <button
          type="button"
          class="button button-secondary"
          :aria-expanded="builderOpen"
          aria-controls="custom-builder-panel"
          @click="builderOpen = !builderOpen"
        >
          <AppIcon name="settings" :size="15" />
          {{ builderOpen ? "收起自选组卷" : "自选组卷" }}
        </button>
      </template>
    </PageHeader>

    <section class="practice-summary-bar" aria-label="练习汇总">
      <div class="summary-top">
        <div class="summary-metrics" role="list">
          <span role="listitem">
            已作答 <strong class="mono-number">{{ summary.answered }} / {{ summary.total }}</strong>
          </span>
          <span role="listitem">
            正确率 <strong class="mono-number">{{ summary.accuracy }}%</strong>
          </span>
          <span role="listitem">
            错题 <strong class="mono-number">{{ summary.wrong }}</strong>
          </span>
          <span role="listitem">
            收藏 <strong class="mono-number">{{ summary.starred }}</strong>
          </span>
          <span role="listitem" class="summary-bank-total">
            共 {{ bankQuestions.length }} 题
          </span>
        </div>

        <RouterLink
          class="button summary-continue"
          :class="{ 'button-secondary': builderOpen }"
          :to="continueTarget"
        >
          {{ recentAttempt ? "继续练习" : "开始练习" }}：{{ continueChapter.shortTitle }}
          <AppIcon name="arrow-right" :size="14" />
        </RouterLink>
      </div>

      <ProgressMeter :value="progressPercent" aria-label="自动判分题作答进度" />

      <div class="review-actions" aria-label="专项复习">
        <RouterLink
          v-if="summary.wrong > 0"
          class="button button-secondary review-btn"
          to="/practice/mistakes"
        >
          <AppIcon name="warning" :size="15" />
          错题重练（{{ summary.wrong }}）
        </RouterLink>
        <button
          v-else
          type="button"
          class="button button-secondary review-btn"
          disabled
          title="完成练习并出现错题后可重练"
        >
          <AppIcon name="warning" :size="15" />
          错题重练（暂无错题）
        </button>

        <RouterLink
          v-if="summary.starred > 0"
          class="button button-secondary review-btn"
          to="/practice/starred"
        >
          <AppIcon name="bookmark" :size="15" />
          收藏练习（{{ summary.starred }}）
        </RouterLink>
        <button
          v-else
          type="button"
          class="button button-secondary review-btn"
          disabled
          title="在练习或题目页收藏题目后可练习"
        >
          <AppIcon name="bookmark" :size="15" />
          收藏练习（暂无收藏）
        </button>
      </div>
    </section>

    <section
      v-if="builderOpen"
      id="custom-builder-panel"
      class="custom-builder"
      aria-labelledby="custom-builder-title"
    >
      <header class="builder-head">
        <div>
          <h2 id="custom-builder-title">自选组卷</h2>
          <span>请在下方章节列表勾选章节，已选 {{ selectedChapterIds.length }} / {{ bankChapters.length }} 章</span>
        </div>
        <div class="builder-bulk-actions">
          <button type="button" @click="selectAllBuilderChapters">全选</button>
          <button type="button" @click="invertBuilderChapters">反选</button>
          <button type="button" @click="clearBuilderChapters">清空</button>
        </div>
      </header>

      <div class="builder-options">
        <div class="builder-field">
          <span>出题顺序</span>
          <div class="builder-pills" role="group" aria-label="出题顺序">
            <button
              type="button"
              :class="{ active: customOrder === 'shuffle' }"
              @click="customOrder = 'shuffle'"
            >
              随机乱序
            </button>
            <button
              type="button"
              :class="{ active: customOrder === 'ordered' }"
              @click="customOrder = 'ordered'"
            >
              按章顺序
            </button>
          </div>
        </div>

        <div class="builder-field">
          <span>题目来源</span>
          <div class="builder-pills" role="group" aria-label="题目来源">
            <button
              type="button"
              :class="{ active: customScope === 'all' }"
              @click="customScope = 'all'"
            >
              全部
            </button>
            <button
              type="button"
              :class="{ active: customScope === 'unanswered' }"
              @click="customScope = 'unanswered'"
            >
              未作答
            </button>
            <button
              type="button"
              :class="{ active: customScope === 'mistakes' }"
              @click="customScope = 'mistakes'"
            >
              错题
            </button>
            <button
              type="button"
              :class="{ active: customScope === 'starred' }"
              @click="customScope = 'starred'"
            >
              已收藏
            </button>
          </div>
        </div>

        <div class="builder-field">
          <span>题型</span>
          <div class="builder-pills" role="group" aria-label="题型">
            <button
              type="button"
              :class="{ active: customType === 'all' }"
              @click="customType = 'all'"
            >
              全部
            </button>
            <button
              type="button"
              :class="{ active: customType === 'single' }"
              @click="customType = 'single'"
            >
              单选
            </button>
            <button
              type="button"
              :class="{ active: customType === 'judge' }"
              @click="customType = 'judge'"
            >
              判断
            </button>
          </div>
        </div>

        <div class="builder-field">
          <span>题数</span>
          <div class="builder-pills" role="group" aria-label="题数">
            <button
              type="button"
              :class="{ active: customLimit === '10' }"
              @click="customLimit = '10'"
            >
              10 题
            </button>
            <button
              type="button"
              :class="{ active: customLimit === '20' }"
              @click="customLimit = '20'"
            >
              20 题
            </button>
            <button
              type="button"
              :class="{ active: customLimit === '30' }"
              @click="customLimit = '30'"
            >
              30 题
            </button>
            <button
              type="button"
              :class="{ active: customLimit === 'all' }"
              @click="customLimit = 'all'"
            >
              全部
            </button>
          </div>
        </div>
      </div>

      <footer class="builder-foot">
        <p class="builder-status">
          <template v-if="customPoolCount > 0">
            匹配 <strong class="mono-number">{{ customPoolCount }}</strong> 题，本次抽取
            <strong class="mono-number">{{ customPlannedCount }}</strong> 题
          </template>
          <template v-else>
            当前条件下无匹配题目，请调整勾选章节或筛选范围
          </template>
        </p>
        <button
          type="button"
          class="button"
          :disabled="customPoolCount === 0"
          @click="startCustomPractice"
        >
          开始自选组卷
          <AppIcon name="arrow-right" :size="15" />
        </button>
      </footer>
    </section>

    <section class="chapter-section" aria-labelledby="chapter-practice-title">
      <header class="chapter-section-head">
        <h2 id="chapter-practice-title">分章练习</h2>
        <span>{{ bankChapters.length }} 章</span>
      </header>

      <ol class="chapter-list">
        <li
          v-for="{ chapter, stats, percent } in chapterRows"
          :key="chapter.id"
          class="chapter-item"
          :class="{
            'is-selectable': builderOpen,
            'is-selected': builderOpen && selectedChapterIds.includes(chapter.id)
          }"
          :style="{ '--chapter-accent': chapter.accent }"
        >
          <label
            v-if="builderOpen"
            class="chapter-check"
            :aria-label="`选择第 ${chapterDigits(chapter.id)} 章 ${chapter.title}`"
          >
            <input
              type="checkbox"
              :checked="selectedChapterIds.includes(chapter.id)"
              @change="toggleBuilderChapter(chapter.id)"
            >
          </label>

          <span class="chapter-num mono-number">{{ chapterDigits(chapter.id) }}</span>

          <div class="chapter-info">
            <div class="chapter-title-row">
              <h3>{{ chapter.title }}</h3>
              <span class="chapter-total mono-number">{{ chapter.questionIds.length }} 题</span>
            </div>
            <div class="chapter-progress-line">
              <ProgressMeter :value="percent" :color="chapter.accent" size="sm" />
              <span class="chapter-stat mono-number">
                已练 {{ stats.answered }}/{{ stats.total }}
                <template v-if="stats.wrong"> 错题 {{ stats.wrong }}</template>
              </span>
            </div>
          </div>

          <div class="chapter-actions">
            <RouterLink
              class="button button-secondary button-small"
              :to="`/bank/${chapter.id}/practice`"
            >
              {{ stats.answered > 0 ? "继续练习" : "开始练习" }}
            </RouterLink>
            <RouterLink
              class="chapter-text-link"
              :to="`/bank/${chapter.id}/questions`"
            >
              题目
            </RouterLink>
            <RouterLink
              class="chapter-text-link"
              :to="`/bank/${chapter.id}/exam`"
            >
              测试
            </RouterLink>
          </div>
        </li>
      </ol>
    </section>
  </main>
</template>

<style scoped>
.practice-hub-page {
  max-width: var(--content-max);
}

.practice-summary-bar {
  display: grid;
  gap: 14px;
  padding: 18px 20px;
  margin-top: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-xs);
}

.summary-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 18px;
}

.summary-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 0;
  color: var(--ink-soft);
  font-size: 13.5px;
}

.summary-metrics > span {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
}

.summary-metrics > span + span {
  padding-left: 12px;
  margin-left: 12px;
  border-left: 1px solid var(--line);
}

.summary-metrics strong {
  color: var(--ink);
  font-size: 14.5px;
}

.summary-bank-total {
  color: var(--muted);
  font-size: 12.5px;
}

.summary-continue {
  min-height: 38px;
  padding: 7px 14px;
  font-size: 13px;
}

.review-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.review-btn {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 12.5px;
}

.review-btn:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.custom-builder {
  display: grid;
  gap: 14px;
  padding: 18px 20px;
  margin-top: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--forest);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.builder-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.builder-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.builder-head span {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: 12.5px;
}

.builder-bulk-actions {
  display: inline-flex;
  gap: 6px;
}

.builder-bulk-actions button {
  min-height: 30px;
  padding: 3px 10px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.builder-bulk-actions button:hover {
  color: var(--forest);
  border-color: var(--forest);
}

.builder-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.builder-field {
  display: grid;
  gap: 6px;
  align-content: start;
}

.builder-field > span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.builder-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.builder-pills button {
  min-height: 30px;
  padding: 3px 10px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.builder-pills button.active {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.builder-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.builder-status {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
}

.chapter-section {
  margin-top: 24px;
}

.chapter-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.chapter-section-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.chapter-section-head span {
  color: var(--muted);
  font-size: 12.5px;
}

.chapter-list {
  display: grid;
  gap: 8px;
  padding: 12px 0 0;
  margin: 0;
  list-style: none;
}

.chapter-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-left: 3px solid var(--chapter-accent, var(--forest));
  border-radius: var(--radius-md);
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.chapter-item.is-selected {
  background: var(--mint-pale);
  border-color: var(--mint);
  border-left-color: var(--forest);
}

.chapter-check {
  display: grid;
  place-items: center;
  flex: none;
  cursor: pointer;
}

.chapter-check input {
  width: 17px;
  height: 17px;
  accent-color: var(--forest);
  cursor: pointer;
}

.chapter-num {
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  color: var(--chapter-accent, var(--forest));
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 700;
}

.chapter-info {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 6px;
}

.chapter-title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.chapter-title-row h3 {
  margin: 0;
  overflow: hidden;
  font-family: var(--font-display);
  font-size: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-total {
  flex: none;
  color: var(--muted);
  font-size: 12px;
}

.chapter-progress-line {
  display: grid;
  grid-template-columns: minmax(80px, 220px) auto;
  align-items: center;
  gap: 10px;
}

.chapter-stat {
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.chapter-actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 12px;
}

.chapter-text-link {
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: color 130ms ease;
}

.chapter-text-link:hover {
  color: var(--forest);
}

@media (max-width: 960px) {
  .builder-options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .chapter-item {
    flex-wrap: wrap;
    gap: 10px 12px;
  }

  .chapter-info {
    flex-basis: calc(100% - 60px);
  }

  .chapter-progress-line {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .chapter-actions {
    width: 100%;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }

  .builder-options {
    grid-template-columns: 1fr;
  }
}
</style>
