<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import AccessibleDataTable from "@/components/AccessibleDataTable.vue";
import AppIcon from "@/components/AppIcon.vue";
import ChartLabelToggle from "@/components/ChartLabelToggle.vue";
import ChartObjectInspector from "@/components/ChartObjectInspector.vue";
import EconomicChart from "@/components/EconomicChart.vue";
import FormulaText from "@/components/FormulaText.vue";
import ParameterSlider from "@/components/ParameterSlider.vue";
import PayoffMatrix from "@/components/PayoffMatrix.vue";
import ProgressMeter from "@/components/ProgressMeter.vue";
import RichMathText from "@/components/RichMathText.vue";
import SceneHeader from "@/components/SceneHeader.vue";
import SceneNextNav from "@/components/SceneNextNav.vue";
import {
  buildFormulaObject,
  buildGenericChartObjects,
  buildMatrixObjects,
  type GenericChartObject
} from "@/content/genericChartObjects";
import {
  catalogChapterById,
  catalogQuestionTypeLabels,
} from "@/data/contentCatalog";
import { exportPngElement, exportSvgElement } from "@/utils/svgExport";
import { libraryFormulaById } from "@/content/libraryFormulas";
import { seriesFormulaFor } from "@/content/seriesFormulas";
import {
  getChapterQuestions,
  getSceneQuestions,
  type BankQuestion
} from "@/data/questions";
import { getScene } from "@/data/scenes";
import { getGenericSceneSpec } from "@/data/sceneSpecs";
import type {
  ChartArea,
  ChartPanel,
  GenericSceneSpec,
  SceneComputation
} from "@/types/scene";
import { queryNumber, useSceneQuery } from "@/utils/sceneUrl";
import { applyStableDomains } from "@/utils/genericSceneDomains";
import { chartAreaIsVisible } from "@/utils/chartGeometry";
import { useProgressStore } from "@/stores/progress";
import { useProfileStore } from "@/stores/profile";

const route = useRoute();
const router = useRouter();
const progress = useProgressStore();
const profile = useProfileStore();

const sceneId = computed(() => String(route.params.sceneId ?? ""));
const scene = computed(() => getScene(sceneId.value));
const spec = computed<GenericSceneSpec>(() =>
  getGenericSceneSpec(sceneId.value)
);
const chapter = computed(() =>
  catalogChapterById.get(scene.value.chapterId)
);

const params = reactive<Record<string, number>>(
  Object.fromEntries(
    spec.value.params.map((param) => [
      param.key,
      queryNumber(
        route.query[param.key],
        param.default,
        param.min,
        param.max
      )
    ])
  )
);

useSceneQuery(scene.value.path, () => ({ ...params }));

const computation = computed(() => spec.value.compute({ ...params }));
const ghostComputation = ref<SceneComputation | null>(null);
const showGhost = ref(true);
const showLabels = ref(profile.preferences.showChartLabels);
const activeTab = ref<
  "explain" | "formulas" | "areas" | "pitfalls" | "questions"
>("explain");
const activeAreaId = ref("");
const predictionChoice = ref<number | null>(null);
const storyOpen = ref(false);
const storyStep = ref(0);
const storyPlaying = ref(false);
let storyTimer: ReturnType<typeof setInterval> | undefined;
const chartCollapsed = ref(false);
const exportMenuOpen = ref(false);
const exportMenuAnchor = ref<HTMLElement>();
const activeObjectKey = ref("");
const inspectorOpen = ref(false);

const chartId = computed(() => `generic-${scene.value.id}`);
const stablePanels = computed(() =>
  applyStableDomains(computation.value.panels, spec.value)
);

const displayPanels = computed<ChartPanel[]>(() => {
  const panels = stablePanels.value;
  if (!showGhost.value || !ghostComputation.value) {
    return panels;
  }

  return panels.map((panel) => {
    const previous = ghostComputation.value?.panels.find(
      (candidate) => candidate.id === panel.id
    );
    if (!previous) {
      return panel;
    }
    const ghostSeries = previous.series.map((seriesItem) => ({
      ...seriesItem,
      id: `${seriesItem.id}-ghost`,
      ghost: true,
      dashed: true,
      width: 1.6
    }));
    return {
      ...panel,
      series: [...ghostSeries, ...panel.series]
    };
  });
});

const areaList = computed(() =>
  computation.value.panels.flatMap((chartPanel) =>
    (chartPanel.areas ?? []).filter(chartAreaIsVisible).map((areaItem) => ({
      ...areaItem,
      panelId: chartPanel.id
    }))
  )
);

const formulaList = computed(() =>
  computation.value.formulaIds
    .map((formulaId) => libraryFormulaById.get(formulaId))
    .filter((formula): formula is NonNullable<typeof formula> => Boolean(formula))
);

const relatedFormulaObjects = computed(() =>
  formulaList.value.map((formula) => ({
    label: formula.title,
    tex: formula.tex,
    note: formula.note
  }))
);

