import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

function cobbDouglasIndifference(
  utility: number,
  alpha: number,
  xMax: number,
  yMax: number
): Array<{ x: number; y: number }> {
  return sample(0.1, xMax, 100, (x) =>
    (utility / x ** alpha) ** (1 / (1 - alpha))
  ).filter((point) => Number.isFinite(point.y) && point.y <= yMax);
}

export const incomeSubstitutionSpec: GenericSceneSpec = {
  id: "income-substitution",
  params: [
    {
      key: "income",
      label: "收入 I",
      symbol: "I",
      min: 80,
      max: 240,
      step: 5,
      default: 120,
      unit: "元"
    },
    {
      key: "priceBefore",
      label: "原价格",
      symbol: "P_{X0}",
      min: 1.5,
      max: 5,
      step: 0.1,
      default: 3,
      precision: 1,
      unit: "元"
    },
    {
      key: "priceAfter",
      label: "新价格",
      symbol: "P_{X1}",
      min: 0.8,
      max: 4,
      step: 0.1,
      default: 2,
      precision: 1,
      unit: "元"
    },
    {
      key: "priceY",
      label: "商品 Y 价格",
      symbol: "P_Y",
      min: 1,
      max: 5,
      step: 0.1,
      default: 2,
      precision: 1,
      unit: "元"
    },
    {
      key: "alpha",
      label: "商品 X 偏好权重",
      symbol: "\\alpha",
      min: 0.2,
      max: 0.8,
      step: 0.01,
      default: 0.5,
      precision: 2
    }
  ],
  presets: [
    {
      id: "price-drop",
      label: "价格下降",
      description: "商品 X 价格下降，分解替代效应与收入效应。",
      values: {
        income: 120,
        priceBefore: 3,
        priceAfter: 2,
        priceY: 2,
        alpha: 0.5
      }
    },
    {
      id: "price-rise",
      label: "价格上升",
      description: "商品 X 价格上升，正常品的替代效应与收入效应同向减少需求量。",
      values: {
        income: 120,
        priceBefore: 2,
        priceAfter: 3.2,
        priceY: 2,
        alpha: 0.5
      }
    }
  ],
  compute: (params) => {
    const { income, priceBefore, priceAfter, priceY, alpha } = params;
    const x0 = (alpha * income) / priceBefore;
    const y0 = ((1 - alpha) * income) / priceY;
    const utility = x0 ** alpha * y0 ** (1 - alpha);
    const x1 = (alpha * income) / priceAfter;
    const compensatedIncome =
      utility *
      (priceAfter / alpha) ** alpha *
      (priceY / (1 - alpha)) ** (1 - alpha);
    const xSubstitution = (alpha * compensatedIncome) / priceAfter;
    const ySubstitution = ((1 - alpha) * compensatedIncome) / priceY;
    const substitutionEffect = xSubstitution - x0;
    const incomeEffect = x1 - xSubstitution;
    const totalEffect = x1 - x0;
    const y1 = ((1 - alpha) * income) / priceY;
    const xMax = Math.max(
      x0,
      x1,
      xSubstitution,
      income / priceBefore,
      income / priceAfter
    ) * 1.12;
    const yMax = Math.max(y0, y1, ySubstitution, income / priceY) * 1.15;

    return {
      panels: [
        panel(
          "income-substitution-main",
          "商品 X",
          "商品 Y",
          [0, xMax],
          [0, yMax],
          [
            series(
              "budget-before",
              "原预算线",
              [
                { x: 0, y: income / priceY },
                { x: income / priceBefore, y: 0 }
              ],
              "var(--forest)",
              { width: 2.4 }
            ),
            series(
              "budget-after",
              "新预算线",
              [
                { x: 0, y: income / priceY },
                { x: income / priceAfter, y: 0 }
              ],
              "var(--supply)",
              { width: 2.8 }
            ),
            series(
              "budget-compensated",
              "补偿预算线",
              [
                { x: 0, y: compensatedIncome / priceY },
                { x: compensatedIncome / priceAfter, y: 0 }
              ],
              "var(--profit)",
              { width: 2, dashed: true }
            ),
            series(
              "indifference-before",
              "原无差异曲线",
              cobbDouglasIndifference(utility, alpha, xMax, yMax),
              "var(--dwl)",
              { width: 2, dashed: true }
            ),
            series(
              "indifference-after",
              "新无差异曲线",
              cobbDouglasIndifference(
                x1 ** alpha * y1 ** (1 - alpha),
                alpha,
                xMax,
                yMax
              ),
              "var(--profit)",
              { width: 2 }
            )
          ],
          {
            points: [
              { id: "bundle-before", x: x0, y: y0, label: "原最优组合" },
              {
                id: "bundle-substitution",
                x: xSubstitution,
                y: ySubstitution,
                label: "补偿点"
              },
              { id: "bundle-after", x: x1, y: y1, label: "新最优组合" }
            ],
            guides: [
              {
                id: "x-before",
                kind: "x",
                value: x0,
                label: `X_0 = ${formatNumber(x0)}`,
                dashed: true
              },
              {
                id: "x-substitution",
                kind: "x",
                value: xSubstitution,
                label: `X_s = ${formatNumber(xSubstitution)}`,
                color: "var(--profit)",
                dashed: true
              },
              {
                id: "x-after",
                kind: "x",
                value: x1,
                label: `X_1 = ${formatNumber(x1)}`,
                color: "var(--supply)",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("原最优 X", x0, "单位"),
        metric("替代效应", substitutionEffect, "单位"),
        metric("收入效应", incomeEffect, "单位"),
        metric("总效应", totalEffect, "单位"),
        metric("新最优 X", x1, "单位", "positive")
      ],
      explanation: [
        "价格变化的总效应可以拆为替代效应和收入效应。替代效应始终沿着原效用水平衡量。",
        "对正常品，价格下降时替代效应和收入效应都提高需求量；低档品和吉芬品需要另行判断收入效应方向。"
      ],
      formulaIds: ["3-5", "3-6", "3-7"],
      prediction: {
        question: "正常品价格下降时，替代效应和收入效应对需求量的方向通常如何？",
        options: ["两者都增加需求", "两者都减少需求", "替代增加，收入减少", "方向无法确定"],
        correctIndex: 0,
        explanation: "正常品的收入效应与替代效应同向，价格下降会提高需求量。"
      },
      story: [
        {
          id: "before",
          title: "原均衡",
          narration: "在原价格下，预算线与无差异曲线相切。",
          values: { priceAfter: 3 }
        },
        {
          id: "substitution",
          title: "小幅降价分解",
          narration: "价格小幅下降时，先沿原无差异曲线看到补偿点（替代效应），再平移到新预算线（收入效应）。",
          values: { priceAfter: 2.4 }
        },
        {
          id: "income",
          title: "降价幅度扩大",
          narration: "价格进一步下降后，替代效应与收入效应同时放大，总效应等于两者之和。",
          values: { priceAfter: 1.8 }
        }
      ]
    };
  }
};

export const priceConsumptionCurveSpec: GenericSceneSpec = {
  id: "price-consumption-curve",
  params: [
    {
      key: "income",
      label: "收入 I",
      symbol: "I",
      min: 80,
      max: 240,
      step: 5,
      default: 120
    },
    {
      key: "priceY",
      label: "商品 Y 价格",
      symbol: "P_Y",
      min: 1,
      max: 5,
      step: 0.1,
      default: 2,
      precision: 1
    },
    {
      key: "alpha",
      label: "商品 X 偏好权重",
      symbol: "\\alpha",
      min: 0.2,
      max: 0.8,
      step: 0.01,
      default: 0.5,
      precision: 2
    },
    {
      key: "currentPrice",
      label: "当前 X 价格",
      symbol: "P_X",
      min: 0.8,
      max: 6,
      step: 0.1,
      default: 3,
      precision: 1
    }
  ],
  presets: [
    {
      id: "base",
      label: "标准偏好",
      description: "追踪价格下降时的均衡点与派生需求。",
      values: { income: 120, priceY: 2, alpha: 0.5, currentPrice: 3 }
    }
  ],
  compute: (params) => {
    const prices = [1, 1.5, 2, 2.5, 3, 4, 5];
    const currentPrice = params.currentPrice;
    const currentX = (params.alpha * params.income) / currentPrice;
    const currentY = ((1 - params.alpha) * params.income) / params.priceY;
    const xMax = Math.max(
      (params.alpha * params.income) / 0.8,
      params.income / params.priceY
    ) * 1.08;
    const priceMax = Math.max(...prices, currentPrice) * 1.1;
    // 面板 2 横轴为数量 X、纵轴为价格 Px，因此点坐标应为 { x: quantity, y: price }
    const demand = Array.from({ length: 101 }, (_, index) => {
      const price = 0.8 + ((priceMax - 0.8) * index) / 100;
      const quantity = (params.alpha * params.income) / price;
      return { x: quantity, y: price };
    }).filter((point) => point.x <= xMax);
    const equilibria = prices.map((price) => ({
      price,
      x: (params.alpha * params.income) / price,
      y: currentY
    }));

    return {
      panels: [
        panel(
          "pcc-main",
          "商品 X",
          "商品 Y",
          [0, xMax],
          [0, params.income / params.priceY * 1.2],
          [
            series(
              "pcc",
              "价格消费曲线",
              equilibria.map((item) => ({ x: item.x, y: item.y })),
              "var(--profit)",
              { width: 2.8 }
            ),
            ...prices.slice(2).map((price, index) =>
              series(
                `budget-${price}`,
                `${price} 元预算线`,
                [
                  { x: 0, y: params.income / params.priceY },
                  { x: params.income / price, y: 0 }
                ],
                "var(--dwl)",
                { width: 1, dashed: true, ghost: index > 2 }
              )
            )
          ],
          {
            points: [
              ...equilibria.map((item) => ({
                x: item.x,
                y: item.y,
                label: `P=${item.price}`
              })),
              {
                id: "current",
                x: currentX,
                y: currentY,
                label: "当前均衡",
                color: "var(--supply)"
              }
            ]
          }
        ),
        panel(
          "derived-demand",
          "数量 X",
          "价格 Px",
          [0, xMax],
          [0, priceMax],
          [
            series("derived-demand", "派生需求", demand, "var(--demand)", {
              width: 3
            })
          ],
          {
            points: [
              {
                id: "current-demand",
                x: currentX,
                y: currentPrice,
                label: "当前需求点",
                color: "var(--supply)"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("当前 X 价格", currentPrice, "元"),
        metric("当前 X 数量", currentX, "单位"),
        metric("当前 Y 数量", currentY, "单位"),
        metric("均衡点数", prices.length, "个", "positive")
      ],
      explanation: [
        "保持收入和 Y 价格不变，连续改变 X 价格，均衡点移动的轨迹称为价格消费曲线。",
        "把每个价格与对应的最优 X 数量画在一起，就得到从消费者均衡推导出的需求曲线。"
      ],
      formulaIds: ["3-5", "3-6", "3-8"],
      prediction: {
        question: "商品 X 价格下降时，价格消费曲线记录的是什么？",
        options: ["不同价格下的最优组合", "同一条无差异曲线", "成本曲线", "生产可能性边界"],
        correctIndex: 0,
        explanation: "价格消费曲线连接不同价格下消费者效用最大化的组合。"
      },
      story: [
        {
          id: "high-price",
          title: "高价",
          narration: "价格较高时，预算线较陡，X 的最优数量较少。",
          values: { currentPrice: 5 }
        },
        {
          id: "middle-price",
          title: "价格下降",
          narration: "价格下降后预算线绕纵轴交点向外旋转，X 的最优数量增加。",
          values: { currentPrice: 3 }
        },
        {
          id: "low-price",
          title: "低价",
          narration: "均衡点继续沿价格消费曲线移动，映射为需求曲线上的新点。",
          values: { currentPrice: 1.5 }
        }
      ]
    };
  }
};

export const marginalUtilitySpec: GenericSceneSpec = {
  id: "marginal-utility",
  params: [
    {
      key: "intercept",
      label: "初始边际效用",
      symbol: "a",
      min: 10,
      max: 24,
      step: 1,
      default: 24
    },
    {
      key: "depreciation",
      label: "边际效用递减速度",
      symbol: "b",
      min: 0.5,
      max: 1.6,
      step: 0.1,
      default: 0.8,
      precision: 1
    },
    {
      key: "quantity",
      label: "当前消费量",
      symbol: "Q",
      min: 1,
      max: 25,
      step: 1,
      default: 8
    }
  ],
  presets: [
    {
      id: "base",
      label: "标准偏好",
      description: "边际效用随消费量增加而下降。",
      values: { intercept: 24, depreciation: 0.8, quantity: 8 }
    },
    {
      id: "fast",
      label: "快速递减",
      description: "新增消费带来的边际效用在较少的数量后迅速下降。",
      values: { intercept: 24, depreciation: 1.4, quantity: 8 }
    }
  ],
  compute: (params) => {
    const a = params.intercept;
    const b = params.depreciation;
    const q = params.quantity;
    const qMax = Math.min(36, Math.max(12, Math.ceil(a / b) + 2));
    const totalUtility = (value: number) => a * value - 0.5 * b * value ** 2;
    const marginalUtility = (value: number) => a - b * value;
    const currentMU = marginalUtility(q);
    const currentTU = totalUtility(q);
    const peakQ = a / b;
    const totalSamples = sample(0, qMax, 100, totalUtility);
    const marginalSamples = sample(0, qMax, 100, marginalUtility);

    return {
      panels: [
        panel(
          "total-utility",
          "数量 Q",
          "总效用 TU",
          [0, qMax],
          [
            Math.min(0, ...totalSamples.map((point) => point.y)) * 1.08,
            Math.max(1, a * a / (2 * b), ...totalSamples.map((point) => point.y)) *
              1.08
          ],
          [
            series(
              "tu",
              "总效用",
              totalSamples,
              "var(--forest)",
              { width: 3 }
            )
          ],
          {
            points: [{ id: "current-tu", x: q, y: currentTU, label: "当前总效用" }]
          }
        ),
        panel(
          "marginal-utility",
          "数量 Q",
          "边际效用 MU",
          [0, qMax],
          [
            Math.min(0, ...marginalSamples.map((point) => point.y)) * 1.08,
            Math.max(1, a, ...marginalSamples.map((point) => point.y)) * 1.08
          ],
          [
            series(
              "mu",
              "边际效用",
              marginalSamples,
              "var(--supply)",
              { width: 3 }
            )
          ],
          {
            points: [{ id: "current-mu", x: q, y: currentMU, label: "当前边际效用" }],
            guides: [
              {
                id: "peak-quantity",
                kind: "x",
                value: peakQ,
                label: "总效用最大",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("当前总效用", currentTU, "", "positive"),
        metric("当前边际效用", currentMU, "", currentMU >= 0 ? "default" : "negative"),
        metric("总效用最大时数量", peakQ, "单位"),
        metric("边际效用递减", currentMU < a ? "生效" : "未体现", "", "warning")
      ],
      explanation: [
        "边际效用是总效用曲线的斜率。其他条件不变时，连续增加同一种商品通常会带来递减的边际效用。",
        "当边际效用为正时，总效用仍在增加；边际效用为零时，总效用达到局部最大。"
      ],
      formulaIds: ["3-1"],
      prediction: {
        question: "边际效用为正但递减时，总效用怎样变化？",
        options: [
          "总效用仍在增加但增速下降",
          "总效用一定为零",
          "边际效用等于平均效用",
          "消费者不再购买"
        ],
        correctIndex: 0,
        explanation: "边际效用衡量总效用的增加速度，下降不代表总效用已经下降。"
      },
      story: [
        {
          id: "low-quantity",
          title: "较少消费",
          narration: "消费量较低时，每增加一单位商品带来的边际效用较高。",
          values: { quantity: 3 }
        },
        {
          id: "medium-quantity",
          title: "继续消费",
          narration: "总效用继续增加，但边际效用开始下降。",
          values: { quantity: 10 }
        },
        {
          id: "high-quantity",
          title: "接近饱和",
          narration: "边际效用接近零时，总效用接近最大值。",
          values: { quantity: 18 }
        }
      ]
    };
  }
};

export const consumerSurplusSpec: GenericSceneSpec = {
  id: "consumer-surplus",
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
      key: "price",
      label: "市场价格",
      symbol: "P",
      min: 10,
      max: 100,
      step: 1,
      default: 50
    }
  ],
  presets: [
    {
      id: "base",
      label: "标准价格",
      description: "需求曲线与市场价格决定消费者剩余。",
      values: { demandIntercept: 120, demandSlope: 1.2, price: 50 }
    },
    {
      id: "low-price",
      label: "价格下降",
      description: "价格越低，消费者剩余通常越大。",
      values: { demandIntercept: 120, demandSlope: 1.2, price: 32 }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const price = params.price;
    const quantity = Math.max(0, (a - price) / b);
    const cs = quantity > 0 ? 0.5 * (a - price) * quantity : 0;
    const xMax = Math.max(quantity * 1.5, a / b * 0.6, 20);

    return {
      panels: [
        panel(
          "consumer-surplus-main",
          "数量 Q",
          "价格 P",
          [0, xMax],
          [0, a * 1.08],
          [
            series(
              "demand",
              "需求 D",
              sample(0, xMax, 100, (q) => a - b * q).filter((point) => point.y >= 0),
              "var(--demand)",
              { width: 3 }
            ),
            series(
              "price-line",
              "价格线",
              [
                { x: 0, y: price },
                { x: xMax, y: price }
              ],
              "var(--supply)",
              { width: 2, dashed: true }
            )
          ],
          {
            areas:
              quantity > 0
                ? [
                    area(
                      "consumer-surplus",
                      "消费者剩余 CS",
                      [
                        { x: 0, y: price },
                        { x: 0, y: a },
                        { x: quantity, y: price }
                      ],
                      "rgba(47, 111, 167, 0.2)",
                      `${formatNumber(cs)} 元`,
                      "消费者愿意支付的最高总额与实际支付总额之间的差额。",
                      { formulaTex: "CS=\\frac12(a-P)Q" }
                    )
                  ]
                : [],
            points: [
              {
                id: "market-point",
                x: quantity,
                y: price,
                label: "市场价格与需求量"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("市场价格", price, "元"),
        metric("需求量", quantity, "单位"),
        metric("消费者剩余", cs, "元", "positive")
      ],
      explanation: [
        "消费者剩余是需求曲线下方、市场价格线上方的面积。",
        "在线性需求下，消费者剩余可写为价格轴截距与市场价格之差乘以数量的二分之一。"
      ],
      formulaIds: ["3-3"],
      prediction: {
        question: "其他条件不变时，市场价格下降会使消费者剩余怎样变化？",
        options: ["增加", "减少", "不变", "变为零"],
        correctIndex: 0,
        explanation: "价格下降既扩大了每单位支付的差额，也使消费者购买更多数量。"
      },
      story: [
        {
          id: "high-price",
          title: "较高价格",
          narration: "价格较高时，消费者剩余面积较小。",
          values: { price: 75 }
        },
        {
          id: "lower-price",
          title: "价格下降",
          narration: "价格线下降后，需求曲线下方的剩余面积扩大。",
          values: { price: 45 }
        }
      ]
    };
  }
};

export const giffenGoodSpec: GenericSceneSpec = {
  id: "giffen-good",
  params: [
    {
      key: "demandIntercept",
      label: "正常需求截距",
      symbol: "a",
      min: 80,
      max: 160,
      step: 5,
      default: 120
    },
    {
      key: "demandSlope",
      label: "正常需求斜率",
      symbol: "b",
      min: 0.5,
      max: 3,
      step: 0.1,
      default: 1.2,
      precision: 1
    },
    {
      key: "referencePrice",
      label: "参考价格",
      symbol: "P_0",
      min: 25,
      max: 90,
      step: 1,
      default: 60
    },
    {
      key: "newPrice",
      label: "新价格",
      symbol: "P_1",
      min: 20,
      max: 85,
      step: 1,
      default: 45
    },
    {
      key: "incomeStrength",
      label: "收入效应强度",
      symbol: "\\gamma",
      min: 0,
      max: 2,
      step: 0.1,
      default: 1.1,
      precision: 1,
      hint: "仅用于示意吉芬品中负收入效应的相对强度。"
    }
  ],
  presets: [
    {
      id: "giffen",
      label: "吉芬品示意",
      description: "价格下降时，负收入效应超过替代效应，需求量反而下降。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        referencePrice: 60,
        newPrice: 45,
        incomeStrength: 1.1
      }
    },
    {
      id: "normal",
      label: "正常品对照",
      description: "收入效应为零时，价格下降使需求量增加。",
      values: {
        demandIntercept: 120,
        demandSlope: 1.2,
        referencePrice: 60,
        newPrice: 45,
        incomeStrength: 0
      }
    }
  ],
  compute: (params) => {
    const a = params.demandIntercept;
    const b = params.demandSlope;
    const p0 = params.referencePrice;
    const p1 = params.newPrice;
    const normalAt = (price: number) => Math.max(0, (a - price) / b);
    const giffenAt = (price: number) =>
      Math.max(
        1,
        normalAt(price) - params.incomeStrength * (p0 - price)
      );
    const q0 = giffenAt(p0);
    const q1 = giffenAt(p1);
    const normalDelta = normalAt(p1) - normalAt(p0);
    const giffenDelta = q1 - q0;
    const giffenEffectSlope = -1 / b + params.incomeStrength;
    const giffenLineSlope =
      Math.abs(giffenEffectSlope) < 0.05
        ? giffenEffectSlope < 0
          ? -20
          : 20
        : 1 / giffenEffectSlope;
    const xMax = Math.max(
      normalAt(0),
      giffenAt(0),
      normalAt(p1),
      giffenAt(p1)
    ) * 1.1;
    const yMax = Math.max(a, p0, p1) * 1.08;

    return {
      panels: [
        panel(
          "giffen-main",
          "数量 Q",
          "价格 P",
          [0, xMax],
          [0, yMax],
          [
            series(
              "normal-demand",
              "正常品需求",
              sample(0, xMax, 100, (q) => a - b * q).filter((point) => point.y >= 0),
              "var(--demand)",
              { width: 2.6 }
            ),
            series(
              "giffen-demand",
              "吉芬品需求示意",
              sample(0, xMax, 100, (q) =>
                p0 + (q - q0) * giffenLineSlope
              ).filter(
                (point) =>
                  Number.isFinite(point.y) && point.y >= 0 && point.y <= yMax
              ),
              "var(--supply)",
              { width: 3 }
            )
          ],
          {
            points: [
              { id: "giffen-before", x: q0, y: p0, label: "原价格" },
              {
                id: "giffen-after",
                x: q1,
                y: p1,
                label: "新价格",
                color: "var(--loss)"
              },
              {
                id: "normal-after",
                x: normalAt(p1),
                y: p1,
                label: "正常品",
                color: "var(--demand)"
              }
            ],
            guides: [
              { id: "p0", kind: "y", value: p0, label: `P_0 = ${p0}`, dashed: true },
              { id: "p1", kind: "y", value: p1, label: `P_1 = ${p1}`, dashed: true }
            ],
            annotations: [
              {
                id: "note",
                x: xMax * 0.66,
                y: yMax * 0.12,
                text: "吉芬曲线为教学示意",
                color: "var(--muted)"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("原价格", p0, "元"),
        metric("新价格", p1, "元"),
        metric("正常品数量变化", normalDelta, "单位"),
        metric("吉芬品数量变化", giffenDelta, "单位", giffenDelta < 0 ? "negative" : "positive")
      ],
      explanation: [
        "吉芬品首先是一种低档品。价格下降时，负收入效应可能大到超过替代效应，使总需求量下降。",
        "图中的吉芬需求曲线用于展示方向关系，现实中的吉芬品需要特定收入与市场条件。"
      ],
      formulaIds: ["3-7"],
      prediction: {
        question: "吉芬品价格下降时，若总需求量反而减少，说明哪种效应占优？",
        options: ["负收入效应", "正替代效应", "规模效应", "边际报酬递增"],
        correctIndex: 0,
        explanation: "吉芬品的负收入效应幅度超过替代效应。"
      },
      story: [
        {
          id: "normal",
          title: "正常品对照",
          narration: "正常品价格下降时，替代效应与收入效应同向增加需求。",
          values: { incomeStrength: 0, newPrice: 45 }
        },
        {
          id: "giffen",
          title: "吉芬品",
          narration: "负收入效应足够强时，价格下降反而减少总需求。",
          values: { incomeStrength: 1.1, newPrice: 45 }
        }
      ]
    };
  }
};
