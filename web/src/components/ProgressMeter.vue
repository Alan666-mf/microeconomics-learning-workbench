<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    value: number;
    color?: string;
    size?: "sm" | "md";
    ariaLabel?: string;
  }>(),
  {
    color: "",
    size: "md",
    ariaLabel: ""
  }
);

const clamped = computed(() =>
  Math.max(0, Math.min(100, Number.isFinite(props.value) ? props.value : 0))
);
</script>

<template>
  <div
    class="progress-meter"
    :class="`size-${size}`"
    :role="ariaLabel ? 'progressbar' : undefined"
    :aria-label="ariaLabel || undefined"
    :aria-valuenow="ariaLabel ? clamped : undefined"
    :aria-valuemin="ariaLabel ? 0 : undefined"
    :aria-valuemax="ariaLabel ? 100 : undefined"
    :aria-hidden="ariaLabel ? undefined : 'true'"
  >
    <span
      class="progress-meter-fill"
      :style="{
        width: `${clamped}%`,
        background: color || undefined
      }"
    />
  </div>
</template>

<style scoped>
.progress-meter {
  overflow: hidden;
  width: 100%;
  height: 5px;
  background: var(--line);
  border-radius: 999px;
}

.progress-meter.size-sm {
  height: 4px;
}

.progress-meter-fill {
  display: block;
  height: 100%;
  background: var(--forest);
  border-radius: inherit;
  transition: width 420ms var(--ease-out);
}

@media (prefers-reduced-motion: reduce) {
  .progress-meter-fill {
    transition: none;
  }
}
</style>
