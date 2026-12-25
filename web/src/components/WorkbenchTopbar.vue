<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import { bookChapterById } from "@/data/book";
import { getCourseVideoSummary } from "@/data/courseVideos";
import { glossaryTermById } from "@/data/glossary";
import { findBankChapter } from "@/data/questions";
import { scenes } from "@/data/scenes";

interface BreadcrumbItem {
  label: string;
  to?: string;
}

const route = useRoute();

const breadcrumbs = computed<BreadcrumbItem[]>(() => {
  const path = route.path;

  if (path === "/") {
    return [{ label: "总览" }];
  }
  if (path === "/book") {
    return [{ label: "整书学习" }];
  }
  if (path.startsWith("/book/")) {
    const chapter = bookChapterById.get(String(route.params.chapterId ?? ""));
    const videoId = route.params.videoId ? String(route.params.videoId) : "";
    const video = videoId ? getCourseVideoSummary(videoId) : undefined;
    const items: BreadcrumbItem[] = [{ label: "整书学习", to: "/book" }];
    if (chapter) {
      items.push({
        label: `第 ${chapter.number} 章 ${chapter.title}`,
        to: video ? `/book/${chapter.id}` : undefined
      });
    }
    if (video) {
      items.push({ label: video.title });
    }
    return items;
  }
  if (path === "/lab") {
    return [{ label: "图表" }];
  }
  if (path.startsWith("/lab/")) {
    const slug = path.replace(/^\/lab\//, "").split("/")[0];
    const scene = scenes.find((item) => item.id === slug);
    return [
      { label: "图表", to: "/lab" },
      ...(scene ? [{ label: `${scene.chapter} ${scene.shortTitle}` }] : [{ label: "图表" }])
    ];
  }
  if (path === "/practice") {
    return [{ label: "练习" }];
  }
  if (path === "/practice/mistakes") {
    return [{ label: "练习", to: "/practice" }, { label: "错题重练" }];
  }
  if (path === "/practice/starred") {
    return [{ label: "练习", to: "/practice" }, { label: "收藏练习" }];
  }
  if (path === "/practice/custom") {
    return [{ label: "练习", to: "/practice" }, { label: "自选组卷" }];
  }
  if (path.startsWith("/bank/")) {
    const chapter = findBankChapter(String(route.params.chapter ?? ""));
    const mode = path.endsWith("/exam")
      ? "章节测试"
      : path.endsWith("/questions")
        ? "章节题目"
        : "章节练习";
    return [
      { label: "练习", to: "/practice" },
      ...(chapter ? [{ label: `${chapter.shortTitle} ${mode}` }] : [{ label: mode }])
    ];
  }
  if (path === "/glossary") {
    return [{ label: "术语库" }];
  }
  if (path.startsWith("/glossary/")) {
    const term = glossaryTermById.get(String(route.params.termId ?? ""));
    return [
      { label: "术语库", to: "/glossary" },
      ...(term ? [{ label: term.title }] : [{ label: "术语详情" }])
    ];
  }
  if (path.startsWith("/admin")) {
    const title = typeof route.meta.title === "string" ? route.meta.title : "后台";
    return [
      { label: "教师工作台", to: "/admin/dashboard" },
      ...(path === "/admin/dashboard" ? [] : [{ label: title }])
    ];
  }
  return [
    {
      label: typeof route.meta.title === "string" ? route.meta.title : "工作台"
    }
  ];
});

const visible = computed(() => breadcrumbs.value.length > 1);
</script>

<template>
  <header v-if="visible" class="desktop-topbar" aria-label="顶部栏">
    <nav class="topbar-breadcrumb" aria-label="当前位置">
      <RouterLink class="crumb-root" to="/">总览</RouterLink>
      <template v-for="(item, index) in breadcrumbs" :key="`${item.label}-${index}`">
        <AppIcon class="crumb-sep" name="chevron-right" :size="13" />
        <RouterLink v-if="item.to" class="crumb-link" :to="item.to">
          {{ item.label }}
        </RouterLink>
        <span v-else class="crumb-current">{{ item.label }}</span>
      </template>
    </nav>
  </header>
</template>

<style scoped>
.desktop-topbar {
  position: sticky;
  z-index: 30;
  top: 0;
  display: flex;
  height: 44px;
  align-items: center;
  padding: 0 24px;
  background: rgba(246, 244, 238, 0.92);
  border-bottom: 1px solid var(--line);
  backdrop-filter: blur(8px);
}

.topbar-breadcrumb {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.crumb-root,
.crumb-link {
  color: var(--muted);
  white-space: nowrap;
  transition: color 120ms ease;
}

.crumb-root:hover,
.crumb-link:hover {
  color: var(--ink);
}

.crumb-sep {
  flex: none;
  color: var(--muted-light);
}

.crumb-current {
  overflow: hidden;
  color: var(--ink);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1060px) {
  .desktop-topbar {
    display: none;
  }
}
</style>
