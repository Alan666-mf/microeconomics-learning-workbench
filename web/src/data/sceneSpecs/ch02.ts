import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  clamp,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const marketEquilibriumSpec: GenericSceneSpec = {
  id: "market-equilibrium",
  params: [
    {
      key: "demandIntercept",
      label: "需求截距",
      symbol: "a",
      min: 80,
      max: 160,
      step: 5,
      default: 120,
      unit: "元",
      hint: "需求曲线在价格轴上的截距。"
    },
    {
      key: "demandSlope",
      label: "需求斜率",
      symbol: "b",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1,
      hint: "需求曲线越陡，数量对价格越不敏感。"
    },
    {
      key: "supplyIntercept",
      label: "供给截距",
      symbol: "c",
      min: 5,
      max: 60,
      step: 1,
      default: 20,
      unit: "元",
      hint: "供给曲线在价格轴上的截距。"
    },
    {
      key: "supplySlope",
      label: "供给斜率",
      symbol: "s",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1,
      precision: 1,
      hint: "供给曲线越陡，数量对价格越不敏感。"
    },
    {
      key: "demandShift",
      label: "需求移动",
      symbol: "\\Delta a",
      min: -20,
      max: 40,
      step: 2,
      default: 0,
      unit: "元",
      hint: "正值表示需求曲线向右移动。"
    },
    {
      key: "supplyShift",
      label: "供给移动",
      symbol: "\\Delta S",
      min: -20,
      max: 30,
      step: 2,
      default: 0,
      unit: "元",
      hint: "正值表示供给曲线向右移动。"
    }
  ],
  presets: [
    {
      id: "base",
      label: "初始均衡",
      description: "需求与供给共同决定市场价格和数量。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        demandShift: 0,
        supplyShift: 0
      }
    },
    {
      id: "demand-up",
      label: "需求增加",
      description: "需求曲线右移，均衡价格和数量同时上升。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        demandShift: 24,
        supplyShift: 0
      }
    },
    {
      id: "supply-up",
      label: "供给增加",
      description: "供给曲线右移，均衡价格下降，均衡数量增加。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        demandShift: 0,
        supplyShift: 18
      }
    }
  ],
  compute: (params) => {
    const demandA = params.demandIntercept + params.demandShift;
    const demandB = params.demandSlope;
    const supplyC = Math.max(0, params.supplyIntercept - params.supplyShift);
    const supplyS = params.supplySlope;
    const quantity = Math.max(
      0,
      (demandA - supplyC) / (demandB + supplyS)
    );
    const price = demandA - demandB * quantity;
    const demand = sample(0, Math.max(quantity * 1.4, 20), 80, (q) =>
      demandA - demandB * q
    ).filter((point) => point.y >= 0);
    const supply = sample(0, Math.max(quantity * 1.4, 20), 80, (q) =>
      supplyC + supplyS * q
    ).filter((point) => point.y >= 0);
    const consumerSurplus = 0.5 * (demandA - price) * quantity;
    const producerSurplus = 0.5 * (price - supplyC) * quantity;
    const totalSurplus = consumerSurplus + producerSurplus;

    return {
      panels: [
        panel(
          "market-main",
          "数量 Q",
          "价格 P",
          [0, Math.max(quantity * 1.45, 30)],
          [0, Math.max(demandA * 1.08, 80)],
          [
            series("demand", "需求 D", demand, "var(--demand)", { width: 3 }),
            series("supply", "供给 S", supply, "var(--supply)", { width: 3 })
          ],
          {
            areas: [
              area(
                "consumer-surplus",
                "消费者剩余 CS",
                [
                  { x: 0, y: price },
                  { x: 0, y: demandA },
                  { x: quantity, y: price }
                ],
                "rgba(47, 111, 167, 0.18)",
                `${formatNumber(consumerSurplus)} 元`,
                "消费者愿意支付的最高总额与实际支付总额之间的差额。",
                { formulaTex: "CS=\\frac12(a-P^*)Q^*" }
              ),
              area(
                "producer-surplus",
                "生产者剩余 PS",
                [
                  { x: 0, y: supplyC },
                  { x: 0, y: price },
                  { x: quantity, y: price }
                ],
                "rgba(194, 106, 45, 0.18)",
                `${formatNumber(producerSurplus)} 元`,
                "生产者实际获得的价格与最低可接受价格之间的差额。",
                { formulaTex: "PS=\\frac12(P^*-c)Q^*" }
              )
            ],
            points: [
              {
                id: "equilibrium",
                x: quantity,
                y: price,
                label: "均衡点"
              }
            ],
            guides: [
              {
                id: "equilibrium-price",
                kind: "y",
                value: price,
                label: `P=${formatNumber(price)}`,
                dashed: true
              },
              {
                id: "equilibrium-quantity",
                kind: "x",
                value: quantity,
                label: `Q=${formatNumber(quantity)}`,
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("均衡价格", price, "元"),
        metric("均衡数量", quantity, "单位"),
        metric("消费者剩余", consumerSurplus, "元"),
        metric("生产者剩余", producerSurplus, "元"),
        metric("总剩余", totalSurplus, "元", "positive")
      ],
      explanation: [
        "需求曲线表示每个价格下消费者愿意购买的数量，供给曲线表示每个价格下生产者愿意出售的数量。",
        "两条曲线的交点决定市场均衡。需求或供给移动时，均衡价格和数量会按比较静态方式调整。"
      ],
      formulaIds: ["2-1", "2-2", "2-3"],
      prediction: {
        question: "供给不变时，需求曲线向右移动，均衡价格和数量通常怎样变化？",
        options: [
          "价格上升，数量增加",
          "价格上升，数量减少",
          "价格下降，数量增加",
          "价格和数量都下降"
        ],
        correctIndex: 0,
        explanation: "需求右移使均衡点沿供给曲线向右上方移动。"
      },
      story: [
        {
          id: "base",
          title: "形成均衡",
          narration: "价格调整到供给量与需求量相等的位置。",
          values: { demandShift: 0, supplyShift: 0 }
        },
        {
          id: "demand",
          title: "需求冲击",
          narration: "需求增加后，消费者在每个价格上愿意购买更多，均衡价格和数量上升。",
          values: { demandShift: 24, supplyShift: 0 }
        },
        {
          id: "supply",
          title: "供给扩张",
          narration: "供给增加使供给曲线右移，均衡价格下降，数量增加。",
          values: { demandShift: 0, supplyShift: 18 }
        }
      ]
    };
  }
};

export const priceControlSpec: GenericSceneSpec = {
  id: "price-control",
  params: [
    {
      key: "demandIntercept",
      label: "需求截距",
      symbol: "a",
      min: 80,
      max: 160,
      step: 5,
      default: 120,
      unit: "元"
    },
    {
      key: "demandSlope",
      label: "需求斜率",
      symbol: "b",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1
    },
    {
      key: "supplyIntercept",
      label: "供给截距",
      symbol: "c",
      min: 5,
      max: 60,
      step: 1,
      default: 20,
      unit: "元"
    },
    {
      key: "supplySlope",
      label: "供给斜率",
      symbol: "s",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1,
      precision: 1
    },
    {
      key: "policy",
      label: "政策类型",
      min: 0,
      max: 2,
      step: 1,
      default: 1,
      hint: "0 为无管制，1 为最高限价，2 为最低限价。"
    },
    {
      key: "controlPrice",
      label: "管制价格",
      symbol: "\\bar{P}",
      min: 20,
      max: 110,
      step: 1,
      default: 45,
      unit: "元"
    }
  ],
  presets: [
    {
      id: "none",
      label: "市场均衡",
      description: "不实施价格管制。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        policy: 0,
        controlPrice: 45
      }
    },
    {
      id: "ceiling",
      label: "最高限价",
      description: "法定价格低于均衡价格，形成短缺。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        policy: 1,
        controlPrice: 42
      }
    },
    {
      id: "floor",
      label: "最低限价",
      description: "法定价格高于均衡价格，形成过剩。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        supplyIntercept: 20,
        supplySlope: 1,
        policy: 2,
        controlPrice: 85
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const c = params.supplyIntercept;
    const s = params.supplySlope;
    const equilibriumQ = Math.max(0, (a - c) / (b + s));
    const equilibriumP = a - b * equilibriumQ;
    const policy = Math.round(params.policy);
    const effectivePrice =
      policy === 1
        ? Math.min(params.controlPrice, equilibriumP)
        : policy === 2
          ? Math.max(params.controlPrice, equilibriumP)
          : equilibriumP;
    const quantityDemanded = clamp((a - effectivePrice) / b, 0, a / b);
    const quantitySupplied = Math.max(0, (effectivePrice - c) / s);
    const traded =
      policy === 1
        ? Math.min(quantityDemanded, quantitySupplied)
        : policy === 2
          ? quantityDemanded
          : equilibriumQ;
    const shortage = Math.max(0, quantityDemanded - quantitySupplied);
    const surplus = Math.max(0, quantitySupplied - quantityDemanded);
    const xs = Math.max(
      equilibriumQ * 1.5,
      quantityDemanded * 1.15,
      quantitySupplied * 1.15,
      (a - c) / b + 12
    );
    const demand = sample(0, xs, 80, (q) => a - b * q).filter(
      (point) => point.y >= 0
    );
    const supply = sample(0, xs, 80, (q) => c + s * q);
    const policyText =
      policy === 0 ? "市场均衡" : policy === 1 ? "最高限价" : "最低限价";
    const controlArea =
      policy === 1
        ? [
            { x: quantitySupplied, y: effectivePrice },
            { x: quantityDemanded, y: effectivePrice },
            { x: quantityDemanded, y: a - b * quantityDemanded },
            { x: quantitySupplied, y: c + s * quantitySupplied }
          ]
        : policy === 2
          ? [
              { x: quantityDemanded, y: effectivePrice },
              { x: quantitySupplied, y: effectivePrice },
              { x: quantitySupplied, y: c + s * quantitySupplied }
            ]
          : [];

    return {
      panels: [
        panel(
          "price-control-main",
          "数量 Q",
          "价格 P",
          [0, xs],
          [0, Math.max(a * 1.08, effectivePrice * 1.2)],
          [
            series("demand", "需求 D", demand, "var(--demand)", { width: 3 }),
            series("supply", "供给 S", supply, "var(--supply)", { width: 3 })
          ],
          {
            areas:
              policy === 0
                ? []
                : [
                    area(
                      policy === 1 ? "shortage" : "surplus",
                      policy === 1 ? "短缺" : "过剩",
                      controlArea,
                      policy === 1
                        ? "rgba(182, 75, 67, 0.18)"
                        : "rgba(154, 101, 48, 0.18)",
                      `${formatNumber(policy === 1 ? shortage : surplus)} 单位`,
                      policy === 1
                        ? "最高限价使需求量大于供给量，形成短缺。"
                        : "最低限价使供给量大于需求量，形成过剩。",
                      { pattern: "diagonal", presentation: "interval" }
                    )
                  ],
            points: [
              {
                id: "equilibrium",
                x: equilibriumQ,
                y: equilibriumP,
                label: "均衡点"
              }
            ],
            guides: [
              {
                id: "control-price",
                kind: "y",
                value: effectivePrice,
                label: `${policyText} ${formatNumber(effectivePrice)} 元`,
                color: "var(--loss)",
                dashed: true
              },
              {
                id: "traded-quantity",
                kind: "x",
                value: traded,
                label: `成交量 ${formatNumber(traded)}`,
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("均衡价格", equilibriumP, "元"),
        metric("实际成交价格", effectivePrice, "元"),
        metric("实际成交量", traded, "单位"),
        metric("短缺", shortage, "单位", shortage > 0 ? "negative" : "default"),
        metric("过剩", surplus, "单位", surplus > 0 ? "warning" : "default")
      ],
      explanation: [
        "最高限价低于均衡价格时，消费者需求增加而生产者供给减少，市场出现短缺。",
        "最低限价高于均衡价格时，供给量超过需求量，市场出现过剩。"
      ],
      formulaIds: ["2-1", "2-2", "2-3"],
      prediction: {
        question: "最高限价低于市场均衡价格时，通常会出现什么结果？",
        options: ["短缺", "过剩", "均衡数量增加", "供给曲线右移"],
        correctIndex: 0,
        explanation: "较低价格提高了需求量，同时降低了供给量。"
      },
      story: [
        {
          id: "none",
          title: "无管制",
          narration: "市场在供给量与需求量相等处形成均衡。",
          values: { policy: 0, controlPrice: 45 }
        },
        {
          id: "ceiling",
          title: "压低价格",
          narration: "最高限价使价格低于均衡水平，产生短缺。",
          values: { policy: 1, controlPrice: 42 }
        },
        {
          id: "floor",
          title: "抬高价格",
          narration: "最低限价使价格高于均衡水平，产生过剩。",
          values: { policy: 2, controlPrice: 85 }
        }
      ]
    };
  }
};

export const cobwebSpec: GenericSceneSpec = {
  id: "cobweb",
  params: [
    {
      key: "demandIntercept",
      label: "需求截距",
      symbol: "a",
      min: 80,
      max: 160,
      step: 5,
      default: 120
    },
    {
      key: "demandSlope",
      label: "需求斜率",
      symbol: "b",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1
    },
    {
      key: "supplyIntercept",
      label: "供给截距",
      symbol: "c",
      min: 5,
      max: 60,
      step: 1,
      default: 20
    },
    {
      key: "supplySlope",
      label: "供给斜率",
      symbol: "s",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1,
      precision: 1
    },
    {
      key: "initialPrice",
      label: "初始价格",
      symbol: "P_0",
      min: 25,
      max: 110,
      step: 1,
      default: 90
    },
    {
      key: "periods",
      label: "迭代期数",
      symbol: "T",
      min: 3,
      max: 12,
      step: 1,
      default: 8
    }
  ],
  presets: [
    {
      id: "convergent",
      label: "收敛",
      description: "供给曲线比需求曲线更陡（供给斜率更大），价格波动逐步收敛。",
      values: {
        demandIntercept: 120,
        demandSlope: 1,
        supplyIntercept: 20,
        supplySlope: 2,
        initialPrice: 95,
        periods: 8
      }
    },
    {
      id: "divergent",
      label: "发散",
      description: "需求曲线比供给曲线更陡（需求斜率更大），价格波动逐期扩大。",
      values: {
        demandIntercept: 120,
        demandSlope: 2,
        supplyIntercept: 20,
        supplySlope: 1,
        initialPrice: 95,
        periods: 8
      }
    },
    {
      id: "closed",
      label: "封闭循环",
      description: "供给与需求斜率相等，价格持续循环。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.4,
        supplyIntercept: 20,
        supplySlope: 1.4,
        initialPrice: 95,
        periods: 8
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const c = params.supplyIntercept;
    const s = params.supplySlope;
    const periods = Math.max(3, Math.round(params.periods));
    let price = params.initialPrice;
    const path: Array<{ x: number; y: number }> = [];
    const pricePairs: Array<{ from: number; to: number }> = [];

    for (let index = 0; index < periods; index += 1) {
      // 供给数量不能为负：价格低于供给截距时产量为 0
      const quantity = Math.max(0, (price - c) / s);
      const nextPrice = clamp(a - b * quantity, c, a);
      path.push({ x: quantity, y: price });
      path.push({ x: quantity, y: nextPrice });
      pricePairs.push({ from: price, to: nextPrice });
      price = nextPrice;
    }

    const equilibriumQ = (a - c) / (b + s);
    const equilibriumP = a - b * equilibriumQ;
    const ratio = s / b;
    const status =
      Math.abs(ratio - 1) < 0.03
        ? "封闭循环"
        : ratio > 1
          ? "收敛"
          : "发散";
    const xMax = Math.max(
      equilibriumQ * 1.6,
      ...path.map((point) => point.x),
      30
    );

    return {
      panels: [
        panel(
          "cobweb-main",
          "数量 Q",
          "价格 P",
          [0, xMax],
          [0, Math.max(a * 1.1, ...pricePairs.flatMap((pair) => [pair.from, pair.to]))],
          [
            series(
              "demand",
              "需求 D",
              sample(0, xMax, 70, (q) => a - b * q).filter((point) => point.y >= 0),
              "var(--demand)",
              { width: 3 }
            ),
            series(
              "supply",
              "供给 S",
              sample(0, xMax, 70, (q) => c + s * q),
              "var(--supply)",
              { width: 3 }
            ),
            series("path", "蛛网路径", path, "var(--profit)", {
              kind: "step",
              width: 2
            })
          ],
          {
            points: [
              {
                id: "equilibrium",
                x: equilibriumQ,
                y: equilibriumP,
                label: "均衡点"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("均衡价格", equilibriumP, "元"),
        metric("均衡数量", equilibriumQ, "单位"),
        metric("供给斜率与需求斜率之比", ratio, "", "default"),
        metric("价格波动", status, "", status === "发散" ? "negative" : "positive")
      ],
      explanation: [
        "蛛网模型用本期价格解释下期供给、再用下期供给沿需求曲线决定下一期价格。",
        "供给曲线比需求曲线更陡（供给斜率大于需求斜率）时，每期偏差都会缩小，波动逐步收敛；需求曲线更陡时波动逐期放大；两者斜率相等时形成封闭循环。"
      ],
      formulaIds: ["2-1", "2-2", "2-8"],
      prediction: {
        question: "蛛网模型中，需求斜率大于供给斜率时，价格波动通常会怎样变化？",
        options: ["不断发散", "逐步收敛", "固定循环", "立即消失"],
        correctIndex: 0,
        explanation: "需求曲线比供给曲线更陡时，供给对价格的反应被放大，每期偏差都会扩大，波动不断发散。"
      },
      story: [
        {
          id: "convergent",
          title: "收敛型蛛网",
          narration: "供给曲线较陡、需求曲线较平缓时，价格偏离会逐期缩小。",
          values: { demandSlope: 1, supplySlope: 2, periods: 9 }
        },
        {
          id: "divergent",
          title: "发散型蛛网",
          narration: "需求斜率大于供给斜率时，价格波动逐期放大。",
          values: { demandSlope: 2, supplySlope: 1, periods: 9 }
        },
        {
          id: "closed",
          title: "封闭循环",
          narration: "供给与需求斜率相等时，价格围绕均衡点持续循环。",
          values: { demandSlope: 1.4, supplySlope: 1.4, periods: 9 }
        }
      ]
    };
  }
};
