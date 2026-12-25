<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { range } from "d3-array";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import AccessibleDataTable from "@/components/AccessibleDataTable.vue";
import ChartLabelToggle from "@/components/ChartLabelToggle.vue";
import AppIcon from "@/components/AppIcon.vue";
import ChartObjectInspector from "@/components/ChartObjectInspector.vue";
import FormulaChip from "@/components/FormulaChip.vue";
import FormulaText from "@/components/FormulaText.vue";
import ParameterSlider from "@/components/ParameterSlider.vue";
import SceneHeader from "@/components/SceneHeader.vue";
import SceneLearningExtras from "@/components/SceneLearningExtras.vue";
import SceneNextNav from "@/components/SceneNextNav.vue";
import { buildElasticityRevenueExplanations } from "@/content/elasticityRevenueExplanations";
import { getScene } from "@/data/scenes";
import {
  DEFAULT_ELASTICITY_REVENUE_PARAMS,
  solveElasticityRevenue,
  type ElasticityRevenueParams,
  type ElasticityRegime
} from "@/engine/elasticityRevenue";
import { useProfileStore } from "@/stores/profile";
import { formatNumber } from "@/utils/format";
import { queryNumber, useSceneQuery } from "@/utils/sceneUrl";
import { parseSvgMath } from "@/utils/svgMathLabel";

const scene = getScene("elasticity-revenue");
const route = useRoute();
const profile = useProfileStore();

const params = reactive<ElasticityRevenueParams>({
  demandIntercept: queryNumber(
    route.query.a,
    DEFAULT_ELASTICITY_REVENUE_PARAMS.demandIntercept,
    60,
    140
  ),
  demandSlope: queryNumber(
    route.query.b,
    DEFAULT_ELASTICITY_REVENUE_PARAMS.demandSlope,
    0.5,
    2.5
  ),
  quantity: queryNumber(
    route.query.q,
    DEFAULT_ELASTICITY_REVENUE_PARAMS.quantity,
    1,
    250
  )
});

useSceneQuery(scene.path, () => ({
  a: params.demandIntercept,
  b: params.demandSlope,
  q: params.quantity
}));

const solution = computed(() => solveElasticityRevenue(params));
const explanations = computed(() =>
  buildElasticityRevenueExplanations(params, solution.value)
);
const highlight = ref("elasticity-point");
const detailOpen = ref(false);
const showAreaLabels = ref(profile.preferences.showChartLabels);

const quantityMax = computed(() =>
  Math.min(220, Math.max(2, Math.round(solution.value.chokeQuantity * 0.95)))
);

watch(
  [() => params.demandIntercept, () => params.demandSlope],
  () => {
    params.quantity = Math.min(
      quantityMax.value,
      Math.max(1, Math.round(params.quantity))
    );
  },
  { immediate: true }
);

function openDetails(objectId: string) {
  highlight.value = objectId;
  detailOpen.value = true;
}

function regimeLabel(regime: ElasticityRegime): string {
  if (regime === "elastic") {
    return "富有弹性";
  }

  if (regime === "unit") {
    return "单位弹性";
  }

  return "缺乏弹性";
}

const width = 800;
const height = 560;
const margin = { top: 38, right: 42, bottom: 54, left: 66 };
const topPanel = { top: 42, bottom: 262 };
const bottomPanel = { top: 318, bottom: 506 };

const xMax = computed(() => 220);
const topYMax = computed(() => 145);
const bottomYMax = computed(() => 10000);

const demandEndQuantity = computed(() =>
  Math.min(solution.value.chokeQuantity, xMax.value)
);

const xScale = computed(() =>
  scaleLinear()
    .domain([0, xMax.value])
    .range([margin.left, width - margin.right])
);

const priceScale = computed(() =>
  scaleLinear()
    .domain([0, topYMax.value])
    .range([topPanel.bottom, topPanel.top])
);

const revenueScale = computed(() =>
  scaleLinear()
    .domain([0, bottomYMax.value])
    .range([bottomPanel.bottom, bottomPanel.top])
);

const xTicks = computed(() => xScale.value.ticks(6));
const priceTicks = computed(() => priceScale.value.ticks(6));
const revenueTicks = computed(() => revenueScale.value.ticks(5));

const demandLine = computed(() => {
  const generator = line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => priceScale.value(point.p));
  return generator([
    { q: 0, p: params.demandIntercept },
    {
      q: demandEndQuantity.value,
      p: Math.max(
        0,
        params.demandIntercept - params.demandSlope * demandEndQuantity.value
      )
    }
  ]);
});