const seriesFormulaList = computed(() => {
  const seen = new Set<string>();
  return stablePanels.value.flatMap((chartPanel) =>
    chartPanel.series
      .filter((seriesItem) => {
        if (seriesItem.ghost || seen.has(seriesItem.id)) {
          return false;
        }
        seen.add(seriesItem.id);
        return true;
      })
      .flatMap((seriesItem) => {
        const formula = seriesFormulaFor(scene.value.id, seriesItem.id);
        return formula
          ? [
              {
                ...formula,
                key: `${chartPanel.id}::line::${seriesItem.id}`,
                seriesLabel: seriesItem.label,
                color: seriesItem.color ?? "var(--forest)"
              }
            ]
          : [];
      })
  );
});

const selectableObjects = computed<GenericChartObject[]>(() =>
  [
    ...buildGenericChartObjects(stablePanels.value, spec.value, { ...params }),
    ...formulaList.value.map((formula) =>
      buildFormulaObject(formula, spec.value, { ...params })
    ),
    ...buildMatrixObjects(computation.value.matrix)
  ].map((object) =>
    object.kind === "formula"
      ? object
      : {
          ...object,
          relatedFormulas: relatedFormulaObjects.value
        }
  )
);

const chartLegend = computed(() => {
  const seen = new Set<string>();
  return stablePanels.value.flatMap((panel) =>
    panel.series
      .filter((seriesItem) => !seriesItem.ghost)
      .filter((seriesItem) => {
        const key = `${seriesItem.label}:${seriesItem.color ?? ""}`;
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      })
      .map((seriesItem) => ({
        id: `${panel.id}-${seriesItem.id}`,
        label: seriesItem.label,
        color: seriesItem.color ?? "var(--forest)"
      }))
  );
});

const relatedQuestions = computed<BankQuestion[]>(() => {
  const direct = getSceneQuestions(scene.value.id);
  return (direct.length ? direct : getChapterQuestions(scene.value.chapterId))
    .slice(0, 5);
});

const presets = computed(() => spec.value.presets);
const storySteps = computed(() => computation.value.story);
const currentStory = computed(
  () => storySteps.value[storyStep.value] ?? null
);

const matrixSelectionKey = computed(() =>
  activeObjectKey.value.startsWith("matrix::")
    ? activeObjectKey.value
    : ""
);

function openObject(key: string) {
  const object = selectableObjects.value.find((item) => item.key === key);
  if (!object) {
    return;
  }
  activeObjectKey.value = key;
  inspectorOpen.value = true;
  activeAreaId.value =
    object.kind === "area" || object.kind === "interval"
      ? object.objectId
      : "";
  if (object.kind === "area" || object.kind === "interval") {
    activeTab.value = "areas";
  } else if (object.kind === "formula") {
    activeTab.value = "formulas";
  }
}

function selectArea(area: ChartArea, panelId: string) {
  openObject(`${panelId}::area::${area.id}`);
}

function selectChartObject(
  objectId: string,
  _type: "line" | "point",
  _panelId: string
) {
  openObject(objectId);
}

function openFormulaObject(formula: { id: string }) {
  openObject(`formula::${formula.id}`);
}

function closeInspector() {
  inspectorOpen.value = false;
  activeAreaId.value = "";
}

function applyPreset(preset: { values: Record<string, number> }) {
  Object.assign(params, preset.values);
}

function resetParams() {
  const defaults = Object.fromEntries(
    spec.value.params.map((param) => [param.key, param.default])
  );
  Object.assign(params, defaults);
  closeInspector();
}

function resetPrediction() {
  predictionChoice.value = null;
}

function useStoryStep(index: number) {
  const step = storySteps.value[index];
  if (!step) {
    return;
  }
  storyStep.value = index;
  Object.assign(params, step.values);
}

function nextStoryStep() {
  if (storyStep.value < storySteps.value.length - 1) {
    useStoryStep(storyStep.value + 1);
  } else {
    stopStoryPlayback();
  }
}

function previousStoryStep() {
  if (storyStep.value > 0) {
    useStoryStep(storyStep.value - 1);
  }
}

function openStory() {
  closeInspector();
  chartCollapsed.value = false;
  storyOpen.value = true;
  storyStep.value = 0;
  useStoryStep(0);
  stopStoryPlayback();
}

function closeStory() {
  stopStoryPlayback();
  storyOpen.value = false;
}

function startStoryPlayback() {
  stopStoryPlayback();
  if (!storySteps.value.length) {
    return;
  }
  if (storyStep.value >= storySteps.value.length - 1) {
    useStoryStep(0);
  }
  storyPlaying.value = true;
  storyTimer = setInterval(() => {
    if (storyStep.value >= storySteps.value.length - 1) {
      stopStoryPlayback();
      return;
    }
    nextStoryStep();
  }, 2800);
}

function stopStoryPlayback() {
  storyPlaying.value = false;
  if (storyTimer) {
    clearInterval(storyTimer);
    storyTimer = undefined;
  }
}

function toggleStoryPlayback() {
  if (storyPlaying.value) {
    stopStoryPlayback();
  } else {
    startStoryPlayback();
  }
}

function chartSvgs(): SVGSVGElement[] {
  return Array.from(
    document.querySelectorAll<SVGSVGElement>(
      `.generic-scene-page [data-chart-id="${chartId.value}"] svg`
    )
  );
}

