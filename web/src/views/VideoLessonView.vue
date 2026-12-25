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
import ProgressMeter from "@/components/ProgressMeter.vue";
import FormulaText from "@/components/FormulaText.vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import SceneThumbnail from "@/components/SceneThumbnail.vue";
import TermPreviewPopover from "@/components/TermPreviewPopover.vue";
import { bookChapterById } from "@/data/book";
import {
  activeNodeAt,
  courseVideoPath,
  courseVideoUrl,
  formatVideoDuration,
  formatVideoTime,
  getCourseVideoSummary,
  loadCourseVideo,
  neighboringCourseVideos,
  questionsForVideoNode,
  scenesForVideoNode,
  termsForVideoNode,
  type CourseVideo,
  type VideoKnowledgeNode
} from "@/data/courseVideos";
import type { GlossaryTerm } from "@/data/glossary";
import { catalogQuestionTypeLabels } from "@/data/contentCatalog";
import { useAuthStore } from "@/stores/auth";
import { useVideoProgressStore } from "@/stores/videoProgress";

const route = useRoute();
const auth = useAuthStore();
const videoProgress = useVideoProgressStore();
const videoId = computed(() => String(route.params.videoId ?? ""));
const summary = computed(() => getCourseVideoSummary(videoId.value));
const chapter = computed(() =>
  summary.value ? bookChapterById.get(summary.value.chapterId) : undefined
);
const adjacent = computed(() => neighboringCourseVideos(videoId.value));
const video = ref<CourseVideo | null>(null);
const loading = ref(true);
const loadError = ref("");
const videoError = ref("");
const player = ref<HTMLVideoElement | null>(null);
const currentTime = ref(0);
const duration = ref(summary.value?.durationSec ?? 0);
const activeNodeId = ref("");
const selectedTerm = ref<GlossaryTerm | null>(null);
const termAnchor = ref({ left: 0, top: 0, right: 0, bottom: 0 });
const restoredPosition = ref(0);
let lastLocalSave = 0;
let lastServerSync = 0;
let restoreApplied = false;

const nodes = computed(() => video.value?.nodes ?? []);
const activeNode = computed<VideoKnowledgeNode | null>(() => {
  const selected = nodes.value.find(
    (node) => node.id === activeNodeId.value
  );
  return (
    selected ??
    activeNodeAt(nodes.value, currentTime.value) ??
    nodes.value[0] ??
    null
  );
});
const activeNodeSegments = computed(() => {
  if (!video.value || !activeNode.value) {
    return [];
  }
  const ids = new Set(activeNode.value.sourceSegmentIds);
  return video.value.segments.filter((segment) => ids.has(segment.id));
});
const currentSegmentId = computed(
  () =>
    activeNodeSegments.value.find(
      (segment) =>
        currentTime.value >= segment.startSec &&
        currentTime.value < segment.endSec
    )?.id ?? ""
);
const nodeTerms = computed(() =>
  activeNode.value ? termsForVideoNode(activeNode.value) : []
);
const nodeScenes = computed(() =>
  activeNode.value && video.value
    ? scenesForVideoNode(activeNode.value, video.value.video.chapterId)
    : []
);
const nodeQuestions = computed(() =>
  activeNode.value && video.value
    ? questionsForVideoNode(video.value, activeNode.value)
    : []
);
const completedNodeIds = computed(
  () => new Set(videoProgress.completedNodeIds(videoId.value))
);
const completedCount = computed(() => completedNodeIds.value.size);
const progressPercent = computed(() =>
  nodes.value.length
    ? Math.min(
        100,
        Math.round((completedCount.value / nodes.value.length) * 100)
      )
    : 0
);
const playbackRatio = computed(() =>
  duration.value > 0
    ? Math.min(100, (currentTime.value / duration.value) * 100)
    : 0
);
const mediaUrl = computed(() => courseVideoUrl(videoId.value));
const canDownload = computed(() => video.value?.video.downloadAllowed ?? true);
const savedProgressLabel = computed(() =>
  auth.isAuthenticated
    ? "观看进度已同步到账号"
    : "观看进度保存在当前浏览器"
);

