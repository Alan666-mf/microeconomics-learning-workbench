<script setup lang="ts">
import { computed, onMounted } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import AnnouncementBoard from "@/components/AnnouncementBoard.vue";
import BookMindMap from "@/components/BookMindMap.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
import { allBookSections, bookChapterById } from "@/data/book";
import { glossaryTerms } from "@/data/glossary";
import { findBankChapter } from "@/data/questions";
import { scenes } from "@/data/scenes";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";
import { useProgressStore } from "@/stores/progress";
import { useQuestionBankStore } from "@/stores/questionBank";

const progress = useProgressStore();
const bank = useQuestionBankStore();
const auth = useAuthStore();
const learningData = useLearningDataStore();

const sections = computed(() => allBookSections());
const masteredSections = computed(
  () =>
    sections.value.filter(({ section }) =>
      progress.isMastered("section", section.id)
    ).length
);
const masteryPercent = computed(() =>
  sections.value.length
    ? Math.round((masteredSections.value / sections.value.length) * 100)
    : 0
);
const nextKnowledge = computed(
  () =>
    sections.value.find(
      ({ section }) => !progress.isMastered("section", section.id)
    ) ?? null
);
const masteredCharts = computed(() => progress.masteredCountByType("chart"));
const masteredTerms = computed(() => progress.masteredCountByType("term"));

const practiceSummary = computed(() => {
  const local = bank.practiceSummary;
  const server = auth.isAuthenticated
    ? learningData.data?.practiceSummary
    : null;
  if (!server) {
    return local;
  }
  return {
    ...local,
    total: server.total,
    answered: server.answered,
    correct: server.correct,
    wrong: server.wrong,
    accuracy: server.accuracy,
    completed: learningData.data?.stats?.attempts ?? local.completed
  };
});