function exportSvg() {
  const sources = chartSvgs();
  if (!sources.length) {
    return;
  }
  sources.forEach((source, index) => {
    const suffix = sources.length > 1 ? `-${index + 1}` : "";
    exportSvgElement(source, `${scene.value.id}${suffix}.svg`);
  });
}

function exportPng() {
  const sources = chartSvgs();
  if (!sources.length) {
    return;
  }
  sources.forEach((source, index) => {
    const suffix = sources.length > 1 ? `-${index + 1}` : "";
    exportPngElement(source, `${scene.value.id}${suffix}.png`);
  });
}

function askAi() {
  void router.push({
    path: "/ask",
    query: {
      scene: scene.value.id,
      ...Object.fromEntries(
        Object.entries(params).map(([key, value]) => [key, String(value)])
      )
    }
  });
}

function formatQuestion(question: BankQuestion): string {
  return question.stem;
}

function setTab(
  tab: "explain" | "formulas" | "areas" | "pitfalls" | "questions"
) {
  activeTab.value = tab;
}

let ghostLockTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => ({ ...params }),
  (next, previous) => {
    if (!next || !previous) {
      return;
    }
    // Capture baseline at the start of a drag gesture instead of overwriting every tick
    if (!ghostLockTimer) {
      ghostComputation.value = spec.value.compute({ ...previous });
    }
    clearTimeout(ghostLockTimer);
    ghostLockTimer = setTimeout(() => {
      ghostLockTimer = undefined;
    }, 600);
  },
  { deep: false, flush: "post" }
);

watch(
  sceneId,
  () => {
    stopStoryPlayback();
    progress.recordVisit(sceneId.value);
    ghostComputation.value = null;
    inspectorOpen.value = false;
    activeObjectKey.value = "";
    activeAreaId.value = "";
    activeTab.value = "explain";
    predictionChoice.value = null;
    storyOpen.value = false;
  },
  { immediate: true }
);

function handleExportOutside(event: PointerEvent) {
  if (!exportMenuOpen.value) {
    return;
  }
  const target = event.target;
  if (target instanceof Node && !exportMenuAnchor.value?.contains(target)) {
    exportMenuOpen.value = false;
  }
}

function handleExportEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && exportMenuOpen.value) {
    exportMenuOpen.value = false;
  }
}

function runExportSvg() {
  exportMenuOpen.value = false;
  exportSvg();
}

function runExportPng() {
  exportMenuOpen.value = false;
  exportPng();
}

onMounted(() => {
  window.addEventListener("pointerdown", handleExportOutside, true);
  window.addEventListener("keydown", handleExportEscape);
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", handleExportOutside, true);
  window.removeEventListener("keydown", handleExportEscape);
  stopStoryPlayback();
  if (ghostLockTimer) {
    clearTimeout(ghostLockTimer);
  }
});
</script>