function formatNodeRange(node: VideoKnowledgeNode): string {
  return `${formatVideoTime(node.startSec)} 至 ${formatVideoTime(node.endSec)}`;
}

function nodeFill(node: VideoKnowledgeNode): number {
  if (currentTime.value >= node.endSec) {
    return 100;
  }
  if (currentTime.value <= node.startSec) {
    return 0;
  }
  return Math.round(
    ((currentTime.value - node.startSec) /
      Math.max(1, node.endSec - node.startSec)) *
      100
  );
}

function nodeWidth(node: VideoKnowledgeNode): string {
  return `${Math.max(
    2,
    ((node.endSec - node.startSec) / Math.max(1, duration.value)) * 100
  )}%`;
}

function isComplete(nodeId: string): boolean {
  return completedNodeIds.value.has(nodeId);
}

function seekTo(seconds: number, play = true) {
  const element = player.value;
  if (!element) {
    return;
  }
  element.currentTime = Math.max(0, Math.min(seconds, duration.value || seconds));
  currentTime.value = element.currentTime;
  if (play) {
    void element.play().catch(() => undefined);
  }
}

function selectNode(node: VideoKnowledgeNode) {
  activeNodeId.value = node.id;
  seekTo(node.startSec);
}

function restorePosition() {
  if (restoreApplied || !player.value || !videoProgress.loaded) {
    return;
  }
  const requestedNodeId =
    typeof route.query.node === "string" ? route.query.node : "";
  const requestedNode = requestedNodeId
    ? nodes.value.find((node) => node.id === requestedNodeId)
    : undefined;
  if (requestedNode) {
    player.value.currentTime = requestedNode.startSec;
    currentTime.value = requestedNode.startSec;
    activeNodeId.value = requestedNode.id;
    restoreApplied = true;
    return;
  }
  const saved = videoProgress.recordFor(videoId.value);
  if (!saved || saved.positionSec < 8) {
    restoreApplied = true;
    return;
  }
  if (duration.value && saved.positionSec >= duration.value - 5) {
    restoreApplied = true;
    return;
  }
  player.value.currentTime = saved.positionSec;
  currentTime.value = saved.positionSec;
  restoredPosition.value = saved.positionSec;
  activeNodeId.value =
    activeNodeAt(nodes.value, saved.positionSec)?.id ?? activeNodeId.value;
  restoreApplied = true;
}

function updatePlaybackState() {
  const element = player.value;
  if (!element || !video.value) {
    return;
  }
  currentTime.value = element.currentTime;
  duration.value = Number.isFinite(element.duration)
    ? element.duration
    : video.value.video.durationSec;
  const crossing = activeNodeAt(nodes.value, currentTime.value);
  if (crossing) {
    activeNodeId.value = crossing.id;
  }
  const completed = nodes.value
    .filter((node) => currentTime.value >= node.endSec - 0.8)
    .map((node) => node.id);
  const now = Date.now();
  if (completed.length || now - lastLocalSave > 2500) {
    videoProgress.record(
      videoId.value,
      currentTime.value,
      duration.value,
      completed
    );
    lastLocalSave = now;
  }
  if (now - lastServerSync > 20_000) {
    lastServerSync = now;
    void videoProgress.sync(videoId.value);
  }
}

function saveNow(sync = true) {
  if (!player.value) {
    return;
  }
  const completed = nodes.value
    .filter((node) => player.value!.currentTime >= node.endSec - 0.8)
    .map((node) => node.id);
  videoProgress.record(
    videoId.value,
    player.value.currentTime,
    duration.value,
    completed
  );
  if (sync) {
    void videoProgress.sync(videoId.value);
  }
}

function markActiveNodeComplete() {
  if (!activeNode.value) {
    return;
  }
  videoProgress.record(
    videoId.value,
    currentTime.value,
    duration.value,
    [activeNode.value.id]
  );
  void videoProgress.sync(videoId.value);
}

function handleEnded() {
  const all = nodes.value.map((node) => node.id);
  videoProgress.record(videoId.value, duration.value, duration.value, all);
  void videoProgress.sync(videoId.value);
}

