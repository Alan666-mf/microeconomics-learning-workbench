<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ApiClientError, get, post, streamSse, uploadFile } from "@/api/client";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import {
  formatVideoTime,
  getCourseVideoSummary,
  loadCourseVideo,
  type CourseVideo,
  type VideoKnowledgeNode
} from "@/data/courseVideos";
import { bookChapterById } from "@/data/book";
import { scenes } from "@/data/scenes";
import { useAuthStore } from "@/stores/auth";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

interface ConversationSummary {
  id: string;
  title: string;
  message_count: number;
  updated_at: string;
}

interface ConversationDetail {
  id: string;
  title: string;
  messages: Array<{
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    created_at: string;
  }>;
}

interface SceneAction {
  sceneId: string;
  params: Record<string, number>;
}

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const conversations = ref<ConversationSummary[]>([]);
const currentConversationId = ref("");
const messages = ref<ChatMessage[]>([]);
const input = ref("");
const errorMessage = ref("");
const streaming = ref(false);
const sidebarOpen = ref(false);
const chatBody = ref<HTMLElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const attachment = ref<{ id: string; filename: string; text: string } | null>(
  null
);
const uploadedFile = ref<File | null>(null);
const action = ref<SceneAction | null>(null);
const videoFile = ref<CourseVideo | null>(null);
const videoLoading = ref(false);
let abortController: AbortController | null = null;

const scene = computed(() =>
  typeof route.query.scene === "string"
    ? scenes.find((candidate) => candidate.id === route.query.scene) ?? null
    : null
);

const sceneContext = computed(() => {
  if (videoFile.value && videoNode.value) {
    const file = videoFile.value;
    const node = videoNode.value;
    const segments = file.segments
      .filter(
        (segment) =>
          segment.endSec > node.startSec && segment.startSec < node.endSec
      )
      .slice(0, 30)
      .map((segment) => ({
        time: formatVideoTime(segment.startSec),
        text: segment.text.slice(0, 220)
      }));
    return {
      source: "video",
      videoId: file.video.id,
      videoTitle: file.video.title,
      chapterId: file.video.chapterId,
      chapterTitle: file.video.chapterTitle,
      sourcePart: file.video.sourcePart,
      nodeId: node.id,
      nodeTitle: node.title,
      startSec: node.startSec,
      endSec: node.endSec,
      summary: node.summary,
      keyPoints: node.keyPoints,
      keywords: node.keywords,
      formulaHints: node.formulaHints,
      transcript: segments,
      instruction:
        "回答视频相关问题时，尽量引用节点标题和视频时间点，并区分视频原话与经济学解释。"
    };
  }
  if (!scene.value) {
    return undefined;
  }
  const params = Object.fromEntries(
    Object.entries(route.query).flatMap(([key, value]) => {
      if (key === "scene" || key === "conversation") {
        return [];
      }
      if (typeof value !== "string" || !value.trim()) {
        return [];
      }
      const number = Number(value);
      return Number.isFinite(number) ? [[key, number]] : [];
    })
  );
  return {
    scene: scene.value.id,
    title: scene.value.title,
    params,
    concepts: scene.value.concepts
  };
});

const videoSummary = computed(() =>
  getCourseVideoSummary(
    typeof route.query.video === "string" ? route.query.video : undefined
  )
);
const videoNode = computed<VideoKnowledgeNode | null>(() => {
  if (!videoFile.value) {
    return null;
  }
  const nodeId =
    typeof route.query.node === "string" ? route.query.node : "";
  return (
    videoFile.value.nodes.find((node) => node.id === nodeId) ??
    videoFile.value.nodes[0] ??
    null
  );
});
const videoReturnPath = computed(() =>
  videoSummary.value
    ? `/book/${videoSummary.value.chapterId}/videos/${videoSummary.value.videoId}${
        videoNode.value ? `?node=${videoNode.value.id}` : ""
      }`
    : "/book"
);
const videoChapter = computed(() =>
  videoSummary.value
    ? bookChapterById.get(videoSummary.value.chapterId)
    : undefined
);

