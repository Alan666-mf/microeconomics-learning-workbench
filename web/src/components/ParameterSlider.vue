<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import FormulaText from "./FormulaText.vue";

const props = withDefaults(
  defineProps<{
    modelValue: number;
    label: string;
    min: number;
    max: number;
    step: number;
    hint?: string;
    suffix?: string;
    precision?: number;
    disabled?: boolean;
    variable?: string;
  }>(),
  {
    hint: "",
    suffix: "",
    precision: 0,
    disabled: false,
    variable: ""
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: number];
}>();

const id = useId();
const labelId = `${id}-label`;
const numberId = `${id}-number`;
const hintId = `${id}-hint`;
const hintVisible = ref(false);
const greekByTex: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\lambda": "λ",
  "\\eta": "η",
  "\\tau": "τ"
};

const displaySymbolMap: Record<string, string> = {
  Px: "P_x",
  Py: "P_y",
  α: "\\alpha",
  β: "\\beta",
  γ: "\\gamma",
  λ: "\\lambda"
};

const isActive = ref(false);
const displayVariableTex = computed(() => {
  const trimmed = props.variable.trim();
  return displaySymbolMap[trimmed] ?? trimmed;
});
const displayLabel = computed(() => {
  if (!props.variable) return props.label;
  const trimmedVar = props.variable.trim();
  const greekChar = greekByTex[trimmedVar] ?? (Object.values(greekByTex).includes(trimmedVar) ? trimmedVar : undefined);
  if (greekChar) {
    const strippedGreek = props.label.replace(new RegExp(`\\s+${greekChar}$`), "").trim();
    if (strippedGreek) return strippedGreek;
  }
  const plainVar = trimmedVar.replace(/[\\{}^_]/g, "").trim();
  if (plainVar && /^[A-Za-z0-9]+$/.test(plainVar)) {
    const stripped = props.label.replace(new RegExp(`\\s+${plainVar}$`), "").trim();
    if (stripped) return stripped;
  }
  return props.label;
});
const displayValue = computed(() => props.modelValue.toFixed(props.precision));
const valueText = computed(() => `${displayValue.value}${props.suffix}`);
const draftValue = ref(displayValue.value);
const progress = computed(() => {
  const range = props.max - props.min;
  return range > 0 ? ((props.modelValue - props.min) / range) * 100 : 0;
});

watch(displayValue, (value) => {
  draftValue.value = value;
});

function normalized(value: number): number {
  const clamped = Math.min(props.max, Math.max(props.min, value));
  return Number(clamped.toFixed(props.precision));
}

function updateRange(event: Event) {
  const next = Number((event.target as HTMLInputElement).value);
  draftValue.value = next.toFixed(props.precision);
  emit("update:modelValue", next);
}

function updateDraft(event: Event) {
  draftValue.value = (event.target as HTMLInputElement).value;
}

function commitDraft() {
  const trimmed = draftValue.value.trim();
  if (!trimmed) {
    draftValue.value = displayValue.value;
    return;
  }
  const parsed = Number(trimmed.replace(",", "."));

  if (!Number.isFinite(parsed)) {
    draftValue.value = displayValue.value;
    return;
  }

  const next = normalized(parsed);
  draftValue.value = next.toFixed(props.precision);
  emit("update:modelValue", next);
}

function handleNumberFocus(event: FocusEvent) {
  isActive.value = true;
  selectDraft(event);
}

function handleNumberBlur() {
  isActive.value = false;
  commitDraft();
}

function selectDraft(event: FocusEvent) {
  (event.target as HTMLInputElement).select();
}
</script>

<template>
  <div class="parameter" :class="{ disabled }">
    <div class="parameter-heading">
      <label :id="labelId" :for="numberId" class="parameter-label" :title="label">
        <FormulaText
          v-if="variable"
          class="param-symbol"
          :class="{ active: isActive }"
          :tex="displayVariableTex"
          :label="variable"
        />
        <span class="label-text">{{ displayLabel }}</span>
      </label>
      <div class="parameter-right">
        <span class="parameter-value">
          <input
            :id="numberId"
            type="number"
            class="parameter-number mono-number"
            :value="draftValue"
            :min="min"
            :max="max"
            :step="step"
            :disabled="disabled"
            :aria-labelledby="labelId"
            :aria-describedby="hint ? hintId : undefined"
            :data-variable="variable || undefined"
            inputmode="decimal"
            @input="updateDraft"
            @change="commitDraft"
            @blur="handleNumberBlur"
            @focus="handleNumberFocus"
            @keydown.enter.prevent="commitDraft"
          >
          <span v-if="suffix">{{ suffix }}</span>
        </span>
        <span v-if="hint" class="hint-anchor">
          <button
            type="button"
            class="hint-button"
            :aria-label="`${label}说明`"
            :aria-describedby="hintId"
            @mouseenter="hintVisible = true"
            @mouseleave="hintVisible = false"
            @focus="hintVisible = true"
            @blur="hintVisible = false"
            @click="hintVisible = !hintVisible"
          >
            ?
          </button>
          <span
            :id="hintId"
            role="tooltip"
            class="hint-popover"
            :class="{ visible: hintVisible }"
          >
            {{ hint }}
          </span>
        </span>
      </div>
    </div>
    <input
      :id="id"
      type="range"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :aria-labelledby="labelId"
      :aria-valuetext="valueText"
      :aria-describedby="hint ? hintId : undefined"
      :style="{ '--range-progress': `${progress}%` }"
      @input="updateRange"
      @pointerdown="isActive = true"
      @pointerup="isActive = false"
      @pointercancel="isActive = false"
      @focus="isActive = true"
      @blur="isActive = false"
    >
  </div>
