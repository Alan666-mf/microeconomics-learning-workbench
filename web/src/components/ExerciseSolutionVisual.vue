<script setup lang="ts">
import { computed, ref, watch } from "vue";
import EconomicChart from "@/components/EconomicChart.vue";
import FormulaText from "@/components/FormulaText.vue";
import PayoffMatrix from "@/components/PayoffMatrix.vue";
import RichMathText from "@/components/RichMathText.vue";
import {
  buildExerciseFigure,
  type ExerciseBarDatum
} from "@/content/exerciseVisuals";
import type { ExerciseSolutionStep } from "@/data/questions";
import type { ChartArea } from "@/types/scene";

const props = withDefaults(
  defineProps<{
    questionId: string;
    modelValue: number;
    steps?: ExerciseSolutionStep[];
  }>(),
  {
    steps: () => []
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: number];
}>();

const figure = computed(() => buildExerciseFigure(props.questionId));
const selectedKey = ref("");
const selectedBar = ref<ExerciseBarDatum | null>(null);

const activeChartPart = computed(() => {
  const parts = selectedKey.value.split("::");
  return {
    panelId: parts[0] ?? "",
    type: parts[1] ?? "",
    id: parts[2] ?? ""
  };
});

const activeObjectId = computed(() =>
  figure.value.panels ? selectedKey.value : ""
);
const activeAreaId = computed(() =>
  activeChartPart.value.type === "area" ? activeChartPart.value.id : ""
);

const selectedChartDetail = computed(() => {
  if (!figure.value.panels || !selectedKey.value) {
    return null;
  }
  const target = activeChartPart.value;
  const chartPanel = figure.value.panels.find(
    (candidate) => candidate.id === target.panelId
  );
  if (!chartPanel) {
    return null;
  }
  if (target.type === "line") {
    const series = chartPanel.series.find((candidate) => candidate.id === target.id);
    return series
      ? {
          label: series.label,
          detail: series.detail,
          valueText: series.detail?.valueText ?? "",
          summary: series.detail?.summary ?? "曲线说明",
          formulaTex: series.detail?.formulaTex ?? ""
        }
      : null;
  }
  if (target.type === "point") {
    const chartPoint = chartPanel.points?.find(
      (candidate) => candidate.id === target.id
    );
    return chartPoint
      ? {
          label: chartPoint.label ?? "关键点",
          detail: chartPoint.detail,
          valueText:
            chartPoint.detail?.valueText ??
            `(${chartPoint.x}, ${chartPoint.y})`,
          summary: chartPoint.detail?.summary ?? "关键点说明",
          formulaTex: chartPoint.detail?.formulaTex ?? ""
        }
      : null;
  }
  if (target.type === "area") {
    const chartArea = chartPanel.areas?.find(
      (candidate) => candidate.id === target.id
    );
    return chartArea
      ? {
          label: chartArea.label,
          detail: chartArea.detail,
          valueText: chartArea.detail?.valueText ?? chartArea.valueText,
          summary: chartArea.detail?.summary ?? chartArea.description,
          formulaTex: chartArea.detail?.formulaTex ?? chartArea.formulaTex ?? ""
        }
      : null;
  }
  return null;
});

const selectedMatrixDetail = computed(() => {
  if (!figure.value.matrix || !selectedKey.value.startsWith("matrix::")) {
    return null;
  }
  const [row, column] = selectedKey.value
    .replace("matrix::", "")
    .split("-")
    .map(Number);
  const cell = figure.value.matrix.cells.find(
    (candidate) => candidate.row === row && candidate.column === column
  );
  if (!cell) {
    return null;
  }
  const rowLabel = figure.value.matrix.rowStrategies[row] ?? "";
  const columnLabel = figure.value.matrix.columnStrategies[column] ?? "";
  return {
    label: `${rowLabel}，${columnLabel}`,
    valueText: `甲 ${cell.rowPayoff}，乙 ${cell.columnPayoff}`,
    summary: cell.nash
      ? "该组合是纳什均衡，任何一方单独偏离都不会得到更高支付。"
      : "该组合不满足双方同时无偏离的条件。",
    formulaTex: cell.nash
      ? "u_i(s_i^*,s_{-i}^*)\\ge u_i(s_i,s_{-i}^*)"
      : ""
  };
});

