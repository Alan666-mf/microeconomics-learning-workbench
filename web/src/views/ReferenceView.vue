<script setup lang="ts">
import { computed, ref } from "vue";
import FormulaText from "@/components/FormulaText.vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import { libraryFormulas } from "@/content/libraryFormulas";
import { catalogChapters } from "@/data/contentCatalog";

const selectedChapterId = ref(catalogChapters[0]?.id ?? "ch01");
const chapter = computed(
  () =>
    catalogChapters.find((item) => item.id === selectedChapterId.value) ??
    catalogChapters[0]
);
const formulas = computed(() =>
  libraryFormulas.filter((formula) => formula.chapterId === chapter.value.id)
);
</script>

<template>
  <main id="main-content" class="app-page reference-page">
    <PageHeader title="概念与公式" />

    <div class="reference-layout">
      <nav class="chapter-nav" aria-label="章节">
        <button
          v-for="item in catalogChapters"
          :key="item.id"
          type="button"
          :class="{ active: selectedChapterId === item.id }"
          @click="selectedChapterId = item.id"
        >
          <span>{{ item.number }}</span>
          <strong>{{ item.title }}</strong>
        </button>
      </nav>

      <article class="chapter-content">
        <header>
          <p>第 {{ chapter.number }} 章</p>
          <h2>{{ chapter.title }}</h2>
          <span>{{ chapter.mainline }}</span>
        </header>

        <section aria-labelledby="concepts-title">
          <div class="section-head">
            <h3 id="concepts-title">核心概念</h3>
            <span>{{ chapter.concepts.length }} 个</span>
          </div>
          <div class="concept-grid">
            <article
              v-for="concept in chapter.concepts"
              :key="concept.term"
            >
              <h4>{{ concept.term }}</h4>
              <p><RichMathText :text="concept.definition" /></p>
              <small v-if="concept.hint">
                <RichMathText :text="concept.hint" />
              </small>
            </article>
          </div>
        </section>

        <section aria-labelledby="formulas-title">
          <div class="section-head">
            <h3 id="formulas-title">关键公式</h3>
            <span>{{ formulas.length }} 条</span>
          </div>
          <div class="formula-grid">
            <article v-for="formula in formulas" :key="formula.id">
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

        <section v-if="chapter.figures.length" aria-labelledby="figures-title">
          <div class="section-head">
            <h3 id="figures-title">标准图形</h3>
            <span>{{ chapter.figures.length }} 个</span>
          </div>
          <ul class="figure-list">
            <li v-for="figure in chapter.figures" :key="figure.title">
              {{ figure.title }}
            </li>
          </ul>
        </section>

        <section aria-labelledby="pitfalls-title">
          <div class="section-head">
            <h3 id="pitfalls-title">易错点</h3>
            <span>{{ chapter.pitfalls.length }} 条</span>
          </div>
          <ul class="pitfall-list">
            <li v-for="pitfall in chapter.pitfalls" :key="pitfall.id">
              <span>{{ pitfall.id }}</span>
              <RichMathText :text="pitfall.text" />
            </li>
          </ul>
          <p v-if="chapter.exam_hint" class="exam-hint">
            <strong>考点提示</strong>
            {{ chapter.exam_hint }}
          </p>
        </section>
      </article>
    </div>
  </main>
</template>

<style scoped>
.reference-page {
  max-width: var(--content-max);
}

.reference-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.chapter-nav {
  position: sticky;
  top: 16px;
  display: grid;
  gap: 2px;
  padding: 8px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-nav button {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 6px;
  align-items: center;
  padding: 7px 8px;
  color: var(--muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
}

.chapter-nav button:hover,
.chapter-nav button.active {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--line-strong);
}

.chapter-nav button span {
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.chapter-nav button strong {
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-content {
  min-width: 0;
}

.chapter-content > header {
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chapter-content > header p {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.chapter-content > header h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(22px, 2.6vw, 28px);
}

.chapter-content > header span {
  display: block;
  margin-top: 7px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.65;
}

.chapter-content > section {
  padding: 18px;
  margin-top: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 11px;
}

.section-head h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
}

.section-head span {
  color: var(--muted);
  font-size: 12px;
}

.concept-grid,
.formula-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.concept-grid article,
.formula-grid article {
  padding: 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.concept-grid h4 {
  margin: 0 0 4px;
  font-size: 13.5px;
}

.concept-grid p,
.formula-grid p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.concept-grid small {
  display: block;
  padding-top: 6px;
  margin-top: 6px;
  color: var(--ochre);
  border-top: 1px solid var(--line);
  font-size: 12px;
  line-height: 1.5;
}

.formula-grid article > div:first-child {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.formula-grid article > div:first-child span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.formula-grid article > div:first-child strong {
  font-size: 13px;
}

.formula-grid :deep(.formula-text) {
  padding: 7px 8px;
  margin: 6px 0;
  background: var(--paper-strong);
  border-left: 2px solid var(--forest);
  font-size: 13px;
}

.figure-list,
.pitfall-list {
  display: grid;
  gap: 5px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.figure-list li,
.pitfall-list li {
  padding-top: 6px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12.5px;
  line-height: 1.55;
}

.pitfall-list li {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 7px;
}

.pitfall-list li span {
  color: var(--loss);
  font-size: 12px;
  font-weight: 600;
}

.exam-hint {
  padding: 10px;
  margin: 10px 0 0;
  color: var(--muted);
  background: var(--supply-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  line-height: 1.55;
}

.exam-hint strong {
  color: var(--ochre);
}

@media (max-width: 760px) {
  .reference-layout {
    grid-template-columns: 1fr;
  }

  .chapter-nav {
    position: static;
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .chapter-nav button {
    min-width: 150px;
  }

  .concept-grid,
  .formula-grid {
    grid-template-columns: 1fr;
  }
}
</style>
