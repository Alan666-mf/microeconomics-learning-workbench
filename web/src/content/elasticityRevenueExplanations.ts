import type { ChartObjectExplanation } from "./chartObjects";
import type {
  ElasticityRevenueParams,
  ElasticityRevenueSolution
} from "@/engine/elasticityRevenue";
import { formatNumber, formatTexNumber } from "@/utils/format";

function result(tex: string): string {
  return `${tex}\\ \\text{元}`;
}

export function buildElasticityRevenueExplanations(
  params: ElasticityRevenueParams,
  solution: ElasticityRevenueSolution
): ChartObjectExplanation[] {
  const a = formatTexNumber(params.demandIntercept);
  const b = formatTexNumber(params.demandSlope);
  const q = formatTexNumber(params.quantity);
  const p = formatTexNumber(solution.price);
  const tr = formatTexNumber(solution.totalRevenue);
  const elasticSign = solution.elasticity < 0 ? "" : "+";

  return [
    {
      id: "elastic-region",
      label: "富有弹性区间",
      tone: "demand",
      kind: "line",
      metricLabel: "区间判定",
      valueText: "|ε_d| > 1",
      note: "价格较高，数量较少",
      summary:
        "需求曲线上价格高于单位弹性点的区间。该区间内降价会提高总收益。",
      boundaries: [
        `价格范围：${formatNumber(solution.unitPrice)} 元到需求截距 ${formatNumber(params.demandIntercept)} 元。`,
        `数量范围：0 到单位弹性数量 ${formatNumber(solution.unitQuantity)}。`,
        "在该区间内需求价格弹性的绝对值大于 1。",
      ],
      formula: {
        label: "点价格弹性",
        formulaId: "elasticityPoint",
        substitutionTex: `\\varepsilon_d=-\\frac{1}{${b}}\\times\\frac{P}{Q}`,
        resultTex: `|\\varepsilon_d|>1`,
        note: "价格上升 1% 时，需求量下降超过 1%。",
      },
      symbols: [
        {
          symbolTex: "a",
          meaning: "需求截距",
          valueText: `${formatNumber(params.demandIntercept)} 元`,
        },
        {
          symbolTex: "b",
          meaning: "需求反函数斜率",
          valueText: formatNumber(params.demandSlope, 1),
        },
      ],
      insight:
        "在富有弹性区间，降价带来的数量增长足以抵消单价下降，总收益上升；提价会降低总收益。",
      caveat:
        "富有弹性不等于曲线更陡。点弹性取决于曲线斜率和当前价格与数量的比值。",
    },
    {
      id: "unit-elasticity",
      label: "单位弹性点",
      tone: "profit",
      kind: "point",
      metricLabel: "总收益最高点",
      valueText: `${formatNumber(solution.maximumRevenue)} 元`,
      note: "弹性的绝对值等于 1",
      summary:
        "需求曲线中点。此处价格和数量按同一比例变化，总收益达到最大值。",
      boundaries: [
        `数量为需求截距的一半：$Q=${formatNumber(solution.unitQuantity)}$。`,
        `价格为需求截距的一半：$P=${formatNumber(solution.unitPrice)}$ 元。`,
        "边际收益等于 0。",
      ],
      formula: {
        label: "单位弹性对应的数量与价格",
        formulaId: "elasticityUnitPoint",
        substitutionTex: `Q^*=\\frac{${a}}{2\\times ${b}},\\qquad P^*=\\frac{${a}}{2}`,
        resultTex: `Q^*=${formatTexNumber(solution.unitQuantity)},\\qquad P^*=${formatTexNumber(solution.unitPrice)}`,
        note: "这是线性需求函数特有的中点性质。",
      },
      secondaryFormula: {
        label: "最大总收益",
        formulaId: "elasticityMaximumRevenue",
        substitutionTex: `TR_{\\max}=\\frac{(${a})^2}{4\\times ${b}}`,
        resultTex: result(
          `TR_{\\max}\\approx ${formatTexNumber(solution.maximumRevenue)}`
        ),
        note: "把单位弹性点的价格和数量相乘也能得到同一结果。",
      },
      symbols: [
        {
          symbolTex: "|\\varepsilon_d|",
          meaning: "价格弹性的绝对值",
          valueText: "1",
        },
        {
          symbolTex: "MR",
          meaning: "数量变化一单位时总收益的变化",
          valueText: "0 元",
        },
      ],
      insight: `当前最大总收益为 ${formatNumber(solution.maximumRevenue)} 元。数量低于 ${formatNumber(solution.unitQuantity)} 时继续增加数量会提高收益，高于该点后继续增加数量反而降低收益。`,
      caveat:
        "单位弹性点是收益最大点，不代表利润最大点。利润还要同时考虑成本。",
    },
    {
      id: "inelastic-region",
      label: "缺乏弹性区间",
      tone: "dwl",
      kind: "line",
      metricLabel: "区间判定",
      valueText: "|ε_d| < 1",
      note: "价格较低，数量较多",
      summary:
        "需求曲线上价格低于单位弹性点的区间。该区间内降价可能降低总收益。",
      boundaries: [
        `价格范围：0 元到单位弹性价格 ${formatNumber(solution.unitPrice)} 元。`,
        `数量范围：单位弹性数量 ${formatNumber(solution.unitQuantity)} 到需求量上限 ${formatNumber(solution.chokeQuantity)}。`,
        "在该区间内需求价格弹性的绝对值小于 1。",
      ],
      formula: {
        label: "点价格弹性",
        formulaId: "elasticityPoint",
        substitutionTex: `\\varepsilon_d=-\\frac{1}{${b}}\\times\\frac{P}{Q}`,
        resultTex: `|\\varepsilon_d|<1`,
        note: "价格上升 1% 时，需求量下降不到 1%。",
      },
      symbols: [
        {
          symbolTex: "a",
          meaning: "需求截距",
          valueText: `${formatNumber(params.demandIntercept)} 元`,
        },
        {
          symbolTex: "b",
          meaning: "需求反函数斜率",
          valueText: formatNumber(params.demandSlope, 1),
        },
      ],
      insight:
        "在缺乏弹性区间，提价对成交量的影响较小，总收益可能上升；降价可能因单价下降幅度更大而减少总收益。",
      caveat:
        "价格较低、数量较大并不必然带来更高总收益。",
    },
    {
      id: "revenue-area",
      label: "总收益矩形",
      tone: "profit",
      kind: "area",
      metricLabel: "当前总收益",
      valueText: `${formatNumber(solution.totalRevenue)} 元`,
      note: "宽为 $Q$，高为 $P$",
      summary:
        "当前价格与当前数量的乘积，对应价格图中由价格和数量边界围成的矩形面积。",
      boundaries: [
        "左边界：数量 $Q=0$。",
        `右边界：当前数量 $Q=${formatNumber(params.quantity)}$。`,
        "下边界：价格 $P=0$。",
        `上边界：当前价格 $P=${formatNumber(solution.price)}$ 元。`,
      ],
      formula: {
        label: "总收益矩形",
        formulaId: "elasticityRevenueRectangle",
        substitutionTex: `TR=(${a}-${b}\\times ${q})\\times ${q}`,
        resultTex: result(`TR\\approx ${tr}`),
        note: "矩形的宽度是数量，高度是价格。",
      },
      symbols: [
        {
          symbolTex: "P(Q)",
          meaning: "当前数量对应的需求价格",
          valueText: `${formatNumber(solution.price)} 元`,
        },
        {
          symbolTex: "Q",
          meaning: "当前销售数量",
          valueText: `${formatNumber(params.quantity)} 单位`,
        },
      ],
      insight: `当前矩形面积为 ${formatNumber(solution.totalRevenue)} 元，最高可达 ${formatNumber(solution.maximumRevenue)} 元。`,
      caveat:
        "总收益不是利润，也不是消费者剩余，仅表示销售总额。",
    },
    {
      id: "total-revenue",
      label: "总收益曲线",
      tone: "profit",
      kind: "line",
      metricLabel: "当前总收益",
      valueText: `${formatNumber(solution.totalRevenue)} 元`,
      note: "以数量为横轴的倒 U 形曲线",
      summary:
        "每个数量对应的价格与该数量的乘积，构成总收益随数量变化的曲线。",
      boundaries: [
        `数量从 0 开始，总收益为 0。`,
        `在 $Q=${formatNumber(solution.unitQuantity)}$ 时达到最大值 ${formatNumber(solution.maximumRevenue)} 元。`,
        `到达需求上限 $Q=${formatNumber(solution.chokeQuantity)}$ 时，价格和总收益都回到 0。`,
      ],
      formula: {
        label: "总收益函数",
        formulaId: "elasticityTotalRevenue",
        substitutionTex: `TR=${a}Q-${b}Q^2`,
        resultTex: result(`TR(${q})\\approx ${tr}`),
        note: "线性需求对应二次总收益函数，因此图形是倒 U 形。",
      },
      secondaryFormula: {
        label: "边际收益",
        formulaId: "elasticityMarginalRevenue",
        substitutionTex: `MR=${a}-2\\times ${b}Q`,
        resultTex: result(
          `MR(${q})\\approx ${formatTexNumber(solution.marginalRevenue)}`
        ),
        note: "边际收益为零的位置，就是总收益曲线的最高点。",
      },
      symbols: [
        {
          symbolTex: "TR",
          meaning: "总收益",
          valueText: `${formatNumber(solution.totalRevenue)} 元`,
        },
        {
          symbolTex: "Q^*",
          meaning: "总收益最大化数量",
          valueText: `${formatNumber(solution.unitQuantity)} 单位`,
        },
      ],
      insight:
        "总收益随数量先升后降，因此降价不一定增加总收益。",
      caveat:
        "该模型未引入生产成本。总收益最大不等于利润最大。",
    },
    {
      id: "elasticity-point",
      label: "当前需求点",
      tone: "supply",
      kind: "point",
      metricLabel: "点价格弹性",
      valueText: `${elasticSign}${formatNumber(solution.elasticity, 2)}`,
      note:
        solution.regime === "elastic"
          ? "富有弹性"
          : solution.regime === "unit"
            ? "单位弹性"
            : "缺乏弹性",
      summary:
        "当前数量在需求曲线上对应的位置，用于计算价格、总收益和点弹性。",
      boundaries: [
        `数量 $Q=${formatNumber(params.quantity)}$。`,
        `价格 $P=${formatNumber(solution.price)}$ 元。`,
        `弹性绝对值 ${formatNumber(solution.absoluteElasticity, 2)}。`,
      ],
      formula: {
        label: "点弹性代入",
        formulaId: "elasticityPoint",
        substitutionTex: `\\varepsilon_d=-\\frac{1}{${b}}\\times\\frac{${p}}{${q}}`,
        resultTex: `\\varepsilon_d\\approx ${formatTexNumber(solution.elasticity)}`,
        note: "负号表示价格与需求量反向变化。",
      },
      secondaryFormula: {
        label: "当前反需求价格",
        formulaId: "elasticityDemandInverse",
        substitutionTex: `P=${a}-${b}\\times ${q}`,
        resultTex: `P=${p}`,
        note: "价格由需求曲线在当前位置直接读出。",
      },
      symbols: [
        {
          symbolTex: "\\varepsilon_d",
          meaning: "需求价格弹性",
          valueText: formatNumber(solution.elasticity, 2),
        },
        {
          symbolTex: "TR",
          meaning: "当前总收益",
          valueText: `${formatNumber(solution.totalRevenue)} 元`,
        },
      ],
      insight: `当前处于${
        solution.regime === "elastic"
          ? "富有弹性"
          : solution.regime === "unit"
            ? "单位弹性"
            : "缺乏弹性"
      }区间。若价格小幅调整，总收益的变化方向由当前弹性区间决定。`,
      caveat:
        "点弹性随需求曲线上的位置变化，不应把单点弹性视为整条曲线的常数。",
    },
  ];
}