function handleLoadedMetadata(event: Event) {
  const element = event.currentTarget as HTMLVideoElement | null;
  if (!element) {
    return;
  }
  duration.value = Number.isFinite(element.duration)
    ? element.duration
    : summary.value?.durationSec ?? 0;
  restorePosition();
}

function openTerm(term: GlossaryTerm, event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  termAnchor.value = {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom
  };
  selectedTerm.value = term;
}

function askVideoLink(question = "") {
  return {
    path: "/ask",
    query: {
      video: videoId.value,
      ...(activeNode.value ? { node: activeNode.value.id } : {}),
      ...(question ? { q: question } : {})
    }
  };
}

function questionPath(questionId: string): string {
  return `/bank/${summary.value?.chapterId}/questions#${questionId}`;
}

async function loadVideo() {
  loading.value = true;
  loadError.value = "";
  const loaded = await loadCourseVideo(videoId.value);
  if (!loaded) {
    loadError.value = "未找到该课程视频。";
    loading.value = false;
    return;
  }
  video.value = loaded;
  duration.value = loaded.video.durationSec;
  const requestedNodeId =
    typeof route.query.node === "string" ? route.query.node : "";
  activeNodeId.value =
    loaded.nodes.find((node) => node.id === requestedNodeId)?.id ??
    loaded.nodes[0]?.id ??
    "";
  loading.value = false;
  await nextTick();
  restorePosition();
}

watch(videoId, () => {
  restoredPosition.value = 0;
  restoreApplied = false;
  videoError.value = "";
  currentTime.value = 0;
  selectedTerm.value = null;
  video.value = null;
  void videoProgress.load().then(() => loadVideo());
});

watch(
  () => route.query.node,
  (nodeId) => {
    if (
      typeof nodeId === "string" &&
      nodes.value.some((node) => node.id === nodeId)
    ) {
      activeNodeId.value = nodeId;
    }
  }
);

onMounted(async () => {
  await videoProgress.load();
  await loadVideo();
});

onBeforeUnmount(() => {
  saveNow(true);
});
</script>

