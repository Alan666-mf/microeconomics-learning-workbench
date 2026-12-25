<script setup lang="ts">
import { computed, reactive, ref } from "vue";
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
import { buildConsumerChoiceExplanations } from "@/content/consumerChoiceExplanations";
import { getScene } from "@/data/scenes";
import {
  DEFAULT_CONSUMER_CHOICE_PARAMS,
  indifferenceY,
  solveConsumerChoice,
  type ConsumerChoiceParams
} from "@/engine/consumerChoice";
import { useProfileStore } from "@/stores/profile";
import { formatNumber } from "@/utils/format";
import { queryNumber, useSceneQuery } from "@/utils/sceneUrl";
import { parseSvgMath } from "@/utils/svgMathLabel";

const scene = getScene("consumer-choice");
const route = useRoute();
const profile = useProfileStore();

const params = reactive<ConsumerChoiceParams>({
  income: queryNumber(route.query.i, DEFAULT_CONSUMER_CHOICE_PARAMS.income, 70, 200),
  priceX: queryNumber(route.query.px, DEFAULT_CONSUMER_CHOICE_PARAMS.priceX, 1, 8),
  priceY: queryNumber(route.query.py, DEFAULT_CONSUMER_CHOICE_PARAMS.priceY, 1, 8),
  alpha: queryNumber(route.query.a, DEFAULT_CONSUMER_CHOICE_PARAMS.alpha, 0.2, 0.8)
});

useSceneQuery(scene.path, () => ({
  i: params.income,
  px: params.priceX,
  py: params.priceY,
  a: params.alpha
}));

const solution = computed(() => solveConsumerChoice(params));
const explanations = computed(() =>
  buildConsumerChoiceExplanations(params, solution.value)
);
const highlight = ref("tangency");
const detailOpen = ref(false);
const showAreaLabels = ref(profile.preferences.showChartLabels);

function openDetails(objectId: string) {
  highlight.value = objectId;
  detailOpen.value = true;
}

const width = 800;
const height = 520;
const margin = { top: 34, right: 34, bottom: 54, left: 66 };

const xMax = computed(() => 170);
const yMax = computed(() => 170);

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

const budgetXIntercept = computed(() => params.income / params.priceX);
const budgetYIntercept = computed(() => params.income / params.priceY);

const budgetLine = computed(() =>
  line<{ x: number; y: number }>()
    .x((point) => xScale.value(point.x))
    .y((point) => yScale.value(point.y))([
    { x: 0, y: budgetYIntercept.value },
    { x: budgetXIntercept.value, y: 0 }
  ])
);

function indifferencePath(utility: number): string | null {
  const generator = line<{ x: number; y: number }>()
    .x((point) => xScale.value(point.x))
    .y((point) => yScale.value(point.y));
  const points = range(0.2, xMax.value, xMax.value / 120)
    .map((x) => ({
      x,
      y: indifferenceY(x, utility, params.alpha)
    }))
    .filter(
      (point) =>
        Number.isFinite(point.y) &&
        point.y >= 0 &&
        point.y <= yMax.value * 1.08
    );

  return points.length > 1 ? generator(points) : null;
}

const optimumIndifference = computed(() =>
  indifferencePath(solution.value.utility)
);
const lowerIndifference = computed(() =>
  indifferencePath(solution.value.utility * 0.55)
);
const higherIndifference = computed(() =>
  indifferencePath(solution.value.utility * 1.45)
);

const chartGeometry = computed(() => {
  const x = (value: number) => xScale.value(value);
  const y = (value: number) => yScale.value(value);
  const optimalX = solution.value.optimalX;
  const optimalY = solution.value.optimalY;
  const optimalPixelX = x(optimalX);
  const affordableOnLeft = optimalPixelX < width / 2;

  return {
    affordableSet: `M ${x(0)} ${y(0)} L ${x(budgetXIntercept.value)} ${y(0)} L ${x(0)} ${y(budgetYIntercept.value)} Z`,
    optimalX: optimalPixelX,
    optimalY: y(optimalY),
    affordableLabelX: affordableOnLeft
      ? width - margin.right - 24
      : margin.left + 24,
    affordableLabelAnchor: affordableOnLeft ? "end" : "start"
  };
});

const activeAreaOutline = computed(() =>
  detailOpen.value && highlight.value === "affordable-set"
    ? chartGeometry.value.affordableSet
    : ""
);