const selectedReadout = computed(
  () =>
    selectedChartDetail.value ??
    selectedMatrixDetail.value ??
    (selectedBar.value
      ? {
          label: selectedBar.value.label,
          valueText: selectedBar.value.display,
          summary: selectedBar.value.description,
          formulaTex: selectedBar.value.formulaTex ?? ""
        }
      : null)
);

const barMaximum = computed(() =>
  Math.max(1, ...(figure.value.bars ?? []).map((item) => item.value))
);

const focusHint = computed(() => {
  const count = figure.value.focus.length;
  if (!count) {
    return selectedReadout.value?.summary ?? "选择步骤查看图形变化。";
  }
  return "点击图中的曲线、关键点、面积或数据条查看对应公式。";
});

watch(
  () => [props.questionId, props.modelValue] as const,
  ([, stepIndex]) => {
    const focus =
      figure.value.focus[stepIndex] ?? figure.value.focus[0] ?? "";
    const barFocus = focus.includes("::bar::")
      ? focus.split("::bar::").at(-1)
      : "";
    selectedBar.value = barFocus
      ? figure.value.bars?.find((item) => item.id === barFocus) ?? null
      : null;
    selectedKey.value = focus;
  },
  { immediate: true }
);

watch(
  () => figure.value.focus,
  (focus) => {
    if (!selectedKey.value && focus.length) {
      selectedKey.value = focus[0];
    }
  }
);

function selectArea(area: ChartArea, panelId: string) {
  selectedKey.value = `${panelId}::area::${area.id}`;
}

function selectObject(
  objectId: string,
  _type: "line" | "point",
  _panelId: string
) {
  selectedKey.value = objectId;
}

function selectMatrixCell(key: string) {
  selectedKey.value = key;
}

function selectBar(item: ExerciseBarDatum) {
  selectedBar.value = item;
}

function setStep(index: number) {
  emit("update:modelValue", index);
}
</script>

<template>
  <figure class="exercise-figure">
    <header class="figure-head">
      <div>
        <p>图形解析</p>
        <h3>{{ figure.title }}</h3>
      </div>
      <span class="figure-step-count">
        步骤 {{ Math.min(modelValue + 1, Math.max(1, steps.length)) }}
        <template v-if="steps.length"> / {{ steps.length }}</template>
      </span>
    </header>
    <p class="figure-caption">
      <RichMathText :text="figure.caption" />
    </p>

    <div v-if="figure.panels" class="figure-chart-frame">
      <EconomicChart
        :chart-id="`exercise-${questionId}`"
        :panels="figure.panels"
        :active-area-id="activeAreaId"
        :active-object-id="activeObjectId"
        @select-area="selectArea"
        @select-object="selectObject"
      />
    </div>

    <PayoffMatrix
      v-else-if="figure.matrix"
      :matrix="figure.matrix"
      :selected-key="selectedKey"
      @select-cell="selectMatrixCell"
    />

    <div v-else-if="figure.bars" class="figure-bars" role="list">
      <button
        v-for="item in figure.bars"
        :key="item.id"
        type="button"
        class="figure-bar"
        :class="{ active: selectedBar?.id === item.id }"
        :data-tone="item.tone ?? 'neutral'"
        :aria-pressed="selectedBar?.id === item.id"
        @click="selectBar(item)"
      >
        <span class="bar-copy">
          <strong>{{ item.label }}</strong>
          <small>{{ item.description }}</small>
        </span>
        <span class="bar-visual" aria-hidden="true">
          <i :style="{ width: `${Math.max(4, (item.value / barMaximum) * 100)}%` }" />
        </span>
        <span class="bar-value">{{ item.display }}</span>
      </button>
    </div>

    <div class="figure-readout" aria-live="polite">
      <div v-if="selectedReadout" class="readout-main">
        <span>
          <small>{{ selectedReadout.label }}</small>
          <strong>{{ selectedReadout.valueText }}</strong>
        </span>
        <p><RichMathText :text="selectedReadout.summary" /></p>
        <FormulaText
          v-if="selectedReadout.formulaTex"
          :tex="selectedReadout.formulaTex"
          :label="selectedReadout.label"
          display
        />
      </div>
      <p v-else class="readout-hint">{{ focusHint }}</p>
    </div>

    <nav
      v-if="steps.length > 1"
      class="figure-step-nav"
      aria-label="解析步骤"
    >
      <button
        v-for="(step, index) in steps"
        :key="`${step.label}-${index}`"
        type="button"
        :class="{ active: index === modelValue }"
        :aria-current="index === modelValue ? 'step' : undefined"
        @click="setStep(index)"
      >
        <span>{{ index + 1 }}</span>
        {{ step.label }}
      </button>
    </nav>
  </figure>
