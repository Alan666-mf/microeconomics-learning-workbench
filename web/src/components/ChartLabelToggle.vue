<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";

defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();
</script>

<template>
  <button
    type="button"
    class="chart-label-toggle"
    :data-visible="modelValue"
    :aria-pressed="modelValue"
    aria-label="图内文字"
    :title="modelValue ? '图内文字：已显示，点击隐藏' : '图内文字：已隐藏，点击显示'"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="toggle-icon" aria-hidden="true">
      <AppIcon
        :name="modelValue ? 'eye' : 'eye-off'"
        :size="15"
        :stroke-width="1.9"
      />
    </span>
    <span class="toggle-copy">图内文字</span>
    <span class="toggle-track" aria-hidden="true">
      <span />
    </span>
  </button>
</template>

<style scoped>
.chart-label-toggle {
  --toggle-accent: var(--forest);
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 8px;
  padding: 4px 9px 4px 10px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    color 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;
}

.chart-label-toggle[data-visible="true"] {
  color: var(--ink);
}

.chart-label-toggle:hover {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--line-strong);
}

.toggle-icon {
  display: grid;
  place-items: center;
  color: var(--muted);
}

.chart-label-toggle[data-visible="true"] .toggle-icon {
  color: var(--toggle-accent);
}

.toggle-copy {
  line-height: 1;
}

.toggle-track {
  position: relative;
  width: 30px;
  height: 17px;
  flex: none;
  background: #dfe5e0;
  border: 1px solid rgba(28, 35, 31, 0.08);
  border-radius: 999px;
  transition: background-color 180ms ease;
}

.toggle-track > span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 11px;
  height: 11px;
  background: #ffffff;
  border-radius: 50%;
  box-shadow: 0 1px 4px rgba(22, 30, 26, 0.2);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.chart-label-toggle[data-visible="true"] .toggle-track {
  background: var(--forest);
}

.chart-label-toggle[data-visible="true"] .toggle-track > span {
  transform: translateX(13px);
}

@media (pointer: coarse) {
  .chart-label-toggle {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .toggle-track > span {
    transition: none;
  }
}
</style>
