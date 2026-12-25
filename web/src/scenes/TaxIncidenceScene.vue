<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useRoute } from "vue-router";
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
import WelfareLedger from "@/components/WelfareLedger.vue";
import { buildTaxExplanations } from "@/content/taxExplanations";
import { getScene } from "@/data/scenes";
import {
  DEFAULT_MARKET_TAX_PARAMS,
  solveMarketTax,
  type MarketTaxParams
} from "@/engine/marketTax";
import { useProfileStore } from "@/stores/profile";
import { formatNumber } from "@/utils/format";
import { queryNumber, useSceneQuery } from "@/utils/sceneUrl";
import { parseSvgMath } from "@/utils/svgMathLabel";

const scene = getScene("tax-incidence");
const route = useRoute();
const profile = useProfileStore();

const params = reactive<MarketTaxParams>({
  maxWillingnessToPay: queryNumber(route.query.a, DEFAULT_MARKET_TAX_PARAMS.maxWillingnessToPay, 70, 120),
  demandSlope: queryNumber(route.query.b, DEFAULT_MARKET_TAX_PARAMS.demandSlope, 0.5, 2),
  supplyIntercept: queryNumber(route.query.c, DEFAULT_MARKET_TAX_PARAMS.supplyIntercept, 10, 40),
  supplySlope: queryNumber(route.query.s, DEFAULT_MARKET_TAX_PARAMS.supplySlope, 0.5, 2),
  tax: queryNumber(route.query.t, DEFAULT_MARKET_TAX_PARAMS.tax, 0, 30)
});

useSceneQuery(scene.path, () => ({
  a: params.maxWillingnessToPay,
  b: params.demandSlope,
  c: params.supplyIntercept,
  s: params.supplySlope,
  t: params.tax
}));

const solution = computed(() => solveMarketTax(params));
const explanations = computed(() =>
  buildTaxExplanations(params, solution.value)
);
const highlight = ref("consumer-surplus");
const detailOpen = ref(false);
const showAreaLabels = ref(profile.preferences.showChartLabels);

function openDetails(objectId: string) {
  highlight.value = objectId;
  detailOpen.value = true;
}

const width = 800;
const height = 520;
const margin = { top: 34, right: 34, bottom: 54, left: 66 };

const xMax = computed(() => 110);
const yMax = computed(() => 130);

const xScale = computed(() =>
  scaleLinear()
    .domain([0, xMax.value])
    .range([margin.left, width - margin.right])
);

const yScale = computed(() =>
  scaleLinear()
    .domain([0, yMax.value])
    .range([height - margin.bottom, margin.top])
);

const xTicks = computed(() => xScale.value.ticks(5));
const yTicks = computed(() => yScale.value.ticks(6));

const demandLine = computed(() => {
  const endQuantity = Math.min(
    xMax.value,
    params.maxWillingnessToPay / params.demandSlope
  );
  const generator = line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => yScale.value(point.p));
  return generator([
    { q: 0, p: params.maxWillingnessToPay },
    {
      q: endQuantity,
      p: Math.max(0, params.maxWillingnessToPay - params.demandSlope * endQuantity)
    }
  ]);
});

const supplyEndPoint = computed(() => {
  const endAtChartTop =
    params.supplySlope > 0
      ? Math.max(0, (yMax.value - params.supplyIntercept) / params.supplySlope)
      : xMax.value;
  const endQuantity = Math.min(xMax.value, endAtChartTop);
  return {
    q: endQuantity,
    p: params.supplyIntercept + params.supplySlope * endQuantity
  };
});

const supplyLine = computed(() => {
  const generator = line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => yScale.value(point.p));
  return generator([
    { q: 0, p: params.supplyIntercept },
    supplyEndPoint.value
  ]);
});

