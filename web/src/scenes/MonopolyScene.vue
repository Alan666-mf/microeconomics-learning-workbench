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
import { buildMonopolyExplanations } from "@/content/monopolyExplanations";
import { getScene } from "@/data/scenes";
import {
  DEFAULT_MONOPOLY_PARAMS,
  solveMonopoly,
  type MonopolyParams
} from "@/engine/monopoly";
import { useProfileStore } from "@/stores/profile";
import { formatNumber } from "@/utils/format";
import { queryNumber, useSceneQuery } from "@/utils/sceneUrl";
import { parseSvgMath } from "@/utils/svgMathLabel";

const scene = getScene("monopoly");
const route = useRoute();
const profile = useProfileStore();

const params = reactive<MonopolyParams>({
  demandIntercept: queryNumber(route.query.a, DEFAULT_MONOPOLY_PARAMS.demandIntercept, 60, 120),
  demandSlope: queryNumber(route.query.b, DEFAULT_MONOPOLY_PARAMS.demandSlope, 0.5, 2),
  marginalCost: queryNumber(route.query.c, DEFAULT_MONOPOLY_PARAMS.marginalCost, 10, 40)
});

useSceneQuery(scene.path, () => ({
  a: params.demandIntercept,
  b: params.demandSlope,
  c: params.marginalCost
}));

const solution = computed(() => solveMonopoly(params));
const explanations = computed(() =>
  buildMonopolyExplanations(params, solution.value)
);
const highlight = ref("profit");
const detailOpen = ref(false);
const showAreaLabels = ref(profile.preferences.showChartLabels);

function openDetails(objectId: string) {
  highlight.value = objectId;
  detailOpen.value = true;
}

const width = 800;
const height = 520;
const margin = { top: 34, right: 34, bottom: 54, left: 66 };

const xMax = computed(() => 220);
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

const demandLine = computed(() =>
  line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => yScale.value(point.p))([
    { q: 0, p: params.demandIntercept },
    {
      q: Math.min(xMax.value, params.demandIntercept / params.demandSlope),
      p: Math.max(
        0,
        params.demandIntercept -
          params.demandSlope *
            Math.min(xMax.value, params.demandIntercept / params.demandSlope)
      )
    }
  ])
);

const marginalRevenueLine = computed(() => {
  const endQuantity = Math.min(xMax.value, params.demandIntercept / (2 * params.demandSlope));
  return line<{ q: number; p: number }>()
    .x((point) => xScale.value(point.q))
    .y((point) => yScale.value(point.p))([
    { q: 0, p: params.demandIntercept },
    {
      q: endQuantity,
      p: Math.max(0, params.demandIntercept - 2 * params.demandSlope * endQuantity)
    }
  ]);
});

const chartGeometry = computed(() => {
  const current = solution.value;
  const x = (value: number) => xScale.value(value);
  const y = (value: number) => yScale.value(value);
  const qm = current.monopolyQuantity;
  const qc = current.competitiveQuantity;

  return {
    consumerSurplus: `M ${x(0)} ${y(current.monopolyPrice)} L ${x(0)} ${y(params.demandIntercept)} L ${x(qm)} ${y(current.monopolyPrice)} Z`,
    profit: `M ${x(0)} ${y(params.marginalCost)} L ${x(0)} ${y(current.monopolyPrice)} L ${x(qm)} ${y(current.monopolyPrice)} L ${x(qm)} ${y(params.marginalCost)} Z`,
    deadweightLoss: `M ${x(qm)} ${y(current.monopolyPrice)} L ${x(qc)} ${y(params.marginalCost)} L ${x(qm)} ${y(params.marginalCost)} Z`,
    monopolyX: x(qm),
    monopolyY: y(current.monopolyPrice),
    monopolyCostY: y(params.marginalCost),
    competitiveX: x(qc),
    competitiveY: y(params.marginalCost),
    consumerLabel: {
      x: x(qm / 3),
      y: y((params.demandIntercept + 2 * current.monopolyPrice) / 3),
      width: x(qm) - x(0),
      height: y(current.monopolyPrice) - y(params.demandIntercept)
    },
    profitLabel: {
      x: x(qm / 2),
      y: y((current.monopolyPrice + params.marginalCost) / 2),
      width: x(qm) - x(0),
      height: y(params.marginalCost) - y(current.monopolyPrice)
    },
    dwlLabel: {
      x: x((2 * qm + qc) / 3),
      y: y((current.monopolyPrice + 2 * params.marginalCost) / 3),
      width: x(qc) - x(qm),
      height: y(params.marginalCost) - y(current.monopolyPrice)
    }
  };
});

