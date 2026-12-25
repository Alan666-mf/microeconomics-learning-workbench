<script setup lang="ts">
import { computed } from "vue";
import {
  getFormula,
  type FormulaId
} from "@/content/formulas";
import { safeFormulaHtml } from "@/utils/formulaRender";

const props = withDefaults(
  defineProps<{
    formulaId?: FormulaId;
    tex?: string;
    display?: boolean;
    label?: string;
  }>(),
  {
    display: false,
    label: ""
  }
);

const resolvedTex = computed(() => {
  if (props.formulaId) {
    return getFormula(props.formulaId).tex;
  }

  return props.tex ?? "";
});

const accessibleLabel = computed(() => {
  if (props.label) {
    return props.label;
  }

  return props.formulaId ? getFormula(props.formulaId).label : "数学公式";
});

const html = computed(() => safeFormulaHtml(resolvedTex.value, props.display));
</script>

<template>
  <span
    class="formula-text"
    :class="{ 'is-display': display }"
    :data-formula-id="formulaId"
    :aria-label="accessibleLabel"
    v-html="html"
  />
</template>

<style scoped>
.formula-text {
  display: inline-block;
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  vertical-align: middle;
  scrollbar-width: thin;
}

.formula-text.is-display {
  display: block;
  padding: 5px 0;
}

.formula-text :deep(.katex) {
  max-width: 100%;
}

.formula-text :deep(.formula-render-error) {
  display: inline-block;
  padding: 3px 7px;
  color: var(--loss);
  background: rgba(184, 76, 67, 0.08);
  border: 1px solid rgba(184, 76, 67, 0.28);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 650;
}
</style>