const chartGeometry = computed(() => {
  const current = solution.value;
  const x = (value: number) => xScale.value(value);
  const y = (value: number) => yScale.value(value);
  const q = current.quantityAfterTax;
  const q0 = current.quantityBeforeTax;

  return {
    consumerSurplus: current.feasible
      ? `M ${x(0)} ${y(current.consumerPrice)} L ${x(0)} ${y(params.maxWillingnessToPay)} L ${x(q)} ${y(current.consumerPrice)} Z`
      : "",
    producerSurplus: current.feasible
      ? `M ${x(0)} ${y(params.supplyIntercept)} L ${x(0)} ${y(current.producerPrice)} L ${x(q)} ${y(current.producerPrice)} Z`
      : "",
    taxRevenue: current.feasible
      ? `M ${x(0)} ${y(current.producerPrice)} L ${x(0)} ${y(current.consumerPrice)} L ${x(q)} ${y(current.consumerPrice)} L ${x(q)} ${y(current.producerPrice)} Z`
      : "",
    deadweightLoss: current.feasible
      ? `M ${x(q)} ${y(current.consumerPrice)} L ${x(q0)} ${y(current.priceBeforeTax)} L ${x(q)} ${y(current.producerPrice)} Z`
      : "",
    consumerX: x(q),
    consumerY: y(current.consumerPrice),
    producerY: y(current.producerPrice),
    equilibriumX: x(q0),
    equilibriumY: y(current.priceBeforeTax),
    consumerLabel: {
      x: x(q / 3),
      y: y((params.maxWillingnessToPay + 2 * current.consumerPrice) / 3),
      width: x(q) - x(0),
      height: y(current.consumerPrice) - y(params.maxWillingnessToPay)
    },
    producerLabel: {
      x: x(q / 3),
      y: y((params.supplyIntercept + 2 * current.producerPrice) / 3),
      width: x(q) - x(0),
      height: Math.abs(y(params.supplyIntercept) - y(current.producerPrice))
    },
    taxLabel: {
      x: x(q / 2),
      y: y((current.consumerPrice + current.producerPrice) / 2),
      width: x(q) - x(0),
      height: y(current.producerPrice) - y(current.consumerPrice)
    },
    dwlLabel: {
      x: x((2 * q + q0) / 3),
      y: y(
        (current.consumerPrice + current.producerPrice + current.priceBeforeTax) / 3
      ),
      width: x(q0) - x(q),
      height: y(current.producerPrice) - y(current.consumerPrice)
    }
  };
});

const activeAreaOutline = computed(() => {
  if (!detailOpen.value) {
    return "";
  }

  const areas: Record<string, string> = {
    "consumer-surplus": chartGeometry.value.consumerSurplus,
    "producer-surplus": chartGeometry.value.producerSurplus,
    "tax-revenue": chartGeometry.value.taxRevenue,
    "deadweight-loss": chartGeometry.value.deadweightLoss
  };

  return areas[highlight.value] ?? "";
});

const preTaxConsumerSurplus = computed(
  () =>
    0.5 *
    (params.maxWillingnessToPay - solution.value.priceBeforeTax) *
    solution.value.quantityBeforeTax
);

const preTaxProducerSurplus = computed(
  () =>
    0.5 *
    (solution.value.priceBeforeTax - params.supplyIntercept) *
    solution.value.quantityBeforeTax
);

const consumerShare = computed(() => solution.value.consumerIncidenceShare * 100);
const producerShare = computed(() => solution.value.producerIncidenceShare * 100);

const ledgerRows = computed(() => {
  const current = solution.value;
  const preTotal = current.totalSurplusBeforeTax;
  const postTotal = current.totalSurplusAfterTax;

  return [
    {
      label: "消费者剩余",
      values: [
        preTaxConsumerSurplus.value,
        current.consumerSurplus,
        current.consumerSurplus - preTaxConsumerSurplus.value
      ],
      tone: "cs" as const
    },
    {
      label: "生产者剩余",
      values: [
        preTaxProducerSurplus.value,
        current.producerSurplus,
        current.producerSurplus - preTaxProducerSurplus.value
      ],
      tone: "ps" as const
    },
    {
      label: "税收收入",
      values: [0, current.taxRevenue, current.taxRevenue],
      tone: "tax" as const
    },
    {
      label: "无谓损失",
      values: [0, current.deadweightLoss, current.deadweightLoss],
      tone: "dwl" as const
    },
    {
      label: "总剩余",
      values: [preTotal, postTotal, postTotal - preTotal],
      tone: "total" as const,
      emphasis: true
    }
  ];
});

