import type {
  ChartObjectExplanation,
  FormulaWork
} from "./chartObjects";
import type { MarketTaxParams, MarketTaxSolution } from "@/engine/marketTax";
import { formatNumber, formatTexNumber } from "@/utils/format";

function result(tex: string): string {
  return `${tex}\\ \\text{元}`;
}

export function buildTaxExplanations(
  params: MarketTaxParams,
  solution: MarketTaxSolution
): ChartObjectExplanation[] {
  const a = formatTexNumber(params.maxWillingnessToPay);
  const b = formatTexNumber(params.demandSlope);
  const c = formatTexNumber(params.supplyIntercept);
  const s = formatTexNumber(params.supplySlope);
  const tax = formatTexNumber(params.tax);
  const pc = formatTexNumber(solution.consumerPrice);
  const pp = formatTexNumber(solution.producerPrice);
  const qt = formatTexNumber(solution.quantityAfterTax);
  const q0 = formatTexNumber(solution.quantityBeforeTax);
  const preTaxConsumerSurplus =
    0.5 *
    (params.maxWillingnessToPay - solution.priceBeforeTax) *
    solution.quantityBeforeTax;
  const preTaxProducerSurplus =
    0.5 *
    (solution.priceBeforeTax - params.supplyIntercept) *
    solution.quantityBeforeTax;
  const consumerSurplusLoss = Math.max(
    0,
    preTaxConsumerSurplus - solution.consumerSurplus
  );
  const producerSurplusLoss = Math.max(
    0,
    preTaxProducerSurplus - solution.producerSurplus
  );
  const noTrade = solution.quantityAfterTax <= 0;

  const revenueWedge = (
    pcValue: string,
    ppValue: string,
    qValue: string,
    amount: number
  ): FormulaWork => ({
    label: "等价表达式",
    formulaId: "taxRevenueWedge",
    substitutionTex: `R=(${pcValue}-${ppValue})\\times ${qValue}`,
    resultTex: result(`R\\approx ${formatTexNumber(amount)}`),
    note: "消费者价格与生产者价格的差额等于单位税额 $t$。"
  });

  return [
    {
      id: "consumer-surplus",
      label: "消费者剩余 CS",
      tone: "cs",
      kind: "area",
      metricLabel: "当前消费者剩余",
      valueText: `${formatNumber(solution.consumerSurplus)} 元`,
      note: "需求曲线以下，消费者价格以上",
      summary:
        "消费者愿意支付的最高总额减去实际支付总额。",
      boundaries: [
        "上边界：反需求曲线 $P_d=a-bQ$。",
        `下边界：税后消费者价格 $P_c=${formatNumber(solution.consumerPrice)}$ 元。`,
        `左右边界：数量从 0 到税后成交量 $Q_t=${formatNumber(solution.quantityAfterTax)}$。`
      ],
      formula: {
        label: "三角形面积公式",
        formulaId: "taxConsumerSurplus",
        substitutionTex: `CS=\\frac12(${a}-${pc})\\times ${qt}`,
        resultTex: result(
          `CS\\approx ${formatTexNumber(solution.consumerSurplus)}`
        ),
        note: "底为 $Q_t$，高为 $a-P_c$。"
      },
      symbols: [
        {
          symbolTex: "a",
          meaning: "需求曲线与价格轴的交点，即最高支付意愿",
          valueText: `${formatNumber(params.maxWillingnessToPay)} 元`
        },
        {
          symbolTex: "P_c",
          meaning: "消费者实际支付的价格",
          valueText: `${formatNumber(solution.consumerPrice)} 元`
        },
        {
          symbolTex: "Q_t",
          meaning: "税后实际成交量",
          valueText: `${formatNumber(solution.quantityAfterTax)} 单位`
        }
      ],
      insight: noTrade
        ? `当前税楔使市场停止交易，CS 从无税时的 ${formatNumber(preTaxConsumerSurplus)} 元降为 0 元。`
        : `当前 CS 为 ${formatNumber(solution.consumerSurplus)} 元；无税时可达到 ${formatNumber(preTaxConsumerSurplus)} 元，减少 ${formatNumber(consumerSurplusLoss)} 元。`,
      caveat:
        "消费者剩余不是消费者支付总额，不包含实际支付金额。"
    },
    {
      id: "producer-surplus",
      label: "生产者剩余 PS",
      tone: "ps",
      kind: "area",
      metricLabel: "当前生产者剩余",
      valueText: `${formatNumber(solution.producerSurplus)} 元`,
      note: "生产者价格以下，供给曲线以上",
      summary:
        "生产者实际获得的总收入减去其最低可接受收入。",
      boundaries: [
        "上边界：税后生产者价格 $P_p$。",
        "下边界：反供给曲线 $P_s=c+sQ$。",
        `左右边界：数量从 0 到税后成交量 $Q_t=${formatNumber(solution.quantityAfterTax)}$。`
      ],
      formula: {
        label: "三角形面积公式",
        formulaId: "taxProducerSurplus",
        substitutionTex: `PS=\\frac12(${pp}-${c})\\times ${qt}`,
        resultTex: result(
          `PS\\approx ${formatTexNumber(solution.producerSurplus)}`
        ),
        note: "底为 $Q_t$，高为 $P_p-c$。"
      },
      symbols: [
        {
          symbolTex: "P_p",
          meaning: "扣除税后生产者实际得到的价格",
          valueText: `${formatNumber(solution.producerPrice)} 元`
        },
        {
          symbolTex: "c",
          meaning: "供给曲线与价格轴的交点",
          valueText: `${formatNumber(params.supplyIntercept)} 元`
        },
        {
          symbolTex: "Q_t",
          meaning: "税后实际成交量",
          valueText: `${formatNumber(solution.quantityAfterTax)} 单位`
        }
      ],
      insight: noTrade
        ? `当前税楔使市场停止交易，PS 从无税时的 ${formatNumber(preTaxProducerSurplus)} 元降为 0 元。`
        : `当前 PS 为 ${formatNumber(solution.producerSurplus)} 元；无税时为 ${formatNumber(preTaxProducerSurplus)} 元，减少 ${formatNumber(producerSurplusLoss)} 元。`,
      caveat:
        "生产者剩余不等于会计利润，未扣除固定成本等会计项目。"
    },
    {
      id: "tax-revenue",
      label: "税收收入",
      tone: "tax",
      kind: "area",
      metricLabel: "当前税收收入",
      valueText: `${formatNumber(solution.taxRevenue)} 元`,
      note: "宽为成交量，高为单位税额",
      summary:
        "单位税额与实际成交量的乘积。",
      boundaries: [
        `上边界：消费者价格 $P_c=${formatNumber(solution.consumerPrice)}$ 元。`,
        `下边界：生产者价格 $P_p=${formatNumber(solution.producerPrice)}$ 元。`,
        `左右边界：数量从 0 到 $Q_t=${formatNumber(solution.quantityAfterTax)}$。`
      ],
      formula: {
        label: "矩形面积公式",
        formulaId: "taxRevenue",
        substitutionTex: `R=${tax}\\times ${qt}`,
        resultTex: result(`R\\approx ${formatTexNumber(solution.taxRevenue)}`),
        note: "宽为 $Q_t$，高为单位税额 $t$。"
      },
      secondaryFormula: revenueWedge(
        pc,
        pp,
        qt,
        solution.taxRevenue
      ),
      symbols: [
        {
          symbolTex: "t",
          meaning: "每单位从量税",
          valueText: `${formatNumber(params.tax)} 元`
        },
        {
          symbolTex: "Q_t",
          meaning: "仍然发生的交易数量",
          valueText: `${formatNumber(solution.quantityAfterTax)} 单位`
        },
        {
          symbolTex: "P_c-P_p",
          meaning: "消费者价格与生产者价格之间的税楔",
          valueText: `${formatNumber(solution.consumerPrice - solution.producerPrice)} 元`
        }
      ],
      insight: noTrade
        ? "当前税楔使成交量为 0，因此税收收入也为 0。税率高不等于税收收入高。"
        : `当前税收收入为 ${formatNumber(solution.taxRevenue)} 元，来自买卖双方剩余的转移；它不是净损失。`,
      caveat:
        "提高税率会降低成交量。在线性模型中，税收收入随税率上升后下降。"
    },
    {
      id: "deadweight-loss",
      label: "无谓损失 DWL",
      tone: "dwl",
      kind: "area",
      metricLabel: "当前无谓损失",
      valueText: `${formatNumber(solution.deadweightLoss)} 元`,
      note: "$Q_t$ 到 $Q_0$ 之间失去的交易",
      summary:
        "原本买卖双方都能获益、却因为税楔而没有发生的交易所损失的剩余。",
      boundaries: [
        `左边界：税后数量 $Q_t=${formatNumber(solution.quantityAfterTax)}$。`,
        `右边界：税前数量 $Q_0=${formatNumber(solution.quantityBeforeTax)}$。`,
        `上下边界：需求曲线与供给曲线在该数量区间内夹出的部分。`
      ],
      formula: {
        label: noTrade ? "无交易时等于税前总剩余" : "三角形面积公式",
        formulaId: "taxDeadweightLoss",
        substitutionTex: noTrade
          ? `DWL=TS_0=\\frac12(${formatTexNumber(params.maxWillingnessToPay)}-${formatTexNumber(params.supplyIntercept)})\\times ${q0}`
          : `DWL=\\frac12\\times ${tax}\\times (${q0}-${qt})`,
        resultTex: result(
          `DWL\\approx ${formatTexNumber(solution.deadweightLoss)}`
        ),
        note: noTrade
          ? "禁止性税率使成交量降为 0，税前全部总剩余均转化为无谓损失。"
          : "底为 $Q_0-Q_t$，高为税楔 $t$。"
      },
      secondaryFormula: {
        label: "斜率形式",
        formulaId: "taxDeadweightLossSlope",
        substitutionTex: noTrade
          ? `DWL=\\frac{(${formatTexNumber(params.maxWillingnessToPay)}-${formatTexNumber(params.supplyIntercept)})^2}{2(${b}+${s})}`
          : `DWL=\\frac{${tax}^2}{2(${b}+${s})}`,
        resultTex: result(
          `DWL\\approx ${formatTexNumber(solution.deadweightLoss)}`
        ),
        note: noTrade
          ? "当税额达到或超过最高支付意愿与供给截距之差时，无谓损失达到上限 $TS_0$。"
          : "线性供给与需求下，两种表达式结果相同。"
      },
      symbols: [
        {
          symbolTex: "t",
          meaning: "每单位从量税",
          valueText: `${formatNumber(params.tax)} 元`
        },
        {
          symbolTex: "Q_0-Q_t",
          meaning: "因税而消失的成交量",
          valueText: `${formatNumber(solution.quantityBeforeTax - solution.quantityAfterTax)} 单位`
        },
        {
          symbolTex: "b+s",
          meaning: "需求与供给反函数斜率之和",
          valueText: `${formatNumber(params.demandSlope)}+${formatNumber(params.supplySlope)}=${formatNumber(params.demandSlope + params.supplySlope)}`
        }
      ],
      insight: noTrade
        ? `税楔吞掉了全部交易，无税时本可实现的 ${formatNumber(solution.quantityBeforeTax)} 单位交易都变成了无谓损失。`
        : `Q_t=${formatNumber(solution.quantityAfterTax)}，Q_0=${formatNumber(solution.quantityBeforeTax)}；消失的 ${formatNumber(solution.quantityBeforeTax - solution.quantityAfterTax)} 单位交易合计损失 ${formatNumber(solution.deadweightLoss)} 元。`,
      caveat:
        "无谓损失不是税收收入。税收收入是剩余转移，无谓损失是净剩余损失。"
    }
  ];
}