<template>
  <main id="main-content" class="generic-scene-page">
    <div class="scene-page generic-scene-shell">
      <SceneHeader :scene="scene" :params="params" />

      <div class="generic-workspace">
        <section class="generic-chart-column" aria-label="图表画布与计算结果">
          <div class="chart-toolbar">
            <div class="chart-toolbar-group">
              <button type="button" class="tool-button" @click="openStory">
                <AppIcon name="play" :size="14" />
                分步演示
              </button>
              <label class="ghost-toggle">
                <input v-model="showGhost" type="checkbox" switch>
                <span>对比曲线</span>
              </label>
            </div>
            <div class="chart-toolbar-group">
              <div ref="exportMenuAnchor" class="export-menu-anchor">
                <button
                  type="button"
                  class="tool-button"
                  :aria-expanded="exportMenuOpen"
                  aria-haspopup="menu"
                  @click="exportMenuOpen = !exportMenuOpen"
                >
                  <AppIcon name="download" :size="14" />
                  导出
                  <AppIcon :name="exportMenuOpen ? 'chevron-up' : 'chevron-down'" :size="12" />
                </button>
                <div v-if="exportMenuOpen" class="export-popover" role="menu">
                  <button type="button" role="menuitem" @click="runExportSvg">
                    <AppIcon name="download" :size="14" />
                    导出 SVG
                  </button>
                  <button type="button" role="menuitem" @click="runExportPng">
                    <AppIcon name="image" :size="14" />
                    导出 PNG
                  </button>
                </div>
              </div>
              <button
                type="button"
                class="tool-button"
                :aria-expanded="!chartCollapsed"
                @click="chartCollapsed = !chartCollapsed"
              >
                <AppIcon
                  :name="chartCollapsed ? 'chevron-down' : 'chevron-up'"
                  :size="14"
                />
                {{ chartCollapsed ? "展开图表" : "收起图表" }}
              </button>
              <button type="button" class="tool-button ask-button" @click="askAi">
                <AppIcon name="spark" :size="14" />
                问 AI
              </button>
            </div>
          </div>

          <div
            class="chart-stage"
            :data-chart-id="chartId"
            :class="{ 'is-collapsed': chartCollapsed }"
          >
            <div v-if="!chartCollapsed" class="chart-stage-inner chart-frame">
              <EconomicChart
                :chart-id="chartId"
                :panels="displayPanels"
                :active-area-id="activeAreaId"
                :active-object-id="activeObjectKey"
                :show-labels="showLabels"
                :show-ghost="showGhost"
                @select-area="selectArea"
                @select-object="selectChartObject"
              />
              <PayoffMatrix
                v-if="computation.matrix"
                :matrix="computation.matrix"
                :selected-key="matrixSelectionKey"
                @select-cell="openObject"
              />
              <div v-if="!displayPanels.length && !computation.matrix" class="empty-chart">
                当前图表没有可绘制的主图。
              </div>
              <ChartObjectInspector
                v-if="inspectorOpen"
                id="generic-object-inspector"
                v-model="activeObjectKey"
                :explanations="selectableObjects"
                @close="closeInspector"
              />
            </div>
            <section
              v-if="storyOpen"
              class="story-drawer"
              role="dialog"
              aria-modal="false"
              aria-labelledby="story-title"
            >
              <header>
                <div>
                  <p>分步演示</p>
                  <h2 id="story-title">{{ currentStory?.title ?? "变化过程" }}</h2>
                </div>
                <div class="story-head-actions">
                  <button type="button" class="text-link" @click="toggleStoryPlayback">
                    {{ storyPlaying ? "暂停" : "自动演示" }}
                  </button>
                  <button type="button" class="text-link" @click="closeStory">关闭</button>
                </div>
              </header>
              <ProgressMeter
                class="story-progress"
                :value="((storyStep + 1) / Math.max(1, storySteps.length)) * 100"
                size="sm"
              />
              <p>{{ currentStory?.narration }}</p>
              <div class="story-step-dots" aria-label="选择演示步骤">
                <button
                  v-for="(step, index) in storySteps"
                  :key="step.id"
                  type="button"
                  :class="{ active: storyStep === index }"
                  :aria-label="`第 ${index + 1} 步：${step.title}`"
                  :aria-current="storyStep === index ? 'step' : undefined"
                  @click="useStoryStep(index)"
                />
              </div>
              <div class="story-actions">
                <button
                  type="button"
                  class="button button-secondary"
                  :disabled="storyStep === 0"
                  @click="previousStoryStep"
                >
                  上一步
                </button>
                <span>{{ storyStep + 1 }} / {{ storySteps.length }}</span>
                <button
                  type="button"
                  class="button"
                  :disabled="storyStep >= storySteps.length - 1"
                  @click="nextStoryStep"
                >
                  下一步
                </button>
              </div>
            </section>
          </div>

          <div class="chart-legend-bar" aria-label="颜色图例与显示设置">
            <div class="legend-items">
              <span
                v-for="item in chartLegend"
                :key="item.id"
                class="legend-item"
              >
                <span
                  class="legend-swatch"
                  :style="{ '--swatch': item.color }"
                />
                {{ item.label }}
              </span>
            </div>
            <ChartLabelToggle v-model="showLabels" />
          </div>

          <dl class="metric-strip">
            <div
              v-for="item in computation.metrics"
              :key="item.label"
              class="metric-item"
              :data-tone="item.tone ?? 'default'"
            >
              <dt>{{ item.label }}</dt>
              <dd>{{ item.value }}<small v-if="item.unit">{{ item.unit }}</small></dd>
            </div>
          </dl>

          <AccessibleDataTable
            caption="图表计算结果"
            :columns="['指标', '数值', '单位']"
            :rows="computation.metrics.map((item) => [
              item.label,
              item.value,
              item.unit ?? ''
            ])"
          />
        </section>

        <aside class="generic-detail-column" aria-label="参数设置">
          <section class="detail-controls">
            <header class="detail-section-head">
              <h2>参数设置</h2>
              <button type="button" class="text-link" @click="resetParams">
                <AppIcon name="reset" :size="14" />
                恢复默认
              </button>
            </header>
            <div v-if="presets.length" class="preset-chips" role="group" aria-label="参数预设">
              <button
                v-for="preset in presets"
                :key="preset.id"
                type="button"
                class="preset-chip"
                :title="preset.description"
                :aria-label="`${preset.label}：${preset.description}`"
                @click="applyPreset(preset)"
              >
                {{ preset.label }}
              </button>
            </div>
            <div class="generic-params">
              <ParameterSlider
                v-for="param in spec.params"
                :key="param.key"
                v-model="params[param.key]"
                :label="param.label"
                :variable="param.symbol ?? ''"
                :min="param.min"
                :max="param.max"
                :step="param.step"
                :precision="param.precision ?? 0"
                :suffix="param.unit ? ` ${param.unit}` : ''"
                :hint="param.hint"
              />
            </div>
          </section>
        </aside>
      </div>

      <section class="generic-tabs-section" aria-label="图表解析与相关内容">
        <div class="generic-tabs-header">
          <nav class="detail-tabs" aria-label="图表说明分类">
            <button
              type="button"
              :class="{ active: activeTab === 'explain' }"
              @click="setTab('explain')"
            >
              <AppIcon name="book" :size="14" />
              讲解
            </button>
            <button
              type="button"
              :class="{ active: activeTab === 'formulas' }"
              @click="setTab('formulas')"
            >
              <AppIcon name="formula" :size="14" />
              公式
            </button>
            <button
              type="button"
              :class="{ active: activeTab === 'areas' }"
              @click="setTab('areas')"
            >
              <AppIcon name="area" :size="14" />
              面积
            </button>
            <button
              type="button"
              :class="{ active: activeTab === 'pitfalls' }"
              @click="setTab('pitfalls')"
            >
              <AppIcon name="warning" :size="14" />
              易错
            </button>
            <button
              type="button"
              :class="{ active: activeTab === 'questions' }"
              @click="setTab('questions')"
            >
              <AppIcon name="question" :size="14" />
              题目
            </button>
          </nav>
          <p v-if="scene.concepts.length" class="concepts-inline" aria-label="本图表知识点">
            {{ scene.concepts.join(" / ") }}
          </p>
        </div>

        <div :key="activeTab" class="detail-body">
          <template v-if="activeTab === 'explain'">
            <div class="explanation-copy">
              <h2>本图解读</h2>
              <p v-for="paragraph in computation.explanation" :key="paragraph">
                {{ paragraph }}
              </p>
            </div>

            <section class="prediction-card" aria-labelledby="prediction-title">
              <div class="prediction-head">
                <div>
                  <p>先判断，再观察</p>
                  <h3 id="prediction-title">{{ computation.prediction.question }}</h3>
                </div>
                <button
                  v-if="predictionChoice !== null"
                  type="button"
                  class="text-link"
                  @click="resetPrediction"
                >
                  重做
                </button>
              </div>
              <div class="prediction-options">
                <button
                  v-for="(option, index) in computation.prediction.options"
                  :key="option"
                  type="button"
                  :class="{
                    selected: predictionChoice === index,
                    correct:
                      predictionChoice !== null &&
                      index === computation.prediction.correctIndex,
                    wrong:
                      predictionChoice === index &&
                      index !== computation.prediction.correctIndex
                  }"
                  @click="predictionChoice = index"
                >
                  <span>{{ String.fromCharCode(65 + index) }}</span>
                  {{ option }}
                </button>
              </div>
              <p
                v-if="predictionChoice !== null"
                class="prediction-explanation"
                role="status"
              >
                <RichMathText :text="computation.prediction.explanation" />
              </p>
            </section>
          </template>

          <template v-else-if="activeTab === 'formulas'">
            <div class="formulas-tab-stack">
              <section
                v-if="seriesFormulaList.length"
                class="formula-group"
                aria-label="图中曲线方程"
              >
                <h3 class="formula-group-title">曲线方程</h3>
                <div class="curve-relation-grid">
                  <button
                    v-for="item in seriesFormulaList"
                    :key="item.key"
                    type="button"
                    class="curve-relation-card"
                    :style="{ '--curve-color': item.color }"
                    :aria-label="`查看${item.label}的变量说明`"
                    @click="openObject(item.key)"
                  >
                    <span class="curve-relation-label">
                      <i aria-hidden="true" />
                      {{ item.seriesLabel }}
                    </span>
                    <FormulaText :tex="item.tex" :label="item.label" />
                  </button>
                </div>
              </section>

              <section v-if="formulaList.length" class="formula-group" aria-label="核心公式">
                <h3 class="formula-group-title">核心公式</h3>
                <div class="formula-list">
                  <button
                    v-for="formula in formulaList"
                    :key="formula.id"
                    type="button"
                    class="formula-card formula-card-button"
                    :class="{ active: activeObjectKey === `formula::${formula.id}` }"
                    :aria-label="`打开${formula.title}公式说明`"
                    :aria-expanded="
                      inspectorOpen && activeObjectKey === `formula::${formula.id}`
                    "
                    aria-controls="generic-object-inspector"
                    @click="openFormulaObject(formula)"
                  >
                    <div class="formula-card-head">
                      <span>{{ formula.id }}</span>
                      <strong>{{ formula.title }}</strong>
                    </div>
                    <FormulaText
                      :tex="formula.tex"
                      :label="formula.title"
                      display
                    />
                    <p><RichMathText :text="formula.note" /></p>
                  </button>
                </div>
              </section>

              <p v-if="!seriesFormulaList.length && !formulaList.length" class="empty-detail">
                当前图表暂无绑定公式。
              </p>
            </div>
          </template>

          <template v-else-if="activeTab === 'areas'">
            <div v-if="areaList.length" class="area-list">
              <button
                v-for="areaItem in areaList"
                :key="`${areaItem.panelId}-${areaItem.id}`"
                type="button"
                class="area-list-item"
                :class="{ active: activeAreaId === areaItem.id }"
                @click="openObject(`${areaItem.panelId}::area::${areaItem.id}`)"
              >
                <span class="area-list-head">
                  <strong>{{ areaItem.label }}</strong>
                  <span>{{ areaItem.valueText }}</span>
                </span>
                <p><RichMathText :text="areaItem.description" /></p>
                <FormulaText
                  v-if="areaItem.formulaTex"
                  :tex="areaItem.formulaTex"
                  :label="areaItem.label"
                  display
                />
              </button>
            </div>
            <div v-else class="empty-detail">
              <strong>当前图表没有面积对象</strong>
              <p>该图表主要通过曲线、点和参数比较观察变化。</p>
            </div>
          </template>

          <template v-else-if="activeTab === 'pitfalls'">
            <div class="pitfall-list">
              <article
                v-for="pitfall in chapter?.pitfalls"
                :key="pitfall.id"
                class="pitfall-card"
              >
                <p><RichMathText :text="pitfall.text" /></p>
              </article>
              <p v-if="chapter?.exam_hint" class="exam-hint">
                <strong>考点提示</strong>
                {{ chapter.exam_hint }}
              </p>
            </div>
          </template>

          <template v-else>
            <div class="question-list">
              <RouterLink
                v-for="question in relatedQuestions"
                :key="question.id"
                class="question-link"
                :to="`/bank/${scene.chapterId}/practice`"
              >
                <span>{{ catalogQuestionTypeLabels[question.type] }}</span>
                <strong><RichMathText :text="formatQuestion(question)" /></strong>
                <small>进入本章练习</small>
              </RouterLink>
              <RouterLink
                class="question-practice-link"
                :to="`/bank/${scene.chapterId}/practice`"
              >
                查看本章全部题目
                <span aria-hidden="true">→</span>
              </RouterLink>
            </div>
          </template>
        </div>
      </section>

      <SceneNextNav :scene-id="scene.id" />
    </div>
  </main>
