<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import FormulaText from "@/components/FormulaText.vue";
import ExerciseSolutionVisual from "@/components/ExerciseSolutionVisual.vue";
import ContentReportButton from "@/components/ContentReportButton.vue";
import {
  catalogQuestionTypeLabels,
  type CatalogQuestionType
} from "@/data/contentCatalog";
import {
  findBankChapter,
  getChapterQuestions,
  isAutomaticallyGraded
} from "@/data/questions";
import { getScene } from "@/data/scenes";
import { useQuestionBankStore } from "@/stores/questionBank";

type FilterType = "all" | CatalogQuestionType;
type MasteryTab = "all" | "wrong" | "starred";

const route = useRoute();
const bank = useQuestionBankStore();
const chapter = computed(() =>
  findBankChapter(String(route.params.chapter ?? ""))
);
const filter = ref<FilterType>("all");
const masteryFilter = ref<MasteryTab>("all");
const searchQuery = ref("");
const allExpanded = ref(false);
const openSolutionIds = ref<string[]>([]);
const solutionSteps = reactive<Record<string, number>>({});
const wrongIdSet = computed(() => new Set(bank.wrongQuestions.map((item) => item.id)));
const allQuestions = computed(() =>
  chapter.value ? getChapterQuestions(chapter.value.id) : []
);
const questions = computed(() => {
  const keyword = searchQuery.value.trim().toLocaleLowerCase("zh-CN");
  return allQuestions.value.filter((question) => {
    if (filter.value !== "all" && question.type !== filter.value) {
      return false;
    }
    if (masteryFilter.value === "wrong" && !wrongIdSet.value.has(question.id)) {
      return false;
    }
    if (masteryFilter.value === "starred" && !bank.isStarred(question.id)) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    const haystack = [
      question.stem,
      question.answerText,
      question.explanation,
      ...question.topics
    ]
      .join(" ")
      .toLocaleLowerCase("zh-CN");
    return haystack.includes(keyword);
  });
});

function countByType(type: FilterType): number {
  if (type === "all") {
    return allQuestions.value.length;
  }
  return allQuestions.value.filter((item) => item.type === type).length;
}

function toggleExpandAll() {
  allExpanded.value = !allExpanded.value;
  const list = document.querySelectorAll<HTMLDetailsElement>(".library-list details");
  list.forEach((element) => {
    element.open = allExpanded.value;
  });
}

function resetLibraryFilters() {
  filter.value = "all";
  masteryFilter.value = "all";
  searchQuery.value = "";
}
const relatedScenes = computed(() =>
  chapter.value
    ? chapter.value.sceneIds.map((sceneId) => getScene(sceneId))
    : []
);
const objectiveCount = computed(
  () => allQuestions.value.filter(isAutomaticallyGraded).length
);

const filters: Array<{ value: FilterType; label: string }> = [
  { value: "all", label: "全部" },
  { value: "single", label: "单项选择" },
  { value: "judge", label: "判断" },
  { value: "term", label: "名词解释" },
  { value: "short", label: "简答" },
  { value: "calculation", label: "计算" }
];

function optionKey(question: ReturnType<typeof getChapterQuestions>[number]) {
  return question.type === "single" || question.type === "judge"
    ? question.answer
    : null;
}

function hasVisibleSolution(questionId: string): boolean {
  return openSolutionIds.value.includes(questionId);
}

function toggleSolution(questionId: string) {
  openSolutionIds.value = hasVisibleSolution(questionId)
    ? openSolutionIds.value.filter((id) => id !== questionId)
    : [...openSolutionIds.value, questionId];
}

function activeSolutionStep(questionId: string): number {
  return solutionSteps[questionId] ?? 0;
}

function setSolutionStep(questionId: string, index: number) {
  solutionSteps[questionId] = index;
}

function solutionButtonLabel(question: ReturnType<typeof getChapterQuestions>[number]) {
  const hasSteps = Boolean(question.solutionSteps?.length);
  if (hasVisibleSolution(question.id)) {
    return hasSteps ? "收起分步解析" : "收起参考答案";
  }
  return hasSteps ? "查看分步解析" : "查看参考答案";
}

