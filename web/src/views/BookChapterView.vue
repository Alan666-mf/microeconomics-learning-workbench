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
import BookKnowledgeChart from "@/components/BookKnowledgeChart.vue";
import FormulaText from "@/components/FormulaText.vue";
import GlossaryText from "@/components/GlossaryText.vue";
import RichMathText from "@/components/RichMathText.vue";
import TermPreviewPopover from "@/components/TermPreviewPopover.vue";
import {
  bookChapterById,
  bookChapters,
  chapterTerms,
  type BookSection
} from "@/data/book";
import {
  bookSectionFormulaIds,
  bookSectionVisual
} from "@/data/bookLearning";
import {
  courseVideoPath,
  courseVideosForChapter,
  formatVideoDuration
} from "@/data/courseVideos";
import type {
  GlossaryTerm,
  GlossaryTermDetail
} from "@/data/glossary";
import {
  libraryFormulaById,
  type LibraryFormula
} from "@/content/libraryFormulas";
import { getChapterQuestions } from "@/data/questions";
import { getScene } from "@/data/scenes";
import { useProgressStore } from "@/stores/progress";

type GlossaryDetailMap = Record<string, GlossaryTermDetail>;

let glossaryDetailsPromise: Promise<GlossaryDetailMap> | undefined;

const route = useRoute();
const progress = useProgressStore();
const chapterId = computed(() => String(route.params.chapterId ?? ""));
const chapter = computed(() => bookChapterById.get(chapterId.value));
const terms = computed(() =>
  chapter.value ? chapterTerms(chapter.value.id) : []
);
const selectedTerm = ref<GlossaryTerm | null>(null);
const anchor = ref({ left: 0, top: 0, right: 0, bottom: 0 });
const saveMessage = ref("");
const termDetails = ref<GlossaryDetailMap>({});
const activeSectionId = ref("");
const chapterIndex = computed(() =>
  bookChapters.findIndex((item) => item.id === chapterId.value)
);
const previousChapter = computed(() =>
  chapterIndex.value > 0 ? bookChapters[chapterIndex.value - 1] : null
);
const nextChapter = computed(() =>
  chapterIndex.value >= 0 && chapterIndex.value < bookChapters.length - 1
    ? bookChapters[chapterIndex.value + 1]
    : null
);
const masteredSections = computed(
  () =>
    chapter.value?.sections.filter((section) =>
      progress.isMastered("section", section.id)
    ).length ?? 0
);
const progressPercent = computed(() =>
  chapter.value?.sections.length
    ? Math.round((masteredSections.value / chapter.value.sections.length) * 100)
    : 0
);
const chapterQuestionCount = computed(() =>
  chapter.value ? getChapterQuestions(chapter.value.id).length : 0
);
const chapterVideos = computed(() =>
  chapter.value ? courseVideosForChapter(chapter.value.id) : []
);
const sectionFormulaCache = new Map<string, LibraryFormula[]>();

function sectionTerms(termIds: string[]): GlossaryTerm[] {
  const ids = new Set(termIds);
  return terms.value.filter((term) => ids.has(term.id));
}

function sectionParagraphs(section: BookSection): string[] {
  const relatedTerms = sectionTerms(section.termIds);
  const paragraphs: string[] = [];
  const seen = new Set<string>();
  const addParagraph = (value: string | undefined) => {
    const text = value?.trim();
    if (!text || seen.has(text)) {
      return;
    }
    seen.add(text);
    paragraphs.push(text);
  };

  addParagraph(section.summary);
  for (const term of relatedTerms.slice(0, 2)) {
    const detail = termDetails.value[term.id];
    addParagraph(detail?.overview[0]);
    if (paragraphs.length < 4) {
      addParagraph(detail?.mechanism[0]);
    }
    if (paragraphs.length < 3) {
      addParagraph(term.definition);
    }
  }
  return paragraphs;
}

function sectionFormulas(sectionId: string): LibraryFormula[] {
  const cached = sectionFormulaCache.get(sectionId);
  if (cached) {
    return cached;
  }
  const formulas = bookSectionFormulaIds(sectionId)
    .map((id) => libraryFormulaById.get(id))
    .filter((formula): formula is LibraryFormula => Boolean(formula))
    .slice(0, 5);
  sectionFormulaCache.set(sectionId, formulas);
  return formulas;
}

