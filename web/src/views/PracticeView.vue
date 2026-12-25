<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import QuestionCard from "@/components/QuestionCard.vue";
import {
  bankChapters,
  findBankChapter,
  getChapterQuestions,
  isAnswerCorrect,
  isAutomaticallyGraded,
  type QuestionAnswer,
  type BankQuestion
} from "@/data/questions";
import { getScene } from "@/data/scenes";
import { useProfileStore } from "@/stores/profile";
import {
  useQuestionBankStore,
  type QuizAttempt
} from "@/stores/questionBank";
import {
  buildCustomPracticeQueue,
  parseCustomPracticeQuery
} from "@/utils/customPractice";

const route = useRoute();
const profile = useProfileStore();
const bank = useQuestionBankStore();
const reviewMode = computed(() => String(route.meta.reviewMode ?? ""));
const isReview = computed(() => Boolean(reviewMode.value));

const chapter = computed(() =>
  isReview.value
    ? null
    : findBankChapter(String(route.params.chapter ?? ""))
);
const customConfig = computed(() =>
  parseCustomPracticeQuery(route.query as Record<string, unknown>)
);

function buildReviewQuestions(): BankQuestion[] {
  if (reviewMode.value === "mistakes") {
    return [...bank.wrongQuestions];
  }
  if (reviewMode.value === "starred") {
    return [...bank.starredQuestions];
  }
  if (reviewMode.value === "custom") {
    return buildCustomPracticeQueue(customConfig.value, {
      answeredIds: new Set(Object.keys(bank.latestAnswers)),
      wrongIds: new Set(bank.wrongQuestions.map((item) => item.id)),
      starredIds: new Set(bank.starredQuestionIds)
    });
  }
  return [];
}

const reviewQuestions = ref<BankQuestion[]>(buildReviewQuestions());
const sessionQuestionsOverride = ref<BankQuestion[] | null>(null);
const questions = computed<BankQuestion[]>(() => {
  if (sessionQuestionsOverride.value) {
    return sessionQuestionsOverride.value;
  }
  if (chapter.value) {
    return getChapterQuestions(chapter.value.id).filter(isAutomaticallyGraded);
  }
  return reviewQuestions.value;
});
const currentIndex = ref(0);
const answers = reactive<Record<string, QuestionAnswer>>({});
const revealedIds = ref<string[]>([]);
const finished = ref(false);
const startedAt = ref(Date.now());
const questionStartedAt = ref(Date.now());
const elapsedSec = ref(0);
const AUTO_NEXT_KEY = "mw_practice_auto_next_v1";
const autoNextOnCorrect = ref(
  typeof window !== "undefined" && window.localStorage.getItem(AUTO_NEXT_KEY) === "1"
);
const autoAdvancing = ref(false);
let autoNextTimer: number | null = null;
let elapsedTimer: number | null = null;
const attempt = ref<QuizAttempt | null>(null);
const liveMessage = ref("");
const navigatorDialog = ref<HTMLDialogElement | null>(null);

