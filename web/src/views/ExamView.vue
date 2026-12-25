<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import PageHeader from "@/components/PageHeader.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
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
import { useQuestionBankStore, type QuizAttempt } from "@/stores/questionBank";

const route = useRoute();
const bank = useQuestionBankStore();

const chapter = computed(() =>
  findBankChapter(String(route.params.chapter ?? ""))
);
const questions = computed<BankQuestion[]>(() =>
  chapter.value
    ? getChapterQuestions(chapter.value.id).filter(isAutomaticallyGraded)
    : []
);
const examSeconds = computed(() => Math.max(300, questions.value.length * 90));
const started = ref(false);
const submitted = ref(false);
const timedOut = ref(false);
const currentIndex = ref(0);
const answers = reactive<Record<string, QuestionAnswer>>({});
const flaggedIds = ref<string[]>([]);
const remainingSeconds = ref(examSeconds.value);
const startedAt = ref(0);
const attempt = ref<QuizAttempt | null>(null);
const submitDialog = ref<HTMLDialogElement | null>(null);
const liveMessage = ref("");

let timerId: number | undefined;
let deadline = 0;

const currentQuestion = computed(() => questions.value[currentIndex.value] ?? null);
const selected = computed<QuestionAnswer>(() => {
  if (!currentQuestion.value) {
    return null;
  }

  const value = answers[currentQuestion.value.id];
  return value === undefined ? null : value;
});
const answeredCount = computed(() => Object.keys(answers).length);
const flaggedCount = computed(() => flaggedIds.value.length);
const formattedTime = computed(() => {
  const minutes = Math.floor(remainingSeconds.value / 60);
  const seconds = remainingSeconds.value % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
});
const accuracy = computed(() =>
  attempt.value && attempt.value.total
    ? Math.round((attempt.value.correctCount / attempt.value.total) * 100)
    : 0
);
const reviewScene = computed(() => {
  const wrong = attempt.value
    ? questions.value.find(
        (question) =>
          !isAnswerCorrect(question, attempt.value?.answers[question.id])
      )
    : null;
  return wrong?.sceneId ? getScene(wrong.sceneId) : null;
});

function startExam() {
  started.value = true;
  startedAt.value = Date.now();
  deadline = Date.now() + examSeconds.value * 1000;
  remainingSeconds.value = examSeconds.value;

  timerId = window.setInterval(() => {
    remainingSeconds.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (remainingSeconds.value === 0) {
      completeExam(true);
    }
  }, 500);
}