const activeAreaOutline = computed(() => {
  if (!detailOpen.value) {
    return "";
  }

  const areas: Record<string, string> = {
    "consumer-surplus": chartGeometry.value.consumerSurplus,
    profit: chartGeometry.value.profit,
    "deadweight-loss": chartGeometry.value.deadweightLoss
  };

  return areas[highlight.value] ?? "";
});

const ledgerRows = computed(() => {
  const current = solution.value;
  return [
    {
      label: "消费者剩余",
      values: [
        current.competitiveTotalSurplus,
        current.consumerSurplus,
        current.consumerSurplus - current.competitiveTotalSurplus
      ],
      tone: "cs" as const
    },
    {
      label: "经济利润",
      values: [0, current.profit, current.profit],
      tone: "profit" as const
    },
    {
      label: "无谓损失",
      values: [0, current.deadweightLoss, current.deadweightLoss],
      tone: "dwl" as const
    },
    {
      label: "总剩余",
      values: [
        current.competitiveTotalSurplus,
        current.totalSurplus,
        current.totalSurplus - current.competitiveTotalSurplus
      ],
      tone: "total" as const,
      emphasis: true
    }
  ];
});

const accessibleRows = computed(() => {
  const current = solution.value;
  return [
    ["垄断产量 Q_m", formatNumber(current.monopolyQuantity), "单位"],
    ["垄断价格 P_m", formatNumber(current.monopolyPrice), "元"],
    ["边际成本 MC", formatNumber(params.marginalCost), "元"],
    ["完全竞争产量 Q_c", formatNumber(current.competitiveQuantity), "单位"],
    ["消费者剩余", formatNumber(current.consumerSurplus), "元"],
    ["经济利润", formatNumber(current.profit), "元"],
    ["无谓损失", formatNumber(current.deadweightLoss), "元"],
    ["勒纳指数", formatNumber(current.lernerIndex, 3), ""]
  ];
});

function reset() {
  Object.assign(params, DEFAULT_MONOPOLY_PARAMS);
}
</script>

