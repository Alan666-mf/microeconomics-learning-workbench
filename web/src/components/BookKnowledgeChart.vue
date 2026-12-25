<script setup lang="ts">
import { computed, ref, useId } from "vue";
import ChartObjectInspector from "@/components/ChartObjectInspector.vue";
import EconomicChart from "@/components/EconomicChart.vue";
import { buildGenericChartObjects } from "@/content/genericChartObjects";
import { getGenericSceneSpec } from "@/data/sceneSpecs";
import type { ChartArea, ChartPanel } from "@/types/scene";
import { applyStableDomains } from "@/utils/genericSceneDomains";

const props = withDefaults(
  defineProps<{
    sceneId: string;
    panelIndex?: number;
  }>(),
  {
    panelIndex: 0
  }
);

const generatedId = useId();
const activeObjectKey = ref("");
const activeAreaId = ref("");
const inspectorOpen = ref(false);

const spec = computed(() => getGenericSceneSpec(props.sceneId));
const params = computed<Record<string, number>>(() =>
  Object.fromEntries(
    spec.value.params.map((param) => [param.key, param.default])
  )
);
const panels = computed(() =>
  applyStableDomains(spec.value.compute({ ...params.value }).panels, spec.value)
);
const selectedPanel = computed(() => {
  const index = Math.min(
    Math.max(0, props.panelIndex),
    Math.max(0, panels.value.length - 1)
  );
  const panel = panels.value[index];
  return panel
    ? ({
        ...panel,
        title: undefined
      } satisfies ChartPanel)
    : null;
});
const chartPanels = computed(() =>
  selectedPanel.value ? [selectedPanel.value] : []
);
const selectableObjects = computed(() =>
  selectedPanel.value
    ? buildGenericChartObjects(
        [selectedPanel.value],
        spec.value,
        params.value
      )
    : []
);
const chartId = computed(
  () =>
    `book-${props.sceneId}-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "")}`
);

function openObject(key: string) {
  if (!selectableObjects.value.some((object) => object.key === key)) {
    return;
  }
  activeObjectKey.value = key;
  inspectorOpen.value = true;
  activeAreaId.value = key.includes("::area::")
    ? key.split("::area::")[1] ?? ""
    : "";
}

function selectArea(area: ChartArea, panelId: string) {
  openObject(`${panelId}::area::${area.id}`);
}

function closeInspector() {
  inspectorOpen.value = false;
  activeAreaId.value = "";
}
</script>

<template>
  <div
    class="book-chart-frame chart-frame"
    :data-book-chart="sceneId"
  >
    <EconomicChart
      v-if="chartPanels.length"
      :chart-id="chartId"
      :panels="chartPanels"
      :active-area-id="activeAreaId"
      :active-object-id="activeObjectKey"
      :show-labels="true"
      :show-ghost="false"
      @select-area="selectArea"
      @select-object="openObject"
    />
    <p v-else class="book-chart-empty">当前知识点暂无图示。</p>
    <ChartObjectInspector
      v-if="inspectorOpen"
      v-model="activeObjectKey"
      :explanations="selectableObjects"
      minimal
      @close="closeInspector"
    />
  </div>
</template>

<style scoped>
.book-chart-frame {
  position: relative;
  min-width: 0;
  background: var(--paper-strong);
}

.book-chart-frame :deep(.economic-chart) {
  gap: 0;
}

.book-chart-frame :deep(.chart-panel figcaption) {
  display: none;
}

.book-chart-frame :deep(.chart-panel svg) {
  min-height: 320px;
}

.book-chart-empty {
  padding: 32px 18px;
  margin: 0;
  color: var(--muted);
  text-align: center;
  font-size: 13px;
}

@media (max-width: 720px) {
  .book-chart-frame :deep(.chart-panel svg) {
    min-height: 280px;
  }

  .book-chart-frame :deep(.chart-panel svg text) {
    font-size: 12px !important;
  }

  .book-chart-frame :deep(.chart-panel svg .end-label) {
    font-size: 12px !important;
  }

  .book-chart-frame :deep(.chart-panel svg .area-name) {
    font-size: 12px !important;
  }

  .book-chart-frame :deep(.chart-panel svg .area-value) {
    font-size: 12px !important;
  }
}
</style>