<template>
  <main id="main-content" class="app-page video-lesson-page">
    <template v-if="summary">
      <nav class="video-breadcrumb" aria-label="面包屑导航">
        <RouterLink to="/book">整书学习</RouterLink>
        <span aria-hidden="true">/</span>
        <RouterLink :to="`/book/${summary.chapterId}`">
          第 {{ chapter?.number }} 章 {{ summary.chapterTitle }}
        </RouterLink>
        <span aria-hidden="true">/</span>
        <span>课程精讲</span>
      </nav>

      <PageHeader
        :label="`第 ${chapter?.number ?? ''} 章，课程精讲`"
        :title="summary.title"
        :lead="`${formatVideoDuration(summary.durationSec)}，${summary.nodeCount} 个知识节点，可在播放器中按节点跳转。`"
      >
        <template #actions>
          <a
            v-if="canDownload"
            class="button button-secondary"
            :href="mediaUrl"
            download
          >
            <AppIcon name="download" :size="15" />
            下载视频
          </a>
          <RouterLink
            class="button"
            :to="`/book/${summary.chapterId}`"
          >
            返回章节
          </RouterLink>
        </template>
      </PageHeader>

      <div class="video-layout">
        <section class="video-main" aria-label="课程视频">
          <div v-if="loading" class="video-loading">
            正在加载课程视频
          </div>
          <div v-else-if="loadError" class="video-loading error">
            {{ loadError }}
          </div>
          <template v-else-if="video">
            <div class="video-stage">
              <video
                ref="player"
                :src="mediaUrl"
                controls
                playsinline
                preload="metadata"
                @loadedmetadata="handleLoadedMetadata"
                @timeupdate="updatePlaybackState"
                @pause="saveNow(true)"
                @ended="handleEnded"
                @error="videoError = '视频暂时无法加载，请稍后重试。'"
              >
                当前浏览器不支持 HTML5 视频播放。
              </video>
            </div>
            <p v-if="videoError" class="video-error" role="status">
              {{ videoError }}
            </p>

            <div class="video-timeline" aria-label="视频知识节点">
              <div class="timeline-track">
                <button
                  v-for="node in nodes"
                  :key="node.id"
                  type="button"
                  class="timeline-node"
                  :class="{
                    active: activeNode?.id === node.id,
                    complete: isComplete(node.id)
                  }"
                  :style="{ width: nodeWidth(node) }"
                  :aria-label="`播放${node.title}，${formatNodeRange(node)}`"
                  @click="selectNode(node)"
                >
                  <span :style="{ width: `${nodeFill(node)}%` }" />
                </button>
                <i
                  class="timeline-playhead"
                  :style="{ left: `${playbackRatio}%` }"
                  aria-hidden="true"
                />
              </div>
              <div class="timeline-labels">
                <span>{{ formatVideoTime(currentTime) }}</span>
                <span>{{ formatVideoTime(duration) }}</span>
              </div>
            </div>

            <p v-if="restoredPosition" class="resume-note">
              已从上次观看位置 {{ formatVideoTime(restoredPosition) }} 继续。
            </p>

            <section v-if="activeNode" class="node-detail">
              <header>
                <div>
                  <p>当前节点</p>
                  <h2>{{ activeNode.title }}</h2>
                  <span>{{ formatNodeRange(activeNode) }}</span>
                </div>
                <button
                  type="button"
                  class="mark-complete"
                  :class="{ complete: isComplete(activeNode.id) }"
                  :aria-pressed="isComplete(activeNode.id)"
                  @click="markActiveNodeComplete"
                >
                  <AppIcon
                    :name="isComplete(activeNode.id) ? 'check' : 'plus'"
                    :size="13"
                  />
                  {{ isComplete(activeNode.id) ? "已完成" : "标记本节完成" }}
                </button>
              </header>

              <p v-if="activeNode.summary" class="node-summary">
                <RichMathText :text="activeNode.summary" />
              </p>

              <div v-if="activeNode.keyPoints.length" class="node-key-points">
                <h3>本节要点</h3>
                <ul>
                  <li
                    v-for="point in activeNode.keyPoints"
                    :key="point"
                  >
                    <RichMathText :text="point" />
                  </li>
                </ul>
              </div>

              <blockquote
                v-if="activeNode.evidenceQuotes[0]"
                class="node-quote"
              >
                <RichMathText :text="activeNode.evidenceQuotes[0]" />
              </blockquote>

              <section v-if="nodeTerms.length" class="node-links">
                <h3>关联术语</h3>
                <div class="link-chip-row">
                  <button
                    v-for="term in nodeTerms"
                    :key="term.id"
                    type="button"
                    class="link-chip"
                    @click="openTerm(term, $event)"
                  >
                    {{ term.title }}
                  </button>
                </div>
              </section>

              <section v-if="activeNode.formulaHints.length" class="node-formulas">
                <h3>公式提示</h3>
                <article
                  v-for="formula in activeNode.formulaHints"
                  :key="formula.tex"
                >
                  <FormulaText :tex="formula.tex" :label="formula.plain" display />
                  <p><RichMathText :text="formula.meaning" /></p>
                </article>
              </section>

              <section v-if="nodeScenes.length" class="node-links">
                <h3>关联图表</h3>
                <div class="scene-link-grid">
                  <RouterLink
                    v-for="scene in nodeScenes"
                    :key="scene.id"
                    :to="scene.path"
                  >
                    <SceneThumbnail :scene-id="scene.id" />
                    <span>
                      <strong>{{ scene.shortTitle }}</strong>
                      <small>{{ scene.kicker }}</small>
                    </span>
                  </RouterLink>
                </div>
              </section>

              <section v-if="nodeQuestions.length" class="node-links">
                <h3>关联题目</h3>
                <div class="node-question-grid">
                  <RouterLink
                    v-for="question in nodeQuestions"
                    :key="question.id"
                    :to="questionPath(question.id)"
                  >
                    <span>{{ catalogQuestionTypeLabels[question.type] }}</span>
                    <strong>{{ question.topics.slice(0, 2).join("、") }}</strong>
                    <AppIcon name="arrow-right" :size="13" />
                  </RouterLink>
                </div>
              </section>

              <section class="video-ai-panel">
                <div>
                  <p>AI 视频问答</p>
                  <h3>就本节内容继续提问</h3>
                  <span>{{ savedProgressLabel }}。</span>
                </div>
                <div class="ai-question-list">
                  <RouterLink
                    v-for="question in activeNode.qaSuggestions.slice(0, 3)"
                    :key="question"
                    :to="askVideoLink(question)"
                  >
                    {{ question }}
                    <AppIcon name="arrow-right" :size="12" />
                  </RouterLink>
                  <RouterLink :to="askVideoLink()" class="ask-custom">
                    自定义问题
                    <AppIcon name="arrow-right" :size="12" />
                  </RouterLink>
                </div>
              </section>

              <details class="node-transcript">
                <summary>查看本节字幕</summary>
                <ol>
                  <li
                    v-for="segment in activeNodeSegments"
                    :key="segment.id"
                    :class="{ active: segment.id === currentSegmentId }"
                  >
                    <button
                      type="button"
                      @click="seekTo(segment.startSec)"
                    >
                      <span>{{ formatVideoTime(segment.startSec) }}</span>
                      <p>{{ segment.text }}</p>
                    </button>
                  </li>
                </ol>
              </details>
            </section>
          </template>
        </section>

        <aside class="video-outline" aria-label="课程节点">
          <section class="video-progress-card">
            <div>
              <span>观看进度</span>
              <strong>{{ progressPercent }}%</strong>
            </div>
            <ProgressMeter
              class="video-progress-track"
              :value="progressPercent"
              size="sm"
              aria-label="课程视频观看进度"
            />
            <p>{{ completedCount }} / {{ nodes.length }} 个节点已完成</p>
          </section>

          <section class="node-list-card">
            <header>
              <p>课程节点</p>
              <h2>{{ summary.nodeCount }} 个知识节点</h2>
            </header>
            <ol>
              <li v-for="(node, index) in nodes" :key="node.id">
                <button
                  type="button"
                  :class="{
                    active: activeNode?.id === node.id,
                    complete: isComplete(node.id)
                  }"
                  @click="selectNode(node)"
                >
                  <span class="node-time">
                    {{ formatVideoTime(node.startSec) }}
                  </span>
                  <span class="node-copy">
                    <small>节点 {{ index + 1 }}</small>
                    <strong>{{ node.title }}</strong>
                    <span>
                      {{
                        node.keyPoints[0] ??
                        node.summary?.slice(0, 42) ??
                        "查看本节内容"
                      }}
                    </span>
                  </span>
                  <AppIcon
                    v-if="isComplete(node.id)"
                    name="check"
                    :size="13"
                  />
                </button>
              </li>
            </ol>
          </section>

          <section class="video-source-note">
            <p>视频来源</p>
            <span>
              高鸿业《西方经济学》教材精讲，第 {{ summary.sourcePart }} 集。
            </span>
          </section>
        </aside>
      </div>

      <nav class="video-neighbors" aria-label="相邻课程视频">
        <RouterLink
          v-if="adjacent.previous"
          :to="courseVideoPath(adjacent.previous.videoId)"
        >
          <AppIcon name="chevron-left" :size="15" />
          <span>
            <small>上一节</small>
            <strong>{{ adjacent.previous.title }}</strong>
          </span>
        </RouterLink>
        <span v-else />
        <RouterLink
          v-if="adjacent.next"
          :to="courseVideoPath(adjacent.next.videoId)"
        >
          <span>
            <small>下一节</small>
            <strong>{{ adjacent.next.title }}</strong>
          </span>
          <AppIcon name="chevron-right" :size="15" />
        </RouterLink>
      </nav>
    </template>

    <section v-else class="video-missing">
      <p>课程精讲</p>
      <h1>未找到该课程视频</h1>
      <p>链接可能已失效，返回整书学习查看已上线课程。</p>
      <RouterLink class="button" to="/book">返回整书学习</RouterLink>
    </section>

    <TermPreviewPopover
      v-if="selectedTerm"
      :term="selectedTerm"
      :anchor="termAnchor"
      :from-path="route.fullPath"
      @close="selectedTerm = null"
    />
  </main>
