<script setup lang="ts">
import { computed, onMounted } from "vue";
import PageHeader from "@/components/PageHeader.vue";
import {
  bankChapters,
  bankQuestions,
  isAnswerCorrect
} from "@/data/questions";
import { scenes, type SceneMeta } from "@/data/scenes";
import { useProfileStore } from "@/stores/profile";
import { useProgressStore } from "@/stores/progress";
import { useQuestionBankStore } from "@/stores/questionBank";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";

const profile = useProfileStore();
const progress = useProgressStore();
const bank = useQuestionBankStore();
const auth = useAuthStore();
const learningData = useLearningDataStore();

const displayName = computed(
  () => auth.user?.displayName ?? profile.displayName
);
const className = computed(
  () => auth.user?.className || profile.className
);
const initial = computed(
  () => displayName.value.trim().slice(0, 1) || "学"
);
const hasIdentity = computed(() => Boolean(auth.user || profile.hasProfile));
const identityLabel = computed(() =>
  auth.user
    ? "服务器学习档案"
    : hasIdentity.value
      ? "本机学习档案"
      : "尚未创建学习档案"
);
interface ActivityEvent {
  at: number;
  type: "scene" | "practice" | "exam";
  title: string;
  detail: string;
  path: string;
}

const createdLabel = computed(() => {
  if (!profile.profile) {
    return "尚未创建学习档案";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(profile.profile.createdAt);
});

const answeredQuestions = computed(() => {
  const seen = new Set<string>();
  for (const attempt of bank.attempts) {
    for (const questionId of Object.keys(attempt.answers)) {
      seen.add(questionId);
    }
  }
  return seen.size;
});

const accuracy = computed(() => {
  const total = bank.attempts.reduce((sum, attempt) => sum + attempt.total, 0);
  const correct = bank.attempts.reduce((sum, attempt) => sum + attempt.correctCount, 0);
  return total ? Math.round((correct / total) * 100) : 0;
});

function attemptPath(chapterId: string, mode: "practice" | "exam"): string {
  if (chapterId === "review-mistakes") {
    return "/practice/mistakes";
  }
  if (chapterId === "review-starred") {
    return "/practice/starred";
  }
  return bankChapters.some((chapter) => chapter.id === chapterId)
    ? `/bank/${chapterId}/${mode}`
    : "/practice";
}

const recentEvents = computed<ActivityEvent[]>(() => {
  if (auth.isAuthenticated && learningData.data) {
    const attemptEvents = learningData.data.attempts.map((attempt) => {
      const chapter = bankChapters.find(
        (candidate) => candidate.id === attempt.chapter_id
      );
      return {
        at: new Date(attempt.finished_at).getTime(),
        type: attempt.mode,
        title: chapter?.title ?? "章节练习",
        detail: `${attempt.correct_count} / ${attempt.total} 题正确`,
        path: attemptPath(attempt.chapter_id, attempt.mode)
      };
    });
    const chartEvents = learningData.data.chartRecords.map((record) => {
      const scene = scenes.find(
        (candidate) => candidate.id === record.scene_id
      );
      const query = new URLSearchParams(
        Object.entries(record.params).map(([key, value]) => [
          key,
          String(value)
        ])
      ).toString();
      return {
        at: new Date(record.created_at).getTime(),
        type: "scene" as const,
        title: scene?.title ?? record.title,
        detail: scene?.chapter ?? "图表",
        path: `${scene?.path ?? "/lab"}${query ? `?${query}` : ""}`
      };
    });
    return [...chartEvents, ...attemptEvents]
      .sort((left, right) => right.at - left.at)
      .slice(0, 7);
  }

  const sceneEvents = Object.entries(progress.visited).flatMap(([sceneId, at]) => {
    const scene = scenes.find((candidate) => candidate.id === sceneId);
    if (!scene) {
      return [];
    }

    return [
      {
        at,
        type: "scene" as const,
        title: scene.title,
        detail: `${scene.chapter} 图表`,
        path: scene.path
      }
    ];
  });
  const attemptEvents = bank.attempts.map((attempt) => {
    const chapter = bankChapters.find((candidate) => candidate.id === attempt.chapterId);
    return {
      at: attempt.finishedAt,
      type: attempt.mode,
      title:
        chapter?.title ??
        (attempt.chapterId === "review-mistakes"
          ? "错题重练"
          : attempt.chapterId === "review-starred"
            ? "收藏练习"
            : "章节练习"),
      detail: `${attempt.correctCount} / ${attempt.total} 题正确`,
      path: attemptPath(attempt.chapterId, attempt.mode)
    };
  });

  return [...sceneEvents, ...attemptEvents]
    .sort((left, right) => right.at - left.at)
    .slice(0, 7);
});

const questionById = new Map(
  bankQuestions.map((question) => [question.id, question])
);

const weakTopics = computed(() => {
  if (auth.isAuthenticated && learningData.data) {
    return learningData.data.weakPoints.slice(0, 5).map((item) => ({
      topic: item.topic,
      count: item.wrong_count
    }));
  }

  const counts = new Map<string, number>();

  for (const attempt of bank.attempts) {
    for (const [questionId, selected] of Object.entries(attempt.answers)) {
      const question = questionById.get(questionId);
      if (!question || isAnswerCorrect(question, selected)) {
        continue;
      }

      for (const topic of question.topics) {
        counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
  }

  return Array.from(counts, ([topic, count]) => ({ topic, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
});

const weakPracticePath = computed(() => {
  const weakTopic = weakTopics.value[0]?.topic;
  if (weakTopic) {
    const matchedQuestion = bankQuestions.find((question) =>
      question.topics.some(
        (topic) => topic.includes(weakTopic) || weakTopic.includes(topic)
      )
    );
    if (matchedQuestion) {
      return `/bank/${matchedQuestion.chapterId}/practice`;
    }
  }
  const sceneChapter = bankChapters.find((chapter) =>
    chapter.sceneIds.includes(nextScene.value.id)
  );
  return `/bank/${sceneChapter?.id ?? "demand-supply"}/practice`;
});

const nextScene = computed<SceneMeta>(() => {
  const weakTopic = weakTopics.value[0]?.topic;
  const byTopic = weakTopic
    ? scenes.find((scene) =>
        scene.concepts.some(
          (concept) => concept.includes(weakTopic) || weakTopic.includes(concept)
        )
      )
    : null;

  return byTopic ?? scenes.find((scene) => !progress.isVisited(scene.id)) ?? scenes[0];
});

const effectiveVisitedCount = computed(() => {
  if (auth.isAuthenticated && learningData.data) {
    return new Set(
      learningData.data.chartRecords.map((record) => record.scene_id)
    ).size;
  }
  return progress.visitedCount;
});

const effectiveAnsweredQuestions = computed(() =>
  auth.isAuthenticated && learningData.data?.stats
    ? learningData.data.stats.answered_questions
    : answeredQuestions.value
);

const effectiveAccuracy = computed(() => {
  const stats = learningData.data?.stats;
  if (auth.isAuthenticated && stats && stats.answered_questions > 0) {
    return Math.round(
      (stats.correct_questions / stats.answered_questions) * 100
    );
  }
  return accuracy.value;
});

const activityByDay = computed(() => {
  const counts = new Map<string, number>();

  if (auth.isAuthenticated && learningData.data) {
    for (const item of learningData.data.activity) {
      counts.set(item.date.slice(0, 10), item.count);
    }
    return counts;
  }

  for (const at of Object.values(progress.visited)) {
    const key = dayKey(new Date(at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  for (const attempt of bank.attempts) {
    const key = dayKey(new Date(attempt.finishedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return counts;
});

const activityWeeks = computed(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const mondayOffset = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(start.getDate() - mondayOffset - 7 * 11);

  return Array.from({ length: 12 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = new Date(start);
      date.setDate(start.getDate() + weekIndex * 7 + dayIndex);
      const key = dayKey(date);
      const count = activityByDay.value.get(key) ?? 0;
      return {
        key,
        count,
        level: Math.min(3, count),
        isFuture: date > today,
        label: new Intl.DateTimeFormat("zh-CN", {
          month: "short",
          day: "numeric"
        }).format(date)
      };
    })
  );
});

const activeDays = computed(
  () => activityWeeks.value.flat().filter((day) => day.count > 0).length
);

function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function eventLabel(type: ActivityEvent["type"]): string {
  if (type === "scene") {
    return "图表";
  }

  return type === "practice" ? "章节练习" : "章节测试";
}

function dateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(timestamp);
}

onMounted(() => {
  void learningData.load();
});
</script>

<template>
  <main id="main-content" class="app-page profile-page">
    <PageHeader title="学习档案">
      <template #actions>
        <RouterLink v-if="!auth.isAuthenticated" class="text-link" to="/login">
          登录并同步
        </RouterLink>
        <RouterLink class="button button-secondary" to="/settings">打开设置</RouterLink>
        <RouterLink class="button" :to="nextScene.path">
          继续学习
          <span aria-hidden="true">→</span>
        </RouterLink>
      </template>
    </PageHeader>

    <section class="profile-hero" aria-label="学习档案概况">
      <div class="identity-panel">
        <span class="avatar" aria-hidden="true">{{ initial }}</span>
        <div>
          <p>{{ identityLabel }}</p>
          <h2>{{ displayName }}</h2>
          <span>{{ className }}</span>
        </div>
        <RouterLink v-if="!hasIdentity" class="text-link" to="/login">
          立即创建
          <span aria-hidden="true">→</span>
        </RouterLink>
        <span v-else class="created-at">
          {{
            auth.isAuthenticated
              ? "账号数据同步已启用"
              : `创建于 ${createdLabel}`
          }}
        </span>
      </div>

      <dl class="profile-stats">
        <div>
          <dt>已查看图表</dt>
          <dd>{{ effectiveVisitedCount }}<small> / {{ scenes.length }}</small></dd>
        </div>
        <div>
          <dt>已作答题目</dt>
          <dd>{{ effectiveAnsweredQuestions }}<small> 道</small></dd>
        </div>
        <div>
          <dt>练习与测试正确率</dt>
          <dd>
            {{
              auth.isAuthenticated
                ? learningData.data?.stats?.attempts
                  ? `${effectiveAccuracy}%`
                  : "暂无"
                : bank.attempts.length
                  ? `${effectiveAccuracy}%`
                  : "暂无"
            }}
          </dd>
        </div>
      </dl>
    </section>

    <div class="profile-layout">
      <div class="profile-main">
        <section class="activity-panel" aria-labelledby="activity-title">
          <header class="panel-head">
            <div>
              <p>学习记录</p>
              <h2 id="activity-title">近 12 周活跃度</h2>
            </div>
            <span>{{ activeDays }} 天有学习记录</span>
          </header>

          <div class="heatmap-wrap">
            <div class="heatmap" aria-label="近 12 周学习记录热力图">
              <div
                v-for="(week, weekIndex) in activityWeeks"
                :key="weekIndex"
                class="heat-week"
              >
                <span
                  v-for="day in week"
                  :key="day.key"
                  class="heat-day"
                  :class="[`level-${day.level}`, { future: day.isFuture }]"
                  role="img"
                  :aria-label="`${day.label}，${day.count} 次学习活动`"
                />
              </div>
            </div>
            <div class="heatmap-legend" aria-hidden="true">
              <span>少</span>
              <i class="level-0" />
              <i class="level-1" />
              <i class="level-2" />
              <i class="level-3" />
              <span>多</span>
            </div>
          </div>
        </section>

        <section class="recent-panel" aria-labelledby="recent-title">
          <header class="panel-head">
            <div>
              <p>学习动态</p>
              <h2 id="recent-title">最近学习记录</h2>
            </div>
            <RouterLink class="text-link" to="/practice">前往练习</RouterLink>
          </header>

          <ol v-if="recentEvents.length" class="event-list">
            <li v-for="event in recentEvents" :key="`${event.type}-${event.at}`">
              <span class="event-type">{{ eventLabel(event.type) }}</span>
              <RouterLink :to="event.path">
                <strong>{{ event.title }}</strong>
                <span>{{ event.detail }}</span>
              </RouterLink>
              <time :datetime="new Date(event.at).toISOString()">
                {{ dateLabel(event.at) }}
              </time>
            </li>
          </ol>
          <div v-else class="empty-panel">
            <strong>暂无学习记录</strong>
            <p>查看图表或完成章节练习后，记录会显示在这里。</p>
            <RouterLink class="text-link" :to="scenes[0].path">
              查看第一张图表
              <span aria-hidden="true">→</span>
            </RouterLink>
          </div>
        </section>
      </div>

      <aside class="profile-aside" aria-label="学习建议">
        <section class="weak-panel">
          <p>复习建议</p>
          <h2>{{ weakTopics.length ? "高频错题知识点" : "暂无错题记录" }}</h2>
          <ul v-if="weakTopics.length">
            <li v-for="item in weakTopics" :key="item.topic">
              <span>{{ item.topic }}</span>
              <strong>{{ item.count }} 次错误</strong>
            </li>
          </ul>
          <p v-else class="weak-empty">
            完成章节练习后，系统会按错题知识点生成复习建议。
          </p>
          <RouterLink class="text-link" :to="weakPracticePath">
            开始章节练习
            <span aria-hidden="true">→</span>
          </RouterLink>
        </section>

        <RouterLink
          class="next-card"
          :to="nextScene.path"
          :style="{
            '--next-accent': nextScene.accent,
            '--next-soft': nextScene.accentSoft
          }"
        >
          <span>推荐下一步</span>
          <strong>{{ nextScene.title }}</strong>
          <p>{{ nextScene.kicker }}</p>
          <span class="next-card-link">
            打开图表
            <span aria-hidden="true">→</span>
          </span>
        </RouterLink>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.profile-page {
  max-width: var(--content-max);
}

.profile-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(340px, 0.8fr);
  gap: 1px;
  overflow: hidden;
  margin-top: 22px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.identity-panel,
.profile-stats {
  background: var(--paper-strong);
}

.identity-panel {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  gap: 15px;
  align-items: center;
  padding: 20px 22px;
}

.avatar {
  display: grid;
  width: 60px;
  height: 60px;
  place-items: center;
  color: #ffffff;
  background: var(--accent-grad);
  border-radius: var(--radius-md);
  font-family: var(--font-display);
  font-size: 24px;
}

.identity-panel p,
.panel-head p,
.weak-panel > p:first-child {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.identity-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  line-height: 1.25;
}

.identity-panel div > span {
  display: block;
  margin-top: 3px;
  color: var(--muted);
  font-size: 13px;
}

.created-at {
  align-self: start;
  color: var(--muted);
  font-size: 12px;
}

.profile-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 0;
  margin: 0;
}

.profile-stats div {
  display: grid;
  align-content: center;
  padding: 18px;
}

.profile-stats div + div {
  border-left: 1px solid var(--line);
}

.profile-stats dt {
  color: var(--muted);
  font-size: 12px;
}

.profile-stats dd {
  margin: 4px 0 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.profile-stats small {
  color: var(--muted);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 500;
}

.profile-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 14px;
  align-items: start;
  margin-top: 20px;
}

.profile-aside {
  grid-template-columns: minmax(0, 1fr);
}

.profile-main,
.profile-aside {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.profile-aside {
  position: static;
  grid-template-columns: minmax(0, 1fr);
}

.activity-panel,
.recent-panel,
.weak-panel {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.activity-panel,
.recent-panel {
  padding: 19px 20px;
}

.panel-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
}

.panel-head h2,
.weak-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.3;
}

.panel-head > span {
  color: var(--muted);
  font-size: 12px;
}

.heatmap-wrap {
  margin-top: 18px;
}

.heatmap {
  display: grid;
  width: min(100%, 560px);
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 5px;
}

.heat-week {
  display: grid;
  grid-template-rows: repeat(7, 1fr);
  gap: 5px;
}

.heat-day {
  aspect-ratio: 1;
  min-height: 8px;
  background: var(--surface-muted);
  border-radius: 6px;
}

.heat-day.level-1 {
  background: #ccebe6;
}

.heat-day.level-2 {
  background: #5eead4;
}

.heat-day.level-3 {
  background: var(--forest);
}

.heat-day.future {
  opacity: 0.28;
}

.heatmap-legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  margin-top: 9px;
  color: var(--muted);
  font-size: 12px;
}

.heatmap-legend i {
  width: 10px;
  height: 10px;
  background: var(--surface-muted);
  border-radius: 6px;
}

.heatmap-legend i.level-1 {
  background: #ccebe6;
}

.heatmap-legend i.level-2 {
  background: #5eead4;
}

.heatmap-legend i.level-3 {
  background: var(--forest);
}

.recent-panel .panel-head {
  padding-bottom: 13px;
  border-bottom: 1px solid var(--line);
}

.event-list {
  padding: 0;
  margin: 0;
  list-style: none;
}

.event-list li {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) auto;
  gap: 11px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}

.event-list li:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.event-type {
  padding: 3px 6px;
  color: var(--ink);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
  text-align: center;
}

.event-list a {
  display: grid;
  gap: 2px;
}

.event-list strong {
  font-size: 14px;
}

.event-list a span {
  color: var(--muted);
  font-size: 12.5px;
}

.event-list time {
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.empty-panel {
  display: grid;
  justify-items: start;
  gap: 5px;
  padding: 25px 0 8px;
}

.empty-panel strong {
  font-size: 16px;
}

.empty-panel p {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 13px;
}

.weak-panel {
  padding: 18px;
}

.weak-panel h2 {
  margin-bottom: 12px;
}

.weak-panel ul {
  display: grid;
  padding: 0;
  margin: 0 0 14px;
  list-style: none;
}

.weak-panel li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.weak-panel li strong {
  color: var(--coral);
  font-size: 12px;
}

.weak-empty {
  margin: 0 0 14px;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.next-card {
  display: grid;
  gap: 4px;
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-top: 3px solid var(--next-accent);
  border-radius: var(--radius-md);
}

.next-card > span:first-child {
  color: var(--next-accent);
  font-size: 12px;
  font-weight: 650;
}

.next-card strong {
  font-family: var(--font-display);
  font-size: 19px;
  line-height: 1.25;
}

.next-card p {
  margin: 1px 0 9px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

.next-card-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  color: var(--next-accent);
  border-top: 1px solid var(--line);
  font-size: 12px;
  font-weight: 700;
}

@media (max-width: 980px) {
  .profile-hero {
    grid-template-columns: 1fr;
  }

  .profile-layout {
    grid-template-columns: 1fr;
  }

  .profile-aside {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .identity-panel {
    grid-template-columns: 58px minmax(0, 1fr);
    padding: 17px;
  }

  .avatar {
    width: 54px;
    height: 54px;
    font-size: 24px;
  }

  .identity-panel > .text-link,
  .created-at {
    grid-column: 2;
  }

  .profile-stats {
    grid-template-columns: 1fr;
  }

  .profile-stats div {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 13px 17px;
  }

  .profile-stats div + div {
    border-top: 1px solid var(--line);
    border-left: 0;
  }

  .profile-stats dd {
    margin: 0;
  }

  .activity-panel,
  .recent-panel {
    padding: 16px;
  }

  .heatmap {
    gap: 4px;
  }

  .heat-week {
    gap: 4px;
  }

  .event-list li {
    grid-template-columns: 38px minmax(0, 1fr);
  }

  .event-list time {
    grid-column: 2;
  }

  .profile-aside {
    grid-template-columns: 1fr;
  }
}
</style>
