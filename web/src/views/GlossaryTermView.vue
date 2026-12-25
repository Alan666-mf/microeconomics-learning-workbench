<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import FormulaText from "@/components/FormulaText.vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import SceneThumbnail from "@/components/SceneThumbnail.vue";
import {
  glossaryChapterById,
  glossaryTermById,
  relatedTermsFor,
  shortDefinition
} from "@/data/glossary";
import type { GlossaryTermDetail } from "@/data/glossary";
import { getScene } from "@/data/scenes";
import { useProgressStore } from "@/stores/progress";
import { plainFormulaToTex } from "@/utils/plainFormula";

const route = useRoute();
const progress = useProgressStore();
const saveMessage = ref("");
const detail = ref<GlossaryTermDetail | null>(null);

const term = computed(() => glossaryTermById.get(String(route.params.termId ?? "")));
const chapter = computed(() =>
  term.value ? glossaryChapterById.get(term.value.chapterId) : undefined
);
const relatedTerms = computed(() =>
  term.value ? relatedTermsFor(term.value, 5) : []
);
const readingMinutes = computed(() => {
  if (!term.value) {
    return 1;
  }
  const text = [
    term.value.definition,
    ...(detail.value?.overview ?? []),
    ...(detail.value?.textbook ?? []),
    ...(detail.value?.mechanism ?? []),
    ...(detail.value?.applications ?? []),
    ...(detail.value?.boundaries ?? [])
  ].join("");
  return Math.max(1, Math.ceil(text.length / 420));
});
const tocItems = computed(() => {
  const items: Array<[string, string]> = [["term-overview", "词条概览"]];
  if (detail.value) {
    items.push(
      ["term-textbook", "教材脉络"],
      ["term-mechanism", "分析框架"],
      ["term-application", "应用方法"]
    );
  }
  if (term.value?.formulas.length) {
    items.push(["term-formula", "公式与变量"]);
  }
  if (detail.value) {
    items.push(
      ["term-boundaries", "易错边界"],
      ["term-questions", "自测问题"]
    );
  }
  items.push(["term-related", "相关术语"]);
  return items;
});

let detailRequestId = 0;

watch(
  () => term.value?.id,
  async (termId) => {
    const requestId = ++detailRequestId;
    detail.value = null;
    if (!termId) {
      return;
    }
    const module = await import("@/data/generated/glossary-details.json");
    if (requestId !== detailRequestId) {
      return;
    }
    detail.value =
      (module.default as Record<string, GlossaryTermDetail>)[termId] ?? null;
  },
  { immediate: true }
);
const relatedScenes = computed(() =>
  term.value
    ? term.value.relatedSceneIds.map((sceneId) => getScene(sceneId)).slice(0, 3)
    : []
);
const fromPath = computed(() => {
  const value = route.query.from;
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
    ? value
    : "";
});
const backToChapter = computed(() =>
  fromPath.value.startsWith("/book/") ? fromPath.value : ""
);
const mastered = computed(() =>
  term.value ? progress.isMastered("term", term.value.id) : false
);

async function toggleMastery() {
  if (!term.value) {
    return;
  }
  const success = await progress.setMastery(
    "term",
    term.value.id,
    !mastered.value
  );
  saveMessage.value = success
    ? mastered.value
      ? "已标记为掌握。"
      : "已取消掌握标记。"
    : "掌握状态保存失败，请稍后重试。";
}
</script>

