<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { getPublishedAnnouncements } from "@/api/teacher";
import type { TeacherAnnouncement } from "@/types/teacher";

const announcements = ref<TeacherAnnouncement[]>([]);
const expanded = ref(false);

const pinnedAnnouncement = computed(
  () => announcements.value.find((item) => item.pinned) ?? null
);

onMounted(async () => {
  try {
    announcements.value = await getPublishedAnnouncements();
  } catch {
    announcements.value = [];
  }
});
</script>

<template>
  <section
    v-if="pinnedAnnouncement"
    class="announcement-strip"
    aria-label="置顶公告"
  >
    <button
      type="button"
      class="announcement-row"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <span class="announcement-badge">
        <AppIcon name="info" :size="13" />
        置顶公告
      </span>
      <strong class="announcement-title">{{ pinnedAnnouncement.title }}</strong>
      <AppIcon
        v-if="pinnedAnnouncement.body"
        class="announcement-chevron"
        :name="expanded ? 'chevron-up' : 'chevron-down'"
        :size="14"
      />
    </button>
    <p v-if="expanded && pinnedAnnouncement.body" class="announcement-body">
      {{ pinnedAnnouncement.body }}
    </p>
  </section>
</template>

<style scoped>
.announcement-strip {
  margin-bottom: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-left: 3px solid var(--forest);
  border-radius: var(--radius-sm);
}

.announcement-row {
  display: flex;
  width: 100%;
  min-height: 40px;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  color: var(--ink);
  background: transparent;
  border: 0;
  cursor: pointer;
  text-align: left;
}

.announcement-badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--forest);
  font-size: 12px;
  font-weight: 650;
}

.announcement-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.announcement-chevron {
  flex: none;
  color: var(--muted);
}

.announcement-body {
  padding: 0 12px 10px;
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}
</style>