async function openHashQuestion() {
  await nextTick();
  const id = route.hash.replace(/^#/, "");
  if (!id) {
    return;
  }
  const details = document.getElementById(id) as HTMLDetailsElement | null;
  if (details) {
    details.open = true;
    details.scrollIntoView({ block: "start" });
  }
}

onMounted(openHashQuestion);
watch(() => route.hash, openHashQuestion);
</script>

<template>
  <main v-if="chapter" id="main-content" class="app-page question-library-page">
    <PageHeader
      :label="`练习 / ${chapter.number}`"
      :title="chapter.title"
      :lead="`共 ${allQuestions.length} 道题，其中 ${objectiveCount} 道可用于自动判分的练习与测试。`"
    >
      <template #actions>
        <RouterLink class="button button-secondary" :to="`/bank/${chapter.id}/practice`">
          开始章节练习
        </RouterLink>
        <RouterLink class="button" :to="`/bank/${chapter.id}/exam`">
          开始章节测试
        </RouterLink>
      </template>
    </PageHeader>

    <section
      v-if="chapter.description || relatedScenes.length"
      class="chapter-brief"
      :style="{ '--chapter-accent': chapter.accent }"
      aria-label="章节说明与相关图表"
    >
      <p v-if="chapter.description" class="chapter-desc">{{ chapter.description }}</p>
      <div v-if="relatedScenes.length" class="chapter-scenes">
        <span>相关图表</span>
        <RouterLink
          v-for="scene in relatedScenes"
          :key="scene.id"
          :to="scene.path"
        >
          {{ scene.shortTitle }}
        </RouterLink>
      </div>
    </section>

    <section class="library-controls" aria-label="题库筛选与搜索">
      <div class="library-search-row">
        <label class="library-search-box">
          <AppIcon name="search" :size="15" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="搜索本章题干、知识点或解析关键词"
            aria-label="搜索本章题目"
          >
          <button
            v-if="searchQuery"
            type="button"
            class="search-clear"
            aria-label="清空搜索"
            @click="searchQuery = ''"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </label>

        <div class="library-quick-tools">
          <div class="status-pills" role="group" aria-label="状态筛选">
            <button
              type="button"
              :class="{ active: masteryFilter === 'all' }"
              @click="masteryFilter = 'all'"
            >
              全部
            </button>
            <button
              type="button"
              :class="{ active: masteryFilter === 'wrong' }"
              @click="masteryFilter = 'wrong'"
            >
              错题
            </button>
            <button
              type="button"
              :class="{ active: masteryFilter === 'starred' }"
              @click="masteryFilter = 'starred'"
            >
              已收藏
            </button>
          </div>
          <button
            type="button"
            class="expand-all-btn"
            @click="toggleExpandAll"
          >
            {{ allExpanded ? "全部收起" : "全部展开" }}
          </button>
          <span class="match-count">{{ questions.length }} 题</span>
        </div>
      </div>

      <nav class="type-filters" aria-label="题型筛选">
        <button
          v-for="item in filters"
          :key="item.value"
          type="button"
          :class="{ active: filter === item.value }"
          @click="filter = item.value"
        >
          {{ item.label }}
          <small>{{ countByType(item.value) }}</small>
        </button>
      </nav>
    </section>

    <div v-if="!questions.length" class="library-empty">
      <p>当前筛选条件下没有匹配的题目。</p>
      <button type="button" class="button button-secondary button-small" @click="resetLibraryFilters">
        重置筛选条件
      </button>
    </div>

    <ol class="library-list">
      <li v-for="(question, index) in questions" :key="question.id">
        <details :id="question.id" :data-question-id="question.id">
          <summary>
            <span class="question-number">{{ String(index + 1).padStart(2, "0") }}</span>
            <span class="question-summary">
              <span>
                {{ catalogQuestionTypeLabels[question.type] }}
                <em v-if="!isAutomaticallyGraded(question)">自评题</em>
              </span>
              <strong><RichMathText :text="question.stem" /></strong>
            </span>
            <span aria-hidden="true">+</span>
          </summary>
          <div class="question-detail">
            <template v-if="question.type === 'calculation'">
              <div class="calculation-actions">
                <p>
                  {{
                    question.solutionSteps?.length
                      ? "计算题不设作答框。先独立列式，再对照分步解析检查每一步。"
                      : "计算题不设作答框。先独立完成，再核对参考答案。"
                  }}
                </p>
                <button
                  type="button"
                  class="solution-toggle"
                  :aria-expanded="hasVisibleSolution(question.id)"
                  @click="toggleSolution(question.id)"
                >
                  <AppIcon
                    :name="hasVisibleSolution(question.id) ? 'chevron-up' : 'chevron-down'"
                    :size="15"
                  />
                  {{ solutionButtonLabel(question) }}
                </button>
              </div>

              <section
                v-if="
                  question.solutionSteps?.length &&
                  hasVisibleSolution(question.id)
                "
                class="calculation-solution"
                :aria-label="`${question.stem.slice(0, 30)}的分步解析`"
              >
                <div class="solution-grid">
                  <ExerciseSolutionVisual
                    :question-id="question.id"
                    :model-value="activeSolutionStep(question.id)"
                    :steps="question.solutionSteps ?? []"
                    @update:model-value="setSolutionStep(question.id, $event)"
                  />
                  <ol class="solution-steps">
                    <li
                      v-for="(step, stepIndex) in question.solutionSteps"
                      :key="`${step.label}-${stepIndex}`"
                      :class="{
                        active: activeSolutionStep(question.id) === stepIndex
                      }"
                    >
                      <button
                        type="button"
                        class="step-select"
                        :aria-current="
                          activeSolutionStep(question.id) === stepIndex
                            ? 'step'
                            : undefined
                        "
                        @click="setSolutionStep(question.id, stepIndex)"
                      >
                        <span>{{ String(stepIndex + 1).padStart(2, "0") }}</span>
                        <strong>{{ step.label }}</strong>
                      </button>
                      <div class="step-copy">
                        <p><RichMathText :text="step.text" /></p>
                        <FormulaText
                          v-if="step.formulaTex"
                          :tex="step.formulaTex"
                          :label="step.label"
                          display
                        />
                        <p class="step-result">
                          <RichMathText :text="step.resultText" />
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>
              </section>
              <div
                v-else-if="hasVisibleSolution(question.id)"
                class="legacy-calculation-answer"
              >
                <p>参考答案</p>
                <RichMathText :text="question.answerText" />
              </div>
            </template>

            <ul v-else-if="question.options.length" class="option-list">
              <li
                v-for="option in question.options"
                :key="option.key"
                :class="{ correct: String(optionKey(question)) === option.key }"
              >
                <span v-if="question.type !== 'judge'">{{ option.key }}</span>
                <RichMathText :text="option.text" />
              </li>
            </ul>
            <div v-if="question.type !== 'calculation'" class="answer-block">
              <p>答案</p>
              <RichMathText :text="question.answerText" />
            </div>
            <div
              v-if="
                question.type !== 'calculation' &&
                question.explanation !== question.answerText
              "
              class="answer-block"
            >
              <p>解析</p>
              <RichMathText :text="question.explanation" />
            </div>
            <div class="question-footer">
              <span v-for="topic in question.topics" :key="topic">{{ topic }}</span>
              <button
                type="button"
                class="star-inline-btn"
                :class="{ starred: bank.isStarred(question.id) }"
                :aria-pressed="bank.isStarred(question.id)"
                @click="bank.toggleStar(question.id)"
              >
                <AppIcon name="bookmark" :size="13" />
                {{ bank.isStarred(question.id) ? "已收藏" : "收藏" }}
              </button>
              <RouterLink
                v-if="question.sceneId"
                :to="getScene(question.sceneId).path"
              >
                查看关联图表
                <span aria-hidden="true">→</span>
              </RouterLink>
              <ContentReportButton :question-id="question.id" compact />
            </div>
          </div>
        </details>
      </li>
    </ol>
  </main>
  <main v-else id="main-content" class="app-page question-library-page">
    <PageHeader
      label="题库"
      title="未找到该章节题库"
      lead="章节链接可能已失效，请返回题库首页选择章节。"
    >
      <template #actions>
        <RouterLink class="button" to="/practice">返回练习</RouterLink>
      </template>
    </PageHeader>
  </main>