</template>

<style scoped>
.generic-scene-page {
  width: min(var(--scene-max), calc(100% - 48px));
  margin-inline: auto;
  padding: 18px 0 64px;
}

.generic-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 336px;
  gap: 14px;
  align-items: start;
  margin-top: 14px;
}

.generic-chart-column,
.generic-detail-column {
  min-width: 0;
}

.generic-chart-column {
  overflow: visible;
  padding: 16px 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.generic-chart-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.detail-eyebrow {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.generic-chart-header h2 {
  margin: 0;
  color: var(--ink);
  font-size: 19px;
  line-height: 1.3;
}

.generic-chart-header p:last-child {
  max-width: 680px;
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.55;
}

.chart-header-actions,
.chart-toolbar,
.chart-toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.chart-header-actions {
  justify-content: flex-end;
}

.chart-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding-bottom: 10px;
  margin-bottom: 6px;
  border-bottom: 1px solid var(--line);
}

.export-menu-anchor {
  position: relative;
}

.export-popover {
  position: absolute;
  z-index: 40;
  top: calc(100% + 4px);
  right: 0;
  display: grid;
  min-width: 124px;
  gap: 2px;
  padding: 5px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-md);
}

.export-popover button {
  display: flex;
  min-height: 32px;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  color: var(--ink-soft);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}