const suggestions = computed(() => {
  if (videoNode.value?.qaSuggestions.length) {
    return videoNode.value.qaSuggestions.slice(0, 4);
  }
  if (videoSummary.value) {
    return [
      "这节课的主要知识结构是什么？",
      "视频中哪些概念最容易混淆？",
      "把本节内容和本章图表联系起来解释。"
    ];
  }
  if (scene.value) {
    return [
      `这张图里最关键的变量是什么？`,
      `为什么当前参数下曲线会这样移动？`,
      `把这个场景和一道计算题联系起来。`
    ];
  }
  return [
    "解释需求价格弹性和总收益的关系",
    "为什么垄断会造成无谓损失？",
    "用直觉解释边际替代率递减",
    "比较收入效应和替代效应"
  ];
});

const canSend = computed(
  () =>
    auth.isAuthenticated &&
    auth.aiStatus?.enabled &&
    input.value.trim().length > 0 &&
    !streaming.value
);

async function loadConversations() {
  if (!auth.isAuthenticated) {
    conversations.value = [];
    return;
  }
  try {
    conversations.value = await get<ConversationSummary[]>(
      "/ai/conversations"
    );
  } catch {
    conversations.value = [];
  }
}

async function createConversation(seed: string) {
  const conversation = await post<ConversationSummary>("/ai/conversations", {
    title: seed.slice(0, 28),
    sceneContext: sceneContext.value
  });
  currentConversationId.value = conversation.id;
  await loadConversations();
  return conversation.id;
}

async function loadVideoContext() {
  const videoId =
    typeof route.query.video === "string" ? route.query.video : "";
  if (!videoId) {
    videoFile.value = null;
    videoLoading.value = false;
    return;
  }
  videoLoading.value = true;
  videoFile.value = await loadCourseVideo(videoId);
  videoLoading.value = false;
  if (typeof route.query.q === "string" && route.query.q.trim()) {
    input.value = route.query.q.trim();
  }
}

async function openConversation(conversationId: string) {
  currentConversationId.value = conversationId;
  sidebarOpen.value = false;
  errorMessage.value = "";
  try {
    const conversation = await get<ConversationDetail>(
      `/ai/conversations/${conversationId}`
    );
    messages.value = conversation.messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        id: message.id,
        role: message.role as "user" | "assistant",
        content: message.content
      }));
    await scrollToBottom();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "对话加载失败。";
  }
}

function newConversation() {
  currentConversationId.value = "";
  messages.value = [];
  action.value = null;
  attachment.value = null;
  uploadedFile.value = null;
  errorMessage.value = "";
  sidebarOpen.value = false;
}