</template>

<style scoped>
.question-library-page {
  max-width: var(--content-max);
}

.chapter-brief {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  margin-top: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-left: 3px solid var(--chapter-accent, var(--forest));
  border-radius: var(--radius-sm);
}

.chapter-desc {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.6;
}

.chapter-scenes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 12.5px;
}

.chapter-scenes > span {
  color: var(--muted);
  font-weight: 600;
}

.chapter-scenes a {
  color: var(--forest);
  font-weight: 600;
}

.chapter-scenes a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.library-controls {
  display: grid;
  gap: 10px;
  padding: 14px 16px;
  margin-bottom: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.library-search-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.library-search-box {
  display: flex;
  min-width: 240px;
  flex: 1 1 300px;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease;
}

.library-search-box:focus-within {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.library-search-box input {
  width: 100%;
  min-width: 0;
  min-height: 34px;
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  outline: 0;
  font-size: 13px;
}

.search-clear {
  display: grid;
  width: 26px;
  height: 26px;
  min-height: 26px;
  place-items: center;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}

.search-clear:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.library-quick-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.status-pills {
  display: inline-flex;
  padding: 2px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.status-pills button {
  min-height: 30px;
  padding: 3px 10px;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.status-pills button.active {
  color: var(--forest);
  background: var(--paper-strong);
  box-shadow: var(--shadow-sm);
}

.expand-all-btn {
  min-height: 34px;
  padding: 4px 11px;
  color: var(--ink-soft);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.expand-all-btn:hover {
  color: var(--forest);
  background: var(--mint-pale);
  border-color: var(--mint);
}

.match-count {
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.type-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.type-filters button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  color: var(--muted);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  font-size: 12.5px;
}

.type-filters button small {
  font-size: 12px;
  opacity: 0.78;
}

.type-filters button:hover,
.type-filters button.active {
  color: var(--paper-strong);
  background: var(--forest);
  border-color: var(--forest);
}

.library-empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 32px 20px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  font-size: 13.5px;
}

.star-inline-btn {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.star-inline-btn:hover {
  color: var(--ochre);
  border-color: rgba(217, 119, 6, 0.35);
}

.star-inline-btn.starred {
  color: var(--ochre);
  background: var(--supply-soft);
  border-color: rgba(217, 119, 6, 0.4);
}

.library-list {
  display: grid;
  gap: 8px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.library-list details {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.library-list summary {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 18px;
  gap: 10px;
  align-items: center;
  padding: 12px 14px;
  cursor: pointer;
  list-style: none;
}

.library-list summary::-webkit-details-marker {
  display: none;
}

.library-list details[open] summary {
  border-bottom: 1px solid var(--line);
}

.question-number {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.question-summary {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.question-summary > span {
  color: var(--muted);
  font-size: 12px;
}

.question-summary em {
  padding: 1px 6px;
  margin-left: 5px;
  color: var(--ochre);
  background: var(--supply-soft);
  border-radius: var(--radius-sm);
  font-style: normal;
}

.question-summary strong {
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.55;
}

.question-detail {
  padding: 13px 15px 15px 58px;
}

.option-list {
  display: grid;
  gap: 5px;
  padding: 0;
  margin: 0 0 12px;
  list-style: none;
}

.option-list li {
  display: flex;
  gap: 8px;
  padding: 7px 10px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
}

.option-list li.correct {
  color: var(--profit);
  background: var(--profit-soft);
}

.option-list li > span {
  color: var(--muted);
  font-weight: 650;
}

.answer-block {
  padding: 10px 12px;
  margin-top: 7px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  line-height: 1.65;
  white-space: pre-wrap;
}

.answer-block p {
  margin: 0 0 3px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 650;
}

.question-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
}

.question-footer > span {
  padding: 2px 7px;
  color: var(--muted);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.question-footer a {
  margin-left: auto;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.calculation-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.calculation-actions p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.solution-toggle {
  display: inline-flex;
  min-height: 36px;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.solution-toggle:hover {
  background: var(--surface-muted);
  border-color: var(--forest);
}

.calculation-solution {
  padding-top: 12px;
  animation: solution-in 220ms var(--ease-out) both;
}

.legacy-calculation-answer {
  padding: 12px 13px;
  margin-top: 10px;
  color: var(--ink-soft);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
}

.legacy-calculation-answer > p {
  margin: 0 0 5px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
}

.solution-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(320px, 0.6fr);
  gap: 12px;
  align-items: start;
}

.solution-steps {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.solution-steps > li {
  min-width: 0;
  padding: 10px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.solution-steps > li.active {
  background: var(--surface-muted);
  border-color: var(--forest);
}

.step-select {
  display: flex;
  min-height: 28px;
  align-items: center;
  gap: 8px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  text-align: left;
}

.step-select > span {
  display: grid;
  width: 22px;
  height: 22px;
  flex: none;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border-radius: 50%;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.step-select strong {
  color: var(--ink);
  font-size: 13px;
}

.step-copy {
  min-width: 0;
  padding-left: 30px;
  overflow: hidden;
}

.step-copy p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.65;
  white-space: pre-wrap;
}

.step-copy > :deep(.formula-text) {
  margin-top: 6px;
  padding: 7px 8px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
}

.step-copy > :deep(.formula-text .katex) {
  font-size: 0.9em;
}

.step-copy .step-result {
  color: var(--forest);
  font-weight: 600;
}

@keyframes solution-in {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
}

@media (max-width: 620px) {
  .question-detail {
    padding-left: 15px;
  }

  .calculation-actions {
    align-items: flex-start;
    flex-direction: column;
  }

  .solution-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .calculation-solution {
    animation: none;
  }
}
</style>