<template>
  <main id="main-content" class="app-page term-detail-page">
    <template v-if="term && chapter">
      <nav class="term-breadcrumb" aria-label="面包屑导航">
        <RouterLink to="/glossary">术语库</RouterLink>
        <span aria-hidden="true">/</span>
        <RouterLink :to="`/glossary?chapter=${chapter.id}`">
          第 {{ chapter.number }} 章
        </RouterLink>
        <span aria-hidden="true">/</span>
        <span>{{ term.title }}</span>
      </nav>

      <PageHeader
        :label="`第 ${chapter.number} 章 ${chapter.title}`"
        :title="term.title"
        :lead="shortDefinition(term, 150)"
      >
        <template #meta>
          <div class="term-header-meta">
            <span><RichMathText :text="term.english" /></span>
            <span>{{ chapter.terms.length }} 个同章术语</span>
            <span>约 {{ readingMinutes }} 分钟</span>
          </div>
        </template>
        <template #actions>
          <RouterLink
            v-if="backToChapter"
            class="button button-secondary"
            :to="backToChapter"
          >
            返回章节学习
          </RouterLink>
          <button
            type="button"
            class="mastery-button"
            :class="{ mastered }"
            :aria-pressed="mastered"
            @click="toggleMastery"
          >
            <AppIcon :name="mastered ? 'check' : 'plus'" :size="13" />
            {{ mastered ? "已掌握" : "标记已掌握" }}
          </button>
        </template>
      </PageHeader>

      <div class="term-detail-layout">
        <article class="term-article">
          <section
            id="term-overview"
            class="term-overview-section"
            aria-labelledby="term-definition-title"
          >
            <p>词条概览</p>
            <h2 id="term-definition-title">术语解释</h2>
            <div class="definition-copy">
              <p
                v-for="paragraph in detail?.overview ?? [term.definition]"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </p>
            </div>
            <ul v-if="term.emphasis.length" class="term-emphasis">
              <li v-for="item in term.emphasis" :key="item">
                <RichMathText :text="item" />
              </li>
            </ul>
          </section>

          <section
            v-if="detail"
            id="term-textbook"
            aria-labelledby="term-textbook-title"
          >
            <p>教材脉络</p>
            <h2 id="term-textbook-title">教材中的理论脉络</h2>
            <div class="longform-copy">
              <p
                v-for="paragraph in detail?.textbook ?? []"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </p>
            </div>
            <p class="source-note">
              以上内容依据高鸿业《西方经济学（微观部分）第七版》对应章节整理。
            </p>
          </section>

          <section
            v-if="detail"
            id="term-mechanism"
            aria-labelledby="term-mechanism-title"
          >
            <p>分析框架</p>
            <h2 id="term-mechanism-title">作用机制</h2>
            <div class="longform-copy">
              <p
                v-for="paragraph in detail?.mechanism ?? []"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </p>
            </div>
          </section>

          <section
            v-if="detail"
            id="term-application"
            aria-labelledby="term-application-title"
          >
            <p>应用方法</p>
            <h2 id="term-application-title">应用方法与解题步骤</h2>
            <div class="longform-copy">
              <p
                v-for="paragraph in detail?.applications ?? []"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </p>
            </div>
          </section>

          <section
            v-if="term.formulas.length"
            id="term-formula"
            aria-labelledby="term-formula-title"
          >
            <p>公式与记号</p>
            <h2 id="term-formula-title">数学表达</h2>
            <div class="formula-list">
              <FormulaText
                v-for="formula in term.formulas"
                :key="formula"
                :tex="plainFormulaToTex(formula)"
                :label="formula"
                display
              />
            </div>
          </section>

          <section
            v-if="detail"
            id="term-boundaries"
            aria-labelledby="term-boundaries-title"
          >
            <p>易错边界</p>
            <h2 id="term-boundaries-title">前提条件与使用边界</h2>
            <ol class="boundary-copy">
              <li
                v-for="paragraph in detail?.boundaries ?? []"
                :key="paragraph"
              >
                <RichMathText :text="paragraph" />
              </li>
            </ol>
          </section>

          <section
            v-if="detail"
            id="term-questions"
            aria-labelledby="term-questions-title"
          >
            <p>自测问题</p>
            <h2 id="term-questions-title">理解检查</h2>
            <ol class="study-question-list">
              <li
                v-for="question in detail?.questions ?? []"
                :key="question"
              >
                <RichMathText :text="question" />
              </li>
            </ol>
          </section>

          <section id="term-related" aria-labelledby="term-related-title">
            <p>同章关联</p>
            <h2 id="term-related-title">相关术语</h2>
            <div class="related-term-list">
              <RouterLink
                v-for="related in relatedTerms"
                :key="related.id"
                :to="{
                  name: 'glossary-term',
                  params: { termId: related.id },
                  query: fromPath ? { from: fromPath } : {}
                }"
              >
                <span>{{ related.title }}</span>
                <small><RichMathText :text="related.english" /></small>
              </RouterLink>
            </div>
          </section>

          <p v-if="saveMessage" class="save-message" role="status">
            {{ saveMessage }}
          </p>
        </article>

        <aside class="term-aside">
          <nav class="term-toc" aria-label="术语详情目录">
            <p>本页目录</p>
            <a
              v-for="[id, label] in tocItems"
              :key="id"
              :href="`#${id}`"
            >
              {{ label }}
            </a>
          </nav>

          <section class="chapter-context">
            <p>所属章节</p>
            <h2>第 {{ chapter.number }} 章 {{ chapter.title }}</h2>
            <span>{{ chapter.coreThesis }}</span>
            <RouterLink :to="`/book/${chapter.id}`">
              进入章节学习
              <AppIcon name="arrow-right" :size="13" />
            </RouterLink>
          </section>

          <section v-if="relatedScenes.length" class="scene-links">
            <p>联动图表</p>
            <h2>关联图表</h2>
            <RouterLink
              v-for="scene in relatedScenes"
              :key="scene.id"
              class="scene-link"
              :to="scene.path"
            >
              <SceneThumbnail :scene-id="scene.id" />
              <span>
                <strong>{{ scene.shortTitle }}</strong>
                <small>{{ scene.kicker }}</small>
              </span>
            </RouterLink>
          </section>

          <div class="detail-back">
            <RouterLink to="/glossary">返回术语库</RouterLink>
            <RouterLink v-if="backToChapter" :to="backToChapter">
              返回章节学习
            </RouterLink>
          </div>
        </aside>
      </div>
    </template>

    <section v-else class="term-not-found">
      <p>术语库</p>
      <h1>未找到该术语</h1>
      <p>链接可能已失效，返回术语库重新检索。</p>
      <RouterLink class="button" to="/glossary">返回术语库</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.term-detail-page {
  max-width: var(--content-max);
}