function clearAutoNext() {
  if (autoNextTimer !== null) {
    window.clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
  autoAdvancing.value = false;
}

function toggleAutoNext() {
  autoNextOnCorrect.value = !autoNextOnCorrect.value;
  try {
    window.localStorage.setItem(AUTO_NEXT_KEY, autoNextOnCorrect.value ? "1" : "0");
  } catch {
    // ignore storage quota errors
  }
  liveMessage.value = autoNextOnCorrect.value
    ? "已开启答对自动跳转下一题。"
    : "已切换为手动切题模式。";
}

function scheduleAutoNext(expectedIndex: number) {
  if (!autoNextOnCorrect.value) {
    return;
  }
  clearAutoNext();
  autoAdvancing.value = true;
  autoNextTimer = window.setTimeout(() => {
    autoNextTimer = null;
    autoAdvancing.value = false;
    if (finished.value || currentIndex.value !== expectedIndex) {
      return;
    }
    if (currentIndex.value < questions.value.length - 1) {
      currentIndex.value += 1;
      liveMessage.value = "";
    } else {
      finishPractice();
    }
  }, 750);
}

const sessionTitle = computed(() => {
  if (reviewMode.value === "mistakes") {
    return "错题重练";
  }
  if (reviewMode.value === "starred") {
    return "收藏练习";
  }
  if (reviewMode.value === "custom") {
    return "自选组卷";
  }
  return chapter.value?.title ?? "章节练习";
});
const sessionLabel = computed(() => {
  if (reviewMode.value === "mistakes") {
    return "练习 / 错题重练";
  }
  if (reviewMode.value === "starred") {
    return "练习 / 收藏练习";
  }
  if (reviewMode.value === "custom") {
    return `练习 / 自选 ${customConfig.value.chapters.length} 章`;
  }
  return chapter.value
    ? `练习 / ${chapter.value.number} / 章节练习`
    : "章节练习";
});
const sessionLead = computed(() => {
  if (reviewMode.value === "mistakes") {
    return "按最近一次作答结果重练错题。完成后可继续查看解析或返回练习。";
  }
  if (reviewMode.value === "starred") {
    return "集中练习收藏题目。取消收藏后，本页当前练习仍会保留该题。";
  }
  if (reviewMode.value === "custom") {
    return customConfig.value.order === "shuffle"
      ? "按勾选章节随机抽题。完成后可重新抽题或重练错题。"
      : "按勾选章节顺序组卷。完成后可查看解析或返回调整配置。";
  }
  return "逐题作答并查看解析。完成后生成本次练习结果，并保存在当前账号或当前浏览器。";
});

const currentQuestion = computed(() => questions.value[currentIndex.value] ?? null);
const selected = computed<QuestionAnswer>(() => {
  if (!currentQuestion.value) {
    return null;
  }

  const value = answers[currentQuestion.value.id];
  return value === undefined ? null : value;
});
const currentRevealed = computed(() =>
  currentQuestion.value
    ? revealedIds.value.includes(currentQuestion.value.id)
    : false
);
const answeredCount = computed(() => Object.keys(answers).length);
const checkedCount = computed(() => revealedIds.value.length);
const runningCorrect = computed(() =>
  questions.value.reduce(
    (sum, question) =>
      sum +
      (revealedIds.value.includes(question.id) &&
      isAnswerCorrect(question, answers[question.id])
        ? 1
        : 0),
    0
  )
);
const wrongQuestions = computed(() =>
  questions.value.filter(
    (question) =>
      (finished.value || revealedIds.value.includes(question.id)) &&
      !isAnswerCorrect(question, answers[question.id])
  )
);
const progressPercent = computed(() =>
  questions.value.length
    ? (checkedCount.value / questions.value.length) * 100
    : 0
);
const currentScene = computed(() =>
  currentQuestion.value?.sceneId ? getScene(currentQuestion.value.sceneId) : null
);
const currentStarred = computed(() =>
  currentQuestion.value ? bank.isStarred(currentQuestion.value.id) : false
);

function selectAnswer(value: string | boolean) {
  if (!currentQuestion.value || currentRevealed.value) {
    return;
  }

  answers[currentQuestion.value.id] = value;
  liveMessage.value = "";

  if (profile.preferences.practiceFeedback === "instant") {
    revealCurrent();
  }
}

function revealCurrent() {
  if (!currentQuestion.value) {
    return;
  }

  if (selected.value === null) {
    liveMessage.value = "请选择一个答案后查看解析。";
    return;
  }

  if (!revealedIds.value.includes(currentQuestion.value.id)) {
    revealedIds.value.push(currentQuestion.value.id);
  }
  const ok = isAnswerCorrect(currentQuestion.value, selected.value);
  liveMessage.value = ok
    ? autoNextOnCorrect.value
      ? "答案正确，即将进入下一题。"
      : "答案正确。"
    : "答案错误。请对照解析检查判断依据。";
  if (ok) {
    scheduleAutoNext(currentIndex.value);
  }
}

function nextQuestion() {
  clearAutoNext();
  if (!currentRevealed.value) {
    revealCurrent();
    return;
  }

  if (currentIndex.value >= questions.value.length - 1) {
    finishPractice();
    return;
  }

  currentIndex.value += 1;
  liveMessage.value = "";
}

function goToQuestion(index: number) {
  clearAutoNext();
  currentIndex.value = index;
  liveMessage.value = "";
  navigatorDialog.value?.close();
}

function moveQuestion(offset: number) {
  const next = Math.min(
    questions.value.length - 1,
    Math.max(0, currentIndex.value + offset)
  );
  if (next !== currentIndex.value) {
    goToQuestion(next);
  }
}

function resetCurrentQuestion() {
  clearAutoNext();
  if (!currentQuestion.value) {
    return;
  }
  delete answers[currentQuestion.value.id];
  revealedIds.value = revealedIds.value.filter(
    (id) => id !== currentQuestion.value?.id
  );
  questionStartedAt.value = Date.now();
  elapsedSec.value = 0;
  liveMessage.value = "本题已重置，可重新选择答案。";
}

function toggleCurrentStar() {
  if (!currentQuestion.value) {
    return;
  }
  bank.toggleStar(currentQuestion.value.id);
  liveMessage.value = currentStarred.value
    ? "已收藏本题。"
    : "已取消收藏。";
}

function openNavigator() {
  navigatorDialog.value?.showModal();
}

function closeNavigator() {
  navigatorDialog.value?.close();
}

function dismissNavigator(event: MouseEvent) {
  if (event.target === navigatorDialog.value) {
    closeNavigator();
  }
}

function finishPractice() {
  if (finished.value || !questions.value.length) {
    return;
  }

  for (const question of questions.value) {
    if (!revealedIds.value.includes(question.id)) {
      revealedIds.value.push(question.id);
    }
  }
  attempt.value = bank.recordAttempt({
    chapterId:
      chapter.value?.id ??
      (reviewMode.value === "starred"
        ? "review-starred"
        : reviewMode.value === "custom"
          ? "review-custom"
          : "review-mistakes"),
    mode: "practice",
    startedAt: startedAt.value,
    questions: questions.value,
    answers,
    syncToServer: Boolean(chapter.value) && !sessionQuestionsOverride.value
  });
  finished.value = true;
}

function restartPractice() {
  sessionQuestionsOverride.value = null;
  if (reviewMode.value === "custom") {
    reviewQuestions.value = buildReviewQuestions();
  }
  resetSession();
}

function retryWrongQuestions() {
  if (!wrongQuestions.value.length) {
    return;
  }
  sessionQuestionsOverride.value = [...wrongQuestions.value];
  resetSession();
}

function resetSession() {
  clearAutoNext();
  for (const key of Object.keys(answers)) {
    delete answers[key];
  }
  revealedIds.value = [];
  currentIndex.value = 0;
  finished.value = false;
  attempt.value = null;
  startedAt.value = Date.now();
  questionStartedAt.value = Date.now();
  elapsedSec.value = 0;
  liveMessage.value = "";
}

function handleKeyboard(event: KeyboardEvent) {
  if (
    finished.value ||
    navigatorDialog.value?.open ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat
  ) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (
    target?.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target?.tagName ?? "")
  ) {
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    moveQuestion(-1);
    return;
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    moveQuestion(1);
    return;
  }
  if (event.key.toLocaleLowerCase("en-US") === "s") {
    event.preventDefault();
    toggleCurrentStar();
    return;
  }
  if (event.key.toLocaleLowerCase("en-US") === "g") {
    event.preventDefault();
    openNavigator();
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (currentRevealed.value) {
      nextQuestion();
    } else {
      revealCurrent();
    }
    return;
  }
  if (currentRevealed.value || !currentQuestion.value) {
    return;
  }

  const key = event.key.toLocaleLowerCase("en-US");
  if (currentQuestion.value.type === "judge") {
    if (key === "1" || key === "t" || key === "a") {
      event.preventDefault();
      selectAnswer(true);
    } else if (key === "2" || key === "f" || key === "b") {
      event.preventDefault();
      selectAnswer(false);
    }
    return;
  }

  const numericIndex = "123456789".indexOf(key);
  const letterIndex = "abcdefghi".indexOf(key);
  const optionIndex = numericIndex >= 0 ? numericIndex : letterIndex;
  const option = currentQuestion.value.options[optionIndex];
  if (optionIndex >= 0 && option) {
    event.preventDefault();
    selectAnswer(option.key);
  }
}