async function loadGlossaryDetails() {
  glossaryDetailsPromise ??= import(
    "@/data/generated/glossary-details.json"
  ).then((module) => module.default as GlossaryDetailMap);
  termDetails.value = await glossaryDetailsPromise;
}

function sectionScenes(termIds: string[]) {
  const ids = new Set(
    sectionTerms(termIds).flatMap((term) => term.relatedSceneIds)
  );
  return Array.from(ids)
    .slice(0, 3)
    .map((sceneId) => getScene(sceneId));
}

function openTerm(term: GlossaryTerm, event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  anchor.value = {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom
  };
  selectedTerm.value = term;
}

async function toggleSection(sectionId: string) {
  const next = !progress.isMastered("section", sectionId);
  const success = await progress.setMastery("section", sectionId, next);
  saveMessage.value = success
    ? next
      ? "知识点已标记为掌握。"
      : "已取消掌握标记。"
    : "掌握状态保存失败，请稍后重试。";
}

function updateActiveSection() {
  const currentChapter = chapter.value;
  if (!currentChapter) {
    activeSectionId.value = "";
    return;
  }
  let currentId = currentChapter.sections[0]?.id ?? "";
  for (const section of currentChapter.sections) {
    const element = document.getElementById(section.id);
    if (!element) {
      continue;
    }
    if (element.getBoundingClientRect().top <= 150) {
      currentId = section.id;
    } else {
      break;
    }
  }
  activeSectionId.value = currentId;
}

watch(
  chapterId,
  async () => {
    void loadGlossaryDetails();
    activeSectionId.value = "";
    await nextTick();
    updateActiveSection();
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener("scroll", updateActiveSection, { passive: true });
  window.addEventListener("resize", updateActiveSection);
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", updateActiveSection);
  window.removeEventListener("resize", updateActiveSection);
});
</script>