.term-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  color: var(--muted);
  font-size: 12px;
}

.term-breadcrumb a {
  color: var(--ink);
  font-weight: 600;
}

.term-header-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.term-header-meta span {
  padding: 3px 9px;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 12px;
}

.mastery-button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 7px;
  padding: 8px 13px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 650;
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

.term-detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 286px;
  gap: 18px;
  align-items: start;
  margin-top: 18px;
}

.term-article {
  display: grid;
  gap: 28px;
  padding: 26px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.term-article section {
  scroll-margin-top: 18px;
  padding-bottom: 25px;
  border-bottom: 1px solid var(--line);
}

.term-article section:last-of-type {
  border-bottom: 0;
}

.term-article section > p,
.chapter-context > p,
.scene-links > p {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.term-article h2,
.chapter-context h2,
.scene-links h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
  line-height: 1.3;
}

.definition-copy {
  display: grid;
  gap: 12px;
  margin-top: 13px;
  color: var(--ink-soft);
  font-size: 16px;
  line-height: 1.85;
}

.definition-copy p,
.longform-copy p {
  margin: 0;
}

.longform-copy {
  display: grid;
  gap: 13px;
  margin-top: 13px;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.9;
}

.source-note {
  margin: 15px 0 0 !important;
  padding-top: 10px;
  color: var(--muted) !important;
  border-top: 1px dashed var(--line);
  font-size: 12px !important;
  font-weight: 500 !important;
}

.term-emphasis {
  display: grid;
  gap: 8px;
  padding: 0;
  margin: 13px 0 0;
  list-style: none;
}

.boundary-copy,
.study-question-list {
  display: grid;
  gap: 9px;
  padding-left: 22px;
  margin: 14px 0 0;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.75;
}

.boundary-copy li::marker {
  color: var(--loss);
  font-weight: 750;
}

.study-question-list li::marker {
  color: var(--forest);
  font-weight: 750;
}

.term-emphasis li {
  padding: 10px 12px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border-left: 3px solid var(--forest);
  border-radius: var(--radius-sm);
  font-size: 13px;
  line-height: 1.65;
}

.formula-list {
  display: grid;
  gap: 7px;
  margin-top: 13px;
}

.formula-list code {
  padding: 9px 11px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-left: 3px solid var(--forest);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.related-term-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 13px;
}

.related-term-list a {
  display: grid;
  gap: 3px;
  padding: 10px 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  transition:
    background-color 150ms ease,
    border-color 150ms ease;
}

.related-term-list a:hover {
  border-color: var(--forest);
  background: var(--paper-strong);
}

.related-term-list span {
  color: var(--ink);
  font-size: 13px;
  font-weight: 650;
}

.related-term-list small {
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.term-aside {
  position: sticky;
  top: 18px;
  display: grid;
  gap: 10px;
}

.term-toc {
  display: grid;
  gap: 2px;
  padding: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.term-toc > p {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.term-toc a {
  padding: 6px 8px;
  color: var(--muted);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  transition:
    color 130ms ease,
    background-color 130ms ease,
    padding-left 130ms var(--ease-out);
}

.term-toc a:hover {
  padding-left: 11px;
  color: var(--ink);
  background: var(--surface-muted);
}

.chapter-context,
.scene-links {
  padding: 15px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-context > span {
  display: block;
  margin-top: 8px;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.chapter-context > a {
  display: inline-flex;
  gap: 5px;
  margin-top: 10px;
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.chapter-context > a :deep(.app-icon) {
  transition: transform 160ms var(--ease-out);
}

.chapter-context > a:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.scene-links h2 {
  font-size: 18px;
}

.scene-link {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 9px;
  align-items: center;
  padding: 9px 0;
  border-top: 1px solid var(--line);
  transition:
    padding-left 160ms var(--ease-out),
    background-color 160ms ease;
}

.scene-link:hover {
  padding-left: 5px;
  background: var(--surface-muted);
}

.scene-link:first-of-type {
  margin-top: 10px;
}

.scene-link :deep(.scene-thumbnail) {
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.scene-link > span {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.scene-link strong {
  font-size: 13px;
}

.scene-link small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}

.detail-back {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 4px 2px;
}

.detail-back a {
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 600;
}

.save-message {
  margin: 0;
  color: var(--ink);
  font-size: 12px;
}

.term-not-found {
  display: grid;
  max-width: 640px;
  justify-items: start;
  gap: 9px;
  padding: 44px 0;
}

.term-not-found > p:first-child {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.term-not-found h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 34px;
}

.term-not-found p {
  margin: 0;
  color: var(--muted);
}

@media (max-width: 820px) {
  .term-detail-layout {
    grid-template-columns: 1fr;
  }

  .term-aside {
    position: static;
  }

  .term-toc {
    display: none;
  }
}

@media (max-width: 560px) {
  .term-article {
    padding: 17px;
  }

  .related-term-list {
    grid-template-columns: 1fr;
  }
}
</style>
