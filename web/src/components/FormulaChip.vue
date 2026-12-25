<script setup lang="ts">
import type { ChartObjectTone } from "@/content/chartObjects";
import type { FormulaId } from "@/content/formulas";
import AppIcon from "@/components/AppIcon.vue";
import FormulaText from "./FormulaText.vue";

type FormulaTone = ChartObjectTone | "mr";

withDefaults(
  defineProps<{
    formulaId: FormulaId;
    label: string;
    tone?: FormulaTone;
    active?: boolean;
    expanded?: boolean;
    controls?: string;
  }>(),
  {
    tone: "neutral",
    active: false,
    expanded: false,
    controls: undefined
  }
);

const emit = defineEmits<{
  activate: [];
}>();
</script>

<template>
  <button
    type="button"
    class="formula-chip"
    :class="{ active }"
    :data-tone="tone"
    :data-formula-chip="formulaId"
    :aria-label="`打开${label}详情`"
    :aria-controls="controls"
    :aria-expanded="expanded"
    @click="emit('activate')"
  >
    <span class="formula-label">
      <AppIcon name="formula" :size="13" :stroke-width="1.7" />
      <span>{{ label }}</span>
    </span>
    <FormulaText
      class="formula-mark"
      :formula-id="formulaId"
      :label="label"
    />
  </button>
</template>

<style scoped>
.formula-chip {
  --chip-tone: var(--forest);
  --chip-fill: var(--mint-pale);
  display: grid;
  width: 100%;
  max-width: 100%;
  min-height: 62px;
  align-content: center;
  justify-items: start;
  gap: 3px;
  padding: 8px 11px;
  color: var(--ink-soft);
  background: color-mix(in srgb, var(--chip-fill) 36%, var(--paper-strong));
  border: 1px solid color-mix(in srgb, var(--chip-tone) 22%, var(--line));
  border-left: 3px solid var(--chip-tone);
  border-radius: var(--radius-md);
  cursor: pointer;
  font-size: 12px;
  text-align: left;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    border-color 150ms ease,
    box-shadow 150ms ease,
    transform 150ms ease;
}

.formula-chip:hover,
.formula-chip.active {
  color: var(--ink);
  background: var(--chip-fill);
  border-color: var(--chip-tone);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--chip-tone) 12%, transparent);
  transform: translateY(-1px);
}

.formula-chip:active {
  box-shadow: none;
  transform: translateY(0) scale(0.985);
}

.formula-chip.active {
  box-shadow:
    0 0 0 2px color-mix(in srgb, var(--chip-tone) 16%, transparent),
    0 7px 18px color-mix(in srgb, var(--chip-tone) 12%, transparent);
  transform: translateY(-1px);
}

.formula-chip[data-tone="cs"],
.formula-chip[data-tone="demand"] {
  --chip-tone: var(--demand);
  --chip-fill: var(--demand-soft);
}

.formula-chip[data-tone="ps"],
.formula-chip[data-tone="supply"] {
  --chip-tone: var(--supply);
  --chip-fill: var(--supply-soft);
}

.formula-chip[data-tone="profit"],
.formula-chip[data-tone="neutral"] {
  --chip-tone: var(--profit);
  --chip-fill: var(--profit-soft);
}

.formula-chip[data-tone="budget"] {
  --chip-tone: var(--forest);
  --chip-fill: var(--mint-pale);
}

.formula-chip[data-tone="tax"] {
  --chip-tone: var(--tax);
  --chip-fill: var(--tax-soft);
}

.formula-chip[data-tone="dwl"] {
  --chip-tone: var(--dwl);
  --chip-fill: var(--dwl-soft);
}

.formula-chip[data-tone="mr"] {
  --chip-tone: var(--coral);
  --chip-fill: rgba(216, 111, 81, 0.12);
}

.formula-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.25;
}

.formula-label :deep(.app-icon) {
  color: var(--chip-tone);
  opacity: 0.78;
}

.formula-mark {
  display: inline-flex;
  overflow-x: auto;
  overflow-y: hidden;
  width: 100%;
  min-width: 0;
  align-items: center;
  padding-bottom: 1px;
  flex: 0 1 auto;
  scrollbar-width: none;
}

.formula-mark :deep(.katex) {
  font-size: 1.3em;
}
</style>
