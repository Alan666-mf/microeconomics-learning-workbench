<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
import {
  allBookSections,
  bookChapters
} from "@/data/book";
import { courseVideosForChapter } from "@/data/courseVideos";
import { useProgressStore } from "@/stores/progress";

const progress = useProgressStore();
const sections = computed(() => allBookSections());
const masteredCount = computed(
  () =>
    sections.value.filter(({ section }) =>
      progress.isMastered("section", section.id)
    ).length
);
const overallPercent = computed(() =>
  sections.value.length
    ? Math.round((masteredCount.value / sections.value.length) * 100)
    : 0
);
const completedChapters = computed(
  () =>
    bookChapters.filter((chapter) =>
      chapter.sections.every((section) =>
        progress.isMastered("section", section.id)
      )
    ).length
);

const nextTarget = computed(() => {
  const firstUnfinished = sections.value.find(
    ({ section }) => !progress.isMastered("section", section.id)
  );
  if (!firstUnfinished) {
    return {
      to: "/book/ch01",
      label: "复习：第 1 章 什么是西方经济学"
    };
  }
  return {
    to: `/book/${firstUnfinished.chapter.id}#${firstUnfinished.section.id}`,
    label: `继续学习：第 ${firstUnfinished.chapter.number} 章 ${firstUnfinished.section.title}`
  };
});

function chapterState(chapterId: string) {
  const chapter = bookChapters.find((item) => item.id === chapterId);
  if (!chapter) {
    return { mastered: 0, total: 0, percent: 0, nextSection: "" };
  }
  const mastered = chapter.sections.filter((section) =>
    progress.isMastered("section", section.id)
  ).length;
  const nextSection =
    chapter.sections.find(
      (section) => !progress.isMastered("section", section.id)
    ) ?? chapter.sections[0];
  return {
    mastered,
    total: chapter.sections.length,
    percent:
      chapter.sections.length > 0
        ? Math.round((mastered / chapter.sections.length) * 100)
        : 0,
    nextSection: nextSection
      ? `/book/${chapter.id}#${nextSection.id}`
      : `/book/${chapter.id}`
  };
}

function videoCount(chapterId: string): number {
  return courseVideosForChapter(chapterId).length;
}
</script>

<template>
  <main id="main-content" class="app-page book-page">
    <PageHeader title="整书学习">
      <template #actions>
        <RouterLink class="button button-secondary" to="/glossary">浏览术语库</RouterLink>
      </template>
    </PageHeader>

    <section class="book-progress" aria-labelledby="book-progress-title">
      <div class="progress-copy">
        <div class="progress-copy-head">
          <h2 id="book-progress-title">
            已掌握 <strong class="mono-number">{{ masteredCount }}</strong> / {{ sections.length }} 个知识点
          </h2>
          <span class="progress-meta mono-number">
            已完成 {{ completedChapters }} / {{ bookChapters.length }} 章 ({{ overallPercent }}%)
          </span>
        </div>
        <ProgressMeter
          class="book-meter"
          :value="overallPercent"
          aria-label="全书知识点掌握进度"
        />
      </div>

      <RouterLink class="button continue-book" :to="nextTarget.to">
        <span>{{ nextTarget.label }}</span>
        <AppIcon name="arrow-right" :size="15" />
      </RouterLink>
    </section>

    <section class="chapter-list" aria-labelledby="chapter-list-title">
      <header class="chapter-list-head">
        <h2 id="chapter-list-title">章节学习</h2>
        <span class="mono-number">{{ bookChapters.length }} 章</span>
      </header>

      <div class="chapter-rows">
        <article
          v-for="chapter in bookChapters"
          :key="chapter.id"
          class="chapter-row"
          :class="{ complete: chapterState(chapter.id).percent === 100 }"
        >
          <div class="chapter-number mono-number" aria-hidden="true">
            <span>{{ String(chapter.number).padStart(2, "0") }}</span>
          </div>

          <div class="chapter-copy">
            <div class="chapter-title-line">
              <h3>{{ chapter.title }}</h3>
              <span v-if="videoCount(chapter.id)" class="chapter-video-count">
                <AppIcon name="play" :size="12" />
                {{ videoCount(chapter.id) }} 节视频
              </span>
            </div>
            <div class="section-preview">
              {{ chapter.sections.slice(0, 4).map((s) => s.title).join(" / ") }}<template v-if="chapter.sections.length > 4"> 等 {{ chapter.sections.length }} 节</template>
            </div>
            <ProgressMeter
              class="chapter-meter"
              :value="chapterState(chapter.id).percent"
              size="sm"
            />
          </div>

          <div class="chapter-actions">
            <span class="chapter-ratio mono-number">
              {{ chapterState(chapter.id).mastered }}/{{ chapterState(chapter.id).total }}
            </span>
            <RouterLink
              class="chapter-open"
              :to="chapterState(chapter.id).nextSection"
            >
              {{ chapterState(chapter.id).percent ? "继续学习" : "开始学习" }}
              <AppIcon name="arrow-right" :size="13" />
            </RouterLink>
          </div>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped>