.export-popover button:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.icon-action,
.tool-button,
.stage-collapse {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 10px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    border-color 150ms ease,
    transform 150ms ease;
}

.icon-action:hover,
.tool-button:hover,
.stage-collapse:hover {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--line-strong);
  transform: translateY(-1px);
}

.icon-action:active,
.tool-button:active,
.stage-collapse:active {
  transform: translateY(0) scale(0.98);
}

.icon-action :deep(.app-icon),
.tool-button :deep(.app-icon),
.stage-collapse :deep(.app-icon) {
  color: currentColor;
  opacity: 0.78;
  transition: transform 160ms ease;
}

.icon-action:hover :deep(.app-icon),
.tool-button:hover :deep(.app-icon),
.stage-collapse:hover :deep(.app-icon) {
  transform: translateY(-1px);
}

.ask-button {
  color: var(--ink);
  border-color: var(--line-strong);
}

.ghost-toggle {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 5px;
  color: var(--muted);
  font-size: 12px;
}

.ghost-toggle input {
  accent-color: var(--forest);
}

.chart-stage {
  position: relative;
}

.chart-stage.is-collapsed {
  min-height: 8px;
}

.chart-stage-inner {
  min-width: 0;
}

.chart-stage-inner.chart-frame {
  position: relative;
  border: 0;
  border-radius: var(--radius-md);
}

.chart-legend-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
}

.legend-items {
  display: flex;
  flex-wrap: wrap;
  gap: 7px 13px;
  align-items: center;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-soft);
  font-size: 12px;
}

.legend-swatch {
  width: 14px;
  height: 3px;
  flex: none;
  background: var(--swatch);
  border-radius: 999px;
}

.curve-relations {
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
}

.curve-relations > header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 7px;
}

.curve-relations > header strong {
  font-size: 12px;
}

.curve-relations > header span {
  color: var(--muted);
  font-size: 12px;
}

.curve-relation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 6px;
}

.curve-relation-card {
  display: grid;
  min-width: 0;
  min-height: 58px;
  align-content: center;
  gap: 2px;
  padding: 7px 9px;
  color: var(--ink-soft);
  background: var(--paper);
  border: 1px solid var(--line);
  border-left: 3px solid var(--curve-color);
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
  transition:
    background-color 140ms ease,
    box-shadow 140ms ease,
    transform 140ms var(--ease-out);
}

.curve-relation-card:hover {
  background: var(--paper-strong);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.curve-relation-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
}

.curve-relation-label i {
  width: 12px;
  height: 3px;
  background: var(--curve-color);
  border-radius: 999px;
}

.curve-relation-card :deep(.formula-text) {
  overflow-x: auto;
  min-width: 0;
  scrollbar-width: thin;
}

.curve-relation-card :deep(.katex) {
  font-size: 1.08em;
}

