import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

function marketPanel(
  id: string,
  label: string,
  intercept: number,
  slope: number,
  marginalCost: number
) {
  const quantity = Math.max(0, (intercept - marginalCost) / (2 * slope));
  const price = intercept - slope * quantity;
  const profit = (price - marginalCost) * quantity;
  const xMax = Math.max(quantity * 1.7, 20);
  return {
    quantity,
    price,
    profit,
    panel: panel(
      id,
      "数量 Q",
      "价格 P",
      [0, xMax],
      [0, intercept * 1.08],
      [
        series(
          `${id}-demand`,
          `${label} 需求 D`,
          sample(0, xMax, 80, (q) => intercept - slope * q).filter((point) => point.y >= 0),
          "var(--demand)",
          { width: 3 }
        ),
        series(
          `${id}-mr`,
          `${label} 边际收益 MR`,
          sample(0, xMax, 80, (q) => intercept - 2 * slope * q).filter(
            (point) => point.y >= 0
          ),
          "var(--supply)",
          { width: 2.5, dashed: true }
        ),
        series(
          `${id}-mc`,
          "边际成本 MC",
          [
            { x: 0, y: marginalCost },
            { x: xMax, y: marginalCost }
          ],
          "var(--profit)",
          { width: 2.2 }
        )
      ],
      {
        areas: [
          area(
            `${id}-profit`,
            "利润",
            [
              { x: 0, y: marginalCost },
              { x: 0, y: price },
              { x: quantity, y: price },
              { x: quantity, y: marginalCost }
            ],
            "rgba(37, 128, 105, 0.17)",
            `${formatNumber(profit)} 元`,
            "价格高于边际成本时形成的利润矩形。",
            { formulaTex: "\\pi=(P-MC)Q" }
          )
        ],
        points: [
          {
            id: `${id}-best-response`,
            x: quantity,
            y: price,
            label: "利润最大化"
          }
        ]
      }
    )
  };
}

export const priceDiscriminationSpec: GenericSceneSpec = {
  id: "price-discrimination",
  params: [
    {
      key: "interceptA",
      label: "市场 A 需求截距",
      symbol: "a_A",
      min: 80,
      max: 180,
      step: 5,
      default: 120
    },
    {
      key: "slopeA",
      label: "市场 A 需求斜率",
      symbol: "b_A",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1
    },
    {
      key: "interceptB",
      label: "市场 B 需求截距",
      symbol: "a_B",
      min: 80,
      max: 180,
      step: 5,
      default: 96
    },
    {
      key: "slopeB",
      label: "市场 B 需求斜率",
      symbol: "b_B",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 2.4,
      precision: 1
    },
    {
      key: "marginalCost",
      label: "边际成本 MC",
      symbol: "MC",
      min: 10,
      max: 80,
      step: 1,
      default: 30
    }
  ],
  presets: [
    {
      id: "base",
      label: "三级价格歧视",
      description: "市场 A 需求弹性较小，收取较高价格。",
      values: {
        interceptA: 120,
        slopeA: 1.2,
        interceptB: 96,
        slopeB: 2.4,
        marginalCost: 30
      }
    },
    {
      id: "equal",
      label: "市场条件相同",
      description: "两个市场需求条件相同时，价格与数量相同。",
      values: {
        interceptA: 120,
        slopeA: 1.8,
        interceptB: 120,
        slopeB: 1.8,
        marginalCost: 30
      }
    }
  ],
  compute: (params) => {
    const marketA = marketPanel(
      "market-a",
      "市场 A",
      params.interceptA,
      params.slopeA,
      params.marginalCost
    );
    const marketB = marketPanel(
      "market-b",
      "市场 B",
      params.interceptB,
      params.slopeB,
      params.marginalCost
    );
    const totalProfit = marketA.profit + marketB.profit;
    const higherPriceMarket =
      Math.abs(marketA.price - marketB.price) < 0.01
        ? "两市场同价"
        : marketA.price > marketB.price
          ? "市场 A"
          : "市场 B";

    return {
      panels: [marketA.panel, marketB.panel],
      metrics: [
        metric("市场 A 价格", marketA.price, "元"),
        metric("市场 B 价格", marketB.price, "元"),
        metric("总利润", totalProfit, "元", "positive"),
        metric("较高价格市场", higherPriceMarket, "", "default")
      ],
      explanation: [
        "三级价格歧视把市场分割后，对每个市场分别按边际收益等于边际成本定价。",
        "在其他条件相似时，需求弹性越小的市场通常被收取越高的价格。"
      ],
      formulaIds: ["7-4"],
      prediction: {
        question: "在三级价格歧视中，哪个市场通常收取更高价格？",
        options: ["需求弹性较小的市场", "需求弹性较大的市场", "规模较大的市场", "成本较高的市场"],
        correctIndex: 0,
        explanation: "低弹性消费者对价格较不敏感，厂商能够收取更高的加成。"
      },
      story: [
        {
          id: "base",
          title: "分割市场",
          narration: "厂商分别观察两个市场的需求弹性并独立定价。",
          values: { marginalCost: 30 }
        },
        {
          id: "cost-up",
          title: "成本上升",
          narration: "边际成本上升会同时提高两个市场的价格并压缩数量。",
          values: { marginalCost: 50 }
        }
      ]
    };
  }
};