.book-page {
  max-width: var(--content-max);
}

.book-progress {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 18px 28px;
  align-items: center;
  padding: 18px 0;
  margin-top: 12px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

.progress-copy {
  display: grid;
  min-width: 0;
  gap: 10px;
}

.progress-copy-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 16px;
}

.progress-copy h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 700;
}

.progress-copy h2 strong {
  color: var(--forest);
}

.progress-meta {
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
}

.continue-book {
  max-width: 340px;
  min-height: 42px;
  padding: 9px 16px;
}

.continue-book > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-list {
  margin-top: 26px;
}

.chapter-list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 10px;
}

.chapter-list-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.chapter-list-head span {
  color: var(--muted);
  font-size: 12.5px;
}

.chapter-rows {
  display: grid;
  border-top: 1px solid var(--line);
}

.chapter-row {
  position: relative;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  gap: 18px;
  align-items: center;
  padding: 16px 12px 16px 8px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 140ms ease;
}

.chapter-row::before {
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: 0;
  width: 2.5px;
  content: "";
  background: var(--forest);
  border-radius: 99px;
  opacity: 0;
  transform: scaleY(0.5);
  transition:
    opacity 150ms ease,
    transform 160ms var(--ease-out);
}

.chapter-row:hover,
.chapter-row:focus-within {
  background: rgba(255, 255, 255, 0.56);
}

.chapter-row:hover::before,
.chapter-row:focus-within::before {
  opacity: 1;
  transform: scaleY(1);
}

.chapter-row:focus-within {
  outline: 2px solid var(--forest);
  outline-offset: -2px;
}

.chapter-number {
  display: flex;
  align-items: baseline;
  justify-content: center;
  color: var(--muted-light);
  font-family: var(--font-display);
  font-size: 23px;
  font-weight: 700;
  line-height: 1;
  transition: color 140ms ease;
}

.chapter-row:hover .chapter-number,
.chapter-row.complete .chapter-number {
  color: var(--forest);
}

.chapter-copy {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.chapter-title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 12px;
}

.chapter-title-line h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 17.5px;
  font-weight: 700;
}

.chapter-video-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--forest);
  font-size: 12px;
  font-weight: 600;
}

.section-preview {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-meter {
  max-width: 260px;
  margin-top: 3px;
}

.chapter-actions {
  display: inline-flex;
  align-items: center;
  gap: 14px;
}

.chapter-ratio {
  color: var(--muted);
  font-size: 12.5px;
}

.chapter-open {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
  transition: color 130ms ease;
}

.chapter-row:hover .chapter-open {
  color: var(--forest);
}

.chapter-open::after {
  position: absolute;
  inset: 0;
  z-index: 1;
  content: "";
}

.chapter-open:focus-visible {
  outline: none;
}

.chapter-open :deep(.app-icon) {
  transition: transform 160ms var(--ease-out);
}

.chapter-row:hover .chapter-open :deep(.app-icon) {
  transform: translateX(3px);
}

@media (max-width: 760px) {
  .book-progress {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .continue-book {
    max-width: none;
    width: 100%;
  }

  .chapter-row {
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 12px;
  }

  .chapter-actions {
    grid-column: 2;
    justify-content: space-between;
  }
}

@media (max-width: 480px) {
  .chapter-number {
    font-size: 20px;
  }

  .section-preview {
    white-space: normal;
  }
}
</style>
