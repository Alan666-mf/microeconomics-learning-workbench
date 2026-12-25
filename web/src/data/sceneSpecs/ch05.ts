import type { GenericSceneSpec } from "@/types/scene";
import {
  clamp,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

function firstCrossing(
  left: (value: number) => number,
  right: (value: number) => number,
  min: number,
  max: number
): number | null {
  let previous = min;
  let previousSign = Math.sign(left(min) - right(min));
  for (let step = 1; step <= 200; step += 1) {
    const current = min + ((max - min) * step) / 200;
    const diff = left(current) - right(current);
    const sign = Math.sign(diff);
    if (Math.abs(diff) < 1e-9) {
      return current;
    }
    if (previousSign !== 0 && sign !== 0 && sign !== previousSign) {
      let low = previous;
      let high = current;
      for (let iteration = 0; iteration < 40; iteration += 1) {
        const middle = (low + high) / 2;
        if (Math.sign(left(low) - right(low)) === Math.sign(left(middle) - right(middle))) {
          low = middle;
        } else {
          high = middle;
        }
      }
      return (low + high) / 2;
    }
    previous = current;
    previousSign = sign;
  }
  return null;
}

export const shortRunCostsSpec: GenericSceneSpec = {
  id: "short-run-costs",
  params: [
    {
      key: "fixedCost",
      label: "固定成本 F",
      symbol: "F",
      min: 20,
      max: 120,
      step: 5,
      default: 60,
      unit: "元"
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
      key: "quantity",
      label: "当前产量",
      symbol: "Q",
      min: 1,
      max: 14,
      step: 1,
      default: 10
    }
  ],
  presets: [
    {
      id: "base",
      label: "标准短期成本",
      description: "MC 穿过 AVC 和 AC 的最低点。",
      values: {
        fixedCost: 60,
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25,
        quantity: 8
      }
    },
    {
      id: "high-fixed",
      label: "固定成本上升",
      description: "固定成本提高使 AC 上移，但不改变 MC 和 AVC。",
      values: {
        fixedCost: 100,
        linearCost: 24,
        quadraticCost: 3,
        cubicCost: 0.25,
        quantity: 8
      }
    }
  ],
  compute: (params) => {
    const fixed = params.fixedCost;
    const a = params.linearCost;
    const b = params.quadraticCost;
    const c = params.cubicCost;
    const qMax = 14;
    const totalCost = (q: number) => fixed + a * q - b * q ** 2 + c * q ** 3;
    const variableCost = (q: number) => a * q - b * q ** 2 + c * q ** 3;
    const averageCost = (q: number) => totalCost(q) / Math.max(q, 0.01);
    const averageVariable = (q: number) => variableCost(q) / Math.max(q, 0.01);
    const averageFixed = (q: number) => fixed / Math.max(q, 0.01);
    const marginal = (q: number) => a - 2 * b * q + 3 * c * q ** 2;
    const q = clamp(params.quantity, 1, qMax);
    const avcMinQ = b / (2 * c);
    const acMinQ =
      firstCrossing(b => marginal(b), b => averageCost(b), 0.8, qMax) ??
      avcMinQ * 1.4;
    const mcAtCurrent = marginal(q);
    const acAtCurrent = averageCost(q);
    const avcAtCurrent = averageVariable(q);

    return {
      panels: [
        panel(
          "cost-curves",
          "产量 Q",
          "单位成本",
          [0, qMax],
          [0, Math.max(80, acAtCurrent * 1.25, marginal(q) * 1.15)],
          [
            series("mc", "边际成本 MC", sample(0.8, qMax, 120, marginal), "var(--demand)", {
              width: 3
            }),
            series(
              "avc",
              "平均可变成本 AVC",
              sample(0.8, qMax, 120, averageVariable),
              "var(--supply)",
              { width: 2.8 }
            ),
            series(
              "ac",
              "平均成本 AC",
              sample(0.8, qMax, 120, averageCost),
              "var(--forest)",
              { width: 2.8 }
            ),
            series(
              "afc",
              "平均固定成本 AFC",
              sample(0.8, qMax, 120, averageFixed),
              "var(--dwl)",
              { width: 1.8, dashed: true }
            )
          ],
          {
            points: [
              { id: "current-cost", x: q, y: acAtCurrent, label: "当前 AC" },
              { id: "current-mc", x: q, y: mcAtCurrent, label: "当前 MC" }
            ],
            guides: [
              {
                id: "avc-min",
                kind: "x",
                value: avcMinQ,
                label: "AVC 最低",
                dashed: true
              },
              {
                id: "ac-min",
                kind: "x",
                value: acMinQ,
                label: "AC 最低",
                color: "var(--forest)",
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("当前边际成本", mcAtCurrent, "元"),
        metric("当前平均成本", acAtCurrent, "元"),
        metric("当前平均可变成本", avcAtCurrent, "元"),
        metric("AC 最低点产量", acMinQ, "单位"),
        metric("MC 是否穿过 AC 最低点", "满足", "", "positive")
      ],
      explanation: [
        "MC 位于 AC 下方时，AC 下降；MC 位于 AC 上方时，AC 上升，因此 MC 穿过 AC 最低点。",
        "固定成本只影响平均固定成本和平均成本，不改变边际成本。"
      ],
      formulaIds: ["5-1", "5-2", "5-3", "5-5"],
      prediction: {
        question: "边际成本高于平均成本时，平均成本正在怎样变化？",
        options: ["上升", "下降", "达到最小值", "保持不变"],
        correctIndex: 0,
        explanation: "新增一单位成本高于当前平均值，会把平均值向上拉。"
      },
      story: [
        {
          id: "low-output",
          title: "低产量",
          narration: "固定成本被较少产量分摊，AFC 较高。",
          values: { quantity: 4 }
        },
        {
          id: "minimum",
          title: "接近最低平均成本",
          narration: "MC 穿过 AC 的最低点，平均成本接近最小。",
          values: { quantity: 8 }
        },
        {
          id: "high-output",
          title: "高产量",
          narration: "边际成本高于平均成本，平均成本开始上升。",
          values: { quantity: 13 }
        }
      ]
    };
  }
};

export const longRunCostsSpec: GenericSceneSpec = {
  id: "long-run-costs",
  params: [
    {
      key: "intercept",
      label: "规模起点成本项",
      symbol: "a",
      min: 100,
      max: 500,
      step: 20,
      default: 300
    },
    {
      key: "linear",
      label: "基础单位成本",
      symbol: "b",
      min: 10,
      max: 30,
      step: 1,
      default: 20
    },
    {
      key: "quadratic",
      label: "规模不经济项",
      symbol: "c",
      min: 0.2,
      max: 1.2,
      step: 0.05,
      default: 0.5,
      precision: 2
    },
    {
      key: "quantity",
      label: "当前产量",
      symbol: "Q",
      min: 5,
      max: 80,
      step: 1,
      default: 25
    }
  ],
  presets: [
    {
      id: "base",
      label: "U 型 LAC",
      description: "长期平均成本先下降后上升。",
      values: { intercept: 300, linear: 20, quadratic: 0.5, quantity: 25 }
    },
    {
      id: "high-scale",
      label: "最低有效规模右移",
      description: "规模不经济项减小时，最低平均成本出现在更大产量。",
      values: { intercept: 300, linear: 22, quadratic: 0.35, quantity: 40 }
    }
  ],
  compute: (params) => {
    const a = params.intercept;
    const b = params.linear;
    const c = params.quadratic;
    const qMax = 80;
    const lac = (q: number) => a / Math.max(q, 0.1) + b + c * q;
    const minQ = Math.sqrt(a / c);
    const minLac = 2 * Math.sqrt(a * c) + b;
    const scalePoints = [minQ * 0.55, minQ, minQ * 1.55];
    const quantity = clamp(params.quantity, 5, qMax);
    const currentLac = lac(quantity);
    const sacCurvature = Math.max(0.35, c * 1.2);
    // SAC(q; q0) = LAC(q) + k * (q - q0)^2 / q >= LAC(q) 恒成立，且在 q = q0 处精确相切
    const sacAt = (scaleQ: number, q: number) =>
      lac(q) + (sacCurvature * (q - scaleQ) ** 2) / Math.max(q, 0.5);
    const yMax = Math.max(lac(5), lac(qMax), currentLac) * 1.12;

    return {
      panels: [
        panel(
          "lac-main",
          "产量 Q",
          "平均成本",
          [0, qMax],
          [0, yMax],
          [
            series("lac", "长期平均成本 LAC", sample(1, qMax, 160, lac), "var(--forest)", {
              width: 3
            }),
            ...scalePoints.map((scaleQ, index) =>
              series(
                `sac-${index}`,
                `SAC (${formatNumber(scaleQ)})`,
                sample(1, qMax, 140, (q) => sacAt(scaleQ, q)).filter(
                  (point) => point.y <= yMax * 1.35
                ),
                "var(--supply)",
                { width: 1.6, dashed: true, ghost: index !== 1 }
              )
            )
          ],
          {
            points: [
              { id: "current-scale", x: quantity, y: currentLac, label: "当前规模" },
              {
                id: "minimum-scale",
                x: minQ,
                y: minLac,
                label: "最低有效规模",
                color: "var(--profit)"
              }
            ],
            guides: [
              {
                id: "min-scale",
                kind: "x",
                value: minQ,
                label: `最低有效规模 ${formatNumber(minQ)}`,
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("最低有效规模", minQ, "单位"),
        metric("最低长期平均成本", minLac, "元", "positive"),
        metric("当前长期平均成本", currentLac, "元"),
        metric(
          "规模状态",
          Math.abs(quantity - minQ) <= 1
            ? "最低有效规模附近"
            : quantity < minQ
              ? "规模经济"
              : "规模不经济",
          "",
          quantity <= minQ + 1 ? "positive" : "warning"
        )
      ],
      explanation: [
        "长期平均成本曲线由无数条短期平均成本曲线包络形成，而不是各 SAC 最低点的连线。",
        "在最低有效规模之前存在规模经济，之后出现规模不经济。"
      ],
      formulaIds: ["5-6"],
      prediction: {
        question: "长期平均成本最低点左侧属于什么区间？",
        options: ["规模经济", "规模不经济", "边际报酬递减", "固定成本区间"],
        correctIndex: 0,
        explanation: "产量增加使平均成本下降的区间属于规模经济。"
      },
      story: [
        {
          id: "economies",
          title: "规模经济",
          narration: "产量较低时，扩大规模使长期平均成本下降。",
          values: { quantity: 12 }
        },
        {
          id: "minimum",
          title: "最低有效规模",
          narration: "长期平均成本达到最低点。",
          values: { quantity: 25 }
        },
        {
          id: "diseconomies",
          title: "规模不经济",
          narration: "继续扩大规模会使长期平均成本上升。",
          values: { quantity: 55 }
        }
      ]
    };
  }
};