<template>
  <main id="main-content">
    <div class="scene-page">
      <SceneHeader :scene="scene" :params="params" />

      <div class="scene-workspace">
        <section class="chart-card" aria-labelledby="scene-title">
          <div class="chart-status-row">
            <span class="pill">勒纳指数 {{ formatNumber(solution.lernerIndex, 2) }}</span>
          </div>

          <div class="chart-frame">
            <svg
              viewBox="0 0 800 520"
              role="group"
              aria-labelledby="monopoly-svg-title"
              aria-describedby="monopoly-svg-desc"
            >
              <title id="monopoly-svg-title">线性需求下的垄断均衡</title>
              <desc id="monopoly-svg-desc">
                需求曲线向下倾斜，边际收益曲线以两倍斜率下降，边际成本为水平线。
                垄断者选择边际收益等于边际成本的产量，并沿需求曲线确定价格。
              </desc>
              <defs>
                <pattern id="monopoly-dwl-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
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
                :d="chartGeometry.deadweightLoss"
                class="chart-area dwl-area"
                :class="{ 'is-active': detailOpen && highlight === 'deadweight-loss' }"
                data-chart-object="deadweight-loss"
                data-chart-shape="deadweight-loss"
                role="button"
                tabindex="0"
                :aria-label="`垄断无谓损失区域，${formatNumber(solution.deadweightLoss)} 元`"
                :aria-pressed="detailOpen && highlight === 'deadweight-loss'"
                :aria-expanded="detailOpen && highlight === 'deadweight-loss'"
                aria-controls="monopoly-object-inspector"
                @focus="highlight = 'deadweight-loss'"
                @click="openDetails('deadweight-loss')"
                @keydown.enter.prevent="openDetails('deadweight-loss')"
                @keyup.space.prevent="openDetails('deadweight-loss')"
              />
              <path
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
                aria-controls="monopoly-object-inspector"
                @focus="highlight = 'consumer-surplus'"
                @click="openDetails('consumer-surplus')"
                @keydown.enter.prevent="openDetails('consumer-surplus')"
                @keyup.space.prevent="openDetails('consumer-surplus')"
              />
              <path
                :d="chartGeometry.profit"
                class="chart-area profit-area"
                :class="{ 'is-active': detailOpen && highlight === 'profit' }"
                data-chart-object="profit"
                data-chart-shape="profit"
                role="button"
                tabindex="0"
                :aria-label="`经济利润区域，${formatNumber(solution.profit)} 元`"
                :aria-pressed="detailOpen && highlight === 'profit'"
                :aria-expanded="detailOpen && highlight === 'profit'"
                aria-controls="monopoly-object-inspector"
                @focus="highlight = 'profit'"
                @click="openDetails('profit')"
                @keydown.enter.prevent="openDetails('profit')"
                @keyup.space.prevent="openDetails('profit')"
              />

              <path :d="demandLine ?? ''" class="curve demand-line" />
              <path :d="marginalRevenueLine ?? ''" class="curve mr-line" />
              <line
                class="curve mc-line"
                :x1="margin.left"
                :x2="width - margin.right"
                :y1="yScale(params.marginalCost)"
                :y2="yScale(params.marginalCost)"
              />

              <line
                class="guide-line"
                :x1="chartGeometry.monopolyX"
                :x2="chartGeometry.monopolyX"
                :y1="chartGeometry.monopolyY"
                :y2="height - margin.bottom"
              />
              <line
                class="guide-line"
                :x1="margin.left"
                :x2="chartGeometry.monopolyX"
                :y1="chartGeometry.monopolyY"
                :y2="chartGeometry.monopolyY"
              />
              <line
                class="benchmark-line"
                :x1="chartGeometry.competitiveX"
                :x2="chartGeometry.competitiveX"
                :y1="chartGeometry.competitiveY"
                :y2="height - margin.bottom"
              />

              <path
                v-if="activeAreaOutline"
                :d="activeAreaOutline"
                class="active-area-outline"
                aria-hidden="true"
              />

              <circle class="monopoly-point" :cx="chartGeometry.monopolyX" :cy="chartGeometry.monopolyY" r="5.5" />
              <circle class="benchmark-point" :cx="chartGeometry.competitiveX" :cy="chartGeometry.competitiveY" r="5" />

              <g v-if="showAreaLabels" class="area-callouts" aria-hidden="true">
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
                  :class="{ 'is-active': highlight === 'profit' }"
                  :transform="`translate(${chartGeometry.profitLabel.x} ${chartGeometry.profitLabel.y})`"
                >
                  <text class="area-name" text-anchor="middle">经济利润</text>
                  <text
                    v-if="chartGeometry.profitLabel.width > 90 && chartGeometry.profitLabel.height > 32"
                    y="26"
                    class="area-value"
                    text-anchor="middle"
                  >
                    {{ formatNumber(solution.profit) }} 元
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
                <text :x="chartGeometry.monopolyX + 8" :y="chartGeometry.monopolyY - 10" class="point-label">
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`P_m = ${formatNumber(solution.monopolyPrice)}`)"
                    :key="`pm-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text :x="chartGeometry.competitiveX - 8" :y="chartGeometry.competitiveY + 20" text-anchor="end" class="benchmark-label">
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`Q_c = ${formatNumber(solution.competitiveQuantity)}`)"
                    :key="`qc-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text :x="width - margin.right + 9" :y="yScale(params.demandIntercept) + 5" class="end-label demand-label">
                  D
                </text>
                <text :x="width - margin.right - 14" :y="yScale(10) - 8" class="end-label mr-label">
                  MR
                </text>
                <text
                  :x="width - margin.right - 4"
                  :y="yScale(params.marginalCost) - 7"
                  text-anchor="end"
                  class="end-label mc-label"
                >
                  MC
                </text>
              </g>
            </svg>

            <ChartObjectInspector
              v-if="detailOpen"
              id="monopoly-object-inspector"
              v-model="highlight"
              :explanations="explanations"
              @close="detailOpen = false"
            />
          </div>

          <div class="chart-legend" aria-label="颜色图例">
            <div class="legend-items">
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--demand)" />需求 D</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--coral)" />边际收益 MR</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--supply)" />边际成本 MC</span>
            </div>
            <ChartLabelToggle v-model="showAreaLabels" />
          </div>

          <div class="formula-row" aria-label="公式与图形联动">
            <FormulaChip
              formula-id="monopolyMarginalRevenue"
              label="边际收益曲线"
              tone="mr"
              :active="detailOpen && highlight === 'profit'"
              :expanded="detailOpen && highlight === 'profit'"
              controls="monopoly-object-inspector"
              @activate="openDetails('profit')"
            />
            <FormulaChip
              formula-id="monopolyProfitMaximum"
              label="利润最大化"
              tone="profit"
              :active="detailOpen && highlight === 'profit'"
              :expanded="detailOpen && highlight === 'profit'"
              controls="monopoly-object-inspector"
              @activate="openDetails('profit')"
            />
            <FormulaChip
              formula-id="monopolyConsumerSurplus"
              label="消费者剩余"
              tone="cs"
              :active="detailOpen && highlight === 'consumer-surplus'"
              :expanded="detailOpen && highlight === 'consumer-surplus'"
              controls="monopoly-object-inspector"
              @activate="openDetails('consumer-surplus')"
            />
            <FormulaChip
              formula-id="monopolyProfit"
              label="经济利润"
              tone="profit"
              :active="detailOpen && highlight === 'profit'"
              :expanded="detailOpen && highlight === 'profit'"
              controls="monopoly-object-inspector"
              @activate="openDetails('profit')"
            />
            <FormulaChip
              formula-id="monopolyDeadweightLoss"
              label="无谓损失"
              tone="dwl"
              :active="detailOpen && highlight === 'deadweight-loss'"
              :expanded="detailOpen && highlight === 'deadweight-loss'"
              controls="monopoly-object-inspector"
              @activate="openDetails('deadweight-loss')"
            />
          </div>

          <AccessibleDataTable
            caption="垄断图表数据"
            :columns="['项目', '数值', '单位']"
            :rows="accessibleRows"
          />
        </section>

        <aside class="scene-sidebar">
          <section class="control-card" aria-labelledby="monopoly-controls-title">
            <div class="card-heading">
              <div>
                <h2 id="monopoly-controls-title">参数设置</h2>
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
                hint="需求曲线斜率的绝对值，同时决定边际收益的斜率。"
              />
              <ParameterSlider
                v-model="params.marginalCost"
                label="边际成本 MC"
                variable="MC"
                :min="10"
                :max="40"
                :step="1"
                suffix=" 元"
                hint="假设每增加一单位产量的成本不变。"
              />
            </div>
          </section>

          <section class="content-card result-card" aria-labelledby="monopoly-results-title" aria-live="polite">
            <div class="card-heading">
              <div>
                <h2 id="monopoly-results-title">计算结果</h2>
              </div>
            </div>

            <dl class="result-grid">
              <div class="result-stat">
                <dt>垄断价格</dt>
                <dd>{{ formatNumber(solution.monopolyPrice) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>垄断产量</dt>
                <dd>{{ formatNumber(solution.monopolyQuantity) }}<small>单位</small></dd>
              </div>
              <div class="result-stat">
                <dt>经济利润</dt>
                <dd>{{ formatNumber(solution.profit) }}<small>元</small></dd>
              </div>
              <div class="result-stat">
                <dt>无谓损失</dt>
                <dd>{{ formatNumber(solution.deadweightLoss) }}<small>元</small></dd>
              </div>
            </dl>

            <div class="markup-box">
              <div>
                <span>单位价格加成</span>
                <strong>{{ formatNumber(solution.markup) }} 元</strong>
              </div>
              <div>
                <span>需求价格弹性</span>
                <strong>{{ formatNumber(solution.demandElasticity, 2) }}</strong>
              </div>
            </div>

            <p class="info-note">
              勒纳指数为 {{ formatNumber(solution.lernerIndex, 2) }}，等于需求价格弹性绝对值的倒数。
            </p>
          </section>
        </aside>
      </div>

      <div class="scene-lower">
        <section class="content-card compact-card">
          <p class="chart-kicker">常见误区</p>
          <h2>经济利润不等于无谓损失</h2>
          <p>
            经济利润主要是消费者剩余向企业的转移。无谓损失来自产量低于完全竞争水平而未发生的交易。
          </p>
          <div class="formula-proof">
            <FormulaText
              formula-id="monopolyLerner"
              label="勒纳指数与需求弹性"
              display
            />
            <p>需求越有弹性，垄断者越难维持高加成。</p>
          </div>
        </section>

        <section class="content-card ledger-card">
          <div class="card-heading">
            <div>
              <h2>福利变化</h2>
              <p>以完全竞争为基准，比较剩余和利润。</p>
            </div>
          </div>
          <WelfareLedger
            caption="完全竞争与垄断的福利变化，单位：元"
            :columns="['竞争基准', '垄断', '变化']"
            :rows="ledgerRows"
          />
        </section>
      </div>

      <SceneLearningExtras
        scene-id="monopoly"
        @apply="Object.assign(params, $event)"
      />
      <SceneNextNav scene-id="monopoly" />
    </div>
  </main>
</template>

<style scoped>
.chart-kicker {
  margin: 0 0 7px;
  color: var(--profit);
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

.profit-area {
  fill: var(--profit-soft);
  --area-ink: var(--profit);
  --area-stroke: rgba(49, 123, 95, 0.45);
}

.dwl-area {
  fill: url(#monopoly-dwl-hatch);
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

.mr-line {
  stroke: var(--coral);
}

.mc-line {
  stroke: var(--supply);
}

.guide-line,
.benchmark-line {
  stroke-dasharray: 4 5;
  stroke-width: 1.4;
  pointer-events: none;
}

.guide-line {
  stroke: rgba(24, 35, 31, 0.45);
}

.benchmark-line {
  stroke: var(--profit);
}

.monopoly-point {
  fill: var(--ink);
}

.benchmark-point {
  fill: var(--paper-strong);
  stroke: var(--profit);
  stroke-width: 2;
}

.end-label {
  font-size: 13px !important;
}

.demand-label {
  fill: var(--demand) !important;
}

.mr-label {
  fill: var(--coral) !important;
}

.mc-label {
  fill: var(--supply) !important;
}

.point-label,
.benchmark-label {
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
}

.area-callout .area-name {
  fill: var(--ink-soft);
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

.area-callout.is-active .area-name {
  fill: var(--forest);
}

.benchmark-label {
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

.markup-box {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--line);
}

.markup-box div {
  display: grid;
  gap: 3px;
}

.markup-box span {
  color: var(--muted);
  font-size: 12px;
}

.markup-box strong {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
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

@media (min-width: 641px) and (max-width: 900px) {
  .formula-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