</template>

<style scoped>
.parameter {
  display: grid;
  gap: 2px;
  padding: 2px 0;
}

.parameter.disabled {
  opacity: 0.5;
}

.parameter-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.parameter-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
}

.label-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.param-symbol {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 26px;
  padding: 0 7px;
  color: #0b5d56;
  background: rgba(15, 118, 110, 0.11);
  border: 1px solid rgba(15, 118, 110, 0.30);
  border-radius: 6px;
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    border-color 140ms ease;
}

.param-symbol.active {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.param-symbol :deep(.katex) {
  font-size: 1.02em;
  color: inherit;
}

.parameter-right {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
}

.parameter-value {
  display: inline-flex;
  min-width: 68px;
  height: 28px;
  min-block-size: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  padding: 0 8px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
  cursor: text;
  white-space: nowrap;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.parameter-value:hover {
  background: var(--paper-strong);
  border-color: var(--line-strong);
}

.parameter-value:focus-within {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.16);
}

.parameter-number {
  width: 44px;
  min-width: 0;
  height: 24px;
  min-block-size: 0;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
  outline: 0;
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.parameter-number::-webkit-inner-spin-button,
.parameter-number::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.parameter-number {
  appearance: textfield;
}

.hint-anchor {
  position: relative;
  display: inline-flex;
}

.hint-button {
  display: grid;
  width: 20px;
  height: 20px;
  min-height: 0;
  min-block-size: 0;
  aspect-ratio: 1;
  place-items: center;
  padding: 0;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 50%;
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  transition:
    color 140ms ease,
    border-color 140ms ease,
    background-color 140ms ease;
}

.hint-button:hover,
.hint-button:focus-visible {
  color: var(--forest);
  border-color: var(--forest);
  background: var(--paper-strong);
}

.hint-popover {
  position: absolute;
  z-index: 40;
  right: 0;
  bottom: calc(100% + 6px);
  width: min(240px, 65vw);
  padding: 7px 9px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-md);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.45;
  opacity: 0;
  pointer-events: none;
  visibility: hidden;
  transition: opacity 140ms ease;
}

.hint-popover.visible {
  opacity: 1;
  visibility: visible;
}

input[type="range"] {
  width: 100%;
  height: 24px;
  margin: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
  touch-action: pan-y;
}

input[type="range"]::-webkit-slider-runnable-track {
  height: 5px;
  background: linear-gradient(
    90deg,
    var(--forest) 0,
    var(--forest) var(--range-progress),
    #e4e4e7 var(--range-progress) 100%
  );
  border-radius: 999px;
}

input[type="range"]::-moz-range-track {
  height: 5px;
  background: #e4e4e7;
  border-radius: 999px;
}

input[type="range"]::-moz-range-progress {
  height: 5px;
  background: var(--forest);
  border-radius: 999px;
}

input[type="range"]::-webkit-slider-thumb {
  width: 15px;
  height: 15px;
  margin-top: -5px;
  appearance: none;
  background: var(--paper-strong);
  border: 2px solid var(--forest);
  border-radius: 50%;
  box-shadow: 0 1px 4px rgba(9, 9, 11, 0.22);
  transition: transform 120ms ease;
}

input[type="range"]:hover::-webkit-slider-thumb {
  transform: scale(1.08);
}

input[type="range"]:active::-webkit-slider-thumb {
  transform: scale(1.12);
}

input[type="range"]::-moz-range-thumb {
  width: 15px;
  height: 15px;
  background: var(--paper-strong);
  border: 2px solid var(--forest);
  border-radius: 50%;
  box-shadow: 0 1px 4px rgba(9, 9, 11, 0.22);
}

input[type="range"]:hover::-moz-range-thumb {
  transform: scale(1.08);
}

input[type="range"]:disabled {
  cursor: not-allowed;
}

input[type="range"]:focus-visible {
  outline: 2px solid var(--forest);
  outline-offset: 3px;
  border-radius: 999px;
}

@media (pointer: coarse) {
  input[type="range"] {
    height: 44px;
  }
}
</style>