.generic-formula-shelf {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;
}

.generic-formula-chip {
  --chip-tone: var(--forest);
  --chip-fill: var(--mint-pale);
  display: grid;
  min-width: 0;
  min-height: 64px;
  align-content: center;
  justify-items: start;
  gap: 3px;
  padding: 8px 10px;
  color: var(--ink-soft);
  background: color-mix(in srgb, var(--chip-fill) 34%, var(--paper-strong));
  border: 1px solid color-mix(in srgb, var(--chip-tone) 22%, var(--line));
  border-left: 3px solid var(--chip-tone);
  border-radius: var(--radius-md);
  cursor: pointer;
  text-align: left;
}

.generic-formula-chip[data-tone="demand"] {
  --chip-tone: var(--demand);
  --chip-fill: var(--demand-soft);
}

.generic-formula-chip[data-tone="supply"] {
  --chip-tone: var(--supply);
  --chip-fill: var(--supply-soft);
}

.generic-formula-chip[data-tone="profit"] {
  --chip-tone: var(--profit);
  --chip-fill: var(--profit-soft);
}

.generic-formula-chip[data-tone="tax"] {
  --chip-tone: var(--tax);
  --chip-fill: var(--tax-soft);
}

.generic-formula-chip[data-tone="cs"] {
  --chip-tone: var(--demand);
  --chip-fill: var(--demand-soft);
}

.generic-formula-chip[data-tone="ps"] {
  --chip-tone: var(--supply);
  --chip-fill: var(--supply-soft);
}

.generic-formula-chip[data-tone="budget"] {
  --chip-tone: var(--forest);
  --chip-fill: var(--mint-pale);
}

.generic-formula-chip[data-tone="dwl"] {
  --chip-tone: var(--dwl);
  --chip-fill: var(--dwl-soft);
}

.generic-formula-chip[data-tone="mr"] {
  --chip-tone: var(--coral);
  --chip-fill: rgba(216, 111, 81, 0.12);
}

.generic-formula-chip > span {
  font-size: 12px;
  font-weight: 600;
}

.generic-formula-chip :deep(.formula-text) {
  display: flex;
  overflow-x: auto;
  width: 100%;
  min-width: 0;
  align-items: center;
  scrollbar-width: thin;
}

.generic-formula-chip :deep(.katex) {
  font-size: 1.35em;
}

.generic-formula-chip:hover,
.generic-formula-chip.active {
  color: var(--ink);
  background: var(--chip-fill);
  border-color: var(--chip-tone);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--chip-tone) 14%, transparent);
}

.metric-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(106px, 1fr));
  gap: 7px;
  padding: 12px 0 0;
  margin: 0;
  border-top: 1px solid var(--line);
}