export const monopolisticCompetitionSpec: GenericSceneSpec = {
  id: "monopolistic-competition",
  params: [
    {
      key: "demandSlope",
      label: "需求曲线斜率",
      symbol: "b",
      min: 0.8,
      max: 4,
      step: 0.1,
      default: 2,
      precision: 1
    },
    {
      key: "costIntercept",
      label: "规模起点成本项",
      symbol: "a_0",
      min: 100,
      max: 500,
      step: 20,
      default: 300
    },
    {
      key: "costLinear",
      label: "基础单位成本",
      symbol: "a_1",
      min: 10,
      max: 30,
      step: 1,
      default: 20
    },
    {
      key: "costQuadratic",
      label: "规模不经济系数",
      symbol: "a_2",
      min: 0.2,
      max: 1,
      step: 0.05,
      default: 0.5,
      precision: 2
    }
  ],
  presets: [
    {
      id: "base",
      label: "长期均衡",
      description: "需求曲线与 LAC 相切，经济利润为零。",
      values: {
        demandSlope: 2,
        costIntercept: 300,
        costLinear: 20,
        costQuadratic: 0.5
      }
    }
  ],
  compute: (params) => {
    const b = params.demandSlope;
    const a0 = params.costIntercept;
    const a1 = params.costLinear;
    const a2 = params.costQuadratic;
    const lac = (q: number) => a0 / Math.max(q, 0.1) + a1 + a2 * q;
    const quantity = Math.sqrt(a0 / (a2 + b));
    const tangentPrice = lac(quantity);
    const intercept = tangentPrice + b * quantity;
    const minLacQ = Math.sqrt(a0 / a2);
    const minLac = a1 + 2 * Math.sqrt(a0 * a2);
    const excessCapacity = Math.max(0, minLacQ - quantity);
    const xMax = Math.max(minLacQ * 1.7, quantity * 2.4);
    const demand = sample(0, xMax, 100, (q) => Math.max(0, intercept - b * q));
    const marginalRevenue = sample(0, xMax, 100, (q) => intercept - 2 * b * q).filter(
      (point) => point.y >= 0
    );

    return {
      panels: [
        panel(
          "monopolistic-main",
          "产量 Q",
          "价格与成本",
          [0, xMax],
          [0, Math.max(intercept, minLac) * 1.15],
          [
            series("demand", "需求 d", demand, "var(--demand)", { width: 3 }),
            series("mr", "边际收益 MR", marginalRevenue, "var(--supply)", {
              width: 2.4,
              dashed: true
            }),
            series("lac", "长期平均成本 LAC", sample(0.5, xMax, 100, lac), "var(--forest)", {
              width: 2.8
            }),
            series(
              "mc",
              "边际成本 MC",
              sample(0, xMax, 100, (q) => a1 + 2 * a2 * q),
              "var(--profit)",
              {
                width: 2,
                dashed: true
              }
            )
          ],
          {
            points: [
              { id: "tangency", x: quantity, y: tangentPrice, label: "长期均衡" },
              {
                id: "min-lac",
                x: minLacQ,
                y: minLac,
                label: "LAC 最低点",
                color: "var(--profit)"
              }
            ],
            guides: [
              {
                id: "excess-capacity",
                kind: "x",
                value: quantity,
                label: "实际产量",
                dashed: true
              },
              {
                id: "efficient-scale",
                kind: "x",
                value: minLacQ,
                label: "最低成本产量",
                color: "var(--profit)",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("长期均衡价格", tangentPrice, "元"),
        metric("长期均衡产量", quantity, "单位"),
        metric("最低成本产量", minLacQ, "单位"),
        metric("多余生产能力", excessCapacity, "单位", "warning"),
        metric("经济利润", 0, "元", "positive")
      ],
      explanation: [
        "垄断竞争长期均衡时，需求曲线与长期平均成本曲线相切，经济利润为零。",
        "切点通常位于 LAC 最低点左侧，因此长期均衡存在多余生产能力。"
      ],
      formulaIds: ["7-6"],
      prediction: {
        question: "垄断竞争长期均衡点相对于 LAC 最低点通常位于哪里？",
        options: ["最低点左侧", "最低点右侧", "最低点重合", "不存在"],
        correctIndex: 0,
        explanation: "产品差别使需求曲线向下倾斜，切点不在 LAC 最低点。"
      },
      story: [
        {
          id: "tangent",
          title: "长期相切",
          narration: "进入使需求曲线下移，直到只与 LAC 相切且利润为零。",
          values: { demandSlope: 2 }
        }
      ]
    };
  }
};

export const cournotSpec: GenericSceneSpec = {
  id: "cournot",
  params: [
    {
      key: "demandIntercept",
      label: "需求截距 a",
      symbol: "a",
      min: 80,
      max: 180,
      step: 5,
      default: 120
    },
    {
      key: "demandSlope",
      label: "需求斜率 b",
      symbol: "b",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1
    },
    {
      key: "marginalCost",
      label: "边际成本 c",
      symbol: "c",
      min: 5,
      max: 60,
      step: 1,
      default: 20
    },
    {
      key: "firmCount",
      label: "厂商数量 n",
      symbol: "n",
      min: 2,
      max: 8,
      step: 1,
      default: 2
    }
  ],
  presets: [
    {
      id: "duopoly",
      label: "双寡头",
      description: "两家厂商通过反应函数相互给定对方产量进行最优反应。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        marginalCost: 20,
        firmCount: 2
      }
    },
    {
      id: "four-firms",
      label: "四家厂商",
      description: "厂商数量增加使单厂产量下降、市场总产量上升。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        marginalCost: 20,
        firmCount: 4
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const c = params.marginalCost;
    const n = Math.max(2, Math.round(params.firmCount));
    const q = Math.max(0, (a - c) / (b * (n + 1)));
    const totalQ = n * q;
    const price = a - b * totalQ;
    const profit = (price - c) * q;
    const qMax = Math.max((a - c) / b, 10);
    // 给定其余 (n-1) 家对称对手每家产量 q_r，厂商 1 的最优反应为 q_1 = (a - c - (n-1) b q_r) / (2b)
    // 其余对称对手的最优反应为 q_r = (a - c - b q_1) / (n b)，两线对任意 n >= 2 均精确交于 (q*, q*)
    const reaction1Points = Array.from({ length: 101 }, (_, index) => {
      const qOther = (qMax * index) / 100;
      const q1 = Math.max(0, (a - c - (n - 1) * b * qOther) / (2 * b));
      return { x: q1, y: qOther };
    }).filter((point) => point.x > 0 || point.y <= (a - c) / ((n - 1) * b) + qMax * 0.02);
    const reaction2 = (q1: number) => Math.max(0, (a - c - b * q1) / (n * b));

    return {
      panels: [
        panel(
          "cournot-main",
          "厂商 1 产量 q_1",
          n === 2 ? "厂商 2 产量 q_2" : "其他单厂对称产量 q_r",
          [0, qMax],
          [0, qMax],
          [
            series(
              "reaction-1",
              "厂商 1 的最优反应",
              reaction1Points,
              "var(--demand)",
              { width: 2.8 }
            ),
            series(
              "reaction-2",
              n === 2 ? "厂商 2 的最优反应" : "对称对手最优反应",
              sample(0, qMax, 100, reaction2),
              "var(--supply)",
              { width: 2.8 }
            )
          ],
          {
            points: [{ id: "cournot-equilibrium", x: q, y: q, label: "古诺均衡" }],
            annotations: [
              {
                id: "assumptions",
                x: qMax * 0.62,
                y: qMax * 0.16,
                text: "对称线性模型",
                color: "var(--muted)"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("单厂产量", q, "单位"),
        metric("行业总产量", totalQ, "单位"),
        metric("市场价格", price, "元"),
        metric("单厂利润", profit, "元", "positive"),
        metric("对称厂商数量", n, "家")
      ],
      explanation: [
        "古诺模型中，每家厂商在假定其他厂商产量不变时选择自己的最优产量。",
        "对称线性模型下，每家厂商生产 (a-c)/[b(n+1)]。该结论依赖对称成本、线性需求和产量竞争假设。"
      ],
      formulaIds: ["7-5", "10-2"],
      prediction: {
        question: "对称古诺模型中，厂商数量增加会使单厂产量怎样变化？",
        options: ["下降", "上升", "不变", "先上升后下降"],
        correctIndex: 0,
        explanation: "更多厂商分摊市场，单厂均衡产量下降。"
      },
      story: [
        {
          id: "duopoly",
          title: "双寡头",
          narration: "两条反应函数的交点给出对称古诺均衡。",
          values: { firmCount: 2 }
        },
        {
          id: "more-firms",
          title: "厂商增加",
          narration: "更多厂商使单厂产量下降，市场总产量增加。",
          values: { firmCount: 5 }
        }
      ]
    };
  }
};