const elasticSegment = computed(() => {
  const generator = line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => priceScale.value(point.p));
  return generator([
    { q: 0, p: params.demandIntercept },
    { q: solution.value.unitQuantity, p: solution.value.unitPrice }
  ]);
});

const inelasticSegment = computed(() => {
  const generator = line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => priceScale.value(point.p));
  return generator([
    { q: solution.value.unitQuantity, p: solution.value.unitPrice },
    {
      q: demandEndQuantity.value,
      p: Math.max(
        0,
        params.demandIntercept - params.demandSlope * demandEndQuantity.value
      )
    }
  ]);
});

const totalRevenueLine = computed(() => {
  const generator = line<{ q: number; tr: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => revenueScale.value(point.tr));
  const step = Math.max(0.2, demandEndQuantity.value / 140);
  return generator(
    range(0, demandEndQuantity.value + step, step).map((q) => ({
      q,
      tr: Math.max(0, params.demandIntercept - params.demandSlope * q) * q
    }))
  );
});

const chartGeometry = computed(() => {
  const x = (value: number) => xScale.value(value);
  const py = (value: number) => priceScale.value(value);
  const ry = (value: number) => revenueScale.value(value);
  const current = solution.value;

  return {
    currentX: x(params.quantity),
    currentY: py(current.price),
    currentRevenueY: ry(current.totalRevenue),
    unitX: x(current.unitQuantity),
    unitY: py(current.unitPrice),
    unitRevenueY: ry(current.maximumRevenue),
    revenueRectangle: `M ${x(0)} ${py(0)} L ${x(params.quantity)} ${py(0)} L ${x(params.quantity)} ${py(current.price)} L ${x(0)} ${py(current.price)} Z`,
    revenueLabel: {
      x: x(params.quantity * 0.32),
      y: py(current.price * 0.5),
    },
    elasticLabel: {
      x: x(current.unitQuantity * 0.44),
      y: py((params.demandIntercept + current.unitPrice) / 2) + 20,
    },
    inelasticLabel: {
      x: x(current.unitQuantity * 1.42),
      y: py(current.unitPrice * 0.42),
    }
  };
});

const activeAreaOutline = computed(() =>
  detailOpen.value && highlight.value === "revenue-area"
    ? chartGeometry.value.revenueRectangle
    : ""
);

const accessibleRows = computed(() => {
  const current = solution.value;
  return [
    ["需求截距 a", formatNumber(params.demandIntercept), "元"],
    ["需求斜率 b", formatNumber(params.demandSlope, 1), ""],
    ["当前数量 Q", formatNumber(params.quantity), "单位"],
    ["当前价格 P", formatNumber(current.price), "元"],
    ["总收益 TR", formatNumber(current.totalRevenue), "元"],
    ["点价格弹性", formatNumber(current.elasticity, 2), ""],
    ["弹性绝对值", formatNumber(current.absoluteElasticity, 2), ""],
    ["单位弹性数量", formatNumber(current.unitQuantity), "单位"],
    ["最大总收益", formatNumber(current.maximumRevenue), "元"]
  ];
});

const revenueGap = computed(
  () => solution.value.maximumRevenue - solution.value.totalRevenue
);

const revenueProgress = computed(() =>
  solution.value.maximumRevenue > 0
    ? (solution.value.totalRevenue / solution.value.maximumRevenue) * 100
    : 0
);
const revenueProgressWidth = computed(
  () => `${Math.min(100, Math.max(0, revenueProgress.value))}%`
);

function reset() {
  Object.assign(params, DEFAULT_ELASTICITY_REVENUE_PARAMS);
}
</script>

