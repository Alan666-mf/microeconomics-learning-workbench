import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

function costFunctions(params: Record<string, number>) {
  const fixed = params.fixedCost;
  const a = params.linearCost;
  const b = params.quadraticCost;
  const c = params.cubicCost;
  return {
    fixed,
    total: (q: number) => fixed + a * q - b * q ** 2 + c * q ** 3,
    variable: (q: number) => a * q - b * q ** 2 + c * q ** 3,
    average: (q: number) => (fixed + a * q - b * q ** 2 + c * q ** 3) / Math.max(q, 0.01),
    averageVariable: (q: number) =>
      (a * q - b * q ** 2 + c * q ** 3) / Math.max(q, 0.01),
    marginal: (q: number) => a - 2 * b * q + 3 * c * q ** 2,
    minAvcQuantity: b / (2 * c),
    minAvc: a - b ** 2 / (4 * c)
  };
}

export const perfectCompetitionSpec: GenericSceneSpec = {
  id: "perfect-competition",
  params: [
    {
      key: "fixedCost",
      label: "固定成本 F",
      symbol: "F",
      min: 20,
      max: 120,
      step: 5,
      default: 60
    },
    {
      key: "linearCost",
      label: "可变成本一次项",
      symbol: "a",
      min: 22,
      max: 32,
      step: 1,
      default: 24
    },
    {
      key: "quadraticCost",
      label: "可变成本二次项",
      symbol: "b",
      min: 1,
      max: 3,
      step: 0.1,
      default: 3,
      precision: 1
    },
    {
      key: "cubicCost",
      label: "可变成本三次项",
      symbol: "c",
      min: 0.25,
      max: 0.35,
      step: 0.01,
      default: 0.25,
      precision: 2
    },
    {
      key: "price",
      label: "市场价格",
      symbol: "P",
      min: 8,
      max: 80,
      step: 0.5,
      default: 32,
      precision: 1,
      unit: "元"
    }
  ],
  presets: [
    {
      id: "profit",
      label: "超额利润",
      description: "价格高于平均成本，厂商获得正经济利润。",
      values: {
        fixedCost: 60,
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25,
        price: 42
      }
    },
    {
      id: "break-even",
      label: "收支相抵",
      description: "价格等于平均成本最低点。",
      values: {
        fixedCost: 60,
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25,
        price: 23.5
      }
    },
    {
      id: "shutdown",
      label: "停业点以下",
      description: "价格低于平均可变成本，厂商应停产。",
      values: {
        fixedCost: 60,
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25,
        price: 8
      }
    }
  ],
  compute: (params) => {
    const cost = costFunctions(params);
    const price = params.price;
    const shouldProduce = price >= cost.minAvc;
    const discriminant =
      4 * params.quadraticCost ** 2 -
      12 * params.cubicCost *
        (params.linearCost - price);
    const quantity =
      shouldProduce && discriminant >= 0
        ? (2 * params.quadraticCost + Math.sqrt(discriminant)) /
          (6 * params.cubicCost)
        : 0;
    const average = cost.average(Math.max(quantity, 1));
    const profit = shouldProduce
      ? price * quantity - cost.total(quantity)
      : -cost.fixed;
    const status =
      !shouldProduce
        ? "关门"
        : profit > 0.5
          ? "超额利润"
          : profit < -0.5
            ? "亏损但继续生产"
            : "正常利润";
    const qMax = 14;
    const profitArea =
      quantity > 0
        ? [
            { x: 0, y: average },
            { x: 0, y: price },
            { x: quantity, y: price },
            { x: quantity, y: average }
          ]
        : [];

    return {
      panels: [
        panel(
          "perfect-competition-main",
          "产量 Q",
          "成本与价格",
          [0, qMax],
          [0, Math.max(80, price * 1.4)],
          [
            series("mc", "SMC", sample(0.8, qMax, 120, cost.marginal), "var(--supply)", {
              width: 2.8
            }),
            series(
              "avc",
              "AVC",
              sample(0.8, qMax, 120, cost.averageVariable),
              "var(--profit)",
              { width: 2.3, dashed: true }
            ),
            series("ac", "AC", sample(0.8, qMax, 120, cost.average), "var(--forest)", {
              width: 2.5
            }),
            series(
              "price",
              "价格 P",
              [
                { x: 0, y: price },
                { x: qMax, y: price }
              ],
              "var(--loss)",
              { width: 2.5 }
            )
          ],
          {
            areas:
              quantity > 0
                ? [
                    area(
                      profit >= 0 ? "profit" : "loss",
                      profit >= 0 ? "经济利润" : "经济亏损",
                      profitArea,
                      profit >= 0
                        ? "rgba(37, 128, 105, 0.18)"
                        : "rgba(182, 75, 67, 0.18)",
                      `${formatNumber(profit)} 元`,
                      profit >= 0
                        ? "价格线高于平均成本线时形成正经济利润。"
                        : "价格线低于平均成本线时形成经济亏损。",
                      { formulaTex: "\\pi=(P-AC)Q" }
                    )
                  ]
                : [],
            points: [
              {
                id: "price-quantity",
                x: quantity,
                y: price,
                label: "厂商均衡点"
              }
            ],
            guides: [
              {
                id: "shutdown-price",
                kind: "y",
                value: cost.minAvc,
                label: "停业点",
                color: "var(--profit)",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("均衡产量", quantity, "单位"),
        metric("平均成本", quantity > 0 ? average : "停产", quantity > 0 ? "元" : ""),
        metric("经济利润", profit, "元", profit >= 0 ? "positive" : "negative"),
        metric("停业价格", cost.minAvc, "元"),
        metric("经营状态", status, "", status === "关门" ? "negative" : "default")
      ],
      explanation: [
        "完全竞争厂商是价格接受者，按照 P=MC 确定产量，但只有在价格不低于平均可变成本时才生产。",
        "价格高于 AC 获得超额利润；价格位于 AC 与 AVC 之间时亏损但仍可弥补部分固定成本；低于 AVC 应停产。"
      ],
      formulaIds: ["6-1", "6-2", "6-3", "6-4"],
      prediction: {
        question: "完全竞争厂商价格低于 AVC 最低点时，短期最优选择是什么？",
        options: ["继续生产", "停产", "扩大产量", "提高价格"],
        correctIndex: 1,
        explanation: "继续生产会使亏损超过固定成本，停产只损失固定成本。"
      },
      story: [
        {
          id: "profit",
          title: "超额利润",
          narration: "价格高于平均成本，利润矩形为正。",
          values: { price: 42 }
        },
        {
          id: "loss",
          title: "亏损继续生产",
          narration: "价格低于 AC 但高于 AVC，继续生产可弥补部分固定成本。",
          values: { price: 18 }
        },
        {
          id: "shutdown",
          title: "停产",
          narration: "价格低于 AVC，继续生产只会扩大亏损。",
          values: { price: 8 }
        }
      ]
    };
  }
};

export const shortRunSupplySpec: GenericSceneSpec = {
  id: "short-run-supply",
  params: [
    {
      key: "linearCost",
      label: "可变成本一次项",
      symbol: "a",
      min: 22,
      max: 32,
      step: 1,
      default: 24
    },
    {
      key: "quadraticCost",
      label: "可变成本二次项",
      symbol: "b",
      min: 1,
      max: 3,
      step: 0.1,
      default: 3,
      precision: 1
    },
    {
      key: "cubicCost",
      label: "可变成本三次项",
      symbol: "c",
      min: 0.25,
      max: 0.35,
      step: 0.01,
      default: 0.25,
      precision: 2
    }
  ],
  presets: [
    {
      id: "base",
      label: "基准成本结构",
      description: "短期供给曲线从 AVC 最低点开始沿 MC 上升。",
      values: {
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25
      }
    },
    {
      id: "high-variable",
      label: "可变成本上升",
      description: "一次项成本上升使停业价格上移，供给曲线整体上移。",
      values: {
        linearCost: 30,
        quadraticCost: 3,
        cubicCost: 0.25
      }
    },
    {
      id: "steeper-mc",
      label: "边际成本更陡",
      description: "三次项系数增大使边际成本上升更快，短期供给弹性减小。",
      values: {
        linearCost: 24,
        quadraticCost: 2.2,
        cubicCost: 0.34
      }
    }
  ],
  compute: (params) => {
    const cost = costFunctions({ ...params, fixedCost: 60 });
    const qMax = 14;
    const supplyPoints = sample(cost.minAvcQuantity, qMax, 100, (q) =>
      cost.marginal(q)
    ).filter((point) => point.y >= cost.minAvc);
    const coverage = supplyPoints.map((point) => ({ x: point.x, y: point.y }));

    return {
      panels: [
        panel(
          "short-run-supply-main",
          "产量 Q",
          "价格 P",
          [0, qMax],
          [0, Math.max(80, cost.marginal(qMax) * 1.1)],
          [
            series("mc", "边际成本 MC", sample(0.8, qMax, 120, cost.marginal), "var(--supply)", {
              width: 2.4
            }),
            series(
              "avc",
              "平均可变成本 AVC",
              sample(0.8, qMax, 120, cost.averageVariable),
              "var(--profit)",
              { width: 2.2, dashed: true }
            ),
            series("supply", "短期供给曲线", coverage, "var(--demand)", { width: 4 })
          ],
          {
            guides: [
              {
                id: "min-avc",
                kind: "y",
                value: cost.minAvc,
                label: "AVC 最低点",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("供给曲线起点价格", cost.minAvc, "元"),
        metric("供给曲线起点产量", cost.minAvcQuantity, "单位"),
        metric("停产区间", "P 低于 AVC 最低点", "", "warning")
      ],
      explanation: [
        "完全竞争厂商的短期供给曲线是边际成本曲线位于平均可变成本最低点以上的部分。",
        "价格低于 AVC 最低点时，厂商选择停产，供给量为零。"
      ],
      formulaIds: ["6-2", "6-4"],
      prediction: {
        question: "厂商短期供给曲线来自哪一条曲线？",
        options: ["AVC 最低点以上的 MC", "AC 最低点以上的 AVC", "需求曲线", "固定成本曲线"],
        correctIndex: 0,
        explanation: "完全竞争厂商按 P=MC 调整产量，但价格必须覆盖 AVC。"
      },
      story: [
        {
          id: "supply-segment",
          title: "形成供给",
          narration: "MC 曲线在 AVC 最低点以上的部分形成短期供给。",
          values: { linearCost: 24, quadraticCost: 3, cubicCost: 0.25 }
        },
        {
          id: "cost-shift",
          title: "可变成本上移",
          narration: "可变成本上升抬高停业价格，厂商短期供给曲线向上移动。",
          values: { linearCost: 30, quadraticCost: 3, cubicCost: 0.25 }
        }
      ]
    };
  }
};

export const longRunEntryExitSpec: GenericSceneSpec = {
  id: "long-run-entry-exit",
  params: [
    {
      key: "demandIntercept",
      label: "行业需求截距",
      symbol: "a",
      min: 80,
      max: 180,
      step: 5,
      default: 120
    },
    {
      key: "demandSlope",
      label: "行业需求斜率",
      symbol: "b",
      min: 0.4,
      max: 2,
      step: 0.1,
      default: 1,
      precision: 1
    },
    {
      key: "firmCount",
      label: "厂商数量",
      symbol: "n",
      min: 1,
      max: 20,
      step: 1,
      default: 5
    },
    {
      key: "minimumLac",
      label: "最低长期平均成本",
      symbol: "P_{\\min}",
      min: 10,
      max: 50,
      step: 1,
      default: 20
    },
    {
      key: "qPerFirm",
      label: "单厂均衡产量",
      symbol: "q^*",
      min: 2,
      max: 20,
      step: 1,
      default: 10
    },
    {
      key: "supplySlope",
      label: "短期供给斜率",
      symbol: "s",
      min: 0.2,
      max: 2,
      step: 0.1,
      default: 0.5,
      precision: 1
    }
  ],
  presets: [
    {
      id: "entry",
      label: "厂商进入",
      description: "价格高于最低长期平均成本，厂商进入使价格下降。",
      values: {
        demandIntercept: 120,
        demandSlope: 1,
        firmCount: 5,
        minimumLac: 20,
        qPerFirm: 10,
        supplySlope: 0.5
      }
    },
    {
      id: "exit",
      label: "厂商退出",
      description: "厂商过多使行业价格低于最低长期平均成本，出现亏损并引发退出。",
      values: {
        demandIntercept: 120,
        demandSlope: 1,
        firmCount: 16,
        minimumLac: 20,
        qPerFirm: 10,
        supplySlope: 0.5
      }
    },
    {
      id: "long-run-eq",
      label: "长期均衡",
      description: "行业价格恰好等于最低长期平均成本，经济利润为零。",
      values: {
        demandIntercept: 120,
        demandSlope: 1,
        firmCount: 10,
        minimumLac: 20,
        qPerFirm: 10,
        supplySlope: 0.5
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const n = params.firmCount;
    const pMin = params.minimumLac;
    const qf = params.qPerFirm;
    const s = params.supplySlope;
    const rawPrice =
      (s * a - b * s * n * qf + b * n * pMin) /
      (s + b * n);
    const p = Math.max(0, rawPrice);
    const q = Math.max(0, (a - p) / b);
    const firmOutput = Math.max(0, qf + (p - pMin) / s);
    // 短期边际成本 MC(q_i) = pMin + s*(q_i - qf)，在最低点 qf 处利润为 0，
    // 积分得精确利润 π = (p - pMin)*qf + (p - pMin)^2 / (2s)（低于 pMin 时为负亏损）
    const deltaP = p - pMin;
    const profit =
      deltaP >= 0
        ? deltaP * qf + (deltaP * deltaP) / (2 * s)
        : deltaP * Math.max(0, firmOutput + qf) * 0.5;
    const status =
      p < pMin - 0.1
        ? "退出"
        : p > pMin + 0.1
          ? "进入"
          : "长期均衡";
    const xMax = Math.max(q * 1.25, n * qf * 1.2, 20);
    const demand = sample(0, xMax, 80, (quantity) => a - b * quantity).filter(
      (point) => point.y >= 0
    );
    const supplyStart = Math.max(0, n * (qf - pMin / s));
    const supply = sample(supplyStart, xMax, 80, (quantity) =>
      pMin + s * (quantity / Math.max(1, n) - qf)
    ).filter((point) => point.y >= 0);

    return {
      panels: [
        panel(
          "entry-exit-main",
          "行业数量 Q",
          "价格 P",
          [0, xMax],
          [0, Math.max(a, p * 1.4)],
          [
            series("demand", "行业需求", demand, "var(--demand)", { width: 3 }),
            series("supply", "短期行业供给", supply, "var(--supply)", { width: 3 }),
            series(
              "lac-supply",
              "长期供给",
              [
                { x: 0, y: pMin },
                { x: xMax, y: pMin }
              ],
              "var(--profit)",
              { width: 2, dashed: true }
            )
          ],
          {
            points: [
              {
                id: "industry-equilibrium",
                x: q,
                y: p,
                label: status === "退出" ? "长期调整目标" : "行业均衡"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("行业价格", p, "元"),
        metric("行业数量", q, "单位"),
        metric("单厂利润", profit, "元", profit >= 0 ? "positive" : "negative"),
        metric("长期调整", status, "", status === "长期均衡" ? "positive" : "warning")
      ],
      explanation: [
        "当价格高于最低长期平均成本时，正经济利润吸引厂商进入，短期供给右移并使价格下降。",
        "当价格低于最低长期平均成本时，亏损促使厂商退出，供给左移。长期均衡时经济利润为零。"
      ],
      formulaIds: ["6-5", "6-6"],
      prediction: {
        question: "完全竞争行业存在正经济利润时，长期中会发生什么？",
        options: ["厂商进入，价格下降", "厂商退出，价格上升", "价格进一步上升", "需求曲线右移"],
        correctIndex: 0,
        explanation: "正利润吸引进入，供给增加，价格向最低长期平均成本回落。"
      },
      story: [
        {
          id: "profit",
          title: "存在利润",
          narration: "价格高于最低长期平均成本，正利润吸引进入。",
          values: { firmCount: 5 }
        },
        {
          id: "long-run",
          title: "长期均衡",
          narration: "随着厂商进入，价格回落至最低长期平均成本，经济利润为零。",
          values: { firmCount: 10 }
        },
        {
          id: "exit",
          title: "过度进入与退出",
          narration: "厂商过多使价格跌破最低长期平均成本，出现亏损并促使部分厂商退出。",
          values: { firmCount: 16 }
        }
      ]
    };
  }
};
