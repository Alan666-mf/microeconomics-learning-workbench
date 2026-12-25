<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";

const props = defineProps<{
  page: number;
  pageSize: number;
  total: number;
  busy?: boolean;
}>();

const emit = defineEmits<{
  change: [page: number];
}>();

const totalPages = computed(() =>
  Math.max(1, Math.ceil(props.total / Math.max(1, props.pageSize)))
);
const start = computed(() =>
  props.total ? (props.page - 1) * props.pageSize + 1 : 0
);
const end = computed(() =>
  Math.min(props.total, props.page * props.pageSize)
);

function go(page: number) {
  const next = Math.max(1, Math.min(totalPages.value, page));
  if (next !== props.page && !props.busy) {
    emit("change", next);
  }
}
</script>

<template>
  <nav class="admin-pagination" aria-label="分页">
    <span>显示 {{ start }} 至 {{ end }} 条，共 {{ total }} 条</span>
    <div>
      <button
        type="button"
        aria-label="上一页"
        :disabled="busy || page <= 1"
        @click="go(page - 1)"
      >
        <AppIcon name="chevron-left" :size="15" />
      </button>
      <strong>{{ page }} / {{ totalPages }}</strong>
      <button
        type="button"
        aria-label="下一页"
        :disabled="busy || page >= totalPages"
        @click="go(page + 1)"
      >
        <AppIcon name="chevron-right" :size="15" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.admin-pagination {
  display: flex;
  min-height: 56px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 16px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.admin-pagination > div {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.admin-pagination button {
  display: grid;
  width: 34px;
  height: 34px;
  min-height: 34px;
  place-items: center;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.admin-pagination button:hover:not(:disabled) {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--line-strong);
}

.admin-pagination button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.admin-pagination strong {
  min-width: 54px;
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 12px;
  text-align: center;
}
</style>
