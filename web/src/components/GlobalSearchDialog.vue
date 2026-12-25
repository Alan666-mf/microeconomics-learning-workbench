<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import RichMathText from "@/components/RichMathText.vue";
import { bankChapters, bankQuestions } from "@/data/questions";
import { scenes } from "@/data/scenes";
import { bookChapters } from "@/data/book";
import { courseVideos, courseVideoPath } from "@/data/courseVideos";
import { glossaryTerms } from "@/data/glossary";
import { useUiStore } from "@/stores/ui";

interface SearchEntry {
  id: string;
  group: "教材" | "视频" | "术语" | "图表" | "题库" | "功能";
  title: string;
  detail: string;
  path: string;
  keywords: string;
}

const router = useRouter();
const ui = useUiStore();
const dialog = ref<HTMLDialogElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const query = ref("");

const staticEntries: SearchEntry[] = [
  {
    id: "page-overview",
    group: "功能",
    title: "总览",
    detail: "继续学习入口、掌握进度与模块入口",
    path: "/",
    keywords: "首页 总览 进度 继续"
  },
  {
    id: "page-book",
    group: "功能",
    title: "整书学习",
    detail: `按 ${bookChapters.length} 章阅读大纲与知识点，标记掌握状态`,
    path: "/book",
    keywords: "整书 教材 章节 大纲 知识点 掌握"
  },
  {
    id: "page-glossary",
    group: "功能",
    title: "术语库",
    detail: `检索 ${glossaryTerms.length} 个教材术语及其公式和关联图表`,
    path: "/glossary",
    keywords: "术语 词汇 词典 概念 英文 公式"
  },
  {
    id: "page-account",
    group: "功能",
    title: "账号中心",
    detail: "资料、密码和跨设备学习同步",
    path: "/account",
    keywords: "账号 登录 密码 资料 同步"
  },
  {
    id: "page-practice",
    group: "功能",
    title: "练习",
    detail: "分章练习、自选组卷、错题重练和收藏练习",
    path: "/practice",
    keywords: "练习 题库 测试 题目 自选组卷 错题 收藏 进度"
  },
  {
    id: "page-ask",
    group: "功能",
    title: "AI 助教",
    detail: "结合当前图表提问和查看对话记录",
    path: "/ask",
    keywords: "AI 助教 提问 DeepSeek 对话"
  },
  {
    id: "page-search",
    group: "功能",
    title: "知识检索",
    detail: "检索图表、概念和题目内容",
    path: "/search",
    keywords: "知识检索 搜索 概念"
  },
  {
    id: "page-profile",
    group: "功能",
    title: "学习档案",
    detail: "图表记录、练习记录与复习建议",
    path: "/me",
    keywords: "档案 进度 记录"
  },
  {
    id: "page-settings",
    group: "功能",
    title: "设置",
    detail: "学习档案、显示与数据设置",
    path: "/settings",
    keywords: "设置 导出 清除 标注"
  },
  {
    id: "page-sources",
    group: "功能",
    title: "内容来源",
    detail: "内容范围与审校状态",
    path: "/sources",
    keywords: "来源 授权 审校"
  },
  {
    id: "page-status",
    group: "功能",
    title: "站点状态",
    detail: "运行指标、服务健康、网络吞吐与系统架构",
    path: "/status",
    keywords: "状态 运维 监控 架构 带宽 运行时长"
  },
  {
    id: "page-reference",
    group: "功能",
    title: "知识手册",
    detail: `${bookChapters.length} 章核心概念、公式和易错点`,
    path: "/reference",
    keywords: "知识手册 概念 公式 易错 考点"
  }
];