const accessibleRows = computed(() => {
  const current = solution.value;
  return [
    ["消费者价格 P_c", formatNumber(current.consumerPrice), "元"],
    ["生产者价格 P_p", formatNumber(current.producerPrice), "元"],
    ["税后数量 Q_t", formatNumber(current.quantityAfterTax), "单位"],
    ["税前数量 Q_0", formatNumber(current.quantityBeforeTax), "单位"],
    ["消费者剩余", formatNumber(current.consumerSurplus), "元"],
    ["生产者剩余", formatNumber(current.producerSurplus), "元"],
    ["税收收入", formatNumber(current.taxRevenue), "元"],
    ["无谓损失", formatNumber(current.deadweightLoss), "元"]
  ];
});

function reset() {
  Object.assign(params, DEFAULT_MARKET_TAX_PARAMS);
}
</script>

<template>
  <main id="main-content">
    <div class="scene-page">
      <SceneHeader :scene="scene" :params="params" />

      <div class="scene-workspace">
        <section class="chart-card" aria-labelledby="scene-title">
          <div class="chart-status-row">
            <span class="pill">{{ params.tax === 0 ? "无税" : `税额 ${params.tax} 元/单位` }}</span>
          </div>

          <div class="chart-frame">
            <svg
              viewBox="0 0 800 520"
              role="group"
              aria-labelledby="tax-svg-title"
              aria-describedby="tax-svg-desc"
            >
              <title id="tax-svg-title">线性供给需求模型中的从量税</title>
              <desc id="tax-svg-desc">
                蓝色需求曲线和橙色供给曲线相交于税前均衡。加入从量税后，交易量下降，消费者价格上升，
                生产者价格下降。图中标出消费者剩余、生产者剩余、税收收入和无谓损失。
              </desc>
              <defs>
                <pattern id="tax-dwl-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#6d7772" stroke-width="2" />
                </pattern>
              </defs>

              <g class="chart-grid" aria-hidden="true">
                <line
                  v-for="tick in yTicks"
                  :key="`y-${tick}`"
                  :x1="margin.left"
                  :x2="width - margin.right"
                  :y1="yScale(tick)"
                  :y2="yScale(tick)"
                />
                <line
                  v-for="tick in xTicks"
                  :key="`x-${tick}`"
                  :x1="xScale(tick)"
                  :x2="xScale(tick)"
                  :y1="margin.top"
                  :y2="height - margin.bottom"
                />
              </g>

              <g class="chart-axes" aria-hidden="true">
                <line :x1="margin.left" :x2="width - margin.right" :y1="height - margin.bottom" :y2="height - margin.bottom" />
                <line :x1="margin.left" :x2="margin.left" :y1="margin.top" :y2="height - margin.bottom" />
                <text
                  v-for="tick in xTicks"
                  :key="`xt-${tick}`"
                  :x="xScale(tick)"
                  :y="height - margin.bottom + 22"
                  text-anchor="middle"
                >
                  {{ tick }}
                </text>
                <text
                  v-for="tick in yTicks"
                  :key="`yt-${tick}`"
                  :x="margin.left - 12"
                  :y="yScale(tick) + 4"
                  text-anchor="end"
                >
                  {{ tick }}
                </text>
                <text class="svg-math-var" font-style="italic" :x="width - margin.right + 12" :y="height - margin.bottom + 5">Q</text>
                <text class="svg-math-var" font-style="italic" :x="margin.left - 7" :y="margin.top - 17">P</text>
              </g>

              <path
                v-if="chartGeometry.deadweightLoss"
                :d="chartGeometry.deadweightLoss"
                class="chart-area dwl-area"
                :class="{ 'is-active': detailOpen && highlight === 'deadweight-loss' }"
                data-chart-object="deadweight-loss"
                data-chart-shape="deadweight-loss"
                role="button"
                tabindex="0"
                :aria-label="`无谓损失区域，${formatNumber(solution.deadweightLoss)} 元`"
                :aria-pressed="detailOpen && highlight === 'deadweight-loss'"
                :aria-expanded="detailOpen && highlight === 'deadweight-loss'"
                aria-controls="tax-object-inspector"
                @focus="highlight = 'deadweight-loss'"
                @click="openDetails('deadweight-loss')"
                @keydown.enter.prevent="openDetails('deadweight-loss')"
                @keyup.space.prevent="openDetails('deadweight-loss')"
              />
              <path
                v-if="chartGeometry.consumerSurplus"
                :d="chartGeometry.consumerSurplus"
                class="chart-area cs-area"
                :class="{ 'is-active': detailOpen && highlight === 'consumer-surplus' }"
                data-chart-object="consumer-surplus"
                data-chart-shape="consumer-surplus"
                role="button"
                tabindex="0"
                :aria-label="`消费者剩余区域，${formatNumber(solution.consumerSurplus)} 元`"
                :aria-pressed="detailOpen && highlight === 'consumer-surplus'"
                :aria-expanded="detailOpen && highlight === 'consumer-surplus'"
                aria-controls="tax-object-inspector"
                @focus="highlight = 'consumer-surplus'"
                @click="openDetails('consumer-surplus')"
                @keydown.enter.prevent="openDetails('consumer-surplus')"
                @keyup.space.prevent="openDetails('consumer-surplus')"
              />
              <path
                v-if="chartGeometry.producerSurplus"
                :d="chartGeometry.producerSurplus"
                class="chart-area ps-area"
                :class="{ 'is-active': detailOpen && highlight === 'producer-surplus' }"
                data-chart-object="producer-surplus"
                data-chart-shape="producer-surplus"
                role="button"
                tabindex="0"
                :aria-label="`生产者剩余区域，${formatNumber(solution.producerSurplus)} 元`"
                :aria-pressed="detailOpen && highlight === 'producer-surplus'"
                :aria-expanded="detailOpen && highlight === 'producer-surplus'"
                aria-controls="tax-object-inspector"
                @focus="highlight = 'producer-surplus'"
                @click="openDetails('producer-surplus')"
                @keydown.enter.prevent="openDetails('producer-surplus')"
                @keyup.space.prevent="openDetails('producer-surplus')"
              />
              <path
                v-if="chartGeometry.taxRevenue"
                :d="chartGeometry.taxRevenue"
                class="chart-area tax-area"
                :class="{ 'is-active': detailOpen && highlight === 'tax-revenue' }"
                data-chart-object="tax-revenue"
                data-chart-shape="tax-revenue"
                role="button"
                tabindex="0"
                :aria-label="`税收收入区域，${formatNumber(solution.taxRevenue)} 元`"
                :aria-pressed="detailOpen && highlight === 'tax-revenue'"
                :aria-expanded="detailOpen && highlight === 'tax-revenue'"
                aria-controls="tax-object-inspector"
                @focus="highlight = 'tax-revenue'"
                @click="openDetails('tax-revenue')"
                @keydown.enter.prevent="openDetails('tax-revenue')"
                @keyup.space.prevent="openDetails('tax-revenue')"
              />

              <g v-if="solution.feasible" class="price-guides" aria-hidden="true">
                <line
                  :x1="margin.left"
                  :x2="chartGeometry.consumerX"
                  :y1="chartGeometry.consumerY"
                  :y2="chartGeometry.consumerY"
                />
                <line
                  :x1="margin.left"
                  :x2="chartGeometry.consumerX"
                  :y1="chartGeometry.producerY"
                  :y2="chartGeometry.producerY"
                />
              </g>

              <path :d="demandLine ?? ''" class="curve demand-line" />
              <path :d="supplyLine ?? ''" class="curve supply-line" />

              <line
                class="baseline-line"
                :x1="chartGeometry.equilibriumX"
                :x2="chartGeometry.equilibriumX"
                :y1="chartGeometry.equilibriumY"
                :y2="height - margin.bottom"
              />
              <line
                v-if="showAreaLabels && solution.feasible"
                class="wedge-line"
                :x1="chartGeometry.consumerX"
                :x2="chartGeometry.consumerX"
                :y1="chartGeometry.consumerY"
                :y2="chartGeometry.producerY"
              />

              <path
                v-if="activeAreaOutline"
                :d="activeAreaOutline"
                class="active-area-outline"
                aria-hidden="true"
              />

              <circle
                v-if="solution.feasible"
                class="post-point"
                :cx="chartGeometry.consumerX"
                :cy="chartGeometry.consumerY"
                r="5"
              />
              <circle
                v-if="solution.feasible"
                class="post-point"
                :cx="chartGeometry.consumerX"
                :cy="chartGeometry.producerY"
                r="5"
              />
              <circle
                class="equilibrium-point"
                :cx="chartGeometry.equilibriumX"
                :cy="chartGeometry.equilibriumY"
                r="5.5"
              />

              <g
                v-if="showAreaLabels && solution.feasible"
                class="area-callouts"
                aria-hidden="true"
              >
                <g
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'consumer-surplus' }"
                  :transform="`translate(${chartGeometry.consumerLabel.x} ${chartGeometry.consumerLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">CS</text>
                  <text
                    v-if="chartGeometry.consumerLabel.width > 76 && chartGeometry.consumerLabel.height > 38"
                    y="26"
                    class="area-value"
                    text-anchor="middle"
                  >
                    {{ formatNumber(solution.consumerSurplus) }} 元
                  </text>
                </g>
                <g
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'producer-surplus' }"
                  :transform="`translate(${chartGeometry.producerLabel.x} ${chartGeometry.producerLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">PS</text>
                  <text
                    v-if="chartGeometry.producerLabel.width > 76 && chartGeometry.producerLabel.height > 38"
                    y="26"
                    class="area-value"
                    text-anchor="middle"
                  >
                    {{ formatNumber(solution.producerSurplus) }} 元
                  </text>
                </g>
                <g
                  v-if="params.tax > 0"
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'tax-revenue' }"
                  :transform="`translate(${chartGeometry.taxLabel.x} ${chartGeometry.taxLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">税收收入</text>
                  <text
                    v-if="chartGeometry.taxLabel.width > 90 && chartGeometry.taxLabel.height > 32"
                    y="26"
                    class="area-value"
                    text-anchor="middle"
                  >
                    {{ formatNumber(solution.taxRevenue) }} 元
                  </text>
                </g>
                <g
                  v-if="solution.deadweightLoss > 0"
                  class="area-callout"
                  :class="{ 'is-active': highlight === 'deadweight-loss' }"
                  :transform="`translate(${chartGeometry.dwlLabel.x} ${chartGeometry.dwlLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">DWL</text>
                  <text
                    v-if="chartGeometry.dwlLabel.width > 52 && chartGeometry.dwlLabel.height > 36"
                    y="26"
                    class="area-value"
                    text-anchor="middle"
                  >
                    {{ formatNumber(solution.deadweightLoss) }} 元
                  </text>
                </g>
              </g>

              <g class="chart-labels">
                <text
                  v-if="solution.feasible && chartGeometry.taxLabel.width >= 110"
                  :x="chartGeometry.consumerX - 12"
                  :y="(chartGeometry.consumerY + chartGeometry.producerY) / 2 + 4"
                  text-anchor="end"
                  class="wedge-label"
                >
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`t = ${params.tax}`)"
                    :key="`t-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text :x="width - margin.right + 9" :y="yScale(params.maxWillingnessToPay) + 5" class="end-label demand-label">
                  D
                </text>
                <text :x="xScale(supplyEndPoint.q) + 9" :y="yScale(supplyEndPoint.p) - 5" class="end-label supply-label">
                  S
                </text>
              </g>

              <g v-if="!solution.feasible" class="empty-state">
                <rect x="220" y="196" width="360" height="92" rx="10" />
                <text x="400" y="234" text-anchor="middle">当前税额下无成交</text>
                <text x="400" y="258" text-anchor="middle" class="empty-state-small">
                  降低税额后重新观察均衡
                </text>
              </g>
            </svg>

            <ChartObjectInspector
              v-if="detailOpen"
              id="tax-object-inspector"
              v-model="highlight"
              :explanations="explanations"
              @close="detailOpen = false"
            />
          </div>

          <div class="chart-legend" aria-label="颜色图例">
            <div class="legend-items">
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--demand)" />需求 D</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--supply)" />供给 S</span>
            </div>
            <ChartLabelToggle v-model="showAreaLabels" />
          </div>

          <div class="formula-row" aria-label="公式与图形联动">
            <FormulaChip
              formula-id="taxConsumerSurplus"
              label="消费者剩余"
              tone="cs"
              :active="detailOpen && highlight === 'consumer-surplus'"
              :expanded="detailOpen && highlight === 'consumer-surplus'"
              controls="tax-object-inspector"
              @activate="openDetails('consumer-surplus')"
            />
            <FormulaChip
              formula-id="taxProducerSurplus"
              label="生产者剩余"
              tone="ps"
              :active="detailOpen && highlight === 'producer-surplus'"
              :expanded="detailOpen && highlight === 'producer-surplus'"
              controls="tax-object-inspector"
              @activate="openDetails('producer-surplus')"
            />
            <FormulaChip
              formula-id="taxRevenue"
              label="税收收入"
              tone="tax"
              :active="detailOpen && highlight === 'tax-revenue'"
              :expanded="detailOpen && highlight === 'tax-revenue'"
              controls="tax-object-inspector"
              @activate="openDetails('tax-revenue')"
            />
            <FormulaChip
              formula-id="taxDeadweightLoss"
              label="无谓损失"
              tone="dwl"
              :active="detailOpen && highlight === 'deadweight-loss'"
              :expanded="detailOpen && highlight === 'deadweight-loss'"
              controls="tax-object-inspector"
              @activate="openDetails('deadweight-loss')"
            />
          </div>

          <AccessibleDataTable
            caption="税收归宿图表数据"
            :columns="['项目', '数值', '单位']"
            :rows="accessibleRows"
          />
        </section>

        <aside class="scene-sidebar">
          <section class="control-card" aria-labelledby="tax-controls-title">
            <div class="card-heading">
              <div>
                <h2 id="tax-controls-title">参数设置</h2>
              </div>
              <button type="button" class="reset-button" @click="reset">
                <AppIcon name="reset" :size="13" />
                恢复默认值
              </button>
            </div>

            <div class="control-stack">
              <ParameterSlider
                v-model="params.maxWillingnessToPay"
                label="最高支付意愿 a"
                variable="a"
                :min="70"
                :max="120"
                :step="1"
                suffix=" 元"
                hint="需求曲线在价格轴上的截距。"
              />
              <ParameterSlider
                v-model="params.demandSlope"
                label="需求斜率 b"
                variable="b"
                :min="0.5"
                :max="2"
                :step="0.1"
                :precision="1"
                hint="需求曲线斜率的绝对值。"
              />
              <ParameterSlider
                v-model="params.supplyIntercept"
                label="供给截距 c"
                variable="c"
                :min="10"
                :max="40"
                :step="1"
                suffix=" 元"
                hint="供给曲线在价格轴上的截距。"
              />
              <ParameterSlider
                v-model="params.supplySlope"
                label="供给斜率 s"
                variable="s"
                :min="0.5"
                :max="2"
                :step="0.1"
                :precision="1"
                hint="供给曲线斜率的绝对值。"
              />
              <ParameterSlider
                v-model="params.tax"
                label="从量税 t"
                variable="t"
                :min="0"
                :max="30"
                :step="1"
                suffix=" 元"
                hint="每单位成交量征收的税额。"
              />
            </div>
          </section>

          <section class="content-card result-card" aria-labelledby="tax-results-title" aria-live="polite">
            <div class="card-heading">
              <div>
                <h2 id="tax-results-title">计算结果</h2>
              </div>
            </div>

            <dl class="result-grid">
              <div class="result-stat">
                <dt>消费者价格</dt>
                <dd>{{ formatNumber(solution.consumerPrice) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>生产者价格</dt>
                <dd>{{ formatNumber(solution.producerPrice) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>成交数量</dt>
                <dd>{{ formatNumber(solution.quantityAfterTax) }}<small>单位</small></dd>
              </div>
              <div class="result-stat">
                <dt>无谓损失</dt>
                <dd>{{ formatNumber(solution.deadweightLoss) }}<small>元</small></dd>
              </div>
            </dl>

            <div class="incidence">
              <div class="incidence-heading">
                <span>税负分担</span>
                <span>{{ formatNumber(consumerShare) }}% / {{ formatNumber(producerShare) }}%</span>
              </div>
              <div class="incidence-bar" aria-hidden="true">
                <span class="consumer-share" :style="{ width: `${consumerShare}%` }" />
                <span class="producer-share" :style="{ width: `${producerShare}%` }" />
              </div>
              <div class="incidence-labels">
                <span>消费者</span>
                <span>生产者</span>
              </div>
            </div>

            <p class="info-note">
              法定纳税人不决定经济归宿。税负更多落在需求或供给相对缺乏弹性的一方。
            </p>
          </section>
        </aside>
      </div>

      <div class="scene-lower">
        <section class="content-card compact-card">
          <p class="chart-kicker">核心结论</p>
          <h2>税负由相对弹性决定</h2>
          <p>
            需求或供给越缺乏弹性，对应一方承担的税负份额通常越大。
          </p>
          <div class="formula-proof">
            <FormulaText
              formula-id="taxIncidenceShares"
              label="消费者与生产者的税负分担"
              display
            />
            <p>其中 b 是需求反函数的斜率，s 是供给反函数的斜率。</p>
          </div>
        </section>

        <section class="content-card ledger-card">
          <div class="card-heading">
            <div>
              <h2>福利变化</h2>
              <p>比较税前、税后剩余、税收收入和净损失。</p>
            </div>
          </div>
          <WelfareLedger
            caption="税收前后的福利变化，单位：元"
            :columns="['税前', '税后', '变化']"
            :rows="ledgerRows"
          />
        </section>
      </div>

      <SceneLearningExtras
        scene-id="tax-incidence"
        @apply="Object.assign(params, $event)"
      />
      <SceneNextNav scene-id="tax-incidence" />
    </div>
  </main>
</template>

<style scoped>
.chart-kicker {
  margin: 0 0 7px;
  color: var(--tax);
  font-size: 12px;
  font-weight: 600;
}

.formula-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.chart-grid line {
  stroke: rgba(24, 24, 27, 0.08);
  stroke-width: 1;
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

.chart-area {
  cursor: pointer;
  opacity: 0.8;
  stroke: var(--area-stroke, transparent);
  stroke-width: 1.35;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  transition:
    opacity 150ms ease,
    stroke 150ms ease,
    stroke-width 150ms ease,
    filter 150ms ease;
}

.chart-area:hover,
.chart-area:focus-visible {
  opacity: 1;
  stroke: var(--area-ink, var(--forest));
  stroke-width: 2.6;
}

.chart-area.is-active {
  opacity: 1;
  stroke: var(--ink);
  stroke-width: 3;
  filter: drop-shadow(0 2px 3px rgba(24, 35, 31, 0.15));
}

.active-area-outline {
  fill: none;
  stroke: var(--ink);
  stroke-width: 3;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}

.cs-area {
  fill: var(--demand-soft);
  --area-ink: var(--demand);
  --area-stroke: rgba(50, 116, 173, 0.45);
}

.ps-area {
  fill: var(--supply-soft);
  --area-ink: var(--supply);
  --area-stroke: rgba(201, 109, 47, 0.45);
}

.tax-area {
  fill: var(--tax-soft);
  --area-ink: var(--tax);
  --area-stroke: rgba(121, 92, 174, 0.45);
}

.dwl-area {
  fill: url(#tax-dwl-hatch);
  --area-ink: var(--dwl);
  --area-stroke: rgba(109, 119, 114, 0.5);
}

.curve {
  fill: none;
  pointer-events: none;
  stroke-linecap: round;
  stroke-width: 3;
}

.demand-line {
  stroke: var(--demand);
}

.supply-line {
  stroke: var(--supply);
}

.baseline-line {
  stroke: rgba(24, 35, 31, 0.38);
  stroke-dasharray: 4 5;
  pointer-events: none;
}

.wedge-line {
  stroke: var(--tax);
  stroke-dasharray: 5 4;
  stroke-width: 2;
  pointer-events: none;
}

.price-guides line {
  stroke: rgba(24, 35, 31, 0.3);
  stroke-dasharray: 3 4;
  stroke-width: 1;
  pointer-events: none;
}

.equilibrium-point {
  fill: var(--ink);
  pointer-events: none;
}

.post-point {
  fill: var(--paper-strong);
  stroke: var(--ink);
  stroke-width: 2;
  pointer-events: none;
}

.end-label {
  font-size: 13px !important;
}

.demand-label {
  fill: var(--demand) !important;
}

.supply-label {
  fill: var(--supply) !important;
}

.wedge-label {
  fill: var(--tax) !important;
  font-size: 12px !important;
}

.area-callouts {
  pointer-events: none;
}

.area-callout text {
  paint-order: stroke;
  stroke: rgba(255, 252, 246, 0.92);
  stroke-linejoin: round;
  stroke-width: 3.5px;
  transition:
    fill 150ms ease,
    font-weight 150ms ease;
}

.area-callout .area-name {
  fill: var(--ink-soft);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 750;
  letter-spacing: 0.02em;
}

.area-callout .area-value {
  fill: var(--ink);
  font-family: var(--font-sans);
  font-size: 14px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.area-callout.is-active .area-name {
  fill: var(--area-ink, var(--forest));
}

.area-callout.is-active .area-value {
  fill: var(--forest);
}

.empty-state rect {
  fill: rgba(255, 253, 248, 0.96);
  stroke: var(--line);
}

.empty-state text {
  fill: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

.empty-state .empty-state-small {
  fill: var(--muted);
  font-size: 12px;
  font-weight: 500;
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

.incidence {
  margin-top: 16px;
}

.incidence-heading,
.incidence-labels {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
}

.incidence-heading {
  margin-bottom: 7px;
  color: var(--ink-soft);
  font-weight: 600;
}

.incidence-bar {
  display: flex;
  overflow: hidden;
  height: 11px;
  border-radius: 999px;
}

.consumer-share {
  background: var(--demand);
}

.producer-share {
  background: var(--supply);
}

.incidence-labels {
  margin-top: 5px;
}

.result-card .info-note {
  margin: 18px 0 0;
}

.compact-card h2 {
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

.ledger-card {
  padding: 14px;
}

.ledger-card .card-heading p {
  font-size: 13px;
}

@media (max-width: 640px) {
  .formula-row {
    grid-template-columns: 1fr;
    padding: 0;
  }

  .chart-frame > svg {
    min-height: 330px;
  }

  .chart-instruction {
    display: none;
  }

  .chart-legend {
    justify-content: space-between;
  }
}
</style>