</template>

<style scoped>
.exercise-figure {
  display: grid;
  min-width: 0;
  gap: 14px;
  padding: 18px;
  margin: 0;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.figure-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.figure-head p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.figure-head h3 {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 19px;
  line-height: 1.3;
}

.figure-step-count {
  flex: none;
  padding: 4px 10px;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.figure-caption {
  max-width: 740px;
  margin: -6px 0 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.65;
}

.figure-chart-frame {
  overflow: hidden;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.figure-chart-frame :deep(.economic-chart) {
  padding: 0 8px;
}

.figure-chart-frame :deep(.chart-panel) {
  margin: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
}

.figure-chart-frame :deep(.chart-panel > svg) {
  width: 100%;
  height: auto;
}

.figure-bars {
  display: grid;
  gap: 8px;
}

.figure-bar {
  --bar-color: var(--forest);
  display: grid;
  min-height: 62px;
  grid-template-columns: minmax(140px, 1fr) minmax(160px, 1.5fr) auto;
  gap: 14px;
  align-items: center;
  padding: 10px 12px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease,
    transform 150ms var(--ease-out);
}

.figure-bar[data-tone="demand"] {
  --bar-color: var(--demand);
}

.figure-bar[data-tone="supply"] {
  --bar-color: var(--supply);
}

.figure-bar[data-tone="profit"] {
  --bar-color: var(--profit);
}

.figure-bar[data-tone="loss"] {
  --bar-color: var(--loss);
}

.figure-bar[data-tone="tax"] {
  --bar-color: var(--tax);
}

.figure-bar[data-tone="dwl"] {
  --bar-color: var(--dwl);
}

.figure-bar:hover,
.figure-bar.active {
  border-color: var(--bar-color);
  box-shadow: 0 6px 16px rgba(22, 30, 26, 0.055);
  transform: translateY(-1px);
}

.bar-copy {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.bar-copy strong {
  font-size: 13px;
}

.bar-copy small {
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-visual {
  position: relative;
  overflow: hidden;
  height: 10px;
  background: var(--surface-muted);
  border-radius: 999px;
}

.bar-visual i {
  display: block;
  height: 100%;
  background: var(--bar-color);
  border-radius: inherit;
  transition: width 280ms var(--ease-out);
}

.bar-value {
  color: var(--bar-color);
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.figure-readout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.readout-main {
  min-width: 0;
  padding: 11px 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.readout-main > span {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.readout-main small {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.readout-main strong {
  color: var(--ink);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.readout-main p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.readout-main :deep(.formula-text) {
  margin-top: 6px;
}

.readout-hint {
  align-self: center;
  margin: 0;
  padding: 12px;
  color: var(--muted);
  font-size: 12px;
}

.figure-step-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 2px;
}

.figure-step-nav button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  color: var(--muted);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease;
}

.figure-step-nav button span {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border-radius: 50%;
  font-size: 12px;
}

.figure-step-nav button:hover,
.figure-step-nav button.active {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--forest);
}

@media (max-width: 760px) {
  .figure-readout {
    grid-template-columns: 1fr;
  }

  .figure-bar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .bar-visual {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .figure-bar,
  .bar-visual i {
    transition: none;
  }
}
</style>