const entries: SearchEntry[] = [
  ...bookChapters.map((chapter) => ({
    id: `book-${chapter.id}`,
    group: "教材" as const,
    title: `第 ${chapter.number} 章 ${chapter.title}`,
    detail: chapter.coreThesis,
    path: `/book/${chapter.id}`,
    keywords: [
      chapter.title,
      chapter.coreThesis,
      chapter.lead,
      ...chapter.sections.map((section) => section.title)
    ].join(" ")
  })),
  ...courseVideos.map((video) => ({
    id: `video-${video.videoId}`,
    group: "视频" as const,
    title: video.title,
    detail: `${video.chapterTitle}，${video.nodeCount} 个知识节点`,
    path: courseVideoPath(video.videoId),
    keywords: [
      video.title,
      video.chapterTitle,
      ...video.nodeTitles,
      ...video.keywords
    ].join(" ")
  })),
  ...glossaryTerms.map((term) => ({
    id: `term-${term.id}`,
    group: "术语" as const,
    title: term.title,
    detail: `${term.chapterTitle}，${term.english}`,
    path: `/glossary/${term.id}`,
    keywords: [
      term.title,
      term.english,
      term.definition,
      term.emphasis.join(" "),
      term.chapterTitle
    ].join(" ")
  })),
  ...scenes.map((scene) => ({
    id: `scene-${scene.id}`,
    group: "图表" as const,
    title: scene.title,
    detail: `${scene.chapter}，${scene.concepts.slice(0, 3).join("、")}`,
    path: scene.path,
    keywords: [scene.title, scene.shortTitle, scene.summary, scene.kicker, ...scene.concepts].join(
      " "
    )
  })),
  ...bankChapters.map((chapter) => ({
    id: `chapter-${chapter.id}`,
    group: "题库" as const,
    title: chapter.title,
    detail: `${chapter.number}，${chapter.questionIds.length} 道题`,
    path: `/bank/${chapter.id}/practice`,
    keywords: [chapter.title, chapter.summary, chapter.description].join(" ")
  })),
  ...bankQuestions.map((question) => ({
    id: `question-${question.id}`,
    group: "题库" as const,
    title: question.stem,
    detail: question.topics.join("、"),
    path: `/bank/${question.chapterId}/practice`,
    keywords: [question.stem, question.explanation, ...question.topics].join(" ")
  })),
  ...staticEntries
];

const normalizedQuery = computed(() => query.value.trim().toLocaleLowerCase("zh-CN"));
const filteredEntries = computed(() => {
  if (!normalizedQuery.value) {
    return [
      ...entries.filter((entry) => entry.group === "教材").slice(0, 3),
      ...staticEntries
    ].slice(0, 8);
  }

  return entries
    .filter((entry) =>
      `${entry.title} ${entry.detail} ${entry.keywords}`
        .toLocaleLowerCase("zh-CN")
        .includes(normalizedQuery.value)
    )
    .slice(0, 12);
});

const groupedResults = computed(() => {
  const groups: Array<{ group: SearchEntry["group"]; entries: SearchEntry[] }> = [];

  for (const group of ["教材", "视频", "术语", "图表", "题库", "功能"] as const) {
    const items = filteredEntries.value.filter((entry) => entry.group === group);
    if (items.length) {
      groups.push({ group, entries: items });
    }
  }

  return groups;
});

watch(
  () => ui.searchOpen,
  async (open) => {
    if (!dialog.value) {
      return;
    }

    if (open && !dialog.value.open) {
      query.value = "";
      dialog.value.showModal();
      await nextTick();
      input.value?.focus();
    } else if (!open && dialog.value.open) {
      dialog.value.close();
    }
  }
);

function handleShortcut(event: KeyboardEvent) {
  if (event.key === "Escape" && ui.searchOpen) {
    event.preventDefault();
    ui.closeSearch();
    return;
  }

  if (
    event.key.toLocaleLowerCase("en-US") === "k" &&
    (event.ctrlKey || event.metaKey)
  ) {
    event.preventDefault();
    ui.openSearch();
  }
}

function closeSearch() {
  ui.closeSearch();
}

function selectEntry(path: string) {
  closeSearch();
  void router.push(path);
}

function dismissFromBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) {
    closeSearch();
  }
}

onMounted(() => window.addEventListener("keydown", handleShortcut));
onUnmounted(() => window.removeEventListener("keydown", handleShortcut));
</script>

