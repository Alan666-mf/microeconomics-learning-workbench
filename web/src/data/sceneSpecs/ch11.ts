import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const externalitySpec: GenericSceneSpec = {
  id: "externality",
  params: [
    {
      key: "demandIntercept",
      label: "需求截距",
      symbol: "a",
      min: 80,
      max: 180,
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
      key: "privateCostIntercept",
      label: "私人成本截距",
      symbol: "c",
      min: 5,
      max: 50,
      step: 1,
      default: 20
    },
    {
      key: "privateCostSlope",
      label: "私人成本斜率",
      symbol: "s",
      min: 0.3,
      max: 2,
      step: 0.1,
      default: 0.6,
      precision: 1
    },
    {
      key: "marginalExternalCost",
      label: "边际外部成本",
      symbol: "MEC",
      min: 0,
      max: 30,
      step: 1,
      default: 12
    }
  ],
  presets: [
    {
      id: "externality",
      label: "负外部性",
      description: "私人成本低于社会成本，市场产量高于社会最优。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        privateCostIntercept: 20,
        privateCostSlope: 0.6,
        marginalExternalCost: 12
      }
    },
    {
      id: "pigou",
      label: "高外部成本与庇古税",
      description: "边际外部成本扩大时，所需庇古税与无谓损失同步增大。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        privateCostIntercept: 20,
        privateCostSlope: 0.6,
        marginalExternalCost: 24
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const c = params.privateCostIntercept;
    const s = params.privateCostSlope;
    const mec = params.marginalExternalCost;
    // 恒定单位外部成本 mec 使社会边际成本平行上移：MSC(Q) = c + mec + sQ
    const marketQ = Math.max(0, (a - c) / (b + s));
    const socialQ = Math.max(0, (a - c - mec) / (b + s));
    const marketPrice = a - b * marketQ;
    const socialPrice = a - b * socialQ;
    const socialCostAtMarket = c + mec + s * marketQ;
    const dwl = 0.5 * (marketQ - socialQ) * mec;
    const xMax = Math.max(marketQ * 1.4, socialQ * 1.6, 20);
    const demand = sample(0, xMax, 80, (q) => a - b * q).filter(
      (point) => point.y >= 0
    );
    const privateCost = sample(0, xMax, 80, (q) => c + s * q);
    const socialCost = sample(0, xMax, 80, (q) => c + mec + s * q);

    return {
      panels: [
        panel(
          "externality-main",
          "产量 Q",
          "价格与成本",
          [0, xMax],
          [0, Math.max(a, socialCostAtMarket, c + mec + s * xMax * 0.8) * 1.08],
          [
            series("demand", "需求或边际社会收益", demand, "var(--demand)", {
              width: 3
            }),
            series("mpc", "私人边际成本", privateCost, "var(--supply)", {
              width: 2.5
            }),
            series("msc", "社会边际成本", socialCost, "var(--loss)", {
              width: 3
            })
          ],
          {
            areas: [
              area(
                "dwl",
                "无谓损失",
                [
                  { x: socialQ, y: socialPrice },
                  { x: marketQ, y: marketPrice },
                  { x: marketQ, y: socialCostAtMarket }
                ],
                "rgba(104, 119, 113, 0.22)",
                `${formatNumber(dwl)} 元`,
                "负外部性使市场产量超过社会最优产量，形成无谓损失。",
                {
                  pattern: "diagonal",
                  formulaTex:
                    "\\text{DWL}=\\frac12\\,\\mathrm{MEC}\\,(Q_M-Q^*)"
                }
              )
            ],
            points: [
              { id: "market-equilibrium", x: marketQ, y: marketPrice, label: "市场均衡" },
              {
                id: "social-optimum",
                x: socialQ,
                y: socialPrice,
                label: "社会最优",
                color: "var(--profit)"
              }
            ],
            guides: [
              {
                id: "social-quantity",
                kind: "x",
                value: socialQ,
                label: "社会最优产量",
                color: "var(--profit)",
                dashed: true
              },
              {
                id: "market-quantity",
                kind: "x",
                value: marketQ,
                label: "市场产量",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("市场产量", marketQ, "单位"),
        metric("社会最优产量", socialQ, "单位"),
        metric("庇古税", mec, "元", "positive"),
        metric("无谓损失", dwl, "元", "negative")
      ],
      explanation: [
        "负外部性使私人边际成本低于社会边际成本，市场因此生产过多。",
        "庇古税把边际外部成本纳入私人决策，使市场产量向社会最优产量收缩。"
      ],
      formulaIds: ["11-1", "11-2"],
      prediction: {
        question: "存在负外部性时，市场产量相对于社会最优产量通常怎样？",
        options: ["偏高", "偏低", "相等", "为零"],
        correctIndex: 0,
        explanation: "厂商没有承担全部社会成本，因此生产超过社会最优水平。"
      },
      story: [
        {
          id: "market",
          title: "只看私人成本",
          narration: "厂商按私人边际成本决定产量，忽略对外部的影响。",
          values: { marginalExternalCost: 0 }
        },
        {
          id: "social",
          title: "纳入社会成本",
          narration: "社会边际成本高于私人边际成本，最优产量下降。",
          values: { marginalExternalCost: 12 }
        },
        {
          id: "tax",
          title: "外部成本扩大",
          narration: "边际外部成本升至 24 元时，需要征收等额庇古税才能把私人边际成本上移至社会边际成本。",
          values: { marginalExternalCost: 24 }
        }
      ]
    };
  }
};

export const publicGoodsSpec: GenericSceneSpec = {
  id: "public-goods",
  params: [
    {
      key: "interceptA",
      label: "A 的支付意愿截距",
      symbol: "a",
      min: 4,
      max: 20,
      step: 1,
      default: 12
    },
    {
      key: "slopeA",
      label: "A 的边际意愿递减",
      symbol: "b",
      min: 0.1,
      max: 1,
      step: 0.1,
      default: 0.4,
      precision: 1
    },
    {
      key: "interceptB",
      label: "B 的支付意愿截距",
      symbol: "c",
      min: 4,
      max: 20,
      step: 1,
      default: 8
    },
    {
      key: "slopeB",
      label: "B 的边际意愿递减",
      symbol: "d",
      min: 0.1,
      max: 1,
      step: 0.1,
      default: 0.3,
      precision: 1
    },
    {
      key: "marginalCost",
      label: "供给边际成本",
      symbol: "MC",
      min: 1,
      max: 12,
      step: 1,
      default: 4
    }
  ],
  presets: [
    {
      id: "base",
      label: "公共物品",
      description: "个人需求曲线垂直加总后与边际成本相交。",
      values: {
        interceptA: 12,
        slopeA: 0.4,
        interceptB: 8,
        slopeB: 0.3,
        marginalCost: 4
      }
    },
    {
      id: "higher-demand",
      label: "支付意愿提高",
      description: "两人的支付意愿提高后，公共物品最优供给增加。",
      values: {
        interceptA: 16,
        slopeA: 0.4,
        interceptB: 12,
        slopeB: 0.3,
        marginalCost: 4
      }
    }
  ],
  compute: (params) => {
    const a = params.interceptA;
    const b = params.slopeA;
    const c = params.interceptB;
    const d = params.slopeB;
    const mc = params.marginalCost;
    // 分段垂直加总：ΣMB(q) = max(0, a - bq) + max(0, c - dq)，在 min(a/b, c/d) 处存在折点
    const qA = a / b;
    const qB = c / d;
    const qKink = Math.min(qA, qB);
    const mbSum = (q: number) => Math.max(0, a - b * q) + Math.max(0, c - d * q);
    const mbAtKink = mbSum(qKink);
    let quantity = 0;
    if (mc < a + c) {
      if (mc >= mbAtKink) {
        quantity = Math.max(0, (a + c - mc) / (b + d));
      } else if (qA >= qB) {
        quantity = Math.max(0, (a - mc) / b);
      } else {
        quantity = Math.max(0, (c - mc) / d);
      }
    }
    const xMax = Math.max(quantity * 1.5, Math.max(qA, qB) * 1.08, 12);
    const mbA = sample(0, xMax, 100, (q) => Math.max(0, a - b * q));
    const mbB = sample(0, xMax, 100, (q) => Math.max(0, c - d * q));
    const totalMb = [
      ...sample(0, xMax, 100, mbSum),
      ...(qKink > 0 && qKink < xMax ? [{ x: qKink, y: mbAtKink }] : [])
    ].sort((left, right) => left.x - right.x);

    return {
      panels: [
        panel(
          "public-goods-main",
          "公共物品数量 Q",
          "边际收益与成本",
          [0, xMax],
          [0, Math.max(a + c, mc) * 1.08],
          [
            series("mb-a", "A 的边际收益", mbA, "var(--demand)", {
              width: 2.2
            }),
            series("mb-b", "B 的边际收益", mbB, "var(--profit)", {
              width: 2.2
            }),
            series("mb-total", "社会边际收益 ΣMB", totalMb, "var(--supply)", {
              width: 3
            }),
            series(
              "mc",
              "边际成本 MC",
              [
                { x: 0, y: mc },
                { x: xMax, y: mc }
              ],
              "var(--loss)",
              { width: 2.4 }
            )
          ],
          {
            points: [
              { id: "optimal", x: quantity, y: mc, label: "最优供给" }
            ],
            guides: [
              {
                id: "optimal-q",
                kind: "x",
                value: quantity,
                label: `Q^* = ${formatNumber(quantity)}`,
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("最优供给量", quantity, "单位"),
        metric("边际成本", mc, "元"),
        metric("A 的支付意愿", Math.max(0, a - b * quantity), "元"),
        metric("B 的支付意愿", Math.max(0, c - d * quantity), "元")
      ],
      explanation: [
        "公共物品同时具有非竞争性与非排他性，消费者消费的是同一单位。",
        "公共物品需求曲线应由个人需求曲线垂直加总，最优供给满足总边际收益等于边际成本。"
      ],
      formulaIds: ["11-3"],
      prediction: {
        question: "公共物品需求曲线的正确加总方式是什么？",
        options: ["垂直加总", "水平加总", "取最大值", "取平均值"],
        correctIndex: 0,
        explanation: "所有人同时消费同一单位公共物品，因此支付意愿按价格方向相加。"
      },
      story: [
        {
          id: "individual",
          title: "个人支付意愿",
          narration: "先分别观察 A 与 B 对公共物品的边际支付意愿。",
          values: { interceptA: 12, interceptB: 8 }
        },
        {
          id: "vertical",
          title: "垂直加总",
          narration: "在同一数量上，把两人的边际收益相加得到社会边际收益。",
          values: { interceptA: 16, interceptB: 12 }
        }
      ]
    };
  }
};

export const positiveExternalitySpec: GenericSceneSpec = {
  id: "positive-externality",
  params: [
    {
      key: "privateBenefitIntercept",
      label: "私人收益截距",
      symbol: "a",
      min: 60,
      max: 160,
      step: 5,
      default: 100
    },
    {
      key: "privateBenefitSlope",
      label: "私人收益斜率",
      symbol: "b",
      min: 0.4,
      max: 2,
      step: 0.1,
      default: 0.8,
      precision: 1
    },
    {
      key: "costIntercept",
      label: "边际成本截距",
      symbol: "c",
      min: 10,
      max: 50,
      step: 1,
      default: 20
    },
    {
      key: "costSlope",
      label: "边际成本斜率",
      symbol: "s",
      min: 0.3,
      max: 2,
      step: 0.1,
      default: 0.6,
      precision: 1
    },
    {
      key: "marginalExternalBenefit",
      label: "边际外部收益",
      symbol: "MEB",
      min: 0,
      max: 30,
      step: 1,
      default: 12
    }
  ],
  presets: [
    {
      id: "underprovision",
      label: "正外部性",
      description: "私人收益低于社会收益，市场产量不足。",
      values: {
        privateBenefitIntercept: 100,
        privateBenefitSlope: 0.8,
        costIntercept: 20,
        costSlope: 0.6,
        marginalExternalBenefit: 12
      }
    },
    {
      id: "subsidy",
      label: "高外部收益与补贴",
      description: "边际外部收益扩大时，供给不足与所需庇古补贴同步增大。",
      values: {
        privateBenefitIntercept: 100,
        privateBenefitSlope: 0.8,
        costIntercept: 20,
        costSlope: 0.6,
        marginalExternalBenefit: 22
      }
    }
  ],
  compute: (params) => {
    const a = params.privateBenefitIntercept;
    const b = params.privateBenefitSlope;
    const c = params.costIntercept;
    const s = params.costSlope;
    const meb = params.marginalExternalBenefit;
    const marketQ = Math.max(0, (a - c) / (b + s));
    const socialQ = Math.max(0, (a + meb - c) / (b + s));
    const marketPrice = a - b * marketQ;
    const socialBenefit = a + meb - b * socialQ;
    const dwl = 0.5 * (socialQ - marketQ) * meb;
    const xMax = Math.max(socialQ * 1.5, marketQ * 1.5, 20);

    return {
      panels: [
        panel(
          "positive-externality-main",
          "产量 Q",
          "收益与成本",
          [0, xMax],
          [0, Math.max(a + meb, socialBenefit, c + s * xMax * 0.85) * 1.08],
          [
            series(
              "mpb",
              "私人边际收益",
              sample(0, xMax, 100, (q) => Math.max(0, a - b * q)),
              "var(--demand)",
              { width: 2.5 }
            ),
            series(
              "msb",
              "社会边际收益",
              sample(0, xMax, 100, (q) => Math.max(0, a + meb - b * q)),
              "var(--profit)",
              { width: 3 }
            ),
            series(
              "mc",
              "边际成本",
              sample(0, xMax, 100, (q) => c + s * q),
              "var(--supply)",
              { width: 2.5 }
            )
          ],
          {
            areas: [
              area(
                "dwl",
                "福利损失",
                [
                  { x: marketQ, y: marketPrice },
                  { x: socialQ, y: socialBenefit },
                  { x: marketQ, y: a + meb - b * marketQ }
                ],
                "rgba(37, 128, 105, 0.18)",
                `${formatNumber(dwl)} 元`,
                "正外部性使市场供给不足，形成潜在的福利损失。",
                {
                  pattern: "diagonal",
                  formulaTex:
                    "\\text{DWL}=\\frac12\\,\\mathrm{MEB}\\,(Q^*-Q_M)"
                }
              )
            ],
            points: [
              { id: "market-point", x: marketQ, y: marketPrice, label: "市场均衡" },
              {
                id: "social-point",
                x: socialQ,
                y: socialBenefit,
                label: "社会最优",
                color: "var(--profit)"
              }
            ],
            guides: [
              {
                id: "market-q",
                kind: "x",
                value: marketQ,
                label: "市场产量",
                dashed: true
              },
              {
                id: "social-q",
                kind: "x",
                value: socialQ,
                label: "社会最优",
                color: "var(--profit)",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("市场产量", marketQ, "单位"),
        metric("社会最优产量", socialQ, "单位"),
        metric("边际外部收益", meb, "元", "positive"),
        metric("福利损失", dwl, "元", "warning")
      ],
      explanation: [
        "正外部性使私人边际收益低于社会边际收益，市场供给不足。",
        "补贴可以按边际外部收益校正私人激励，使产量向社会最优水平移动。"
      ],
      formulaIds: ["11-4"],
      prediction: {
        question: "存在正外部性时，市场产量相对于社会最优产量通常怎样？",
        options: ["偏低", "偏高", "相等", "为零"],
        correctIndex: 0,
        explanation: "生产者没有获得全部社会收益，因此生产少于社会最优水平。"
      },
      story: [
        {
          id: "market",
          title: "私人收益",
          narration: "私人决策只考虑自身收益，忽略对他人的正外部收益。",
          values: { marginalExternalBenefit: 0 }
        },
        {
          id: "social",
          title: "社会收益",
          narration: "社会边际收益高于私人边际收益，社会最优产量更高。",
          values: { marginalExternalBenefit: 12 }
        },
        {
          id: "subsidy",
          title: "外部收益扩大",
          narration: "边际外部收益升至 22 元时，需要按等额庇古补贴把私人收益曲线提升至社会收益水平。",
          values: { marginalExternalBenefit: 22 }
        }
      ]
    };
  }
};
