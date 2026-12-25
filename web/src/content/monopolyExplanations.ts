import type { ChartObjectExplanation } from "./chartObjects";
import type { MonopolyParams, MonopolySolution } from "@/engine/monopoly";
import { formatNumber, formatTexNumber } from "@/utils/format";

function result(tex: string): string {
  return `${tex}\\ \\text{元}`;
}

export function buildMonopolyExplanations(
  params: MonopolyParams,
  solution: MonopolySolution
): ChartObjectExplanation[] {
  const a = formatTexNumber(params.demandIntercept);
  const b = formatTexNumber(params.demandSlope);
  const mc = formatTexNumber(params.marginalCost);
  const pm = formatTexNumber(solution.monopolyPrice);
  const qm = formatTexNumber(solution.monopolyQuantity);
  const qc = formatTexNumber(solution.competitiveQuantity);
  const competitiveConsumerSurplus =
    0.5 *
    (params.demandIntercept - solution.competitivePrice) *
    solution.competitiveQuantity;
  const consumerSurplusChange =
    solution.consumerSurplus - competitiveConsumerSurplus;

  return [
    {
      id: "consumer-surplus",
      label: "消费者剩余 CS",
      tone: "cs",
      kind: "area",
      metricLabel: "当前消费者剩余",
      valueText: `${formatNumber(solution.consumerSurplus)} 元`,
      note: "需求曲线以下，垄断价格以上",
      summary:
        "消费者愿意支付的最高总额减去按垄断价格实际支付的总额。",
      boundaries: [
        "上边界：反需求曲线 $P=a-bQ$。",
        `下边界：垄断价格 $P_m=${formatNumber(solution.monopolyPrice)}$ 元。`,
        `左右边界：数量从 0 到垄断产量 $Q_m=${formatNumber(solution.monopolyQuantity)}$。`
      ],
      formula: {
        label: "三角形面积公式",
        formulaId: "monopolyConsumerSurplus",
        substitutionTex: `CS=\\frac12(${a}-${pm})\\times ${qm}`,
        resultTex: result(
          `CS\\approx ${formatTexNumber(solution.consumerSurplus)}`
        ),
        note: "底为 $Q_m$，高为 $a-P_m$。"
      },
      symbols: [
        {
          symbolTex: "a",
          meaning: "需求曲线与价格轴的交点",
          valueText: `${formatNumber(params.demandIntercept)} 元`
        },
        {
          symbolTex: "P_m",
          meaning: "垄断者选择的价格",
          valueText: `${formatNumber(solution.monopolyPrice)} 元`
        },
        {
          symbolTex: "Q_m",
          meaning: "MR=MC 决定的垄断产量",
          valueText: `${formatNumber(solution.monopolyQuantity)} 单位`
        }
      ],
      insight: `以完全竞争为基准，CS 从 ${formatNumber(competitiveConsumerSurplus)} 元降到 ${formatNumber(solution.consumerSurplus)} 元，减少 ${formatNumber(Math.abs(consumerSurplusChange))} 元。`,
      caveat:
        "消费者剩余的减少并不全部是社会损失：其中一部分转化为经济利润，只有未交易部分构成无谓损失。"
    },
    {
      id: "profit",
      label: "经济利润",
      tone: "profit",
      kind: "area",
      metricLabel: "当前经济利润",
      valueText: `${formatNumber(solution.profit)} 元`,
      note: "宽为垄断产量，高为单位价格加成",
      summary:
        "单位价格加成 P_m-MC 与垄断产量 Q_m 的乘积。",
      boundaries: [
        `上边界：垄断价格 $P_m=${formatNumber(solution.monopolyPrice)}$ 元。`,
        `下边界：边际成本 $MC=${formatNumber(params.marginalCost)}$ 元。`,
        `左右边界：数量从 0 到垄断产量 $Q_m=${formatNumber(solution.monopolyQuantity)}$。`
      ],
      formula: {
        label: "经济利润公式",
        formulaId: "monopolyProfit",
        substitutionTex: `\\pi=(${pm}-${mc})\\times ${qm}`,
        resultTex: result(`\\pi\\approx ${formatTexNumber(solution.profit)}`),
        note: "高为单位价格加成 $P_m-MC$，宽为销售量 $Q_m$。"
      },
      symbols: [
        {
          symbolTex: "P_m-MC",
          meaning: "单位价格与边际成本之差",
          valueText: `${formatNumber(solution.markup)} 元`
        },
        {
          symbolTex: "Q_m",
          meaning: "垄断产量",
          valueText: `${formatNumber(solution.monopolyQuantity)} 单位`
        }
      ],
      insight: `经济利润为 ${formatNumber(solution.profit)} 元。它主要是消费者剩余向企业的转移，不能全部计为社会损失。`,
      caveat:
        "经济利润不等同于无谓损失。前者是剩余转移，后者来自未发生的交易。"
    },
    {
      id: "deadweight-loss",
      label: "无谓损失 DWL",
      tone: "dwl",
      kind: "area",
      metricLabel: "当前无谓损失",
      valueText: `${formatNumber(solution.deadweightLoss)} 元`,
      note: "$Q_m$ 到 $Q_c$ 之间失去的交易",
      summary:
        "消费者估值高于边际成本、却因为垄断限产而没有生产的那些单位所损失的剩余。",
      boundaries: [
        `左边界：垄断产量 $Q_m=${formatNumber(solution.monopolyQuantity)}$。`,
        `右边界：完全竞争产量 $Q_c=${formatNumber(solution.competitiveQuantity)}$。`,
        "上下边界：需求曲线与水平边际成本线在该数量区间内夹出的部分。"
      ],
      formula: {
        label: "三角形面积公式",
        formulaId: "monopolyDeadweightLoss",
        substitutionTex: `DWL=\\frac12(${pm}-${mc})(${qc}-${qm})`,
        resultTex: result(
          `DWL\\approx ${formatTexNumber(solution.deadweightLoss)}`
        ),
        note: "高为 $P_m-MC$，底为 $Q_c-Q_m$。"
      },
      secondaryFormula: {
        label: "线性模型闭式解",
        formulaId: "monopolyDeadweightLossClosedForm",
        substitutionTex: `DWL=\\frac{(${a}-${mc})^2}{8\\times ${b}}`,
        resultTex: result(
          `DWL\\approx ${formatTexNumber(solution.deadweightLoss)}`
        ),
        note: "把 $Q_m$、$P_m$ 代入三角形公式后得到同一个结果。"
      },
      symbols: [
        {
          symbolTex: "P_m-MC",
          meaning: "无谓损失三角形在 Q_m 处的高度",
          valueText: `${formatNumber(solution.markup)} 元`
        },
        {
          symbolTex: "Q_c-Q_m",
          meaning: "相对竞争基准被少生产的数量",
          valueText: `${formatNumber(solution.competitiveQuantity - solution.monopolyQuantity)} 单位`
        }
      ],
      insight: `垄断产量比竞争基准少 ${formatNumber(solution.competitiveQuantity - solution.monopolyQuantity)} 单位；这些未发生的交易造成 ${formatNumber(solution.deadweightLoss)} 元 DWL。`,
      caveat:
        "垄断下的总剩余为消费者剩余与经济利润之和，与竞争基准的差额对应无谓损失。"
    }
  ];
}
