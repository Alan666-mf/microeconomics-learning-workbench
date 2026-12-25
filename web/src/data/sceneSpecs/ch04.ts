import type { GenericSceneSpec } from "@/types/scene";
import {
  clamp,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const productionStagesSpec: GenericSceneSpec = {
  id: "production-stages",
  params: [
    {
      key: "linear",
      label: "线性产量系数",
      symbol: "a",
      min: 25,
      max: 40,
      step: 1,
      default: 30
    },
    {
      key: "quadratic",
      label: "二次项系数",
      symbol: "b",
      min: 6,
      max: 10,
      step: 0.5,
      default: 8,
      precision: 1
    },
    {
      key: "cubic",
      label: "三次项系数",
      symbol: "c",
      min: 0.6,
      max: 1,
      step: 0.05,
      default: 0.8,
      precision: 2
    },
    {
      key: "labor",
      label: "可变要素投入 L",
      symbol: "L",
      min: 1,
      max: 10,
      step: 0.5,
      default: 8,
      precision: 1,
      unit: "单位"
    }
  ],
  presets: [
    {
      id: "base",
      label: "标准生产函数",
      description: "观察边际产量先升后降，并穿过平均产量最高点。",
      values: { linear: 30, quadratic: 8, cubic: 0.8, labor: 6 }
    },
    {
      id: "second-stage",
      label: "阶段 II",
      description: "理性厂商通常选择在阶段 II 生产。",
      values: { linear: 30, quadratic: 8, cubic: 0.8, labor: 8 }
    }
  ],
  compute: (params) => {
    const a = params.linear;
    const b = params.quadratic;
    const c = params.cubic;
    const apMax = b / (2 * c);
    const mpZero =
      (b + Math.sqrt(b ** 2 + 3 * a * c)) / (3 * c);
    const lMax = Math.max(10, Math.ceil(mpZero + 1));
    const production = (labor: number) =>
      a * labor + b * labor ** 2 - c * labor ** 3;
    const average = (labor: number) => production(labor) / Math.max(labor, 0.01);
    const marginal = (labor: number) => a + 2 * b * labor - 3 * c * labor ** 2;
    const labor = clamp(params.labor, 1, lMax);
    const stage = labor < apMax ? "阶段 I" : labor <= mpZero ? "阶段 II" : "阶段 III";
    const currentAP = average(labor);
    const currentMP = marginal(labor);
    const currentTP = production(labor);
    const totalSamples = sample(0, lMax, 100, production);
    const averageSamples = sample(0.1, lMax, 100, average);
    const marginalSamples = sample(0, lMax, 100, marginal);
    const totalMinimum = Math.min(0, ...totalSamples.map((point) => point.y));
    const totalMaximum = Math.max(1, ...totalSamples.map((point) => point.y));
    const averageMarginalMinimum = Math.min(
      0,
      ...averageSamples.map((point) => point.y),
      ...marginalSamples.map((point) => point.y)
    );
    const averageMarginalMaximum = Math.max(
      1,
      ...averageSamples.map((point) => point.y),
      ...marginalSamples.map((point) => point.y)
    );

    return {
      panels: [
        panel(
          "total-product",
          "劳动 L",
          "总产量 TP",
          [0, lMax],
          [totalMinimum * 1.08, totalMaximum * 1.08],
          [
            series("tp", "总产量 TP", totalSamples, "var(--forest)", {
              width: 3
            })
          ],
          {
            points: [
              { id: "current-tp", x: labor, y: currentTP, label: "当前投入" }
            ],
            guides: [
              { id: "ap-max", kind: "x", value: apMax, label: "AP 最大", dashed: true },
              { id: "tp-max", kind: "x", value: mpZero, label: "TP 最大", dashed: true }
            ]
          }
        ),
        panel(
          "average-marginal",
          "劳动 L",
          "AP 与 MP",
          [0, lMax],
          [averageMarginalMinimum * 1.08, averageMarginalMaximum * 1.08],
          [
            series("ap", "平均产量 AP", averageSamples, "var(--supply)", {
              width: 2.8
            }),
            series("mp", "边际产量 MP", marginalSamples, "var(--demand)", {
              width: 2.8
            })
          ],
          {
            points: [
              { id: "current-ap", x: labor, y: currentAP, label: "当前 AP" },
              { id: "current-mp", x: labor, y: currentMP, label: "当前 MP" }
            ],
            guides: [
              { id: "ap-max-2", kind: "x", value: apMax, label: "AP 最大", dashed: true },
              { id: "mp-zero", kind: "x", value: mpZero, label: "MP=0", dashed: true }
            ]
          }
        )
      ],
      metrics: [
        metric("总产量", currentTP, "单位"),
        metric("平均产量", currentAP, "单位"),
        metric("边际产量", currentMP, "单位"),
        metric("当前阶段", stage, "", stage === "阶段 II" ? "positive" : "warning")
      ],
      explanation: [
        "边际产量曲线穿过平均产量曲线的最高点。MP=0 时，总产量达到最大。",
        "阶段 I 结束于 AP 最高点，阶段 II 结束于 MP=0，理性厂商通常选择在阶段 II 生产。"
      ],
      formulaIds: ["4-1", "4-2", "4-3"],
      prediction: {
        question: "平均产量最高的位置满足什么条件？",
        options: ["MP=AP", "MP=0", "TP=0", "AP=0"],
        correctIndex: 0,
        explanation: "边际产量穿过平均产量曲线时，平均产量达到极值。"
      },
      story: [
        {
          id: "stage-one",
          title: "阶段 I",
          narration: "边际产量高于平均产量，平均产量继续上升。",
          values: { labor: 3 }
        },
        {
          id: "stage-two",
          title: "阶段 II",
          narration: "MP 仍为正但低于 AP，总产量继续增加。",
          values: { labor: 6 }
        },
        {
          id: "stage-three",
          title: "阶段 III",
          narration: "MP 为负，增加投入反而使总产量下降。",
          values: { labor: 9 }
        }
      ]
    };
  }
};

export const isoquantSpec: GenericSceneSpec = {
  id: "isoquant",
  params: [
    {
      key: "targetOutput",
      label: "目标产量",
      symbol: "\\bar{Q}",
      min: 40,
      max: 200,
      step: 5,
      default: 100
    },
    {
      key: "alpha",
      label: "劳动相对权重",
      symbol: "\\alpha",
      min: 0.2,
      max: 0.8,
      step: 0.05,
      default: 0.5,
      precision: 2
    },
    {
      key: "beta",
      label: "资本相对权重",
      symbol: "\\beta",
      min: 0.2,
      max: 0.8,
      step: 0.05,
      default: 0.5,
      precision: 2
    },
    {
      key: "wage",
      label: "劳动价格 w",
      symbol: "w",
      min: 2,
      max: 20,
      step: 1,
      default: 6
    },
    {
      key: "capitalPrice",
      label: "资本价格 r",
      symbol: "r",
      min: 2,
      max: 20,
      step: 1,
      default: 8
    }
  ],
  presets: [
    {
      id: "base",
      label: "成本最小化",
      description: "等产量线与等成本线相切时实现成本最小化。",
      values: {
        targetOutput: 100,
        alpha: 0.5,
        beta: 0.5,
        wage: 6,
        capitalPrice: 8
      }
    },
    {
      id: "capital-heavy",
      label: "资本价格下降",
      description: "资本相对便宜时，最优组合更偏向资本。",
      values: {
        targetOutput: 100,
        alpha: 0.5,
        beta: 0.5,
        wage: 6,
        capitalPrice: 4
      }
    }
  ],
  compute: (params) => {
    const aScale = 1;
    const shareTotal = Math.max(0.1, params.alpha + params.beta);
    const alphaShare = params.alpha / shareTotal;
    const betaShare = params.beta / shareTotal;
    const ratio =
      (betaShare * params.wage) / (alphaShare * params.capitalPrice);
    const safeRatio = Math.max(0.05, ratio);
    const labor = Math.max(
      0.1,
      params.targetOutput / (aScale * safeRatio ** betaShare)
    );
    const capital = Math.max(0.1, safeRatio * labor);
    const cost = params.wage * labor + params.capitalPrice * capital;
    const lMax = Math.max(labor * 1.8, cost / params.wage * 1.25);
    const kMax = Math.max(
      capital * 1.8,
      cost / params.capitalPrice * 1.25
    );
    const isoquant = sample(0.1, lMax, 100, (l) =>
      (params.targetOutput / (aScale * l ** alphaShare)) ** (1 / betaShare)
    ).filter((point) => point.y <= kMax);
    const isocost = [
      { x: 0, y: cost / params.capitalPrice },
      { x: cost / params.wage, y: 0 }
    ];
    const mrts = (alphaShare * capital) / (betaShare * labor);

    return {
      panels: [
        panel(
          "isoquant-main",
          "劳动 L",
          "资本 K",
          [0, lMax],
          [0, kMax],
          [
            series("isoquant", "等产量线", isoquant, "var(--supply)", {
              width: 3
            }),
            series("isocost", "等成本线", isocost, "var(--forest)", { width: 2.4 })
          ],
          {
            points: [
              {
                id: "optimal-inputs",
                x: labor,
                y: capital,
                label: "成本最小组合"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("最优劳动投入", labor, "单位"),
        metric("最优资本投入", capital, "单位"),
        metric("等成本支出", cost, "元"),
        metric("边际技术替代率", formatNumber(mrts, 2), "", "positive")
      ],
      explanation: [
        "等产量线表示生产同一目标产量所需的要素组合，等成本线表示相同支出下的要素组合。",
        "成本最小化的内点解位于两条曲线相切处，此时边际技术替代率等于要素价格比。"
      ],
      formulaIds: ["4-5", "4-6"],
      prediction: {
        question: "资本价格下降时，成本最小化的资本劳动比通常会怎样变化？",
        options: ["上升", "下降", "不变", "变为零"],
        correctIndex: 0,
        explanation: "资本相对变便宜后，厂商用资本替代部分劳动。"
      },
      story: [
        {
          id: "before",
          title: "初始要素价格",
          narration: "在初始要素价格下确定等成本线与等产量线的切点。",
          values: { capitalPrice: 8 }
        },
        {
          id: "after",
          title: "资本价格下降",
          narration: "资本价格下降使等成本线向外旋转，成本最小组合更偏向资本。",
          values: { capitalPrice: 4 }
        }
      ]
    };
  }
};

export const returnsToScaleSpec: GenericSceneSpec = {
  id: "returns-to-scale",
  params: [
    {
      key: "labor",
      label: "劳动投入 L",
      symbol: "L",
      min: 2,
      max: 20,
      step: 1,
      default: 10
    },
    {
      key: "capital",
      label: "资本投入 K",
      symbol: "K",
      min: 2,
      max: 20,
      step: 1,
      default: 10
    },
    {
      key: "alpha",
      label: "劳动弹性",
      symbol: "\\alpha",
      min: 0.2,
      max: 0.9,
      step: 0.05,
      default: 0.6,
      precision: 2
    },
    {
      key: "beta",
      label: "资本弹性",
      symbol: "\\beta",
      min: 0.2,
      max: 0.9,
      step: 0.05,
      default: 0.4,
      precision: 2
    },
    {
      key: "scale",
      label: "要素扩张倍数",
      symbol: "\\lambda",
      min: 0.5,
      max: 2,
      step: 0.1,
      default: 1.4,
      precision: 1
    }
  ],
  presets: [
    {
      id: "constant",
      label: "规模报酬不变",
      description: "产出增长比例等于要素增长比例。",
      values: { labor: 10, capital: 10, alpha: 0.6, beta: 0.4, scale: 1.4 }
    },
    {
      id: "increasing",
      label: "规模报酬递增",
      description: "产出增长比例大于要素增长比例。",
      values: { labor: 10, capital: 10, alpha: 0.7, beta: 0.5, scale: 1.4 }
    },
    {
      id: "decreasing",
      label: "规模报酬递减",
      description: "产出增长比例小于要素增长比例。",
      values: { labor: 10, capital: 10, alpha: 0.4, beta: 0.4, scale: 1.4 }
    }
  ],
  compute: (params) => {
    const sum = params.alpha + params.beta;
    const baseOutput = params.labor ** params.alpha * params.capital ** params.beta;
    const scaledOutput = (params.labor * params.scale) ** params.alpha *
      (params.capital * params.scale) ** params.beta;
    const scaleSeries = sample(0.5, 2, 100, (scale) =>
      (params.labor * scale) ** params.alpha *
      (params.capital * scale) ** params.beta
    );
    const proportional = sample(0.5, 2, 100, (scale) => baseOutput * scale);
    const type =
      Math.abs(sum - 1) < 0.025
        ? "规模报酬不变"
        : sum > 1
          ? "规模报酬递增"
          : "规模报酬递减";

    const maxCurveOutput = Math.max(
      scaledOutput,
      baseOutput * 2,
      ...scaleSeries.map((point) => point.y)
    );

    return {
      panels: [
        panel(
          "returns-main",
          "要素扩张倍数",
          "产量",
          [0.5, 2],
          [0, maxCurveOutput * 1.08],
          [
            series("production", "实际产量", scaleSeries, "var(--forest)", {
              width: 3
            }),
            series("proportional", "同比例基准", proportional, "var(--dwl)", {
              width: 2,
              dashed: true
            })
          ],
          {
            points: [
              {
                id: "scaled",
                x: params.scale,
                y: scaledOutput,
                label: "当前扩张"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("原始产量", baseOutput, "单位"),
        metric("扩张后产量", scaledOutput, "单位"),
        metric("要素增长比例", (params.scale - 1) * 100, "%"),
        metric("产出增长比例", (scaledOutput / baseOutput - 1) * 100, "%"),
        metric("规模报酬类型", type, "", sum >= 1 ? "positive" : "warning")
      ],
      explanation: [
        "全部要素同比例增加时，如果产量增长比例大于要素增长比例，就是规模报酬递增。",
        "柯布道格拉斯生产函数的规模报酬由 alpha+beta 与 1 的比较决定。"
      ],
      formulaIds: ["4-1", "4-7"],
      prediction: {
        question: "柯布道格拉斯生产函数中 alpha+beta<1 表示什么？",
        options: ["规模报酬递减", "规模报酬递增", "规模报酬不变", "边际产量为零"],
        correctIndex: 0,
        explanation: "全部要素同比例扩张时，产量增长比例小于要素增长比例。"
      },
      story: [
        {
          id: "constant",
          title: "不变规模报酬",
          narration: "产出与要素同比例增长。",
          values: { alpha: 0.6, beta: 0.4, scale: 1.4 }
        },
        {
          id: "increasing",
          title: "递增规模报酬",
          narration: "要素扩大 1.4 倍，产量增长超过 1.4 倍。",
          values: { alpha: 0.7, beta: 0.5, scale: 1.4 }
        },
        {
          id: "decreasing",
          title: "递减规模报酬",
          narration: "要素扩大 1.4 倍，产量增长不足 1.4 倍。",
          values: { alpha: 0.4, beta: 0.4, scale: 1.4 }
        }
      ]
    };
  }
};