function handleExamKeyboard(event: KeyboardEvent) {
  if (
    !started.value ||
    submitted.value ||
    submitDialog.value?.open ||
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
  if (event.key === "ArrowLeft" && currentIndex.value > 0) {
    event.preventDefault();
    goToQuestion(currentIndex.value - 1);
    return;
  }
  if (event.key === "ArrowRight" && currentIndex.value < questions.value.length - 1) {
    event.preventDefault();
    goToQuestion(currentIndex.value + 1);
    return;
  }
  const key = event.key.toLocaleLowerCase("en-US");
  if (key === "f" && currentQuestion.value?.type !== "judge") {
    event.preventDefault();
    toggleFlag();
    return;
  }
  if (!currentQuestion.value) {
    return;
  }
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

onMounted(() => window.addEventListener("keydown", handleExamKeyboard));

function stopTimer() {
  if (timerId !== undefined) {
    window.clearInterval(timerId);
    timerId = undefined;
  }
}

function selectAnswer(value: string | boolean) {
  if (!currentQuestion.value || submitted.value) {
    return;
  }

  answers[currentQuestion.value.id] = value;
  liveMessage.value = "";
}

function toggleFlag() {
  if (!currentQuestion.value) {
    return;
  }

  const questionId = currentQuestion.value.id;
  flaggedIds.value = flaggedIds.value.includes(questionId)
    ? flaggedIds.value.filter((id) => id !== questionId)
    : [...flaggedIds.value, questionId];
}

function goToQuestion(index: number) {
  currentIndex.value = index;
  liveMessage.value = "";
}

function openSubmitDialog() {
  if (answeredCount.value < questions.value.length) {
    liveMessage.value = `还有 ${questions.value.length - answeredCount.value} 题未作答。提交后未答题按错误计。`;
  }
  submitDialog.value?.showModal();
}

function confirmSubmit() {
  submitDialog.value?.close();
  completeExam(false);
}

function completeExam(byTimeout: boolean) {
  if (submitted.value || !chapter.value) {
    return;
  }

  stopTimer();
  timedOut.value = byTimeout;
  attempt.value = bank.recordAttempt({
    chapterId: chapter.value.id,
    mode: "exam",
    startedAt: startedAt.value || Date.now() - examSeconds.value * 1000,
    questions: questions.value,
    answers
  });
  submitted.value = true;
  currentIndex.value = 0;
  liveMessage.value = byTimeout ? "答题时间结束，试卷已自动提交。" : "试卷已提交。";
}

function restartExam() {
  stopTimer();
  started.value = false;
  submitted.value = false;
  timedOut.value = false;
  currentIndex.value = 0;
  answersClear();
  flaggedIds.value = [];
  remainingSeconds.value = examSeconds.value;
  startedAt.value = 0;
  attempt.value = null;
  liveMessage.value = "";
}

function answersClear() {
  for (const key of Object.keys(answers)) {
    delete answers[key];
  }
}

function isCorrect(question: BankQuestion): boolean {
  return isAnswerCorrect(question, attempt.value?.answers[question.id]);
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes} 分 ${String(rest).padStart(2, "0")} 秒`;
}

watch(
  () => route.params.chapter,
  () => {
    restartExam();
  }
);

onUnmounted(() => {
  stopTimer();
  window.removeEventListener("keydown", handleExamKeyboard);
});
</script>

<template>
  <main id="main-content" class="app-page exam-page">
    <template v-if="chapter">
      <PageHeader
        :label="`题库 / ${chapter.number} / 章节测试`"
        :title="chapter.title"
        lead="测试限时作答，提交前不显示答案和解析。登录后作答记录将同步到服务器。"
      />

      <section v-if="!started" class="exam-gate">
        <div class="gate-main">
          <p>开始前确认</p>
          <h2>本次测试共 {{ questions.length }} 道题</h2>
          <p>
            测试限时 {{ Math.ceil(examSeconds / 60) }} 分钟。答题过程中可切换题目并标记待检查项，
            提交后显示答案与解析。
          </p>
          <dl class="gate-facts">
            <div>
              <dt>题目</dt>
              <dd>{{ questions.length }} 题</dd>
            </div>
            <div>
              <dt>限时</dt>
              <dd>{{ Math.ceil(examSeconds / 60) }} 分钟</dd>
            </div>
            <div>
              <dt>反馈</dt>
              <dd>提交后查看解析</dd>
            </div>
          </dl>
          <button type="button" class="button start-button" @click="startExam">
            开始章节测试
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <aside class="gate-aside">
          <p>相关图表</p>
          <ul>
            <li v-for="sceneId in chapter.sceneIds" :key="sceneId">
              <RouterLink :to="getScene(sceneId).path">
                <span>{{ getScene(sceneId).chapter }}</span>
                <strong>{{ getScene(sceneId).shortTitle }}</strong>
                <span aria-hidden="true">→</span>
              </RouterLink>
            </li>
          </ul>
        </aside>
      </section>

      <section v-else-if="submitted && attempt" class="exam-result" aria-labelledby="exam-result-title">
        <div class="score-block">
          <span>正确率</span>
          <strong>{{ accuracy }}<small>%</small></strong>
          <p>{{ attempt.correctCount }} / {{ attempt.total }} 题正确</p>
        </div>
        <div class="result-main">
          <p>{{ timedOut ? "答题时间结束" : "试卷已提交" }}</p>
          <h2 id="exam-result-title">
            {{ accuracy >= 80 ? "正确率达到 80% 以上" : accuracy >= 60 ? "正确率为 60% 至 79%" : "正确率低于 60%" }}
          </h2>
          <p>
            用时 {{ formatDuration(attempt.durationSeconds) }}。下方显示全部题目的答案与解析。
          </p>
          <div class="result-actions">
            <button type="button" class="button" @click="restartExam">重新开始测试</button>
            <RouterLink class="button button-secondary" to="/practice">返回练习</RouterLink>
            <RouterLink
              v-if="reviewScene"
              class="text-link"
              :to="reviewScene.path"
            >
              查看相关图表
              <span aria-hidden="true">→</span>
            </RouterLink>
          </div>
        </div>
      </section>

      <div v-else class="exam-layout">
        <section class="exam-main" aria-label="测试答题区">
          <div class="exam-toolbar">
            <div>
              <span>剩余时间</span>
              <strong :class="{ urgent: remainingSeconds <= 60 }">{{ formattedTime }}</strong>
            </div>
            <ProgressMeter
              class="exam-progress"
              :value="questions.length ? (answeredCount / questions.length) * 100 : 0"
              aria-label="测试作答进度"
            />
            <p>{{ answeredCount }} / {{ questions.length }} 已作答</p>
          </div>

          <QuestionCard
            v-if="currentQuestion"
            :question="currentQuestion"
            :question-number="currentIndex + 1"
            :selected="selected"
            :flagged="flaggedIds.includes(currentQuestion.id)"
            @select="selectAnswer"
            @toggle-flag="toggleFlag"
          />

          <p class="exam-status" role="status">{{ liveMessage }}</p>

          <div class="exam-actions">
            <button
              type="button"
              class="button button-secondary"
              :disabled="currentIndex === 0"
              @click="goToQuestion(Math.max(0, currentIndex - 1))"
            >
              上一题
            </button>
            <button
              v-if="currentIndex < questions.length - 1"
              type="button"
              class="button"
              @click="goToQuestion(currentIndex + 1)"
            >
              下一题
              <span aria-hidden="true">→</span>
            </button>
            <button v-else type="button" class="button submit-button" @click="openSubmitDialog">
              提交试卷并查看结果
            </button>
          </div>

          <div class="exam-secondary-actions">
            <RouterLink to="/practice">退出并返回练习</RouterLink>
            <RouterLink :to="`/bank/${chapter.id}/practice`">前往章节练习</RouterLink>
          </div>
        </section>

        <aside class="exam-aside" aria-label="答题卡">
          <section class="exam-nav-panel">
            <div class="exam-nav-head">
              <div>
                <p>答题卡</p>
                <h2>{{ chapter.shortTitle }}</h2>
              </div>
              <span>{{ flaggedCount }} 道已标记</span>
            </div>
            <ol>
              <li v-for="(question, index) in questions" :key="question.id">
                <button
                  type="button"
                  :class="{
                    answered: answers[question.id] !== undefined,
                    flagged: flaggedIds.includes(question.id),
                    current: currentIndex === index
                  }"
                  :aria-current="currentIndex === index ? 'step' : undefined"
                  :aria-label="`第 ${index + 1} 题，${answers[question.id] !== undefined ? '已作答' : '未作答'}${flaggedIds.includes(question.id) ? '，已标记' : ''}`"
                  @click="goToQuestion(index)"
                >
                  {{ index + 1 }}
                </button>
              </li>
            </ol>
            <ul class="exam-legend">
              <li><span class="answered" />已作答</li>
              <li><span class="flagged" />已标记</li>
              <li><span class="current" />当前题</li>
            </ul>
          </section>

          <section class="exam-note">
            <p>测试规则</p>
            <ul>
              <li>提交前不展示正确答案。</li>
              <li>未答题在提交后按错误计。</li>
              <li>计时结束会自动提交。</li>
            </ul>
          </section>

          <button type="button" class="submit-outline" @click="openSubmitDialog">
            提前提交
          </button>
        </aside>
      </div>

      <section v-if="submitted && attempt" class="review-section" aria-labelledby="review-title">
        <header class="review-head">
          <div>
            <p>答题回顾</p>
            <h2 id="review-title">答案与解析</h2>
          </div>
          <span>{{ attempt.correctCount }} / {{ attempt.total }} 题正确</span>
        </header>
        <ol class="review-list">
          <li v-for="(question, index) in questions" :key="question.id">
            <div class="review-state" :class="{ correct: isCorrect(question) }">
              {{ isCorrect(question) ? "正确" : "错误" }}
            </div>
            <QuestionCard
              :question="question"
              :question-number="index + 1"
              :selected="attempt.answers[question.id] ?? null"
              :revealed="true"
              :disabled="true"
            />
          </li>
        </ol>
      </section>

      <dialog
        ref="submitDialog"
        class="submit-dialog"
        aria-labelledby="submit-dialog-title"
      >
        <form method="dialog">
          <p>提交试卷</p>
          <h2 id="submit-dialog-title">提交试卷并停止计时？</h2>
          <p>
            {{
              answeredCount === questions.length
                ? "全部题目已作答。提交后显示答案与逐题解析。"
                : `还有 ${questions.length - answeredCount} 题未作答，提交后按错误计。`
            }}
          </p>
          <div class="dialog-actions">
            <button type="submit" value="cancel" class="button button-secondary">
              继续答题
            </button>
            <button type="button" class="button" @click="confirmSubmit">提交试卷</button>
          </div>
        </form>
      </dialog>
    </template>

    <section v-else class="missing-chapter">
      <p>章节测试</p>
      <h1>该章节尚未开放测试</h1>
      <p>当前覆盖全书第 1 至第 {{ bankChapters.length }} 章，请返回练习选择章节。</p>
      <RouterLink class="button" to="/practice">返回练习</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.exam-page {
  max-width: var(--content-max);
}

.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 17px;
  color: var(--muted);
  font-size: 12px;
}

.breadcrumb a {
  color: var(--ink);
  font-weight: 650;
}

.exam-gate {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 272px;
  gap: 12px;
  align-items: stretch;
  margin-top: 22px;
}

.gate-main,
.gate-aside {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.gate-main {
  padding: 24px;
  background: var(--paper-strong);
}

.gate-main > p:first-child,
.gate-aside > p:first-child,
.exam-note > p,
.review-head p {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.gate-main h2,
.gate-aside h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.25;
}

.gate-main > p:nth-child(3) {
  max-width: 700px;
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.75;
}

.gate-facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  margin: 24px 0;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.gate-facts div {
  padding: 13px 14px;
  background: var(--surface-muted);
}

.gate-facts dt {
  color: var(--muted);
  font-size: 12px;
}

.gate-facts dd {
  margin: 3px 0 0;
  font-size: 13px;
  font-weight: 700;
}

.start-button {
  min-height: 48px;
  padding-inline: 18px;
}

.gate-aside {
  padding: 20px;
}

.gate-aside ul {
  display: grid;
  padding: 0;
  margin: 15px 0 0;
  list-style: none;
}

.gate-aside li + li {
  border-top: 1px solid var(--line);
}

.gate-aside a {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 10px;
  padding: 13px 0;
}

.gate-aside a > span:first-child {
  grid-column: 1;
  color: var(--muted);
  font-size: 12px;
}

.gate-aside strong {
  grid-column: 1;
  font-size: 14px;
}

.gate-aside a > span:last-child {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  color: var(--forest);
  font-size: 15px;
}

.exam-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  align-items: start;
  margin-top: 22px;
}

.exam-main {
  min-width: 0;
}

.exam-main :deep(.question-card) {
  border-top: 0;
  border-radius: 0 0 var(--radius-md) var(--radius-md);
  box-shadow: var(--shadow-xs);
}

.exam-toolbar {
  display: grid;
  grid-template-columns: auto minmax(120px, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 13px 17px;
  margin-bottom: 0;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-bottom: 0;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
}

.exam-toolbar > div:first-child {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.exam-toolbar span,
.exam-toolbar p {
  color: var(--muted);
  font-size: 12px;
}

.exam-toolbar strong {
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}

.exam-toolbar strong.urgent {
  color: var(--loss);
}

.exam-toolbar p {
  margin: 0;
}

.exam-progress {
  overflow: hidden;
  height: 4px;
  background: var(--line);
  border-radius: 999px;
}

.exam-progress span {
  display: block;
  height: 100%;
  background: var(--supply);
  border-radius: inherit;
  transition: width 160ms ease;
}

.exam-status {
  min-height: 20px;
  margin: 9px 2px 0;
  color: var(--muted);
  font-size: 12px;
}

.exam-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.exam-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
  transform: none;
}

.exam-secondary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  padding-top: 15px;
  margin-top: 16px;
  border-top: 1px solid var(--line);
}

.exam-secondary-actions a {
  color: var(--muted);
  font-size: 13px;
}

.exam-secondary-actions a:hover {
  color: var(--forest);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.submit-button {
  background: #9a4f2f;
  border-color: #9a4f2f;
}

.submit-button:hover {
  background: #ad5d39;
  border-color: #ad5d39;
}

.exam-aside {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
  gap: 12px;
}

.exam-nav-panel,
.exam-note {
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.exam-nav-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.exam-nav-head p {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.exam-nav-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.exam-nav-head > span {
  color: var(--muted);
  font-size: 12px;
}

.exam-nav-panel ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  padding: 0;
  margin: 16px 0;
  list-style: none;
}

.exam-nav-panel button {
  position: relative;
  display: grid;
  width: 100%;
  min-height: 40px;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.exam-nav-panel button.answered {
  color: var(--ink);
  background: var(--paper-strong);
  border-color: var(--line-strong);
}

.exam-nav-panel button.flagged::after {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 5px;
  height: 5px;
  content: "";
  background: var(--supply);
  border-radius: 50%;
}

.exam-nav-panel button.current {
  box-shadow: inset 0 0 0 2px var(--forest);
}

.exam-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 11px;
  padding: 13px 0 0;
  margin: 0;
  color: var(--muted);
  border-top: 1px solid var(--line);
  list-style: none;
  font-size: 12px;
}

.exam-legend li {
  display: flex;
  align-items: center;
  gap: 5px;
}

.exam-legend span {
  width: 8px;
  height: 8px;
  background: var(--line-strong);
  border-radius: 50%;
}

.exam-legend span.flagged {
  background: var(--supply);
  border-radius: 50%;
}

.exam-legend span.current {
  background: transparent;
  border: 2px solid var(--forest);
}

.exam-note ul {
  display: grid;
  gap: 7px;
  padding: 0;
  margin: 10px 0 0;
  color: var(--muted);
  list-style: none;
  font-size: 12px;
  line-height: 1.55;
}

.exam-note li {
  display: flex;
  gap: 7px;
  align-items: baseline;
}

.exam-note li::before {
  width: 4px;
  height: 4px;
  flex: none;
  content: "";
  color: var(--forest);
  background: var(--forest);
  border-radius: 50%;
}

.submit-outline {
  min-height: 42px;
  color: var(--loss);
  background: var(--loss-soft);
  border: 1px solid var(--loss);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  grid-column: 1 / -1;
  font-weight: 650;
}

.exam-result {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding: 24px;
  margin-top: 22px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.score-block {
  padding: 20px;
  color: #ffffff;
  background: var(--forest);
  border-radius: var(--radius-md);
}

.score-block > span {
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
}

.score-block strong {
  display: block;
  margin-top: 3px;
  font-family: var(--font-display);
  font-size: 48px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.score-block small {
  margin-left: 3px;
  font-family: var(--font-sans);
  font-size: 12px;
}

.score-block p {
  margin: 9px 0 0;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
}

.result-main > p:first-child {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.result-main h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
}

.result-main > p:nth-child(3) {
  max-width: 720px;
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.7;
}

.result-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
}

.review-section {
  margin-top: 24px;
}

.review-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}

.review-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
}

.review-head > span {
  color: var(--muted);
  font-size: 12px;
}

.review-list {
  display: grid;
  gap: 14px;
  padding: 0;
  margin: 16px 0 0;
  list-style: none;
}

.review-list > li {
  position: relative;
}

.review-state {
  position: absolute;
  z-index: 2;
  top: 15px;
  right: 16px;
  padding: 3px 8px;
  color: var(--loss);
  background: var(--loss-soft);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 650;
}

.review-state.correct {
  color: var(--profit);
  background: var(--profit-soft);
}

.submit-dialog {
  width: min(480px, calc(100% - 32px));
  padding: 0;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.submit-dialog::backdrop {
  background: rgba(9, 9, 11, 0.56);
  backdrop-filter: blur(3px);
}

.submit-dialog form {
  padding: 24px;
}

.submit-dialog form > p:first-child {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.submit-dialog h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.3;
}

.submit-dialog form > p:nth-child(3) {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 13.5px;
  line-height: 1.7;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 22px;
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

.missing-chapter > p:nth-child(3) {
  color: var(--muted);
}

@media (max-width: 940px) {
  .exam-gate,
  .exam-layout {
    grid-template-columns: 1fr;
  }

  .exam-aside {
    position: static;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
  }

  .submit-outline {
    grid-column: 1 / -1;
  }
}

@media (max-width: 620px) {
  .gate-main {
    padding: 21px;
  }

  .gate-facts {
    grid-template-columns: 1fr;
  }

  .exam-toolbar {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .exam-toolbar p {
    display: none;
  }

  .exam-aside {
    grid-template-columns: 1fr;
  }

  .submit-outline {
    grid-column: auto;
  }

  .exam-result {
    grid-template-columns: 1fr;
  }

  .score-block {
    max-width: 180px;
  }

  .review-state {
    position: static;
    width: max-content;
    margin-bottom: -4px;
    margin-left: auto;
  }
}
</style>
