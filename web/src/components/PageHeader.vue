<script setup lang="ts">
import RichMathText from "./RichMathText.vue";

withDefaults(
  defineProps<{
    label?: string;
    title: string;
    lead?: string;
  }>(),
  {
    label: "",
    lead: ""
  }
);
</script>

<template>
  <header class="page-header">
    <div class="page-copy">
      <p v-if="label" class="page-label">{{ label }}</p>
      <h1>{{ title }}</h1>
      <p v-if="lead" class="page-lead"><RichMathText :text="lead" /></p>
      <slot name="meta" />
    </div>
    <div v-if="$slots.actions" class="page-actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px 24px;
  align-items: end;
  padding-bottom: 18px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--line);
}

.page-copy {
  min-width: 0;
  grid-column: 1;
}

.page-label {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0;
}

h1 {
  max-width: 760px;
  margin: 0;
  font-family: var(--font-sans);
  font-size: clamp(24px, 2.2vw, 30px);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.22;
}

.page-lead {
  max-width: 680px;
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
}

.page-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  justify-self: end;
  gap: 10px;
  padding-bottom: 2px;
}

@media (max-width: 760px) {
  .page-header {
    grid-template-columns: 1fr;
    gap: 15px;
    padding-bottom: 20px;
  }

  .page-label {
    font-size: 12px;
  }

  .page-lead {
    font-size: 15px;
  }

  .page-actions {
    justify-content: flex-start;
    justify-self: stretch;
    padding-bottom: 0;
  }
}
</style>