async function sendMessage(content = input.value) {
  if (!auth.isAuthenticated) {
    await router.push("/login");
    return;
  }
  if (!auth.aiStatus?.enabled) {
    errorMessage.value = "AI 助手尚未启用。";
    return;
  }
  const question = content.trim();
  if (!question || streaming.value) {
    return;
  }
  errorMessage.value = "";
  let conversationId = currentConversationId.value;
  if (!conversationId) {
    try {
      const seed = videoNode.value
        ? `${videoSummary.value?.title ?? "课程视频"}：${videoNode.value.title}`
        : question;
      conversationId = await createConversation(seed);
    } catch (error) {
      errorMessage.value =
        error instanceof Error ? error.message : "无法创建对话。";
      return;
    }
  }

  const attachmentText = attachment.value?.text
    ? `\n\n参考文件：${attachment.value.filename}\n${attachment.value.text.slice(0, 16000)}`
    : "";
  messages.value.push({
    id: `user-${Date.now()}`,
    role: "user",
    content: question
  });
  messages.value.push({
    id: `assistant-${Date.now()}`,
    role: "assistant",
    content: "",
    streaming: true
  });
  const reactiveAssistant = messages.value[messages.value.length - 1];
  input.value = "";
  streaming.value = true;
  action.value = null;
  await scrollToBottom();
  abortController = new AbortController();

  try {
    await streamSse(
      `/ai/conversations/${conversationId}/messages`,
      {
        content: `${question}${attachmentText}`,
        sceneContext: sceneContext.value
      },
      {
        signal: abortController.signal,
        onEvent: (event, data) => {
          if (event === "delta") {
            const payload = data as { content?: string };
            reactiveAssistant.content += payload.content ?? "";
            void scrollToBottom();
          } else if (event === "scene-action") {
            action.value = data as SceneAction;
          } else if (event === "error") {
            const payload = data as { message?: string };
            errorMessage.value = payload.message ?? "AI 回答失败。";
          }
        }
      }
    );
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      errorMessage.value =
        error instanceof ApiClientError
          ? error.message
          : "AI 回答中断，请稍后重试。";
    }
  } finally {
    reactiveAssistant.streaming = false;
    if (!reactiveAssistant.content) {
      messages.value = messages.value.filter(
        (message) => message.id !== reactiveAssistant.id
      );
    }
    streaming.value = false;
    abortController = null;
    attachment.value = null;
    uploadedFile.value = null;
    if (fileInput.value) {
      fileInput.value.value = "";
    }
    await auth.loadAiQuota();
    await loadConversations();
    await scrollToBottom();
  }
}

function stopStreaming() {
  abortController?.abort();
}

async function upload() {
  const file = uploadedFile.value;
  if (!file || !auth.isAuthenticated) {
    return;
  }
  try {
    const result = await uploadFile<{
      id: string;
      filename: string;
      extractedText: string;
    }>("/uploads", file, {
      conversationId: currentConversationId.value
    });
    attachment.value = {
      id: result.id,
      filename: result.filename,
      text: result.extractedText
    };
    errorMessage.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "文件上传失败。";
  }
}

function selectFile(event: Event) {
  const inputElement = event.target as HTMLInputElement;
  uploadedFile.value = inputElement.files?.[0] ?? null;
  inputElement.value = "";
  if (uploadedFile.value) {
    void upload();
  }
}

function removeAttachment() {
  attachment.value = null;
  uploadedFile.value = null;
  if (fileInput.value) {
    fileInput.value.value = "";
  }
}

function sceneLink() {
  if (!action.value) {
    return {};
  }
  return {
    path: `/lab/${action.value.sceneId}`,
    query: Object.fromEntries(
      Object.entries(action.value.params).map(([key, value]) => [
        key,
        String(value)
      ])
    )
  };
}

async function scrollToBottom() {
  await nextTick();
  if (chatBody.value) {
    chatBody.value.scrollTop = chatBody.value.scrollHeight;
  }
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}

watch(
  () => route.query.scene,
  () => {
    action.value = null;
  }
);

watch(
  () => [route.query.video, route.query.node] as const,
  () => {
    action.value = null;
    void loadVideoContext();
  }
);

onMounted(async () => {
  await loadVideoContext();
  await auth.restore();
  await loadConversations();
  if (typeof route.query.conversation === "string") {
    await openConversation(route.query.conversation);
  }
});

onBeforeUnmount(() => {
  abortController?.abort();
});
</script>

