import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const edgeworthSpec: GenericSceneSpec = {
  id: "edgeworth-box",
  params: [
    {
      key: "alphaA",
      label: "A 对 X 的偏好",
      symbol: "\\alpha_A",
      min: 0.2,
      max: 0.8,
      step: 0.05,
      default: 0.5,
      precision: 2
    },
    {
      key: "alphaB",
      label: "B 对 X 的偏好",
      symbol: "\\alpha_B",
      min: 0.2,
      max: 0.8,
      step: 0.05,
      default: 0.5,
      precision: 2
    },
    {
      key: "endowmentX",
      label: "A 的 X 初始禀赋",
      symbol: "E_X^A",
      min: 10,
      max: 90,
      step: 1,
      default: 35
    },
    {
      key: "endowmentY",
      label: "A 的 Y 初始禀赋",
      symbol: "E_Y^A",
      min: 10,
      max: 90,
      step: 1,
      default: 65
    }
  ],
  presets: [
    {
      id: "symmetric",
      label: "对称偏好",
      description: "两人偏好相同时，契约曲线是盒内对角线。",
      values: { alphaA: 0.5, alphaB: 0.5, endowmentX: 35, endowmentY: 65 }
    },
    {
      id: "asymmetric",
      label: "偏好不同",
      description: "偏好差异使契约曲线偏离对角线。",
      values: { alphaA: 0.7, alphaB: 0.35, endowmentX: 35, endowmentY: 65 }
    }
  ],
  compute: (params) => {
    const totalX = 100;
    const totalY = 100;
    const alphaA = params.alphaA;
    const alphaB = params.alphaB;
    const initialX = params.endowmentX;
    const initialY = params.endowmentY;

    const utilityA = (x: number, y: number) =>
      Math.max(x, 0) ** alphaA * Math.max(y, 0) ** (1 - alphaA);
    const utilityB = (x: number, y: number) =>
      Math.max(x, 0) ** alphaB * Math.max(y, 0) ** (1 - alphaB);
    const initialUtilityA = utilityA(initialX, initialY);
    const initialUtilityB = utilityB(
      totalX - initialX,
      totalY - initialY
    );
    const indifferenceA = (x: number) =>
      (initialUtilityA / Math.max(x, 0.01) ** alphaA) **
      (1 / (1 - alphaA));
    const indifferenceB = (x: number) =>
      totalY -
      (initialUtilityB / Math.max(totalX - x, 0.01) ** alphaB) **
        (1 / (1 - alphaB));

    const mrsA = (x: number, y: number) =>
      (alphaA / (1 - alphaA)) * (y / Math.max(x, 0.01));
    const mrsB = (x: number, y: number) =>
      (alphaB / (1 - alphaB)) *
      ((totalY - y) / Math.max(totalX - x, 0.01));

    const ratioA = alphaA / (1 - alphaA);
    const ratioB = alphaB / (1 - alphaB);
    const contractY = (x: number) =>
      (totalY * ratioB * x) /
      Math.max(ratioA * (totalX - x) + ratioB * x, 0.0001);
    const contractCurve = sample(1, totalX - 1, 120, contractY).filter(
      (point) =>
        Number.isFinite(point.y) && point.y >= 0 && point.y <= totalY
    );
    const indifferenceCurveA = sample(0.5, totalX - 0.5, 160, indifferenceA)
      .filter(
        (point) =>
          Number.isFinite(point.y) && point.y >= 0 && point.y <= totalY
      );
    const indifferenceCurveB = sample(0.5, totalX - 0.5, 160, indifferenceB)
      .filter(
        (point) =>
          Number.isFinite(point.y) && point.y >= 0 && point.y <= totalY
      );

    const initialMRS = mrsA(initialX, initialY);
    const initialMRSB = mrsB(initialX, initialY);
    const crossing = (x: number) => indifferenceA(x) - indifferenceB(x);
    const roots: number[] = [];
    let previousX = 0.2;
    let previousValue = crossing(previousX);
    for (let x = 0.4; x <= totalX - 0.1; x += 0.2) {
      const currentValue = crossing(x);
      if (
        Number.isFinite(previousValue) &&
        Number.isFinite(currentValue) &&
        Math.sign(previousValue) !== Math.sign(currentValue)
      ) {
        let low = previousX;
        let high = x;
        for (let iteration = 0; iteration < 40; iteration += 1) {
          const middle = (low + high) / 2;
          if (Math.sign(crossing(low)) === Math.sign(crossing(middle))) {
            low = middle;
          } else {
            high = middle;
          }
        }
        roots.push((low + high) / 2);
      }
      previousX = x;
      previousValue = currentValue;
    }
    const otherRoot = roots.find(
      (root) => Math.abs(root - initialX) > 0.5
    );
    // 选取帕累托改进透镜内（双方效用均不低于初始禀赋）的契约曲线中点
    const lensContractXs: number[] = [];
    if (otherRoot !== undefined) {
      const lower = Math.min(initialX, otherRoot);
      const upper = Math.max(initialX, otherRoot);
      for (let i = 1; i < 120; i += 1) {
        const cx = lower + ((upper - lower) * i) / 120;
        const cy = contractY(cx);
        if (
          utilityA(cx, cy) >= initialUtilityA - 1e-6 &&
          utilityB(totalX - cx, totalY - cy) >= initialUtilityB - 1e-6
        ) {
          lensContractXs.push(cx);
        }
      }
    }
    const efficientX = lensContractXs.length
      ? lensContractXs[Math.floor(lensContractXs.length / 2)]
      : Math.max(8, Math.min(totalX - 8, initialX));
    const closePoint = {
      x: efficientX,
      y: contractY(efficientX)
    };
    const efficientMRS = mrsA(closePoint.x, closePoint.y);
    const paretoPoints: Array<{ x: number; y: number }> = [];
    if (otherRoot !== undefined) {
      const lower = Math.min(initialX, otherRoot);
      const upper = Math.max(initialX, otherRoot);
      const upperEdge: Array<{ x: number; y: number }> = [];
      const lowerEdge: Array<{ x: number; y: number }> = [];
      for (let index = 0; index <= 60; index += 1) {
        const x = lower + ((upper - lower) * index) / 60;
        const a = indifferenceA(x);
        const b = indifferenceB(x);
        if (
          Number.isFinite(a) &&
          Number.isFinite(b) &&
          a >= 0 &&
          b >= 0 &&
          a <= totalY &&
          b <= totalY
        ) {
          upperEdge.push({ x, y: Math.max(a, b) });
          lowerEdge.push({ x, y: Math.min(a, b) });
        }
      }
      paretoPoints.push(...upperEdge, ...lowerEdge.reverse());
    }

    return {
      panels: [
        panel(
          "edgeworth-main",
          "A 的商品 X",
          "A 的商品 Y",
          [0, totalX],
          [0, totalY],
          [
            series(
              "contract-curve",
              "交换契约曲线",
              contractCurve,
              "var(--profit)",
              { width: 3 }
            ),
            series(
              "a-indifference",
              "A 的无差异曲线",
              indifferenceCurveA,
              "var(--demand)",
              { width: 2, dashed: true }
            ),
            series(
              "b-indifference",
              "B 的无差异曲线",
              indifferenceCurveB,
              "var(--supply)",
              { width: 2, dashed: true }
            )
          ],
          {
            areas:
              paretoPoints.length > 4
                ? [
                    area(
                      "pareto-improvement",
                      "帕累托改进区域",
                      paretoPoints,
                      "rgba(37, 128, 105, 0.13)",
                      "互利交换范围",
                      "两条初始无差异曲线之间的区域。交换落在该区域内时，双方都不会变差，且至少一方会改善。",
                      {
                        formulaTex:
                          "U_A(x_A,y_A)\\ge U_A^0,\\quad U_B(x_B,y_B)\\ge U_B^0"
                      }
                    )
                  ]
                : [],
            points: [
              {
                id: "initial-endowment",
                x: initialX,
                y: initialY,
                label: "初始禀赋",
                color: "var(--supply)"
              },
              {
                id: "efficient-point",
                x: closePoint.x,
                y: closePoint.y,
                label: "契约曲线上的点",
                color: "var(--profit)"
              }
            ],
            annotations: [
              {
                id: "b-origin",
                x: totalX - 3,
                y: totalY - 3,
                text: "B 的原点",
                color: "var(--muted)",
                anchor: "end"
              },
              {
                id: "a-origin",
                x: 3,
                y: 3,
                text: "A 的原点",
                color: "var(--muted)"
              }
            ],
            guides: [
              {
                id: "box-right",
                kind: "x",
                value: totalX,
                color: "var(--ink)"
              },
              {
                id: "box-top",
                kind: "y",
                value: totalY,
                color: "var(--ink)"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("初始 MRS_A", initialMRS, "", "default"),
        metric("初始 MRS_B", initialMRSB, "", "default"),
        metric("契约曲线上的 MRS", efficientMRS, "", "positive"),
        metric(
          "初始禀赋是否在契约曲线",
          Math.abs(initialMRS - initialMRSB) < 0.02 ? "接近" : "不在",
          "",
          Math.abs(initialMRS - initialMRSB) < 0.02
            ? "positive"
            : "warning"
        ),
        metric("埃奇沃思盒总 X", totalX, "单位"),
        metric("埃奇沃思盒总 Y", totalY, "单位")
      ],
      explanation: [
        "埃奇沃思盒的宽和高分别表示两种商品的总量，B 的原点位于盒的右上角。",
        "交换的帕累托最优要求两人的边际替代率相等。初始禀赋通常不在契约曲线上，双方可通过交换进入帕累托改进区域。"
      ],
      formulaIds: ["9-1"],
      prediction: {
        question: "交换的帕累托最优要求哪一条件成立？",
        options: ["两人 MRS 相等", "两人收入相等", "两人偏好完全相同", "价格等于零"],
        correctIndex: 0,
        explanation: "若无差异曲线相切，双方无法在不损害对方的情况下继续交换。"
      },
      story: [
        {
          id: "endowment",
          title: "初始禀赋",
          narration: "两人的初始资源配置形成埃奇沃思盒中的一个点。",
          values: { endowmentX: 30, endowmentY: 70 }
        },
        {
          id: "trade",
          title: "互利交换",
          narration: "双方可以在 Pareto 改进区域内交换，直到无差异曲线相切。",
          values: { endowmentX: 50, endowmentY: 50 }
        }
      ]
    };
  }
};