<template>
  <main id="main-content" class="app-page book-chapter-page">
    <template v-if="chapter">
      <header class="chapter-header">
        <div class="chapter-index-mark mono-number" aria-hidden="true">
          <strong>{{ String(chapter.number).padStart(2, "0") }}</strong>
        </div>
        <div class="chapter-header-copy">
          <h1>{{ chapter.title }}</h1>
          <span>{{ chapter.coreThesis }}</span>
          <div class="chapter-meta">
            <span>{{ chapter.sections.length }} 个知识点</span>
            <span>{{ terms.length }} 个核心术语</span>
            <span>已掌握 {{ masteredSections }} 个</span>
          </div>
        </div>
        <div class="chapter-progress-card">
          <strong>{{ progressPercent }}%</strong>
          <span>本章进度</span>
          <ProgressMeter :value="progressPercent" size="sm" />
        </div>
      </header>

      <section
        v-if="chapterVideos.length"
        id="chapter-videos"
        class="chapter-videos"
        aria-labelledby="chapter-videos-title"
      >
        <header>
          <div>
            <p>课程精讲</p>
            <h2 id="chapter-videos-title">视频课程</h2>
          </div>
          <span>{{ chapterVideos.length }} 节已上线</span>
        </header>
        <div class="chapter-video-grid">
          <RouterLink
            v-for="video in chapterVideos"
            :key="video.videoId"
            :to="courseVideoPath(video.videoId)"
          >
            <span class="video-play-mark">
              <AppIcon name="play" :size="17" />
            </span>
            <span class="video-card-copy">
              <small>第 {{ video.orderInChapter }} 节</small>
              <strong>{{ video.title }}</strong>
              <span>
                {{ formatVideoDuration(video.durationSec) }}，
                {{ video.nodeCount }} 个知识节点
              </span>
            </span>
            <AppIcon name="arrow-right" :size="14" />
          </RouterLink>
        </div>
      </section>

      <div class="chapter-layout">
        <aside class="chapter-outline">
          <p>本章大纲</p>
          <nav aria-label="章节知识点">
            <a
              v-for="(section, index) in chapter.sections"
              :key="section.id"
              :href="`#${section.id}`"
              :class="{
                mastered: progress.isMastered('section', section.id),
                active: activeSectionId === section.id
              }"
              :aria-current="
                activeSectionId === section.id ? 'location' : undefined
              "
            >
              <span>{{ index + 1 }}</span>
              <strong>{{ section.title }}</strong>
              <span class="outline-state" aria-hidden="true" />
            </a>
          </nav>
          <a
            v-if="chapterVideos.length"
            class="outline-video-link"
            href="#chapter-videos"
          >
            课程视频
            <span>{{ chapterVideos.length }}</span>
          </a>
          <RouterLink class="outline-glossary" :to="`/glossary?chapter=${chapter.id}`">
            浏览本章术语
            <AppIcon name="arrow-right" :size="13" />
          </RouterLink>
        </aside>

        <div class="chapter-content">
          <section
            v-for="(section, index) in chapter.sections"
            :id="section.id"
            :key="section.id"
            class="knowledge-section"
          >
            <header>
              <div class="section-number">{{ String(index + 1).padStart(2, "0") }}</div>
              <div>
                <h2>{{ section.title }}</h2>
              </div>
              <button
                type="button"
                class="mastery-button"
                :class="{
                  mastered: progress.isMastered('section', section.id)
                }"
                :aria-pressed="progress.isMastered('section', section.id)"
                @click="toggleSection(section.id)"
              >
                <AppIcon
                  :name="
                    progress.isMastered('section', section.id) ? 'check' : 'plus'
                  "
                  :size="13"
                />
                {{
                  progress.isMastered("section", section.id)
                    ? "已掌握"
                    : "标记已掌握"
                }}
              </button>
            </header>

            <p class="section-summary">
              <GlossaryText
                :text="sectionParagraphs(section)[0] ?? section.summary"
                :terms="sectionTerms(section.termIds)"
                @select="openTerm"
              />
            </p>

            <div class="section-reading">
              <p
                v-for="paragraph in sectionParagraphs(section).slice(1)"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </p>
            </div>

            <section class="concept-section" aria-label="核心概念">
              <header>
                <h3>核心概念</h3>
                <span>{{ sectionTerms(section.termIds).length }} 个术语</span>
              </header>
              <div class="concept-grid">
                <article
                  v-for="term in sectionTerms(section.termIds)"
                  :key="term.id"
                  class="concept-card"
                >
                  <div class="concept-head">
                    <strong>{{ term.title }}</strong>
                    <small><RichMathText :text="term.english" /></small>
                  </div>
                  <p>
                    <RichMathText :text="term.definition" />
                  </p>
                  <ul v-if="term.emphasis.length">
                    <li
                      v-for="item in term.emphasis"
                      :key="item"
                    >
                      <RichMathText :text="item" />
                    </li>
                  </ul>
                  <button
                    type="button"
                    class="concept-link"
                    @click="openTerm(term, $event)"
                  >
                    查看术语解析
                    <AppIcon name="arrow-right" :size="12" />
                  </button>
                </article>
              </div>
            </section>

            <section
              v-if="bookSectionVisual(section.id)"
              class="knowledge-figure"
              aria-label="知识点图示"
            >
              <BookKnowledgeChart
                :scene-id="bookSectionVisual(section.id)?.sceneId ?? ''"
                :panel-index="bookSectionVisual(section.id)?.panelIndex ?? 0"
              />
            </section>

            <section
              v-if="sectionFormulas(section.id).length"
              class="section-formulas"
              aria-label="公式与变量"
            >
              <header>
                <h3>公式与变量</h3>
                <span>按图示默认参数</span>
              </header>
              <div class="formula-grid">
                <article
                  v-for="formula in sectionFormulas(section.id)"
                  :key="formula.id"
                  class="formula-card"
                >
                  <div>
                    <span>{{ formula.id }}</span>
                    <strong>{{ formula.title }}</strong>
                  </div>
                  <FormulaText
                    :tex="formula.tex"
                    :label="formula.title"
                    display
                  />
                  <p><RichMathText :text="formula.note" /></p>
                </article>
              </div>
            </section>

            <div v-if="sectionScenes(section.termIds).length" class="scene-links">
              <span>关联图表</span>
              <RouterLink
                v-for="scene in sectionScenes(section.termIds)"
                :key="scene.id"
                :to="scene.path"
              >
                {{ scene.shortTitle }}
                <AppIcon name="arrow-right" :size="12" />
              </RouterLink>
            </div>
          </section>

          <section
            class="chapter-practice"
            aria-labelledby="chapter-practice-title"
          >
            <div>
              <p>章节练习</p>
              <h2 id="chapter-practice-title">
                第 {{ chapter.number }} 章练习
              </h2>
              <span>
                {{ chapterQuestionCount }} 道题，覆盖概念判断、计算与政策分析。
              </span>
            </div>
            <div class="chapter-practice-actions">
              <RouterLink
                class="button"
                :to="`/bank/${chapter.id}/practice`"
              >
                开始章节练习
                <AppIcon name="arrow-right" :size="14" />
              </RouterLink>
              <RouterLink
                class="button button-secondary"
                :to="`/bank/${chapter.id}/exam`"
              >
                章节测试
              </RouterLink>
            </div>
          </section>

          <p v-if="saveMessage" class="save-message" role="status">
            {{ saveMessage }}
          </p>

          <nav class="chapter-pagination" aria-label="章节导航">
            <RouterLink
              v-if="previousChapter"
              :to="`/book/${previousChapter.id}`"
            >
              <small>上一章</small>
              <strong>第 {{ previousChapter.number }} 章 {{ previousChapter.title }}</strong>
            </RouterLink>
            <RouterLink v-else to="/book">
              <small>返回</small>
              <strong>整书学习</strong>
            </RouterLink>
            <RouterLink
              v-if="nextChapter"
              :to="`/book/${nextChapter.id}`"
              class="next"
            >
              <small>下一章</small>
              <strong>第 {{ nextChapter.number }} 章 {{ nextChapter.title }}</strong>
            </RouterLink>
            <RouterLink v-else to="/glossary" class="next">
              <small>继续复习</small>
              <strong>打开术语库</strong>
            </RouterLink>
          </nav>
        </div>
      </div>

      <TermPreviewPopover
        v-if="selectedTerm"
        :term="selectedTerm"
        :anchor="anchor"
        :from-path="route.fullPath"
        @close="selectedTerm = null"
      />
    </template>

    <section v-else class="chapter-not-found">
      <p>整书学习</p>
      <h1>未找到该章节</h1>
      <p>章节链接可能已失效，返回教材目录继续学习。</p>
      <RouterLink class="button" to="/book">返回整书学习</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.book-chapter-page {
  max-width: var(--scene-max);
}