<template>
  <main id="main-content" class="app-page ai-page">
    <PageHeader
      title="AI 助教"
    >
      <template #actions>
        <RouterLink class="button button-secondary" to="/search">
          使用知识检索
        </RouterLink>
        <button
          v-if="auth.isAuthenticated"
          type="button"
          class="button"
          @click="newConversation"
        >
          新对话
        </button>
      </template>
    </PageHeader>

    <section v-if="!auth.isAuthenticated" class="ai-gate">
      <div>
        <h2>登录后使用 AI 助教</h2>
        <p>
          AI 问答需要账号额度、场景上下文和对话记录。登录不会影响本机学习档案，
          但可以选择把练习记录同步到服务器。
        </p>
      </div>
      <div class="gate-actions">
        <RouterLink class="button" to="/login">登录并提问</RouterLink>
        <RouterLink class="button button-secondary" to="/search">继续本地检索</RouterLink>
      </div>
    </section>

    <section v-else-if="!auth.aiStatus?.enabled" class="ai-gate">
      <div>
        <p>功能状态</p>
        <h2>AI 助手尚未启用</h2>
        <p>{{ auth.aiStatus?.model || "DeepSeek" }} 服务当前不可用，可以继续使用知识检索。</p>
      </div>
      <RouterLink class="button" to="/search">打开知识检索</RouterLink>
    </section>

    <div v-else class="ai-layout">
      <aside class="conversation-panel" :class="{ open: sidebarOpen }">
        <header>
          <div>
            <p>对话记录</p>
            <h2>最近提问</h2>
          </div>
          <button type="button" class="text-button" @click="sidebarOpen = false">
            关闭
          </button>
        </header>
        <button type="button" class="new-chat" @click="newConversation">
          <span aria-hidden="true">+</span>
          新对话
        </button>
        <ol>
          <li v-for="conversation in conversations" :key="conversation.id">
            <button
              type="button"
              :class="{ active: currentConversationId === conversation.id }"
              @click="openConversation(conversation.id)"
            >
              <strong>{{ conversation.title }}</strong>
              <span>{{ conversation.message_count }} 条消息，{{ dateLabel(conversation.updated_at) }}</span>
            </button>
          </li>
        </ol>
        <p v-if="!conversations.length" class="conversation-empty">
          暂无历史对话
        </p>
      </aside>

      <section class="chat-panel">
        <header class="chat-head">
          <div>
            <button
              type="button"
              class="mobile-conversations"
              @click="sidebarOpen = true"
            >
              对话
            </button>
            <p>DeepSeek 经济学助教</p>
            <h2>
              {{
                videoLoading
                  ? "正在加载视频上下文"
                  : videoNode?.title ??
                    videoSummary?.title ??
                    scene?.title ??
                    "开始提问"
              }}
            </h2>
          </div>
          <div class="chat-meta">
            <span>AI 生成内容</span>
            <small v-if="auth.aiQuota">
              今日 {{ auth.aiQuota.requestsUsed }} / {{ auth.aiQuota.requestsLimit }} 次
            </small>
          </div>
        </header>

        <div v-if="videoSummary" class="scene-context video-context">
          <span>课程视频</span>
          <strong>{{ videoSummary.title }}</strong>
          <small>
            第 {{ videoChapter?.number }} 章 {{ videoSummary.chapterTitle }}
            <template v-if="videoNode">
              ，{{ videoNode.title }}，{{ formatVideoTime(videoNode.startSec) }}
            </template>
          </small>
          <RouterLink :to="videoReturnPath">返回视频</RouterLink>
        </div>
        <div v-else-if="scene" class="scene-context">
          <span>当前场景</span>
          <strong>{{ scene.title }}</strong>
          <small>{{ scene.chapter }}，{{ scene.kicker }}</small>
          <RouterLink :to="scene.path">打开图表</RouterLink>
        </div>

        <div ref="chatBody" class="chat-body">
          <div v-if="!messages.length" class="chat-welcome">
            <p>学习问题</p>
            <h2>
              {{
                videoNode
                  ? `围绕“${videoNode.title}”提问`
                  : "可以直接问具体概念、图形变化或题目思路"
              }}
            </h2>
            <div class="suggestion-grid">
              <button
                v-for="suggestion in suggestions"
                :key="suggestion"
                type="button"
                @click="input = suggestion; sendMessage(suggestion)"
              >
                {{ suggestion }}
              </button>
            </div>
          </div>

          <article
            v-for="message in messages"
            :key="message.id"
            class="chat-message"
            :class="message.role"
          >
            <span class="message-role">
              {{ message.role === "user" ? "你" : "AI" }}
            </span>
            <div class="message-content">
              <template v-if="message.role === 'assistant'">
                <p
                  v-for="(paragraph, index) in message.content.split(/\n+/)"
                  :key="index"
                >
                  <RichMathText :text="paragraph" />
                </p>
                <span v-if="message.streaming" class="streaming-mark">正在回答</span>
              </template>
              <p v-else>{{ message.content }}</p>
            </div>
          </article>

          <div v-if="action" class="scene-action">
            <span>回答涉及当前场景</span>
            <RouterLink class="button button-secondary" :to="sceneLink()">
              在图中查看
            </RouterLink>
          </div>
        </div>

        <p v-if="errorMessage" class="chat-error" role="status">
          {{ errorMessage }}
        </p>

        <form class="chat-composer" @submit.prevent="sendMessage()">
          <div v-if="attachment" class="attachment-chip">
            <span>{{ attachment.filename }}</span>
            <button type="button" @click="removeAttachment">移除</button>
          </div>
          <textarea
            v-model="input"
            rows="2"
            maxlength="4000"
            :placeholder="
              videoNode
                ? `针对视频节点“${videoNode.title}”提问`
                : '输入微观经济学问题，例如：为什么税负更多落在弹性小的一方？'
            "
            @keydown.ctrl.enter.prevent="sendMessage()"
            @keydown.meta.enter.prevent="sendMessage()"
          />
          <div class="composer-actions">
            <div>
              <button type="button" class="text-button" @click="fileInput?.click()">
                添加文件
              </button>
              <input
                ref="fileInput"
                type="file"
                accept=".txt,.md,.docx,.pdf"
                hidden
                @change="selectFile"
              >
              <small>支持 TXT、Markdown、DOCX、PDF，最大 5 MB。</small>
            </div>
            <button
              v-if="streaming"
              type="button"
              class="button button-secondary"
              @click="stopStreaming"
            >
              停止
            </button>
            <button v-else type="submit" class="button" :disabled="!canSend">
              提问
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>

        <footer class="ai-disclaimer">
          <span>由 {{ auth.aiStatus.model }} 生成。</span>
          <span v-if="auth.aiStatus.filing">备案信息：{{ auth.aiStatus.filing }}</span>
          <span>AI 回答可能出错，请结合图表和教材核对。</span>
        </footer>
      </section>
    </div>
  </main>