.metric-item {
  min-width: 0;
  padding: 9px 10px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.metric-item dt {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.metric-item dd {
  margin: 3px 0 0;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.metric-item dd small {
  margin-left: 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}

.metric-item[data-tone="positive"] dd {
  color: var(--profit);
}

.metric-item[data-tone="warning"] dd {
  color: var(--ochre);
}

.metric-item[data-tone="negative"] dd {
  color: var(--loss);
}

.generic-detail-column {
  display: grid;
  gap: 10px;
}

.generic-tabs-section {
  margin-top: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.generic-tabs-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 20px;
  padding: 0 20px;
  background: var(--rail);
  border-bottom: 1px solid var(--line);
}

.concepts-inline {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.formulas-tab-stack {
  display: grid;
  gap: 16px;
}

.formula-group {
  display: grid;
  gap: 8px;
}

.formula-group-title {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 650;
}

.formula-card-button {
  display: grid;
  width: 100%;
  cursor: pointer;
  color: var(--ink);
  text-align: left;
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.formula-card-button:hover,
.formula-card-button.active {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.detail-controls,
.detail-body {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.detail-controls {
  padding: 13px;
}

.detail-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail-section-head p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.detail-section-head h2,
.detail-section-head h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
  line-height: 1.25;
}

.text-link {
  padding: 0;
  color: var(--ink);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.text-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0;
}

.preset-chip {
  min-height: 30px;
  padding: 4px 10px;
  color: var(--ink-soft);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition:
    color 130ms ease,
    border-color 130ms ease,
    background-color 130ms ease;
}

.preset-chip:hover {
  color: var(--forest);
  background: var(--mint-pale);
  border-color: var(--mint);
}

.generic-params {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.detail-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.detail-tabs button {
  position: relative;
  display: inline-flex;
  min-height: 44px;
  min-block-size: 0;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 13.5px;
  font-weight: 550;
  transition: color 140ms ease;
}

.detail-tabs button :deep(.app-icon) {
  opacity: 0.7;
  transition: transform 160ms ease;
}

.detail-tabs button:hover :deep(.app-icon),
.detail-tabs button.active :deep(.app-icon) {
  opacity: 1;
  transform: translateY(-1px);
}

.detail-tabs button:hover {
  color: var(--ink);
}

.detail-tabs button.active {
  color: var(--forest);
  font-weight: 700;
}

.detail-tabs button.active::after {
  position: absolute;
  right: 10px;
  bottom: 0;
  left: 10px;
  height: 2px;
  content: "";
  background: var(--forest);
  border-radius: 99px 99px 0 0;
}

.detail-body {
  min-height: 160px;
  padding: 18px 20px 20px;
  animation: tabs-panel-enter 160ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

@keyframes tabs-panel-enter {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-body {
    animation: none;
  }
}

.explanation-copy h2 {
  margin: 3px 0 8px;
  font-family: var(--font-display);
  font-size: 19px;
}

.explanation-copy p:not(.detail-eyebrow) {
  margin: 7px 0 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.65;
}

.prediction-card {
  padding: 12px;
  margin-top: 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.prediction-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.prediction-head p {
  margin: 0 0 3px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 650;
}

.prediction-head h3 {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
}

.prediction-options {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}

.prediction-options button {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  color: var(--ink-soft);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  text-align: left;
}

.prediction-options button > span {
  display: grid;
  width: 20px;
  height: 20px;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.prediction-options button:hover,
.prediction-options button.selected {
  border-color: var(--forest);
}

.prediction-options button.correct {
  border-color: var(--profit);
  background: var(--profit-soft);
}

.prediction-options button.wrong {
  border-color: var(--loss);
  background: var(--loss-soft);
}

.prediction-explanation {
  margin: 7px 0 0;
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.5;
}

.formula-list,
.area-list,
.pitfall-list,
.question-list {
  display: grid;
  gap: 8px;
}

.formula-card,
.pitfall-card {
  padding: 10px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.formula-card-head {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin-bottom: 7px;
}

.formula-card-head span,
.question-link > span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.formula-card-head strong {
  font-size: 13px;
}

.formula-card :deep(.formula-text) {
  padding: 7px 8px;
  background: var(--paper-strong);
  border-left: 2px solid var(--forest);
  font-size: 13px;
}

.formula-card p,
.pitfall-card p {
  margin: 6px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.5;
}

.area-list-item {
  display: grid;
  gap: 3px;
  padding: 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
}

.area-list-item:hover,
.area-list-item.active {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.area-list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.area-list-head strong {
  font-size: 13px;
}

.area-list-head > span {
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.area-list-item p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.5;
}

.area-list-item :deep(.formula-text) {
  padding-top: 5px;
  font-size: 12px;
}

.pitfall-card p {
  margin-top: 0;
  color: var(--ink-soft);
}

.exam-hint {
  padding: 10px;
  margin: 0;
  color: var(--muted);
  background: var(--supply-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  line-height: 1.55;
}

.exam-hint strong {
  color: var(--ochre);
}

.question-link {
  display: grid;
  gap: 3px;
  padding: 10px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.question-link:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.question-link strong {
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.5;
}

.question-link small {
  color: var(--muted);
  font-size: 12px;
}

.question-practice-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

.empty-detail {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.empty-chart {
  padding: 28px;
  color: var(--muted);
  text-align: center;
  font-size: 13px;
}

.story-drawer {
  position: relative;
  width: 100%;
  margin-top: 12px;
  padding: 14px 16px;
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  animation: story-drawer-in 180ms var(--ease-out) both;
}

@keyframes story-drawer-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

.story-drawer header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.story-head-actions {
  display: flex;
  gap: 12px;
}

.story-drawer header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.story-drawer h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}

.story-drawer > p {
  margin: 8px 0 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.65;
}

.story-progress {
  overflow: hidden;
  height: 4px;
  margin-top: 10px;
  background: var(--line);
  border-radius: 999px;
}

.story-progress span {
  display: block;
  height: 100%;
  background: var(--forest);
  border-radius: inherit;
  transition: width 220ms var(--ease-out);
}

.story-step-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
}

.story-step-dots button {
  width: 22px;
  height: 6px;
  min-height: 0;
  min-block-size: 0;
  padding: 0;
  background: var(--line-strong);
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  transition:
    width 160ms var(--ease-out),
    background-color 160ms ease;
}

.story-step-dots button.active {
  width: 34px;
  background: var(--forest);
}

.story-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.story-actions > span {
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 1240px) {
  .generic-workspace {
    grid-template-columns: 1fr;
  }

  .generic-detail-column {
    position: static;
    max-height: none;
    overflow: visible;
  }

  .generic-params {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 980px) {
  .generic-params {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .generic-scene-page {
    width: min(100% - 32px, var(--scene-max));
    padding-top: 14px;
    padding-bottom: 48px;
  }

  .generic-chart-column {
    padding: 13px;
  }

  .generic-chart-header {
    display: block;
  }

  .chart-header-actions {
    justify-content: flex-start;
    margin-top: 8px;
  }

  .chart-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .chart-toolbar-group {
    width: 100%;
  }

  .generic-chart-column :deep(.chart-frame svg text) {
    font-size: 12px !important;
  }

  .chart-legend-bar {
    align-items: flex-start;
  }

  .generic-formula-shelf {
    grid-template-columns: 1fr;
  }

  .generic-params {
    grid-template-columns: 1fr;
  }

  .detail-tabs button {
    min-height: 44px;
  }

  .generic-chart-column .metric-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (pointer: coarse) {
  .icon-action,
  .tool-button,
  .stage-collapse {
    min-height: 44px;
  }
}
</style>