<template>
  <main id="main-content">
    <div class="scene-page">
      <SceneHeader :scene="scene" :params="params" />

      <div class="scene-workspace">
        <section class="chart-card" aria-labelledby="scene-title">
          <div class="chart-status-row">
            <span class="pill">{{ regimeLabel(solution.regime) }}，|ε| = {{ formatNumber(solution.absoluteElasticity, 2) }}</span>
          </div>

          <div class="chart-frame">
            <svg
              :viewBox="`0 0 ${width} ${height}`"
              role="group"
              aria-labelledby="elasticity-svg-title"
              aria-describedby="elasticity-svg-desc"
            >
              <title id="elasticity-svg-title">需求曲线与总收益曲线</title>
              <desc id="elasticity-svg-desc">
                上半图显示线性需求曲线，并区分富有弹性区间与缺乏弹性区间。
                下半图显示同一需求对应的倒 U 形总收益曲线。当前数量用贯穿两幅图的虚线标出。
              </desc>
              <defs>
                <clipPath id="elasticity-price-clip">
                  <rect
                    :x="margin.left"
                    :y="topPanel.top"
                    :width="width - margin.left - margin.right"
                    :height="topPanel.bottom - topPanel.top"
                  />
                </clipPath>
                <clipPath id="elasticity-revenue-clip">
                  <rect
                    :x="margin.left"
                    :y="bottomPanel.top"
                    :width="width - margin.left - margin.right"
                    :height="bottomPanel.bottom - bottomPanel.top"
                  />
                </clipPath>
              </defs>

              <g class="panel-title">
                <text :x="margin.left" :y="24">价格与销售量</text>
                <text :x="margin.left" :y="bottomPanel.top - 12">总收益</text>
                <text
                  :x="width - margin.right"
                  :y="24"
                  text-anchor="end"
                  class="panel-hint"
                >
                  上：P 与 Q　下：TR 与 Q
                </text>
              </g>

              <g class="chart-grid" aria-hidden="true">
                <line
                  v-for="tick in priceTicks"
                  :key="`py-${tick}`"
                  :x1="margin.left"
                  :x2="width - margin.right"
                  :y1="priceScale(tick)"
                  :y2="priceScale(tick)"
                />
                <line
                  v-for="tick in revenueTicks"
                  :key="`ry-${tick}`"
                  :x1="margin.left"
                  :x2="width - margin.right"
                  :y1="revenueScale(tick)"
                  :y2="revenueScale(tick)"
                />
                <line
                  v-for="tick in xTicks"
                  :key="`x-${tick}`"
                  :x1="xScale(tick)"
                  :x2="xScale(tick)"
                  :y1="topPanel.top"
                  :y2="topPanel.bottom"
                />
                <line
                  v-for="tick in xTicks"
                  :key="`rx-${tick}`"
                  :x1="xScale(tick)"
                  :x2="xScale(tick)"
                  :y1="bottomPanel.top"
                  :y2="bottomPanel.bottom"
                />
              </g>

              <g class="chart-axes" aria-hidden="true">
                <line :x1="margin.left" :x2="width - margin.right" :y1="topPanel.bottom" :y2="topPanel.bottom" />
                <line :x1="margin.left" :x2="margin.left" :y1="topPanel.top" :y2="topPanel.bottom" />
                <line :x1="margin.left" :x2="width - margin.right" :y1="bottomPanel.bottom" :y2="bottomPanel.bottom" />
                <line :x1="margin.left" :x2="margin.left" :y1="bottomPanel.top" :y2="bottomPanel.bottom" />
                <text
                  v-for="tick in priceTicks"
                  :key="`pt-${tick}`"
                  :x="margin.left - 12"
                  :y="priceScale(tick) + 4"
                  text-anchor="end"
                >
                  {{ tick }}
                </text>
                <text
                  v-for="tick in revenueTicks"
                  :key="`rt-${tick}`"
                  :x="margin.left - 12"
                  :y="revenueScale(tick) + 4"
                  text-anchor="end"
                >
                  {{ tick }}
                </text>
                <text
                  v-for="tick in xTicks"
                  :key="`xt-${tick}`"
                  :x="xScale(tick)"
                  :y="bottomPanel.bottom + 22"
                  text-anchor="middle"
                >
                  {{ tick }}
                </text>
                <text class="svg-math-var" font-style="italic" :x="width - margin.right + 14" :y="topPanel.bottom + 5">Q</text>
                <text class="svg-math-var" font-style="italic" :x="width - margin.right + 14" :y="bottomPanel.bottom + 5">Q</text>
              </g>

              <path
                :d="chartGeometry.revenueRectangle"
                class="chart-area revenue-area"
                :class="{ 'is-active': detailOpen && highlight === 'revenue-area' }"
                data-chart-object="revenue-area"
                data-chart-shape="revenue-area"
                role="button"
                tabindex="0"
                :aria-label="`总收益矩形，当前 ${formatNumber(solution.totalRevenue)} 元`"
                :aria-pressed="detailOpen && highlight === 'revenue-area'"
                :aria-expanded="detailOpen && highlight === 'revenue-area'"
                aria-controls="elasticity-object-inspector"
                @focus="highlight = 'revenue-area'"
                @click="openDetails('revenue-area')"
                @keydown.enter.prevent="openDetails('revenue-area')"
                @keyup.space.prevent="openDetails('revenue-area')"
              />

              <g clip-path="url(#elasticity-price-clip)">
                <path
                  :d="demandLine ?? ''"
                  class="demand-ghost"
                  aria-hidden="true"
                />
                <path
                  :d="elasticSegment ?? ''"
                  class="demand-segment elastic-segment"
                  :class="{ 'is-active': detailOpen && highlight === 'elastic-region' }"
                  data-chart-object="elastic-region"
                  data-chart-shape="elastic-region"
                  role="button"
                  tabindex="0"
                  :aria-label="`富有弹性区间，当前弹性绝对值 ${formatNumber(solution.absoluteElasticity, 2)}`"
                  :aria-pressed="detailOpen && highlight === 'elastic-region'"
                  :aria-expanded="detailOpen && highlight === 'elastic-region'"
                  aria-controls="elasticity-object-inspector"
                  @focus="highlight = 'elastic-region'"
                  @click="openDetails('elastic-region')"
                  @keydown.enter.prevent="openDetails('elastic-region')"
                  @keyup.space.prevent="openDetails('elastic-region')"
                />
                <path
                  :d="inelasticSegment ?? ''"
                  class="demand-segment inelastic-segment"
                  :class="{ 'is-active': detailOpen && highlight === 'inelastic-region' }"
                  data-chart-object="inelastic-region"
                  data-chart-shape="inelastic-region"
                  role="button"
                  tabindex="0"
                  :aria-label="`缺乏弹性区间，当前弹性绝对值 ${formatNumber(solution.absoluteElasticity, 2)}`"
                  :aria-pressed="detailOpen && highlight === 'inelastic-region'"
                  :aria-expanded="detailOpen && highlight === 'inelastic-region'"
                  aria-controls="elasticity-object-inspector"
                  @focus="highlight = 'inelastic-region'"
                  @click="openDetails('inelastic-region')"
                  @keydown.enter.prevent="openDetails('inelastic-region')"
                  @keyup.space.prevent="openDetails('inelastic-region')"
                />
              </g>

              <g clip-path="url(#elasticity-revenue-clip)">
                <path
                  :d="totalRevenueLine ?? ''"
                  class="total-revenue-line"
                  :class="{ 'is-active': detailOpen && highlight === 'total-revenue' }"
                  data-chart-object="total-revenue"
                  data-chart-shape="total-revenue"
                  role="button"
                  tabindex="0"
                  :aria-label="`总收益曲线，当前 ${formatNumber(solution.totalRevenue)} 元，最高 ${formatNumber(solution.maximumRevenue)} 元`"
                  :aria-pressed="detailOpen && highlight === 'total-revenue'"
                  :aria-expanded="detailOpen && highlight === 'total-revenue'"
                  aria-controls="elasticity-object-inspector"
                  @focus="highlight = 'total-revenue'"
                  @click="openDetails('total-revenue')"
                  @keydown.enter.prevent="openDetails('total-revenue')"
                  @keyup.space.prevent="openDetails('total-revenue')"
                />
              </g>

              <g class="guide-lines" aria-hidden="true">
                <line
                  :x1="chartGeometry.currentX"
                  :x2="chartGeometry.currentX"
                  :y1="topPanel.top"
                  :y2="topPanel.bottom"
                />
                <line
                  :x1="chartGeometry.currentX"
                  :x2="chartGeometry.currentX"
                  :y1="bottomPanel.top"
                  :y2="bottomPanel.bottom"
                />
                <line
                  :x1="margin.left"
                  :x2="chartGeometry.currentX"
                  :y1="chartGeometry.currentY"
                  :y2="chartGeometry.currentY"
                />
                <line
                  :x1="margin.left"
                  :x2="chartGeometry.currentX"
                  :y1="chartGeometry.currentRevenueY"
                  :y2="chartGeometry.currentRevenueY"
                />
                <line
                  :x1="chartGeometry.unitX"
                  :x2="chartGeometry.unitX"
                  :y1="bottomPanel.top"
                  :y2="bottomPanel.bottom"
                  class="unit-guide"
                />
              </g>

              <path
                v-if="activeAreaOutline"
                :d="activeAreaOutline"
                class="active-area-outline"
                aria-hidden="true"
              />

              <circle
                class="unit-point"
                :class="{ 'is-active': detailOpen && highlight === 'unit-elasticity' }"
                data-chart-object="unit-elasticity"
                data-chart-shape="unit-elasticity"
                :cx="chartGeometry.unitX"
                :cy="chartGeometry.unitY"
                r="5.5"
                role="button"
                tabindex="0"
                :aria-label="`单位弹性点，数量 ${formatNumber(solution.unitQuantity)}，价格 ${formatNumber(solution.unitPrice)}`"
                :aria-pressed="detailOpen && highlight === 'unit-elasticity'"
                :aria-expanded="detailOpen && highlight === 'unit-elasticity'"
                aria-controls="elasticity-object-inspector"
                @focus="highlight = 'unit-elasticity'"
                @click="openDetails('unit-elasticity')"
                @keydown.enter.prevent="openDetails('unit-elasticity')"
                @keyup.space.prevent="openDetails('unit-elasticity')"
              />

              <circle
                class="current-point"
                :class="{ 'is-active': detailOpen && highlight === 'elasticity-point' }"
                data-chart-object="elasticity-point"
                data-chart-shape="elasticity-point"
                :cx="chartGeometry.currentX"
                :cy="chartGeometry.currentY"
                r="6.5"
                role="button"
                tabindex="0"
                :aria-label="`当前需求点，数量 ${formatNumber(params.quantity)}，价格 ${formatNumber(solution.price)}，弹性 ${formatNumber(solution.elasticity, 2)}`"
                :aria-pressed="detailOpen && highlight === 'elasticity-point'"
                :aria-expanded="detailOpen && highlight === 'elasticity-point'"
                aria-controls="elasticity-object-inspector"
                @focus="highlight = 'elasticity-point'"
                @click="openDetails('elasticity-point')"
                @keydown.enter.prevent="openDetails('elasticity-point')"
                @keyup.space.prevent="openDetails('elasticity-point')"
              />

              <circle
                class="revenue-point"
                :cx="chartGeometry.currentX"
                :cy="chartGeometry.currentRevenueY"
                r="5.5"
                aria-hidden="true"
              />
              <circle
                class="revenue-peak"
                :cx="chartGeometry.unitX"
                :cy="chartGeometry.unitRevenueY"
                r="5"
                aria-hidden="true"
              />

              <g v-if="showAreaLabels" class="area-callouts" aria-hidden="true">
                <g
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'revenue-area' }"
                  :transform="`translate(${chartGeometry.revenueLabel.x} ${chartGeometry.revenueLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">总收益</text>
                  <text y="26" class="area-value" text-anchor="middle">
                    {{ formatNumber(solution.totalRevenue) }} 元
                  </text>
                </g>
                <text
                  class="region-label elastic-label"
                  :x="chartGeometry.elasticLabel.x"
                  :y="chartGeometry.elasticLabel.y"
                  text-anchor="middle"
                >
                  <tspan
                    v-for="(seg, idx) in parseSvgMath('富有弹性 |ε| > 1')"
                    :key="`el-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text
                  class="region-label inelastic-label"
                  :x="chartGeometry.inelasticLabel.x"
                  :y="chartGeometry.inelasticLabel.y"
                  text-anchor="middle"
                >
                  <tspan
                    v-for="(seg, idx) in parseSvgMath('缺乏弹性 |ε| < 1')"
                    :key="`in-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text
                  class="region-label unit-label"
                  :x="chartGeometry.unitX + 9"
                  :y="chartGeometry.unitY - 10"
                >
                  单位弹性
                </text>
                <g
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'total-revenue' }"
                  :transform="`translate(${chartGeometry.unitX} ${chartGeometry.unitRevenueY - 20})`"
                >
                  <text class="area-name" text-anchor="middle">TR 最大</text>
                  <text y="26" class="area-value" text-anchor="middle">
                    {{ formatNumber(solution.maximumRevenue) }} 元
                  </text>
                </g>
              </g>

              <g class="chart-labels">
                <text
                  :x="chartGeometry.currentX + 9"
                  :y="chartGeometry.currentY - 10"
                  class="point-label"
                >
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`P = ${formatNumber(solution.price)}`)"
                    :key="`p-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
              </g>
            </svg>

            <ChartObjectInspector
              v-if="detailOpen"
              id="elasticity-object-inspector"
              v-model="highlight"
              :explanations="explanations"
              @close="detailOpen = false"
            />
          </div>

          <div class="chart-legend" aria-label="颜色图例">
            <div class="legend-items">
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--demand)" />富有弹性</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--dwl)" />缺乏弹性</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--profit)" />总收益</span>
            </div>
            <ChartLabelToggle v-model="showAreaLabels" />
          </div>

          <div class="formula-row" aria-label="公式与图形联动">
            <FormulaChip
              formula-id="elasticityDemandInverse"
              label="需求曲线"
              tone="demand"
              :active="detailOpen && highlight === 'elasticity-point'"
              :expanded="detailOpen && highlight === 'elasticity-point'"
              controls="elasticity-object-inspector"
              @activate="openDetails('elasticity-point')"
            />
            <FormulaChip
              formula-id="elasticityPoint"
              label="点价格弹性"
              tone="supply"
              :active="detailOpen && highlight === 'elasticity-point'"
              :expanded="detailOpen && highlight === 'elasticity-point'"
              controls="elasticity-object-inspector"
              @activate="openDetails('elasticity-point')"
            />
            <FormulaChip
              formula-id="elasticityRevenueRectangle"
              label="总收益"
              tone="profit"
              :active="detailOpen && highlight === 'revenue-area'"
              :expanded="detailOpen && highlight === 'revenue-area'"
              controls="elasticity-object-inspector"
              @activate="openDetails('revenue-area')"
            />
            <FormulaChip
              formula-id="elasticityTotalRevenue"
              label="总收益曲线"
              tone="profit"
              :active="detailOpen && highlight === 'total-revenue'"
              :expanded="detailOpen && highlight === 'total-revenue'"
              controls="elasticity-object-inspector"
              @activate="openDetails('total-revenue')"
            />
            <FormulaChip
              formula-id="elasticityMaximumRevenue"
              label="最大总收益"
              tone="profit"
              :active="detailOpen && highlight === 'unit-elasticity'"
              :expanded="detailOpen && highlight === 'unit-elasticity'"
              controls="elasticity-object-inspector"
              @activate="openDetails('unit-elasticity')"
            />
          </div>

          <AccessibleDataTable
            caption="弹性与总收益图表数据"
            :columns="['项目', '数值', '单位']"
            :rows="accessibleRows"
          />
        </section>

        <aside class="scene-sidebar">
          <section class="control-card" aria-labelledby="elasticity-controls-title">
            <div class="card-heading">
              <div>
                <h2 id="elasticity-controls-title">参数设置</h2>
              </div>
              <button type="button" class="reset-button" @click="reset">
                <AppIcon name="reset" :size="13" />
                恢复默认值
              </button>
            </div>

            <div class="control-stack">
              <ParameterSlider
                v-model="params.demandIntercept"
                label="需求截距 a"
                variable="a"
                :min="60"
                :max="140"
                :step="1"
                suffix=" 元"
                hint="需求曲线在价格轴上的截距。"
              />
              <ParameterSlider
                v-model="params.demandSlope"
                label="需求斜率 b"
                variable="b"
                :min="0.5"
                :max="2.5"
                :step="0.1"
                :precision="1"
                hint="需求曲线斜率的绝对值。"
              />
              <ParameterSlider
                v-model="params.quantity"
                label="当前数量 Q"
                variable="Q"
                :min="1"
                :max="quantityMax"
                :step="1"
                suffix=" 单位"
                hint="需求曲线上的当前数量。"
              />
            </div>
          </section>

          <section class="content-card result-card" aria-labelledby="elasticity-results-title" aria-live="polite">
            <div class="card-heading">
              <div>
                <h2 id="elasticity-results-title">计算结果</h2>
              </div>
            </div>

            <dl class="result-grid">
              <div class="result-stat">
                <dt>当前价格</dt>
                <dd>{{ formatNumber(solution.price) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>总收益</dt>
                <dd>{{ formatNumber(solution.totalRevenue) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>点价格弹性</dt>
                <dd>{{ formatNumber(solution.elasticity, 2) }}</dd>
              </div>
              <div class="result-stat">
                <dt>弹性区间</dt>
                <dd class="regime-value">{{ regimeLabel(solution.regime) }}</dd>
              </div>
            </dl>

            <div class="revenue-meter">
              <div class="meter-heading">
                <span>当前总收益</span>
                <strong>{{ formatNumber(revenueProgress, 1) }}%</strong>
              </div>
              <div class="meter-track" aria-hidden="true">
                <span :style="{ width: revenueProgressWidth }" />
              </div>
              <p v-if="revenueGap > 0.01">
                距最高总收益 {{ formatNumber(solution.maximumRevenue) }} 元还差
                {{ formatNumber(revenueGap) }} 元。
              </p>
              <p v-else>当前已经位于总收益最高点。</p>
            </div>

            <p class="info-note">
              总收益最高时点弹性绝对值为 1，边际收益为 0。
            </p>
          </section>
        </aside>
      </div>

      <div class="scene-lower">
        <section class="content-card compact-card">
          <p class="chart-kicker">常见误区</p>
          <h2>弹性不等于曲线斜率</h2>
          <p>
            同一条线性需求曲线的斜率不变，但点弹性会随价格与数量的比值变化。
          </p>
          <div class="formula-proof">
            <FormulaText
              formula-id="elasticityPoint"
              label="线性需求上的点价格弹性"
              display
            />
            <p>比较斜率时看的是分母 b，比较弹性时还必须看当前位置的 P 与 Q。</p>
          </div>
        </section>

        <section class="content-card revenue-card">
          <div class="card-heading">
            <div>
              <h2>总收益最大点</h2>
              <p>单位弹性点与总收益最高点在同一数量上重合。</p>
            </div>
          </div>
          <dl class="peak-grid">
            <div>
              <dt>数量 Q*</dt>
              <dd>{{ formatNumber(solution.unitQuantity) }}<small>单位</small></dd>
            </div>
            <div>
              <dt>价格 P*</dt>
              <dd>{{ formatNumber(solution.unitPrice) }}<small>元</small></dd>
            </div>
            <div>
              <dt>最大总收益</dt>
              <dd>{{ formatNumber(solution.maximumRevenue) }}<small>元</small></dd>
            </div>
          </dl>
          <p class="peak-note">
            该最高点仅针对总收益。引入成本后，利润最大化位置通常不同于总收益最大化位置。
          </p>
        </section>
      </div>

      <SceneLearningExtras
        scene-id="elasticity-revenue"
        @apply="Object.assign(params, $event)"
      />
      <SceneNextNav scene-id="elasticity-revenue" />
    </div>
  </main>
</template>

<style scoped>
.chart-kicker {
  margin: 0 0 7px;
  color: var(--scene-accent, var(--ochre));
  font-size: 12px;
  font-weight: 600;
}

.formula-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
  margin-top: 10px;
}

.legend-items {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
}

.chart-instruction {
  margin-left: auto;
  color: var(--muted);
  font-size: 12px;
}

.panel-title text {
  fill: var(--ink-soft);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
}

.panel-title .panel-hint {
  fill: var(--muted);
  font-size: 12px;
  font-weight: 500;
}

.chart-grid line {
  stroke: rgba(24, 24, 27, 0.08);
}

.chart-axes line {
  stroke: var(--ink);
  stroke-width: 1.2;
}

.chart-axes text,
.chart-labels text {
  fill: var(--muted);
  font-family: var(--font-sans);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.chart-labels text {
  fill: var(--ink-soft);
  font-weight: 700;
}

.demand-ghost {
  fill: none;
  pointer-events: none;
  stroke: rgba(50, 116, 173, 0.22);
  stroke-linecap: round;
  stroke-width: 11;
}

.demand-segment,
.total-revenue-line {
  fill: none;
  cursor: pointer;
  stroke-linecap: round;
  stroke-width: 4;
  transition:
    stroke-width 150ms ease,
    filter 150ms ease;
}

.elastic-segment {
  stroke: var(--demand);
}

.inelastic-segment {
  stroke: var(--dwl);
}

.total-revenue-line {
  stroke: var(--profit);
}

.demand-segment:hover,
.demand-segment:focus-visible,
.demand-segment.is-active,
.total-revenue-line:hover,
.total-revenue-line:focus-visible,
.total-revenue-line.is-active {
  stroke-width: 6;
  filter: drop-shadow(0 2px 3px rgba(24, 35, 31, 0.18));
}

.chart-area {
  cursor: pointer;
  fill: var(--profit-soft);
  stroke: rgba(49, 123, 95, 0.38);
  stroke-width: 1.3;
  vector-effect: non-scaling-stroke;
  transition:
    opacity 150ms ease,
    stroke-width 150ms ease,
    filter 150ms ease;
}

.chart-area:hover,
.chart-area:focus-visible {
  stroke: var(--profit);
  stroke-width: 2.6;
}

.chart-area.is-active {
  stroke: var(--ink);
  stroke-width: 3;
  filter: drop-shadow(0 2px 3px rgba(24, 35, 31, 0.14));
}

.active-area-outline {
  fill: none;
  stroke: var(--ink);
  stroke-width: 3;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}

.guide-lines line {
  stroke: rgba(24, 35, 31, 0.36);
  stroke-dasharray: 4 5;
  pointer-events: none;
}

.guide-lines .unit-guide {
  stroke: rgba(49, 123, 95, 0.45);
}

.current-point {
  fill: var(--supply);
  stroke: var(--paper-strong);
  stroke-width: 2.5;
  cursor: pointer;
}

.unit-point {
  fill: var(--profit);
  stroke: var(--paper-strong);
  stroke-width: 2;
  cursor: pointer;
}

.revenue-point,
.revenue-peak {
  fill: var(--profit);
  stroke: var(--paper-strong);
  stroke-width: 2;
}

.current-point:hover,
.current-point:focus-visible,
.current-point.is-active {
  r: 8;
}

.unit-point:hover,
.unit-point:focus-visible,
.unit-point.is-active {
  r: 7;
}

.area-callouts {
  pointer-events: none;
}

.area-callout text,
.region-label {
  paint-order: stroke;
  stroke: rgba(255, 252, 246, 0.94);
  stroke-linejoin: round;
  stroke-width: 3.5px;
}

.area-callout .area-name {
  fill: var(--forest);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 750;
}

.area-callout .area-value {
  fill: var(--ink);
  font-family: var(--font-sans);
  font-size: 14px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.region-label {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
}

.elastic-label {
  fill: var(--demand);
}

.inelastic-label {
  fill: var(--dwl);
}

.unit-label {
  fill: var(--profit);
}

.point-label {
  fill: var(--supply) !important;
}

.revenue-label {
  fill: var(--profit) !important;
}

.reset-button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
  white-space: nowrap;
  transition:
    color 140ms ease,
    border-color 140ms ease,
    transform 140ms ease;
}

.reset-button:hover {
  color: var(--ink);
  border-color: var(--line-strong);
  transform: translateY(-1px);
}

.reset-button:active {
  transform: translateY(0) scale(0.98);
}

.result-card {
  padding: 14px;
}

.regime-value {
  font-family: var(--font-display);
  font-size: 18px !important;
}

.revenue-meter {
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--line);
}

.meter-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
}

.meter-heading strong {
  color: var(--ink);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.meter-track {
  overflow: hidden;
  height: 8px;
  margin-top: 8px;
  background: var(--line);
  border-radius: 999px;
}

.meter-track span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--supply), var(--profit));
  border-radius: inherit;
  transition: width 180ms ease;
}