</template>

<style scoped>
.ai-page {
  max-width: var(--scene-max);
}

.ai-gate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.ai-gate p:first-child {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.ai-gate h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
}

.ai-gate p:last-child {
  max-width: 680px;
  margin: 7px 0 0;
  color: var(--muted);
  font-size: 13.5px;
  line-height: 1.65;
}

.gate-actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.ai-layout {
  display: grid;
  overflow: hidden;
  grid-template-columns: 230px minmax(0, 1fr);
  min-height: 650px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.conversation-panel {
  padding: 14px 12px;
  background: var(--rail);
  border-right: 1px solid var(--line);
}

.conversation-panel header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 5px 10px;
}

.conversation-panel header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.conversation-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 17px;
}

.conversation-panel header .text-button {
  display: none;
}

.new-chat {
  display: flex;
  width: 100%;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.new-chat > span {
  font-size: 16px;
}

.conversation-panel ol {
  display: grid;
  gap: 3px;
  padding: 0;
  margin: 10px 0 0;
  list-style: none;
}

.conversation-panel li button {
  display: grid;
  width: 100%;
  gap: 3px;
  padding: 8px;
  color: var(--ink-soft);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  text-align: left;
}

.conversation-panel li button:hover,
.conversation-panel li button.active {
  background: var(--paper-strong);
  border-color: var(--line);
}

.conversation-panel li strong {
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-panel li span,
.conversation-empty {
  color: var(--muted);
}

.conversation-empty {
  padding: 8px;
  font-size: 12px;
}

.chat-panel {
  display: flex;
  min-width: 0;
  min-height: 650px;
  flex-direction: column;
}

.chat-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px 13px;
  border-bottom: 1px solid var(--line);
}

.chat-head p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chat-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
}