watch(
  () => [route.params.chapter, reviewMode.value, route.fullPath] as const,
  () => {
    reviewQuestions.value = buildReviewQuestions();
    sessionQuestionsOverride.value = null;
    resetSession();
  }
);

watch(currentIndex, () => {
  questionStartedAt.value = Date.now();
  elapsedSec.value = 0;
});

onMounted(() => {
  window.addEventListener("keydown", handleKeyboard);
  elapsedTimer = window.setInterval(() => {
    if (finished.value || currentRevealed.value) {
      return;
    }
    elapsedSec.value = Math.max(
      0,
      Math.floor((Date.now() - questionStartedAt.value) / 1000)
    );
  }, 1000);
});
onBeforeUnmount(() => {
  clearAutoNext();
  if (elapsedTimer !== null) {
    window.clearInterval(elapsedTimer);
    elapsedTimer = null;
  }
  window.removeEventListener("keydown", handleKeyboard);
});

function questionState(question: BankQuestion): string {
  if (!revealedIds.value.includes(question.id)) {
    return answers[question.id] === undefined ? "unanswered" : "selected";
  }

  return isAnswerCorrect(question, answers[question.id]) ? "correct" : "wrong";
}

function questionStateLabel(state: string): string {
  if (state === "selected") {
    return "已作答";
  }

  if (state === "correct") {
    return "正确";
  }

  if (state === "wrong") {
    return "错误";
  }

  return "未作答";
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes} 分 ${String(rest).padStart(2, "0")} 秒`;
}
</script>

<template>
  <main id="main-content" class="app-page practice-page">
    <template v-if="chapter || isReview">
      <PageHeader
        :label="sessionLabel"
        :title="sessionTitle"
        :lead="sessionLead"
      />

      <section v-if="finished && attempt" class="practice-result" aria-labelledby="result-title">
        <div class="result-mark" aria-hidden="true">
          {{ Math.round((attempt.correctCount / attempt.total) * 100) }}
          <span>分</span>
        </div>
        <div class="result-copy">
          <p>练习结果</p>
          <h2 id="result-title">
            {{
              attempt.correctCount === attempt.total
                ? "全部答对"
                : sessionQuestionsOverride
                  ? "完成错题重练"
                  : "完成本次练习"
            }}
          </h2>
          <p>
            本次练习共 {{ attempt.total }} 题，答对 {{ attempt.correctCount }} 题，用时
            {{ formatDuration(attempt.durationSeconds) }}。
            {{
              attempt.correctCount === attempt.total
                ? "可继续进行章节测试。"
                : "建议先查看错题解析，再进行章节测试。"
            }}
          </p>
          <div class="result-actions">
            <button
              v-if="wrongQuestions.length"
              type="button"
              class="button"
              @click="retryWrongQuestions"
            >
              重练本轮错题（{{ wrongQuestions.length }}）
            </button>
            <button type="button" class="button" @click="restartPractice">
              {{ reviewMode === "custom" && customConfig.order === "shuffle" ? "重新抽题" : "重新练习" }}
            </button>
            <RouterLink
              class="button button-secondary"
              to="/practice"
            >
              返回练习
            </RouterLink>
            <RouterLink
              v-if="wrongQuestions[0]?.sceneId"
              class="text-link"
              :to="getScene(wrongQuestions[0].sceneId).path"
            >
              查看错题关联图表
              <span aria-hidden="true">→</span>
            </RouterLink>
          </div>
        </div>
      </section>

      <section
        v-else-if="isReview && !questions.length"
        class="missing-chapter review-empty"
      >
        <p>{{ sessionTitle }}</p>
        <h2>
          {{
            reviewMode === "mistakes"
              ? "当前没有需要重练的错题"
              : reviewMode === "starred"
                ? "当前没有收藏题目"
                : "当前组卷条件下没有可用题目"
          }}
        </h2>
        <p>
          {{
            reviewMode === "mistakes"
              ? "完成章节练习后，答错的题目会出现在这里。"
              : reviewMode === "starred"
                ? "在章节练习中收藏题目后，可从这里集中复习。"
                : "请返回练习页调整勾选的章节或筛选条件后再开始。"
          }}
        </p>
        <RouterLink class="button" to="/practice">返回练习</RouterLink>
      </section>

      <div v-else class="practice-layout">
        <section class="practice-main" aria-label="答题区">
          <div class="practice-toolbar">
            <div class="practice-command-group">
              <button
                type="button"
                class="quiz-step-button"
                aria-label="上一题"
                :disabled="currentIndex === 0"
                @click="moveQuestion(-1)"
              >
                <AppIcon name="chevron-left" :size="17" />
              </button>
              <div class="practice-position">
                <span>答题进度</span>
                <strong>{{ currentIndex + 1 }} / {{ questions.length }}</strong>
              </div>
              <button
                type="button"
                class="quiz-step-button"
                aria-label="下一题"
                :disabled="currentIndex >= questions.length - 1"
                @click="moveQuestion(1)"
              >
                <AppIcon name="chevron-right" :size="17" />
              </button>
            </div>
            <div class="practice-toolbar-tools">
              <div
                class="practice-progress"
                role="progressbar"
                :aria-valuenow="Math.round(progressPercent)"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="`练习进度 ${Math.round(progressPercent)}%`"
              >
                <span :style="{ width: `${progressPercent}%` }" />
              </div>
              <span
                v-if="!currentRevealed"
                class="practice-timer-chip"
                title="本题当前用时"
              >
                {{ elapsedSec }}s
              </span>
              <span
                class="practice-toolbar-note"
                title="键盘 A-D 或 1-4 选择，左右方向键切题，S 收藏，G 答题卡，Enter 检查或下一题"
              >
                已查看 {{ checkedCount }} 题解析
              </span>
              <button
                type="button"
                class="practice-tool-button auto-next-button"
                :class="{ active: autoNextOnCorrect }"
                :aria-pressed="autoNextOnCorrect"
                title="答对自动跳转下一题"
                @click="toggleAutoNext"
              >
                <span>{{ autoNextOnCorrect ? "自动下一题" : "手动切题" }}</span>
              </button>
              <button
                type="button"
                class="practice-tool-button star-button"
                :class="{ active: currentStarred }"
                :aria-pressed="currentStarred"
                :aria-label="currentStarred ? '已收藏' : '收藏'"
                :title="currentStarred ? '取消收藏' : '收藏本题'"
                @click="toggleCurrentStar"
              >
                <AppIcon name="bookmark" :size="14" />
                <span>{{ currentStarred ? "已收藏" : "收藏" }}</span>
              </button>
              <button
                type="button"
                class="practice-tool-button"
                :disabled="selected === null && !currentRevealed"
                aria-label="重答本题"
                title="重答本题"
                @click="resetCurrentQuestion"
              >
                <AppIcon name="reset" :size="14" />
                <span>重答本题</span>
              </button>
              <button
                type="button"
                class="practice-tool-button navigator-trigger"
                aria-label="答题卡"
                title="答题卡"
                @click="openNavigator"
              >
                <AppIcon name="practice" :size="14" />
                <span>答题卡</span>
              </button>
            </div>
          </div>

          <Transition name="question-swap" mode="out-in">
            <QuestionCard
              v-if="currentQuestion"
              :key="currentQuestion.id"
              :question="currentQuestion"
              :question-number="currentIndex + 1"
              :selected="selected"
              :revealed="currentRevealed"
              @select="selectAnswer"
            />
          </Transition>

          <p class="action-status" role="status">{{ liveMessage }}</p>

          <div class="practice-actions">
            <button
              type="button"
              class="button button-secondary"
              :disabled="currentIndex === 0"
              @click="goToQuestion(Math.max(0, currentIndex - 1))"
            >
              上一题
            </button>
            <button
              v-if="!currentRevealed"
              type="button"
              class="button"
              @click="revealCurrent"
            >
              检查答案
            </button>
            <button v-else type="button" class="button" @click="nextQuestion">
              {{ currentIndex === questions.length - 1 ? "查看本次结果" : "下一题" }}
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <div class="practice-secondary-actions">
            <RouterLink to="/practice">
              退出并返回练习
            </RouterLink>
            <RouterLink v-if="chapter" :to="`/bank/${chapter.id}/exam`">
              前往章节测试
            </RouterLink>
          </div>

          <div class="shortcut-bar" aria-label="快捷键提示">
            <span><kbd>A-D</kbd> 选择</span>
            <span><kbd>←</kbd> <kbd>→</kbd> 切题</span>
            <span><kbd>S</kbd> 收藏</span>
            <span><kbd>G</kbd> 答题卡</span>
            <span><kbd>Enter</kbd> 检查或下一题</span>
          </div>
        </section>

        <aside class="practice-aside" aria-label="答题卡">
          <section class="navigator-panel">
            <div class="navigator-head">
              <div>
                <p>答题卡</p>
                <h2>{{ chapter?.shortTitle ?? sessionTitle }}</h2>
              </div>
              <span>{{ answeredCount }} / {{ questions.length }}</span>
            </div>
            <ol class="question-nav">
              <li v-for="(question, index) in questions" :key="question.id">
                <button
                  type="button"
                  :class="[
                    questionState(question),
                    { current: currentIndex === index }
                  ]"
                  :aria-current="currentIndex === index ? 'step' : undefined"
                  :aria-label="`第 ${index + 1} 题，${questionStateLabel(questionState(question))}`"
                  @click="goToQuestion(index)"
                >
                  {{ index + 1 }}
                </button>
              </li>
            </ol>
            <ul class="navigator-legend">
              <li><span class="selected" />已作答</li>
              <li><span class="correct" />正确</li>
              <li><span class="wrong" />错误</li>
            </ul>
          </section>

          <section class="score-panel">
            <p>本次正确率</p>
            <div>
              <strong>{{ runningCorrect }}</strong>
              <span>/ {{ checkedCount }} 题正确</span>
            </div>
            <p class="score-note">
              正确率仅统计已查看解析的题目。
            </p>
          </section>

          <RouterLink
            v-if="currentScene"
            class="related-scene"
            :to="currentScene.path"
          >
            <span>
              <small>关联图表</small>
              <strong>{{ currentScene.shortTitle }}</strong>
            </span>
            <span aria-hidden="true">→</span>
          </RouterLink>
        </aside>
      </div>

      <dialog
        ref="navigatorDialog"
        class="practice-navigator-dialog"
        aria-labelledby="practice-navigator-title"
        @click="dismissNavigator"
      >
        <div class="practice-navigator-sheet">
          <header>
            <div>
              <p>练习导航</p>
              <h2 id="practice-navigator-title">答题卡</h2>
            </div>
            <button
              type="button"
              class="navigator-close"
              aria-label="关闭答题卡"
              @click="closeNavigator"
            >
              <AppIcon name="close" :size="16" />
            </button>
          </header>
          <p class="navigator-summary">
            已作答 {{ answeredCount }} / {{ questions.length }} 题
          </p>
          <ol class="question-nav">
            <li v-for="(question, index) in questions" :key="question.id">
              <button
                type="button"
                :class="[
                  questionState(question),
                  { current: currentIndex === index }
                ]"
                :aria-label="`第 ${index + 1} 题，${questionStateLabel(questionState(question))}`"
                @click="goToQuestion(index)"
              >
                {{ index + 1 }}
              </button>
            </li>
          </ol>
          <ul class="navigator-legend">
            <li><span class="selected" />已作答</li>
            <li><span class="correct" />正确</li>
            <li><span class="wrong" />错误</li>
          </ul>
        </div>
      </dialog>
    </template>

    <section v-else class="missing-chapter">
      <p>章节练习</p>
      <h1>该章节尚未开放练习</h1>
      <p>当前包含 {{ bankChapters.length }} 个章节，可返回练习选择其他章节。</p>
      <RouterLink class="button" to="/practice">返回练习</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.practice-page {
  max-width: var(--content-max);
}

.practice-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.practice-main {
  min-width: 0;
}

.practice-main :deep(.question-card) {
  margin-top: 8px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.practice-toolbar {
  position: sticky;
  z-index: 20;
  top: 10px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px 18px;
  align-items: center;
  padding: 10px 12px;
  margin-bottom: 0;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(12px);
}

.practice-command-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.quiz-step-button {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.quiz-step-button:hover:not(:disabled) {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.quiz-step-button:active:not(:disabled) {
  transform: scale(0.96);
}

.quiz-step-button:disabled {
  cursor: not-allowed;
  opacity: 0.36;
}

.practice-position {
  display: flex;
  min-width: 86px;
  align-items: baseline;
  gap: 6px;
}

.practice-position span,
.practice-toolbar-note {
  color: var(--muted);
  font-size: 12px;
}

.practice-position strong {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.practice-toolbar-tools {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.practice-progress {
  overflow: hidden;
  width: min(220px, 28vw);
  height: 4px;
  flex: 0 1 auto;
  background: var(--line);
  border-radius: 999px;
}

.practice-progress span {
  display: block;
  height: 100%;
  background: var(--forest);
  border-radius: inherit;
  transition: width 160ms ease;
}

.practice-toolbar-note {
  white-space: nowrap;
}

.practice-timer-chip {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  padding: 2px 9px;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.practice-tool-button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease;
}

.practice-tool-button:hover:not(:disabled),
.practice-tool-button.active {
  color: var(--forest);
  background: var(--mint-pale);
  border-color: var(--mint);
}

.practice-tool-button.star-button.active {
  color: var(--ochre);
  background: var(--supply-soft);
  border-color: rgba(217, 119, 6, 0.36);
}

.shortcut-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding-top: 12px;
  margin-top: 14px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.shortcut-bar span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.shortcut-bar kbd {
  padding: 1px 6px;
  color: var(--ink-soft);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12px;
}

.practice-tool-button.active :deep(.app-icon) {
  fill: currentColor;
}

.practice-tool-button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.navigator-trigger {
  display: none;
}

.question-swap-enter-active,
.question-swap-leave-active {
  transition:
    opacity 160ms ease,
    transform 180ms var(--ease-out);
}

.question-swap-enter-from {
  opacity: 0;
  transform: translateX(8px);
}

.question-swap-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}

.action-status {
  min-height: 20px;
  margin: 9px 2px 0;
  color: var(--muted);
  font-size: 12px;
}

.practice-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.practice-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
  transform: none;
}

.practice-aside {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
  gap: 12px;
}

.navigator-panel,
.score-panel {
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.navigator-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.navigator-head p,
.score-panel > p:first-child {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.navigator-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
  line-height: 1.35;
}

.navigator-head > span {
  color: var(--muted);
  font-size: 12px;
}

.question-nav {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  padding: 0;
  margin: 16px 0;
  list-style: none;
}

.question-nav button {
  display: grid;
  width: 100%;
  min-height: 38px;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.question-nav button.selected {
  color: var(--ink);
  background: var(--paper-strong);
  border-color: var(--line-strong);
}

.question-nav button.correct {
  color: var(--profit);
  background: var(--profit-soft);
  border-color: var(--profit);
}

.question-nav button.wrong {
  color: var(--loss);
  background: var(--loss-soft);
  border-color: var(--loss);
}

.question-nav button.current {
  box-shadow: inset 0 0 0 2px var(--forest);
}

.practice-navigator-dialog {
  width: min(520px, calc(100% - 28px));
  max-width: none;
  max-height: calc(100dvh - 40px);
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
}

.practice-navigator-dialog::backdrop {
  background: rgba(16, 29, 23, 0.5);
  backdrop-filter: blur(3px);
}

.practice-navigator-sheet {
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.practice-navigator-sheet > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.practice-navigator-sheet header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.practice-navigator-sheet h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.navigator-close {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 50%;
  cursor: pointer;
}

.navigator-summary {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.navigator-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 13px 0 0;
  margin: 0;
  color: var(--muted);
  border-top: 1px solid var(--line);
  list-style: none;
  font-size: 12px;
}

.navigator-legend li {
  display: flex;
  align-items: center;
  gap: 5px;
}

.navigator-legend span {
  width: 8px;
  height: 8px;
  background: var(--line-strong);
  border-radius: 50%;
}

.navigator-legend span.correct {
  background: var(--profit);
}

.navigator-legend span.wrong {
  background: var(--loss);
}

.score-panel > div {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.score-panel strong {
  font-family: var(--font-display);
  font-size: 28px;
  line-height: 1;
}

.score-panel div span {
  color: var(--muted);
  font-size: 12px;
}

.score-note {
  margin: 9px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.related-scene {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 16px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.related-scene > span:first-child {
  display: grid;
  gap: 2px;
}

.related-scene small {
  color: var(--muted);
  font-size: 12px;
}

.related-scene strong {
  font-size: 14px;
}

.related-scene > span:last-child {
  color: var(--forest);
  font-size: 16px;
}

.practice-secondary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  padding-top: 15px;
  margin-top: 16px;
  border-top: 1px solid var(--line);
}

.practice-secondary-actions a {
  color: var(--muted);
  font-size: 13px;
}

.practice-secondary-actions a:hover {
  color: var(--forest);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.practice-result {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding: 22px;
  margin-top: 8px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.result-mark {
  display: flex;
  width: 100px;
  height: 100px;
  align-items: baseline;
  justify-content: center;
  padding-top: 29px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  font-family: var(--font-display);
  font-size: 34px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.result-mark span {
  margin-left: 4px;
  font-family: var(--font-sans);
  font-size: 12px;
}

.result-copy > p:first-child {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.result-copy h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
}

.result-copy > p:nth-child(3) {
  max-width: 720px;
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.75;
}

.result-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
}

.missing-chapter {
  display: grid;
  min-height: 62vh;
  align-content: center;
  justify-items: start;
}

.missing-chapter > p:first-child {
  color: var(--muted);
  font-size: 12px;
}

.missing-chapter h1 {
  font-family: var(--font-display);
}

.review-empty h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 27px;
}

.missing-chapter > p:nth-child(3) {
  color: var(--muted);
}

@media (max-width: 940px) {
  .practice-toolbar {
    top: 64px;
  }

  .practice-layout {
    grid-template-columns: 1fr;
  }

  .practice-aside {
    position: static;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.75fr);
  }

  .related-scene {
    grid-column: 1 / -1;
  }
}

@media (max-width: 620px) {
  .practice-toolbar {
    grid-template-columns: 1fr;
    gap: 8px;
    padding: 9px;
  }

  .practice-command-group {
    justify-content: space-between;
  }

  .practice-position {
    justify-content: center;
    flex: 1;
  }

  .practice-toolbar-tools {
    gap: 5px;
  }

  .practice-toolbar-note,
  .practice-tool-button span {
    display: none;
  }

  .practice-progress {
    width: auto;
    flex: 1;
  }

  .practice-tool-button {
    width: 36px;
    min-width: 36px;
    min-height: 36px;
    justify-content: center;
    padding: 0;
  }

  .navigator-trigger {
    display: inline-flex;
  }

  .practice-aside {
    grid-template-columns: 1fr;
  }

  .practice-aside .navigator-panel {
    display: none;
  }

  .related-scene {
    grid-column: auto;
  }

  .practice-result {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .result-mark {
    width: 100px;
    height: 100px;
    padding-top: 27px;
    font-size: 36px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .question-swap-enter-active,
  .question-swap-leave-active {
    transition: none;
  }
}
</style>