<template>
  <dialog
    ref="dialog"
    class="search-dialog"
    aria-labelledby="global-search-title"
    @close="closeSearch"
    @click="dismissFromBackdrop"
  >
    <div class="search-panel">
      <header class="search-head">
        <div>
          <p>搜索</p>
          <h2 id="global-search-title">查找图表、题目或功能</h2>
        </div>
        <button type="button" class="close-button" aria-label="关闭搜索" @click="closeSearch">
          <AppIcon name="close" :size="13" />
          关闭
        </button>
      </header>

      <label class="search-input-wrap" for="global-search-input">
        <AppIcon class="search-icon" name="search" :size="15" />
        <input
          id="global-search-input"
          ref="input"
          v-model="query"
          type="search"
          autocomplete="off"
          spellcheck="false"
          placeholder="搜索图表、概念或题目"
        >
        <kbd>Esc</kbd>
      </label>

      <p class="result-count" aria-live="polite">
        {{ normalizedQuery ? `${filteredEntries.length} 个结果` : "推荐内容" }}
      </p>

      <div class="search-results">
        <section v-for="group in groupedResults" :key="group.group">
          <h3>{{ group.group }}</h3>
          <ul>
            <li v-for="entry in group.entries" :key="entry.id">
              <button type="button" @click="selectEntry(entry.path)">
                <span>
                  <strong><RichMathText :text="entry.title" /></strong>
                  <small><RichMathText :text="entry.detail" /></small>
                </span>
                <AppIcon name="arrow-right" :size="15" />
              </button>
            </li>
          </ul>
        </section>

        <div v-if="!filteredEntries.length" class="empty-search">
          <strong>没有匹配内容</strong>
          <p>尝试输入更短的关键词或章节名称。</p>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.search-dialog {
  inset: 0;
  width: min(680px, calc(100% - 32px));
  max-width: none;
  max-height: min(720px, calc(100dvh - 64px));
  padding: 0;
  margin: max(32px, 8dvh) auto auto;
  color: var(--ink);
  background: transparent;
  border: 0;
  overflow: visible;
}

.search-dialog::backdrop {
  background: rgba(9, 9, 11, 0.45);
  backdrop-filter: blur(3px);
}

.search-panel {
  overflow: hidden;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.search-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 20px 14px;
}

.search-head p {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.search-head h2 {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}

.close-button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  transition:
    color 120ms ease,
    border-color 120ms ease;
}

.close-button:hover {
  color: var(--ink);
  border-color: var(--line-strong);
}

.search-input-wrap {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  margin: 0 20px 12px;
  padding: 0 12px;
  background: var(--paper);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
}

.search-input-wrap:focus-within {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.search-icon {
  flex: none;
  color: var(--muted);
}

.search-input-wrap:focus-within .search-icon {
  color: var(--ink);
}

.search-input-wrap input {
  min-width: 0;
  flex: 1;
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  outline: 0;
  font-size: 15px;
}

kbd {
  padding: 2px 6px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-sans);
  font-size: 12px;
}

.result-count {
  padding: 0 22px 8px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.search-results {
  max-height: min(480px, calc(100dvh - 300px));
  padding: 0 12px 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.search-results section {
  padding-top: 7px;
}

.search-results h3 {
  padding: 0 10px 5px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
}

.search-results ul {
  padding: 0;
  margin: 0;
  list-style: none;
}

.search-results button {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 10px;
  color: var(--ink);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
}

.search-results button:hover,
.search-results button:focus-visible {
  background: var(--surface-muted);
}

.search-results button > span:first-child {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.search-results strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-results small {
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-results button > span:last-child {
  color: var(--forest);
  font-size: 15px;
}

.search-results button :deep(.app-icon) {
  color: var(--forest);
  transition: transform 160ms var(--ease-out);
}

.search-results button:hover :deep(.app-icon),
.search-results button:focus-visible :deep(.app-icon) {
  transform: translateX(3px);
}

.empty-search {
  display: grid;
  justify-items: start;
  gap: 4px;
  padding: 28px 10px;
}

.empty-search strong {
  font-size: 15px;
}

.empty-search p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

@media (max-width: 560px) {
  .search-dialog {
    width: calc(100% - 20px);
    margin-top: 20px;
    max-height: calc(100dvh - 40px);
  }

  .search-head {
    padding: 17px 16px 12px;
  }

  .search-head h2 {
    font-size: 21px;
  }

  .search-input-wrap {
    margin-inline: 16px;
  }

  .result-count {
    padding-inline: 18px;
  }
}
</style>