.mobile-conversations {
  display: none;
}

.chat-meta {
  display: grid;
  justify-items: end;
  gap: 3px;
}

.chat-meta span {
  padding: 2px 8px;
  color: var(--ink);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.chat-meta small {
  color: var(--muted);
  font-size: 12px;
}

.scene-context {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 10px;
  padding: 10px 18px;
  background: var(--surface-muted);
  border-bottom: 1px solid var(--line);
}

.scene-context span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.scene-context strong {
  font-size: 13px;
}

.scene-context small {
  color: var(--muted);
  font-size: 12px;
}

.scene-context a {
  margin-left: auto;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.chat-body {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 18px;
  scroll-behavior: smooth;
}

.chat-welcome {
  max-width: 670px;
  padding: 22px 0;
}

.chat-welcome > p {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chat-welcome h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.35;
}

.suggestion-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 17px;
}

.suggestion-grid button {
  min-height: 44px;
  padding: 9px 11px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  text-align: left;
}

.suggestion-grid button:hover {
  color: var(--ink);
  background: var(--paper-strong);
  border-color: var(--forest);
}

.chat-message {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 10px;
  max-width: 820px;
  margin-top: 14px;
}

.message-role {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.chat-message.user .message-role {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.message-content {
  padding: 11px 13px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  font-size: 13.5px;
  line-height: 1.72;
}

.chat-message.user .message-content {
  background: var(--paper-strong);
}

.message-content p {
  margin: 0;
}

.message-content p + p {
  margin-top: 7px;
}

.streaming-mark {
  display: inline-block;
  color: var(--ink);
  font-size: 12px;
}

.scene-action {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-top: 15px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.scene-action > span {
  color: var(--muted);
  font-size: 12px;
}

.scene-action .button {
  min-height: 34px;
  padding: 5px 10px;
  font-size: 12px;
}

.chat-error {
  margin: 0;
  padding: 8px 18px;
  color: var(--loss);
  background: var(--loss-soft);
  font-size: 12px;
}

.chat-composer {
  padding: 10px 14px 11px;
  background: var(--paper-strong);
  border-top: 1px solid var(--line);
}

.chat-composer textarea {
  width: 100%;
  min-height: 62px;
  padding: 9px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  outline: 0;
  resize: vertical;
  font-size: 13px;
  line-height: 1.55;
}

.chat-composer textarea:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 7px;
}

.composer-actions > div {
  display: flex;
  align-items: center;
  gap: 8px;
}

.composer-actions small {
  color: var(--muted);
  font-size: 12px;
}

.text-button {
  padding: 2px 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.attachment-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  margin-bottom: 6px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.attachment-chip button {
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
}

.ai-disclaimer {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 8px 14px 10px;
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 840px) {
  .ai-layout {
    grid-template-columns: 1fr;
    min-height: 600px;
  }

  .conversation-panel {
    position: fixed;
    z-index: 60;
    inset: 0 auto 0 0;
    width: min(300px, 86vw);
    border-right: 1px solid var(--line);
    transform: translateX(-104%);
    transition: transform 180ms ease;
  }

  .conversation-panel.open {
    transform: translateX(0);
    box-shadow: 20px 0 40px rgba(20, 28, 24, 0.16);
  }

  .conversation-panel header .text-button {
    display: inline;
  }

  .chat-head {
    align-items: center;
  }

  .mobile-conversations {
    display: inline-flex;
    min-height: 30px;
    align-items: center;
    padding: 4px 10px;
    margin-bottom: 7px;
    color: var(--ink);
    background: var(--surface-muted);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    font-size: 12px;
  }
}

@media (max-width: 580px) {
  .ai-gate {
    display: grid;
    gap: 15px;
  }

  .gate-actions {
    flex-direction: column;
  }

  .suggestion-grid {
    grid-template-columns: 1fr;
  }

  .composer-actions {
    align-items: flex-start;
    flex-direction: column;
  }

  .composer-actions .button {
    width: 100%;
  }
}
</style>