</template>

<style scoped>
.video-lesson-page {
  max-width: var(--scene-max);
}

.video-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  color: var(--muted);
  font-size: 12px;
}

.video-breadcrumb a {
  color: var(--ink);
  font-weight: 600;
}

.video-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 20px;
  align-items: start;
}

.video-main {
  display: grid;
  min-width: 0;
  gap: 12px;
}

.video-loading {
  display: grid;
  min-height: 420px;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  font-size: 13px;
}

.video-loading.error,
.video-error {
  color: var(--loss);
}

.video-stage {
  overflow: hidden;
  background: var(--forest);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.video-stage video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #09090b;
}

.video-error {
  margin: 0;
  padding: 9px 12px;
  background: var(--loss-soft);
  border: 1px solid var(--loss);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
}

.video-timeline {
  padding: 10px 12px 8px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 10px;
}

.timeline-track {
  position: relative;
  display: flex;
  gap: 2px;
  min-height: 12px;
  border-radius: 999px;
}

.timeline-node {
  position: relative;
  overflow: hidden;
  min-width: 5px;
  height: 12px;
  padding: 0;
  background: var(--line);
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.timeline-node > span {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--line-strong);
  transition: width 120ms linear;
}

.timeline-node.complete > span {
  background: var(--forest);
}