.chapter-header {
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) 156px;
  gap: 18px;
  align-items: center;
  padding: 6px 0 18px;
  border-bottom: 1px solid var(--line);
}

.chapter-index-mark {
  display: grid;
  width: 56px;
  height: 56px;
  place-items: center;
  color: var(--forest);
  background: var(--mint-pale);
  border: 1px solid var(--mint);
  border-radius: var(--radius-md);
}

.chapter-index-mark strong {
  font-family: var(--font-display);
  font-size: 24px;
  line-height: 1;
}

.chapter-header-copy h1 {
  max-width: 670px;
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(26px, 2.8vw, 34px);
  font-weight: 700;
  line-height: 1.2;
}

.chapter-header-copy > span {
  display: block;
  max-width: 650px;
  margin-top: 7px;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.65;
}

.chapter-lead {
  display: block;
  max-width: 650px;
  margin-top: 3px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
}

.chapter-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.chapter-meta span {
  padding: 3px 8px;
  color: var(--muted);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.chapter-progress-card {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-progress-card strong {
  font-family: var(--font-mono);
  font-size: 20px;
}

.chapter-progress-card > span {
  color: var(--muted);
  font-size: 12px;
}

.chapter-progress-card > div {
  overflow: hidden;
  width: 100%;
  height: 4px;
  margin-top: 6px;
  background: var(--line);
  border-radius: 999px;
}

.chapter-progress-card > div span {
  display: block;
  height: 100%;
  background: var(--forest);
}

.chapter-videos {
  scroll-margin-top: 18px;
  padding: 18px;
  margin-top: 16px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-videos > header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
}

.chapter-videos > header p {
  margin: 0 0 2px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chapter-videos > header h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.chapter-videos > header > span {
  color: var(--muted);
  font-size: 12px;
}

.chapter-video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.chapter-video-grid > a {
  display: grid;
  min-width: 0;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    transform 150ms var(--ease-out);
}

.chapter-video-grid > a:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
  transform: translateY(-1px);
}

.video-play-mark {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  color: #ffffff;
  background: var(--forest);
  border-radius: 50%;
}

.video-card-copy {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.video-card-copy small {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.video-card-copy strong {
  overflow: hidden;
  font-size: 13.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-card-copy > span {
  color: var(--muted);
  font-size: 12px;
}

.chapter-video-grid > a > :deep(.app-icon) {
  color: var(--ink);
  transition: transform 150ms var(--ease-out);
}

.chapter-video-grid > a:hover > :deep(.app-icon) {
  transform: translateX(3px);
}

.chapter-layout {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  gap: 28px;
  align-items: start;
  margin-top: 20px;
}

.chapter-outline {
  position: sticky;
  top: 18px;
  display: grid;
  gap: 8px;
}

.chapter-outline > p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 700;
}

.chapter-outline nav {
  display: grid;
  border-left: 1px solid var(--line);
}

.chapter-outline nav a {
  position: relative;
  display: grid;
  grid-template-columns: 25px minmax(0, 1fr) 9px;
  gap: 6px;
  align-items: center;
  min-height: 44px;
  padding: 5px 0 5px 10px;
  color: var(--muted);
}

.chapter-outline nav a::before {
  position: absolute;
  left: -1px;
  width: 2px;
  height: 20px;
  content: "";
  background: transparent;
  border-radius: 999px;
}

.chapter-outline nav a:hover,
.chapter-outline nav a.mastered {
  color: var(--ink);
}

.chapter-outline nav a.mastered::before {
  background: var(--profit);
}

.chapter-outline nav a.active {
  color: var(--ink);
  background: var(--surface-muted);
  font-weight: 650;
}

.chapter-outline nav a.active::before {
  width: 3px;
  height: 28px;
  background: var(--forest);
}

.chapter-outline nav a > span:first-child {
  font-family: var(--font-mono);
  font-size: 12px;
}

.chapter-outline nav strong {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.45;
}

.outline-state {
  width: 6px;
  height: 6px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
}

.chapter-outline nav a.mastered .outline-state {
  background: var(--profit);
  border-color: var(--profit);
}

.outline-glossary {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  color: var(--ink);
  border-top: 1px solid var(--line);
  font-size: 12.5px;
  font-weight: 650;
}

.outline-video-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  padding: 7px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.outline-video-link > span {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  color: #ffffff;
  background: var(--forest);
  border-radius: 50%;
  font-size: 12px;
}

.outline-glossary :deep(.app-icon) {
  transition: transform 160ms var(--ease-out);
}

.outline-glossary:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.chapter-content {
  display: grid;
  gap: 12px;
}

.knowledge-section {
  scroll-margin-top: 18px;
  padding: 22px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition:
    border-color 150ms ease;
}

.knowledge-section:hover {
  border-color: var(--line-strong);
}

.knowledge-section > header {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: start;
}

.section-number {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12px;
}

.knowledge-section h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.35;
}

.mastery-button {
  display: inline-flex;
  min-height: 36px;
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
  transition:
    color 150ms ease,
    background-color 150ms ease,
    border-color 150ms ease;
}

.mastery-button:hover {
  border-color: var(--forest);
}

.mastery-button:active {
  transform: scale(0.98);
}

.mastery-button.mastered {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.section-summary {
  margin: 14px 0 0;
  color: var(--ink-soft);
  font-size: 14.5px;
  line-height: 1.85;
}

.section-reading {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}

.section-reading p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13.5px;
  line-height: 1.85;
}

.concept-section,
.section-formulas {
  padding-top: 14px;
  margin-top: 16px;
  border-top: 1px solid var(--line);
}

.concept-section > header,
.section-formulas > header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 9px;
}

.concept-section h3,
.section-formulas h3 {
  margin: 0;
  font-size: 13px;
}

.concept-section > header span,
.section-formulas > header span {
  color: var(--muted);
  font-size: 12px;
}

.concept-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.concept-card {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 8px;
  padding: 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.concept-head {
  display: grid;
  gap: 2px;
}

.concept-head strong {
  color: var(--ink);
  font-size: 13.5px;
}

.concept-head small {
  color: var(--muted);
  font-size: 12px;
}

.concept-card > p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.7;
}

.concept-card ul {
  display: grid;
  gap: 4px;
  padding-left: 16px;
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.concept-card li::marker {
  color: var(--forest);
}

.concept-link {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  justify-self: start;
  gap: 4px;
  padding: 4px 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.concept-link :deep(.app-icon) {
  transition: transform 160ms var(--ease-out);
}

.concept-link:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.knowledge-figure {
  margin-top: 16px;
}

.knowledge-figure :deep(.book-chart-frame) {
  background: var(--paper-strong);
}

.formula-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.formula-card {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 7px;
  padding: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-left: 3px solid var(--forest);
  border-radius: var(--radius-sm);
}

.formula-card > div:first-child {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.formula-card > div:first-child span {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.formula-card strong {
  font-size: 13px;
}

.formula-card :deep(.formula-text) {
  overflow-x: auto;
  min-width: 0;
  scrollbar-width: thin;
}

.formula-card p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.scene-links {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  padding-top: 10px;
  margin-top: 12px;
  border-top: 1px solid var(--line);
}

.scene-links > span {
  color: var(--muted);
  font-size: 12px;
}

.scene-links a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 600;
}

.scene-links a :deep(.app-icon) {
  transition: transform 150ms var(--ease-out);
}

.scene-links a:hover :deep(.app-icon) {
  transform: translateX(2px);
}

.chapter-practice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 18px;
  margin-top: 2px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-practice > div:first-child {
  display: grid;
  gap: 3px;
}

.chapter-practice p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chapter-practice h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.chapter-practice > div:first-child > span {
  color: var(--muted);
  font-size: 13px;
}

.chapter-practice-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chapter-practice-actions :deep(.app-icon) {
  transition: transform 160ms var(--ease-out);
}

.chapter-practice-actions a:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.save-message {
  margin: 0;
  color: var(--ink);
  font-size: 12px;
}

.chapter-pagination {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 16px;
}

.chapter-pagination a {
  display: grid;
  gap: 3px;
  padding: 12px 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition:
    border-color 150ms ease,
    transform 150ms var(--ease-out);
}

.chapter-pagination a:hover {
  border-color: var(--forest);
  transform: translateY(-1px);
}

.chapter-pagination a.next {
  text-align: right;
}

.chapter-pagination small {
  color: var(--muted);
  font-size: 12px;
}

.chapter-pagination strong {
  font-size: 13px;
}

.chapter-not-found {
  display: grid;
  max-width: 640px;
  justify-items: start;
  gap: 9px;
  padding: 44px 0;
}

.chapter-not-found > p:first-child {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chapter-not-found h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 34px;
}

.chapter-not-found p {
  margin: 0;
  color: var(--muted);
}

@media (max-width: 820px) {
  .chapter-header {
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .chapter-progress-card {
    grid-column: 2;
    justify-self: start;
  }

  .chapter-layout {
    grid-template-columns: 1fr;
  }

  .chapter-outline {
    position: static;
  }

  .chapter-outline nav {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .chapter-practice {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (max-width: 560px) {
  .chapter-header {
    grid-template-columns: 1fr;
  }

  .chapter-index-mark {
    width: 54px;
    height: 64px;
  }

  .chapter-index-mark strong {
    font-size: 25px;
  }

  .chapter-progress-card {
    grid-column: auto;
  }

  .chapter-outline nav {
    grid-template-columns: 1fr;
  }

  .knowledge-section > header {
    grid-template-columns: 28px minmax(0, 1fr);
  }

  .knowledge-section .mastery-button {
    grid-column: 2;
    justify-self: start;
  }

  .chapter-pagination {
    grid-template-columns: 1fr;
  }

  .chapter-pagination a.next {
    text-align: left;
  }

  .concept-grid,
  .formula-grid,
  .chapter-video-grid {
    grid-template-columns: 1fr;
  }

  .knowledge-section {
    padding: 16px;
  }

  .chapter-practice-actions {
    width: 100%;
  }

  .chapter-practice-actions a {
    flex: 1;
  }
}
</style>
