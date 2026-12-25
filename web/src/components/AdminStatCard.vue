<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    note?: string;
    tone?: "green" | "blue" | "amber" | "neutral";
  }>(),
  {
    note: "",
    tone: "neutral"
  }
);
</script>

<template>
  <article class="admin-stat-card" :class="`tone-${tone}`">
    <span>{{ label }}</span>
    <strong>{{ value }}</strong>
    <small v-if="note">{{ note }}</small>
  </article>
</template>

<style scoped>
.admin-stat-card {
  position: relative;
  display: grid;
  min-height: 118px;
  align-content: space-between;
  gap: 8px;
  padding: 16px;
  overflow: hidden;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.admin-stat-card::after {
  position: absolute;
  top: 15px;
  right: 15px;
  width: 9px;
  height: 9px;
  content: "";
  background: var(--stat-color, var(--muted));
  border-radius: 50%;
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--stat-color, var(--muted)) 10%, transparent);
}

.admin-stat-card > span {
  color: var(--muted);
  font-size: 12px;
}

.admin-stat-card > strong {
  font-family: "IBM Plex Mono", "Cascadia Code", monospace;
  font-size: 30px;
  line-height: 1;
}

.admin-stat-card > small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.tone-green {
  --stat-color: var(--forest);
}

.tone-blue {
  --stat-color: var(--demand);
}

.tone-amber {
  --stat-color: var(--ochre);
}

.tone-neutral {
  --stat-color: #7d8781;
}
</style>
