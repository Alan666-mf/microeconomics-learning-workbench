import type { GenericSceneSpec, StoryStep } from "@/types/scene";
import {
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const ppfSpec: GenericSceneSpec = {
  id: "ppf",
  params: [
    {
      key: "xCapacity",
      label: "产品 X 最大产量",
      symbol: "A",
      min: 40,
      max: 120,
      step: 2,
      default: 100,
      unit: "单位",
      hint: "全部资源用于 X 时的最大产量。"
    },
    {
      key: "yCapacity",
      label: "产品 Y 最大产量",
      symbol: "B",
      min: 40,
      max: 120,
      step: 2,
      default: 90,
      unit: "单位",
      hint: "全部资源用于 Y 时的最大产量。"
    },
    {
      key: "curvature",
      label: "机会成本曲率",
      symbol: "\\gamma",
      min: 1,
      max: 2.2,
      step: 0.1,
      default: 1.6,
      precision: 1,
      hint: "等于 1 表示机会成本不变；大于 1 表示机会成本递增。"
    },
    {
      key: "technology",
      label: "技术水平",
      symbol: "\\tau",
      min: 1,
      max: 1.5,
      step: 0.05,
      default: 1,
      precision: 2,
      hint: "提高技术水平会使生产可能性边界向外移动。"
    },
    {
      key: "share",
      label: "X 的生产比例",
      symbol: "s",
      min: 0.05,
      max: 0.95,
      step: 0.01,
      default: 0.48,
      precision: 2,
      hint: "当前生产点在两种产品之间的配置比例。"
    },
    {
      key: "efficiency",
      label: "资源利用效率",
      symbol: "\\eta",
      min: 0.45,
      max: 1,
      step: 0.01,
      default: 1,
      precision: 2,
      hint: "低于 1 表示生产点位于边界内部。"
    }
  ],
  presets: [
    {
      id: "base",
      label: "基准边界",
      description: "机会成本递增，生产点位于边界上。",
      values: {
        xCapacity: 100,
        yCapacity: 90,
        curvature: 1.6,
        technology: 1,
        share: 0.48,
        efficiency: 1
      }
    },
    {
      id: "inefficient",
      label: "资源闲置",
      description: "生产点位于边界内部，存在未充分利用的资源。",
      values: {
        xCapacity: 100,
        yCapacity: 90,
        curvature: 1.6,
        technology: 1,
        share: 0.48,
        efficiency: 0.72
      }
    },
    {
      id: "technology",
      label: "技术进步",
      description: "两种产品的最大产量同时提高，边界向外移动。",
      values: {
        xCapacity: 100,
        yCapacity: 90,
        curvature: 1.6,
        technology: 1.28,
        share: 0.48,
        efficiency: 1
      }
    }
  ],
  compute: (params) => {
    const xMax = params.xCapacity * params.technology;
    const yMax = params.yCapacity * params.technology;
    const power = params.curvature;
    const boundaryY = (x: number) =>
      yMax * Math.max(0, 1 - (x / xMax) ** power);
    const boundary = sample(0, xMax, 100, boundaryY);
    const pointX = xMax * params.share;
    const pointY = boundaryY(pointX) * params.efficiency;
    const opportunityCost =
      boundaryY(pointX) - boundaryY(Math.min(xMax, pointX + 1));
    const efficient = params.efficiency >= 0.995;

    const story: StoryStep[] = [
      {
        id: "boundary",
        title: "建立边界",
        narration: "先确定两种产品的最大产量，形成资源与技术的可行边界。",
        values: {
          technology: 1,
          share: 0.48,
          efficiency: 1
        }
      },
      {
        id: "move",
        title: "沿边界重新配置",
        narration: "增加 X 的生产必须牺牲越来越多的 Y，这体现机会成本递增。",
        values: {
          share: 0.72,
          efficiency: 1
        }
      },
      {
        id: "growth",
        title: "技术进步",
        narration: "技术提高后，同样的资源可以生产更多两种产品，边界向外移动。",
        values: {
          technology: 1.28,
          share: 0.72,
          efficiency: 1
        }
      }
    ];

    return {
      panels: [
        panel(
          "ppf-main",
          "产品 X",
          "产品 Y",
          [0, xMax * 1.06],
          [0, yMax * 1.08],
          [
            series("ppf-line", "生产可能性边界", boundary, "var(--demand)", {
              width: 3
            })
          ],
          {
            points: [
              {
                id: "current-combination",
                x: pointX,
                y: pointY,
                label: "当前组合"
              }
            ],
            guides: [
              {
                id: "current-x",
                kind: "x",
                value: pointX,
                dashed: true,
                label: `X=${formatNumber(pointX, 0)}`
              },
              {
                id: "current-y",
                kind: "y",
                value: pointY,
                dashed: true,
                label: `Y=${formatNumber(pointY, 0)}`
              }
            ],
            annotations: [
              {
                id: "current-label",
                x: pointX,
                y: pointY + yMax * 0.05,
                text: efficient ? "边界上：有效率" : "边界内：资源未充分利用",
                color: efficient ? "var(--forest)" : "var(--supply)",
                anchor: "middle"
              }
            ]
          }
        )
      ],
      metrics: [
        metric("产品 X 产量", pointX, "单位"),
        metric("产品 Y 产量", pointY, "单位"),
        metric("多生产 1 单位 X 的机会成本", opportunityCost, "单位 Y"),
        metric(
          "配置效率",
          efficient ? "有效率" : "未充分利用",
          "",
          efficient ? "positive" : "warning"
        )
      ],
      explanation: [
        "生产可能性边界表示在资源和技术既定时，两种产品能够实现的最大产量组合。",
        "边界上表示资源被充分且有效利用，边界内表示存在闲置资源，边界外代表当前条件下无法实现。"
      ],
      formulaIds: ["1-1", "1-2"],
      prediction: {
        question: "技术进步发生后，生产可能性边界会怎样变化？",
        options: ["向原点收缩", "向外移动", "保持不动", "只沿纵轴移动"],
        correctIndex: 1,
        explanation: "技术进步提高了资源的生产能力，因此边界整体向外移动。"
      },
      story
    };
  }
};