function isResumablePath(rawPath: string | null): rawPath is string {
  if (!rawPath || !rawPath.startsWith("/")) {
    return false;
  }
  const pathname = rawPath.split(/[?#]/)[0] ?? "";
  return (
    pathname.startsWith("/book") ||
    pathname.startsWith("/lab") ||
    pathname.startsWith("/practice") ||
    pathname.startsWith("/bank")
  );
}

function describeResumedPath(rawPath: string): {
  title: string;
  buttonLabel: string;
} {
  const [withoutHash, hash = ""] = rawPath.split("#");
  const pathname = (withoutHash ?? "").split("?")[0] ?? "";

  if (pathname.startsWith("/lab/")) {
    const slug = pathname.replace(/^\/lab\//, "").split("/")[0];
    const scene = scenes.find((item) => item.id === slug);
    if (scene) {
      return {
        title: `${scene.chapter} ${scene.shortTitle}`,
        buttonLabel: `继续学习：${scene.chapter} ${scene.shortTitle}`
      };
    }
    return { title: "图表", buttonLabel: "继续学习：图表" };
  }

  if (pathname.startsWith("/book/")) {
    const chapterId = pathname.replace(/^\/book\//, "").split("/")[0] ?? "";
    const chapter = bookChapterById.get(chapterId);
    if (chapter) {
      const section = hash
        ? chapter.sections.find((item) => item.id === hash)
        : undefined;
      const suffix = section ? section.title : chapter.title;
      return {
        title: `第 ${chapter.number} 章 ${suffix}`,
        buttonLabel: `继续学习：第 ${chapter.number} 章 ${suffix}`
      };
    }
  }

  if (pathname.startsWith("/bank/")) {
    const chapterId = pathname.replace(/^\/bank\//, "").split("/")[0] ?? "";
    const chapter = findBankChapter(chapterId);
    if (chapter) {
      return {
        title: `${chapter.number} ${chapter.shortTitle}`,
        buttonLabel: `继续学习：${chapter.number} ${chapter.shortTitle}`
      };
    }
  }

  if (pathname.startsWith("/practice")) {
    return { title: "练习", buttonLabel: "继续学习：练习" };
  }

  return { title: "上次学习位置", buttonLabel: "继续学习" };
}

const continueAction = computed(() => {
  if (isResumablePath(progress.lastPath)) {
    const described = describeResumedPath(progress.lastPath);
    return {
      to: progress.lastPath,
      location: described.title,
      buttonLabel: described.buttonLabel
    };
  }

  if (nextKnowledge.value) {
    const { chapter, section } = nextKnowledge.value;
    return {
      to: `/book/${chapter.id}#${section.id}`,
      location: `第 ${chapter.number} 章 ${section.title}`,
      buttonLabel: `继续学习：第 ${chapter.number} 章 ${section.title}`
    };
  }

  return {
    to: "/practice",
    location: "全部章节知识点已完成",
    buttonLabel: "进入练习"
  };
});

onMounted(() => {
  void learningData.load();
});
</script>

<template>
  <main id="main-content" class="overview-page">
    <AnnouncementBoard v-if="auth.isAuthenticated" />

    <header class="overview-heading">
      <h1>总览</h1>
    </header>

    <div class="overview-top">
      <section class="continue-card" aria-labelledby="continue-label">
        <div class="continue-main">
          <div class="continue-copy">
            <span id="continue-label" class="continue-label">继续</span>
            <h2 class="continue-location">{{ continueAction.location }}</h2>
          </div>

          <RouterLink class="button continue-cta" :to="continueAction.to">
            <span>{{ continueAction.buttonLabel }}</span>
            <AppIcon name="arrow-right" :size="15" />
          </RouterLink>
        </div>

        <div class="mastery-progress">
          <div class="mastery-line">
            <span>已掌握 {{ masteredSections }} / {{ sections.length }} 个知识点</span>
            <strong class="mono-number">{{ masteryPercent }}%</strong>
          </div>
          <ProgressMeter :value="masteryPercent" aria-label="整书知识点掌握进度" />
        </div>
      </section>

      <nav class="entry-cards" aria-label="主要学习入口">
        <RouterLink class="entry-card" to="/lab">
          <span class="entry-icon"><AppIcon name="chart" :size="17" /></span>
          <span class="entry-copy">
            <strong>图表</strong>
            <span class="entry-metric mono-number">
              已掌握 {{ masteredCharts }} / {{ scenes.length }}
            </span>
          </span>
          <AppIcon class="entry-arrow" name="arrow-right" :size="14" />
        </RouterLink>

        <RouterLink class="entry-card" to="/practice">
          <span class="entry-icon"><AppIcon name="practice" :size="17" /></span>
          <span class="entry-copy">
            <strong>练习</strong>
            <span class="entry-metric mono-number">
              已作答 {{ practiceSummary.answered }} / {{ practiceSummary.total }}
            </span>
          </span>
          <AppIcon class="entry-arrow" name="arrow-right" :size="14" />
        </RouterLink>

        <RouterLink class="entry-card" to="/glossary">
          <span class="entry-icon"><AppIcon name="glossary" :size="17" /></span>
          <span class="entry-copy">
            <strong>术语库</strong>
            <span class="entry-metric mono-number">
              已掌握 {{ masteredTerms }} / {{ glossaryTerms.length }}
            </span>
          </span>
          <AppIcon class="entry-arrow" name="arrow-right" :size="14" />
        </RouterLink>
      </nav>
    </div>

    <div class="overview-mindmap">
      <BookMindMap />
    </div>
  </main>
</template>

<style scoped>
.overview-page {
  width: min(var(--content-max), calc(100% - 48px));
  margin-inline: auto;
  padding: 24px 0 56px;
}

.overview-heading {
  margin-bottom: 16px;
}

.overview-heading h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(28px, 2.6vw, 34px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.overview-top {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(260px, 0.85fr);
  gap: 16px;
  align-items: stretch;
}

.continue-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 20px 22px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.continue-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px 18px;
}

.continue-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 220px;
  gap: 4px;
}

.continue-label {
  color: var(--forest);
  font-size: 12.5px;
  font-weight: 650;
}

.continue-location {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(19px, 1.9vw, 23px);
  font-weight: 700;
  line-height: 1.3;
}

.continue-cta {
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  min-height: 42px;
  padding: 9px 16px;
}

.continue-cta > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mastery-progress {
  display: grid;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.mastery-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.mastery-line span {
  color: var(--ink-soft);
  font-weight: 500;
}

.mastery-line strong {
  color: var(--forest);
  font-size: 13.5px;
  font-weight: 700;
}

.entry-cards {
  display: grid;
  min-width: 0;
  gap: 10px;
}

.entry-card {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
  padding: 12px 15px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-xs);
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease,
    transform 140ms var(--ease-out);
}

.entry-card:hover {
  border-color: var(--forest);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.entry-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  color: var(--forest);
  background: var(--mint-pale);
  border-radius: var(--radius-sm);
}

.entry-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.entry-copy strong {
  font-family: var(--font-display);
  font-size: 15.5px;
  font-weight: 700;
}

.entry-metric {
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}

.entry-arrow {
  flex: none;
  color: var(--muted);
  transition:
    color 140ms ease,
    transform 140ms var(--ease-out);
}

.entry-card:hover .entry-arrow {
  color: var(--forest);
  transform: translateX(3px);
}

.overview-mindmap {
  margin-top: 24px;
}

@media (max-width: 960px) {
  .overview-top {
    grid-template-columns: 1fr;
  }

  .entry-cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .entry-copy {
    flex-direction: column;
    gap: 2px;
  }
}

@media (max-width: 700px) {
  .overview-page {
    width: min(100% - 32px, var(--content-max));
    padding: 18px 0 44px;
  }

  .continue-card {
    padding: 16px;
    gap: 14px;
  }

  .continue-cta {
    width: 100%;
  }

  .entry-cards {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .entry-copy {
    flex-direction: row;
    align-items: baseline;
  }
}
</style>