const accessibleRows = computed(() => {
  const current = solution.value;
  return [
    ["收入 I", formatNumber(params.income), "元"],
    ["x 价格 P_x", formatNumber(params.priceX, 2), "元"],
    ["y 价格 P_y", formatNumber(params.priceY, 2), "元"],
    ["最优 x 数量", formatNumber(current.optimalX), "单位"],
    ["最优 y 数量", formatNumber(current.optimalY), "单位"],
    ["效用 U", formatNumber(current.utility, 2), ""],
    ["MRS", formatNumber(current.marginalRateOfSubstitution, 2), ""],
    ["价格比 P_x/P_y", formatNumber(current.priceRatio, 2), ""]
  ];
});

function reset() {
  Object.assign(params, DEFAULT_CONSUMER_CHOICE_PARAMS);
}
</script>

<template>
  <main id="main-content">
    <div class="scene-page">
      <SceneHeader :scene="scene" :params="params" />

      <div class="scene-workspace">
        <section class="chart-card" aria-labelledby="scene-title">
          <div class="chart-status-row">
            <span class="pill">
              <span>MRS = <em>P</em><sub>x</sub> / <em>P</em><sub>y</sub> = {{ formatNumber(solution.priceRatio, 2) }}</span>
            </span>
          </div>

          <div class="chart-frame">
            <svg
              viewBox="0 0 800 520"
              role="group"
              aria-labelledby="consumer-svg-title"
              aria-describedby="consumer-svg-desc"
            >
              <title id="consumer-svg-title">消费者均衡与预算约束</title>
              <desc id="consumer-svg-desc">
                预算线连接商品 x 与商品 y 的最大可购买数量。无差异曲线与预算线相切处
                是效用最大化的消费组合。图中同时标出最优 x 与最优 y 数量。
              </desc>
              <defs>
                <clipPath id="consumer-plot-clip">
                  <rect
                    :x="margin.left"
                    :y="margin.top"
                    :width="width - margin.left - margin.right"
                    :height="height - margin.top - margin.bottom"
                  />
                </clipPath>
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
                <text class="svg-math-var" font-style="italic" :x="width - margin.right + 12" :y="height - margin.bottom + 5">x</text>
                <text class="svg-math-var" font-style="italic" :x="margin.left - 7" :y="margin.top - 17">y</text>
              </g>

              <g clip-path="url(#consumer-plot-clip)">
                <path
                  :d="chartGeometry.affordableSet"
                  class="chart-area affordable-area"
                  :class="{ 'is-active': highlight === 'affordable-set' }"
                  data-chart-object="affordable-set"
                  data-chart-shape="affordable-set"
                  role="button"
                  tabindex="0"
                  :aria-label="`可负担集合区域，预算 ${formatNumber(params.income)} 元`"
                  :aria-pressed="highlight === 'affordable-set'"
                  :aria-expanded="detailOpen && highlight === 'affordable-set'"
                  aria-controls="consumer-object-inspector"
                  @focus="highlight = 'affordable-set'"
                  @click="openDetails('affordable-set')"
                  @keydown.enter.prevent="openDetails('affordable-set')"
                  @keydown.space.prevent="openDetails('affordable-set')"
                />
                <path
                  v-if="lowerIndifference"
                  :d="lowerIndifference ?? ''"
                  class="curve ghost-curve"
                />
                <path
                  v-if="higherIndifference"
                  :d="higherIndifference ?? ''"
                  class="curve ghost-curve"
                />
                <path
                  :d="optimumIndifference ?? ''"
                  class="curve indifference-line"
                  :class="{ 'is-active': highlight === 'indifference-curve' }"
                  data-chart-object="indifference-curve"
                  data-chart-shape="indifference-curve"
                  role="button"
                  tabindex="0"
                  :aria-label="`当前最优选择对应的无差异曲线，效用 ${formatNumber(solution.utility, 1)}`"
                  :aria-pressed="highlight === 'indifference-curve'"
                  :aria-expanded="detailOpen && highlight === 'indifference-curve'"
                  aria-controls="consumer-object-inspector"
                  @focus="highlight = 'indifference-curve'"
                  @click="openDetails('indifference-curve')"
                  @keydown.enter.prevent="openDetails('indifference-curve')"
                  @keydown.space.prevent="openDetails('indifference-curve')"
                />
                <path
                  :d="budgetLine ?? ''"
                  class="curve budget-line"
                  :class="{ 'is-active': highlight === 'budget-line' }"
                  data-chart-object="budget-line"
                  data-chart-shape="budget-line"
                  role="button"
                  tabindex="0"
                  :aria-label="`预算线，斜率 ${formatNumber(solution.priceRatio, 2)}`"
                  :aria-pressed="highlight === 'budget-line'"
                  :aria-expanded="detailOpen && highlight === 'budget-line'"
                  aria-controls="consumer-object-inspector"
                  @focus="highlight = 'budget-line'"
                  @click="openDetails('budget-line')"
                  @keydown.enter.prevent="openDetails('budget-line')"
                  @keydown.space.prevent="openDetails('budget-line')"
                />
              </g>

              <line
                class="guide-line"
                :x1="chartGeometry.optimalX"
                :x2="chartGeometry.optimalX"
                :y1="chartGeometry.optimalY"
                :y2="height - margin.bottom"
              />
              <line
                class="guide-line"
                :x1="margin.left"
                :x2="chartGeometry.optimalX"
                :y1="chartGeometry.optimalY"
                :y2="chartGeometry.optimalY"
              />
              <path
                v-if="activeAreaOutline"
                :d="activeAreaOutline"
                class="active-area-outline"
                aria-hidden="true"
              />
              <circle
                class="optimum-point"
                :class="{ 'is-active': highlight === 'tangency' }"
                data-chart-object="tangency"
                data-chart-shape="tangency"
                :cx="chartGeometry.optimalX"
                :cy="chartGeometry.optimalY"
                r="6"
                role="button"
                tabindex="0"
                :aria-label="`最优消费组合，x ${formatNumber(solution.optimalX)}，y ${formatNumber(solution.optimalY)}`"
                :aria-pressed="highlight === 'tangency'"
                :aria-expanded="detailOpen && highlight === 'tangency'"
                aria-controls="consumer-object-inspector"
                @focus="highlight = 'tangency'"
                @click="openDetails('tangency')"
                @keydown.enter.prevent="openDetails('tangency')"
                @keyup.space.prevent="openDetails('tangency')"
              />

              <g
                v-if="showAreaLabels"
                class="area-callouts affordable-callout"
                :class="{ 'is-active': highlight === 'affordable-set' }"
                aria-hidden="true"
                :transform="`translate(${chartGeometry.affordableLabelX} ${height - margin.bottom - 78})`"
              >
                <text
                  class="area-name"
                  :text-anchor="chartGeometry.affordableLabelAnchor"
                >可负担集合</text>
                <text
                  y="26"
                  class="area-value"
                  :text-anchor="chartGeometry.affordableLabelAnchor"
                >
                  预算 {{ formatNumber(params.income) }} 元
                </text>
              </g>

              <g class="chart-labels">
                <text :x="margin.left + 14" :y="yScale(params.income / params.priceY) - 12" class="intercept-label">
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`I / P_y = ${formatNumber(params.income / params.priceY)}`)"
                    :key="`iy-${idx}`"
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
                  :x="xScale(params.income / params.priceX) - 8"
                  :y="height - margin.bottom - 12"
                  text-anchor="end"
                  class="intercept-label"
                >
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`I / P_x = ${formatNumber(params.income / params.priceX)}`)"
                    :key="`ix-${idx}`"
                    :class="[
                      seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                      seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                    ]"
                    :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                    :font-size="seg.fontSize"
                    :dy="seg.dy"
                  >{{ seg.text }}</tspan>
                </text>
                <text :x="chartGeometry.optimalX + 10" :y="chartGeometry.optimalY - 11" class="point-label">
                  ({{ formatNumber(solution.optimalX) }}, {{ formatNumber(solution.optimalY) }})
                </text>
                <text :x="width - margin.right - 18" :y="margin.top + 30" text-anchor="end" class="ic-label">
                  <tspan
                    v-for="(seg, idx) in parseSvgMath(`U = ${formatNumber(solution.utility, 1)}`)"
                    :key="`u-${idx}`"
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
              id="consumer-object-inspector"
              v-model="highlight"
              :explanations="explanations"
              @close="detailOpen = false"
            />
          </div>

          <div class="chart-legend" aria-label="颜色图例">
            <div class="legend-items">
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--forest)" />预算线</span>
              <span class="legend-item"><span class="legend-swatch" style="--swatch: var(--supply)" />无差异曲线</span>
            </div>
            <ChartLabelToggle v-model="showAreaLabels" />
          </div>

          <div class="formula-row" aria-label="公式与图形联动">
            <FormulaChip
              formula-id="consumerBudgetLine"
              label="预算约束"
              tone="budget"
              :active="detailOpen && highlight === 'budget-line'"
              :expanded="detailOpen && highlight === 'budget-line'"
              controls="consumer-object-inspector"
              @activate="openDetails('budget-line')"
            />
            <FormulaChip
              formula-id="consumerUtility"
              label="偏好"
              tone="ps"
              :active="detailOpen && highlight === 'indifference-curve'"
              :expanded="detailOpen && highlight === 'indifference-curve'"
              controls="consumer-object-inspector"
              @activate="openDetails('indifference-curve')"
            />
            <FormulaChip
              formula-id="consumerMrs"
              label="相切条件"
              tone="profit"
              :active="detailOpen && highlight === 'tangency'"
              :expanded="detailOpen && highlight === 'tangency'"
              controls="consumer-object-inspector"
              @activate="openDetails('tangency')"
            />
            <FormulaChip
              formula-id="consumerDemandX"
              label="最优 x"
              tone="profit"
              :active="detailOpen && highlight === 'tangency'"
              :expanded="detailOpen && highlight === 'tangency'"
              controls="consumer-object-inspector"
              @activate="openDetails('tangency')"
            />
          </div>

          <AccessibleDataTable
            caption="消费者均衡图表数据"
            :columns="['项目', '数值', '单位']"
            :rows="accessibleRows"
          />
        </section>

        <aside class="scene-sidebar">
          <section class="control-card" aria-labelledby="consumer-controls-title">
            <div class="card-heading">
              <div>
                <h2 id="consumer-controls-title">参数设置</h2>
              </div>
              <button type="button" class="reset-button" @click="reset">
                <AppIcon name="reset" :size="13" />
                恢复默认值
              </button>
            </div>

            <div class="control-stack">
              <ParameterSlider
                v-model="params.income"
                label="收入 I"
                variable="I"
                :min="70"
                :max="200"
                :step="1"
                suffix=" 元"
                hint="收入变化使预算线平行移动。"
              />
              <ParameterSlider
                v-model="params.priceX"
                label="x 的价格 Px"
                variable="Px"
                :min="1"
                :max="8"
                :step="0.1"
                :precision="1"
                suffix=" 元"
                hint="x 的价格变化使预算线绕 y 轴截距旋转。"
              />
              <ParameterSlider
                v-model="params.priceY"
                label="y 的价格 Py"
                variable="Py"
                :min="1"
                :max="8"
                :step="0.1"
                :precision="1"
                suffix=" 元"
                hint="y 的价格变化使预算线绕 x 轴截距旋转。"
              />
              <ParameterSlider
                v-model="params.alpha"
                label="偏好权重 α"
                variable="α"
                :min="0.2"
                :max="0.8"
                :step="0.05"
                :precision="2"
                hint="在 Cobb-Douglas 偏好中，α 同时是 x 的预算份额。"
              />
            </div>
          </section>

          <section class="content-card result-card" aria-labelledby="consumer-results-title" aria-live="polite">
            <div class="card-heading">
              <div>
                <h2 id="consumer-results-title">最优组合</h2>
              </div>
            </div>

            <dl class="result-grid">
              <div class="result-stat">
                <dt>最优 x</dt>
                <dd>{{ formatNumber(solution.optimalX) }}<small>单位</small></dd>
              </div>
              <div class="result-stat">
                <dt>最优 y</dt>
                <dd>{{ formatNumber(solution.optimalY) }}<small>单位</small></dd>
              </div>
              <div class="result-stat">
                <dt>效用 U</dt>
                <dd>{{ formatNumber(solution.utility, 1) }}</dd>
              </div>
              <div class="result-stat">
                <dt>MRS</dt>
                <dd>{{ formatNumber(solution.marginalRateOfSubstitution, 2) }}</dd>
              </div>
            </dl>

            <div class="equation-check">
              <span>价格比</span>
              <FormulaText formula-id="consumerPriceRatio" label="价格比 Px/Py" />
              <strong>{{ formatNumber(solution.priceRatio, 2) }}</strong>
            </div>

            <p class="info-note">
              两条曲线相切意味着主观交换率 MRS 与市场交换率 Px/Py 一致。只要二者不等，
              就还存在能提高效用的交换方向。
            </p>
          </section>
        </aside>
      </div>

      <div class="scene-lower">
        <section class="content-card compact-card">
          <p class="chart-kicker">相切条件</p>
          <h2>最优点的边际条件</h2>
          <p>
            无差异曲线的斜率表示消费者的边际替代率，预算线的斜率表示市场价格比。最优组合要求两者相等。
          </p>
          <div class="formula-proof">
            <FormulaText
              formula-id="consumerMrsExpanded"
              label="Cobb-Douglas 边际替代率"
              display
            />
            <p>该表达式适用于当前 Cobb-Douglas 偏好。</p>
          </div>
        </section>

        <section class="content-card share-card">
          <div class="card-heading">
            <div>
              <h2>预算份额</h2>
              <p>在这个特定偏好中，α 同时决定支出结构。</p>
            </div>
          </div>
          <div class="share-bar" aria-hidden="true">
            <span class="share-x" :style="{ width: `${params.alpha * 100}%` }" />
            <span class="share-y" :style="{ width: `${(1 - params.alpha) * 100}%` }" />
          </div>
          <div class="share-labels">
            <span>x 商品 {{ formatNumber(params.alpha * 100, 0) }}%</span>
            <span>y 商品 {{ formatNumber((1 - params.alpha) * 100, 0) }}%</span>
          </div>
          <p class="share-note">
            在 Cobb-Douglas 偏好下，收入翻倍时两种商品的最优数量都会翻倍。
          </p>
        </section>
      </div>

      <SceneLearningExtras
        scene-id="consumer-choice"
        @apply="Object.assign(params, $event)"
      />
      <SceneNextNav scene-id="consumer-choice" />
    </div>
  </main>