.timeline-node.active {
  outline: 2px solid rgba(24, 24, 27, 0.35);
  outline-offset: 2px;
}

.timeline-playhead {
  position: absolute;
  top: -4px;
  width: 2px;
  height: 20px;
  background: var(--forest);
  border-radius: 999px;
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.72);
  pointer-events: none;
}

.timeline-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 7px;
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.resume-note {
  margin: 0;
  color: var(--ink);
  font-size: 12px;
}

.node-detail {
  display: grid;
  gap: 18px;
  padding: 20px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.node-detail > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.node-detail > header p,
.video-outline p,
.video-ai-panel p,
.node-detail h3 {
  margin: 0;
}

.node-detail > header p,
.video-ai-panel > div > p {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.node-detail > header h2 {
  margin: 3px 0 4px;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.3;
}

.node-detail > header > div > span {
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.mark-complete {
  display: inline-flex;
  min-height: 36px;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.mark-complete.complete {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.node-summary {
  margin: 0;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.8;
}

.node-key-points h3,
.node-links h3,
.node-formulas h3 {
  margin: 0 0 7px;
  font-size: 14px;
}

.node-key-points ul {
  display: grid;
  gap: 5px;
  padding-left: 18px;
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.7;
}

.node-quote {
  padding: 10px 13px;
  margin: 0;
  color: var(--muted);
  background: var(--surface-muted);
  border-left: 2px solid var(--line-strong);
  border-radius: var(--radius-sm);
  font-size: 13px;
  line-height: 1.7;
}

.link-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.link-chip {
  min-height: 32px;
  padding: 4px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  font-size: 12px;
}

.link-chip:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.node-formulas {
  display: grid;
  gap: 7px;
}

.node-formulas article {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
}

.node-formulas p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.scene-link-grid,
.node-question-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.scene-link-grid > a,
.node-question-grid > a {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.scene-link-grid > a:hover,
.node-question-grid > a:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.scene-link-grid :deep(.scene-thumbnail) {
  width: 74px;
  flex: none;
}

.scene-link-grid > a > span:last-child {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.scene-link-grid strong,
.node-question-grid strong {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-link-grid small,
.node-question-grid > a > span {
  color: var(--muted);
  font-size: 12px;
}

.node-question-grid > a {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 8px;
}

.node-question-grid > a > span {
  grid-column: 1;
}

.node-question-grid > a > strong {
  grid-column: 1;
}

.node-question-grid > a :deep(.app-icon) {
  grid-column: 2;
  grid-row: 1 / 3;
  align-self: center;
  color: var(--ink);
}

.video-ai-panel {
  display: grid;
  grid-template-columns: minmax(160px, 0.7fr) minmax(0, 1.3fr);
  gap: 16px;
  padding: 16px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.video-ai-panel h3 {
  margin: 4px 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.video-ai-panel > div > span {
  color: var(--muted);
  font-size: 12px;
}

.ai-question-list {
  display: grid;
  gap: 4px;
}

.ai-question-list a {
  display: flex;
  min-height: 32px;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  color: var(--ink-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
}

.ai-question-list a:hover {
  color: var(--ink);
  background: var(--paper-strong);
}

.ai-question-list .ask-custom {
  color: var(--ink);
  font-weight: 650;
}

.node-transcript {
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.node-transcript summary {
  color: var(--ink);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.node-transcript ol {
  display: grid;
  max-height: 280px;
  gap: 2px;
  overflow-y: auto;
  padding: 0;
  margin: 10px 0 0;
  list-style: none;
}

.node-transcript li button {
  display: grid;
  width: 100%;
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 9px;
  padding: 7px 8px;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
}

.node-transcript li.active button,
.node-transcript li button:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.node-transcript li button > span {
  padding-top: 1px;
  color: var(--ink);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.node-transcript li p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
}

.video-outline {
  position: sticky;
  top: 16px;
  display: grid;
  gap: 10px;
}

.video-progress-card,
.node-list-card,
.video-source-note {
  padding: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.video-progress-card > div:first-child {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.video-progress-card > div:first-child span {
  color: var(--muted);
  font-size: 12px;
}

.video-progress-card strong {
  color: var(--ink);
  font-size: 20px;
}

.video-progress-track {
  overflow: hidden;
  height: 5px;
  margin-top: 8px;
  background: var(--line);
  border-radius: 999px;
}

.video-progress-track > span {
  display: block;
  height: 100%;
  background: var(--forest);
  border-radius: inherit;
  transition: width 220ms var(--ease-out);
}

.video-progress-card > p {
  margin-top: 7px;
  color: var(--muted);
  font-size: 12px;
}

.node-list-card {
  padding: 12px 10px;
}

.node-list-card > header {
  padding: 0 5px 8px;
}

.node-list-card > header p {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.node-list-card > header h2 {
  margin: 2px 0 0;
  font-family: var(--font-display);
  font-size: 17px;
}

.node-list-card ol {
  display: grid;
  max-height: calc(100dvh - 300px);
  gap: 3px;
  overflow-y: auto;
  padding: 0;
  margin: 0;
  list-style: none;
}

.node-list-card li button {
  display: grid;
  width: 100%;
  min-height: 56px;
  grid-template-columns: 46px minmax(0, 1fr) 16px;
  gap: 8px;
  align-items: start;
  padding: 8px;
  color: var(--ink-soft);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.node-list-card li button:hover,
.node-list-card li button.active {
  background: var(--surface-muted);
  border-color: var(--line-strong);
}

.node-time {
  padding-top: 2px;
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.node-copy {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.node-copy small {
  color: var(--muted);
  font-size: 12px;
}

.node-copy strong {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-copy > span {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-height: 1.45;
}

.node-list-card li :deep(.app-icon) {
  margin-top: 2px;
  color: var(--ink);
}

.video-source-note p {
  margin-bottom: 4px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.video-source-note span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.video-neighbors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 24px;
}

.video-neighbors > a {
  display: flex;
  min-height: 62px;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.video-neighbors > a:nth-child(2) {
  justify-content: flex-end;
  text-align: right;
}

.video-neighbors > a:hover {
  border-color: var(--forest);
}

.video-neighbors span {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.video-neighbors small {
  color: var(--muted);
  font-size: 12px;
}

.video-neighbors strong {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-missing {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding: 28px 0;
}

.video-missing h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 34px;
}

.video-missing p {
  margin: 0;
  color: var(--muted);
}

@media (max-width: 900px) {
  .video-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .video-outline {
    position: static;
  }

  .node-list-card ol {
    max-height: none;
  }

  .scene-link-grid,
  .node-question-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .node-detail {
    padding: 16px;
  }

  .node-detail > header {
    align-items: flex-start;
    flex-direction: column;
  }

  .video-ai-panel {
    grid-template-columns: minmax(0, 1fr);
  }

  .video-neighbors {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