.revenue-meter p {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

.result-card .info-note {
  margin: 16px 0 0;
}

.compact-card h2,
.revenue-card h2 {
  margin-bottom: 8px;
  font-size: 21px;
  line-height: 1.28;
  letter-spacing: -0.02em;
}

.compact-card > p:not(.chart-kicker) {
  color: var(--muted);
  font-size: 13px;
}

.formula-proof {
  min-width: 0;
  padding: 11px;
  margin-top: 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.formula-proof :deep(.formula-text) {
  color: var(--ink);
}

.formula-proof p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.revenue-card {
  padding: 14px;
}

.peak-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.peak-grid div {
  padding: 11px;
  background: var(--profit-soft);
  border-radius: var(--radius-md);
}

.peak-grid dt {
  color: var(--muted);
  font-size: 12px;
}

.peak-grid dd {
  margin: 3px 0 0;
  font-size: 18px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.peak-grid small {
  margin-left: 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}

.peak-note {
  padding-top: 12px;
  margin: 14px 0 0;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 640px) {
  .formula-row {
    grid-template-columns: 1fr;
    padding: 0;
  }

  .chart-frame > svg {
    min-height: 380px;
  }

  .chart-instruction {
    display: none;
  }

  .chart-legend {
    justify-content: space-between;
  }

  .peak-grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 641px) and (max-width: 900px) {
  .formula-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