</template>

<style scoped>
.chart-kicker {
  margin: 0 0 7px;
  color: var(--coral);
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
  font-weight: 650;
}

.chart-area {
  cursor: pointer;
  opacity: 0.82;
  stroke: rgba(23, 63, 53, 0.32);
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
  stroke: var(--forest);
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

.affordable-area {
  fill: rgba(24, 24, 27, 0.05);
}

.curve {
  fill: none;
  stroke-linecap: round;
  stroke-width: 3;
}

.ghost-curve {
  stroke: var(--supply);
  stroke-width: 1.4;
  opacity: 0.17;
  pointer-events: none;
}

.indifference-line {
  cursor: pointer;
  stroke: var(--supply);
}

.indifference-line:hover,
.indifference-line:focus-visible,
.indifference-line.is-active {
  stroke-width: 4;
}

.budget-line {
  cursor: pointer;
  stroke: var(--forest);
}

.budget-line:hover,
.budget-line:focus-visible,
.budget-line.is-active {
  stroke-width: 4;
}

.guide-line {
  stroke: rgba(24, 35, 31, 0.4);
  stroke-dasharray: 4 5;
  pointer-events: none;
}

.optimum-point {
  fill: var(--profit);
  stroke: var(--paper-strong);
  stroke-width: 2.5;
  cursor: pointer;
}

.optimum-point:hover,
.optimum-point:focus-visible,
.optimum-point.is-active {
  r: 8;
}

.intercept-label,
.point-label,
.ic-label {
  font-size: 12px !important;
}

.point-label {
  fill: var(--profit) !important;
  font-weight: 750 !important;
}

.ic-label {
  fill: var(--supply) !important;
}

.area-callouts {
  pointer-events: none;
}

.area-callouts text,
.area-callout text {
  paint-order: stroke;
  stroke: rgba(255, 252, 246, 0.92);
  stroke-linejoin: round;
  stroke-width: 3.5px;
}

.area-callouts .area-name,
.area-callout .area-name {
  fill: var(--forest);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 750;
}

.area-callouts .area-value,
.area-callout .area-value {
  fill: var(--ink);
  font-family: var(--font-sans);
  font-size: 14px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.area-callouts.is-active .area-name,
.area-callout.is-active .area-name {
  fill: var(--profit);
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

.equation-check {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.equation-check span {
  color: var(--muted);
}

.equation-check strong {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.result-card .info-note {
  margin: 18px 0 0;
}

.compact-card h2,
.share-card h2 {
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

.share-card {
  padding: 14px;
}

.share-card .card-heading {
  margin-bottom: 14px;
}

.share-bar {
  display: flex;
  overflow: hidden;
  height: 13px;
  border-radius: 999px;
}

.share-x {
  background: var(--forest);
}

.share-y {
  background: var(--supply);
}

.share-labels {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 7px;
  color: var(--muted);
  font-size: 12px;
}

.share-note {
  padding-top: 12px;
  margin: 14px 0 0;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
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
