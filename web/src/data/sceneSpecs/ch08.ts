import type { GenericSceneSpec } from "@/types/scene";
import {
  area,
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const factorMarketSpec: GenericSceneSpec = {
  id: "factor-market",
  params: [
    {
      key: "productPrice",
      label: "产品价格 P",
      symbol: "P",
      min: 10,
      max: 60,
      step: 1,
      default: 30
    },
    {
      key: "marginalProduct",
      label: "劳动边际产量截距",
      symbol: "MP_0",
      min: 8,
      max: 30,
      step: 1,
      default: 20
    },
    {
      key: "diminishing",
      label: "边际产量递减",
      symbol: "k",
      min: 0.3,
      max: 3,
      step: 0.1,
      default: 1,
      precision: 1
    },
    {
      key: "supplyIntercept",
      label: "劳动供给截距",
      symbol: "w_0",
      min: 1,
      max: 20,
      step: 1,
      default: 5
    },
    {
      key: "supplySlope",
      label: "劳动供给斜率",
      symbol: "s",
      min: 0.2,
      max: 3,
      step: 0.1,
      default: 1,
      precision: 1
    }
  ],
  presets: [
    {
      id: "base",
      label: "竞争性要素市场",
      description: "工资由边际产品价值与劳动供给共同决定。",
      values: {
        productPrice: 30,
        marginalProduct: 20,
        diminishing: 1,
        supplyIntercept: 5,
        supplySlope: 1
      }
    },
    {
      id: "higher-price",
      label: "产品价格上升",
      description: "产品价格上升提高 VMP，劳动需求右移，工资和雇佣量上升。",
      values: {
        productPrice: 45,
        marginalProduct: 20,
        diminishing: 1,
        supplyIntercept: 5,
        supplySlope: 1
      }
    }
  ],
  compute: (params) => {
    const p = params.productPrice;
    const mp = params.marginalProduct;
    const diminishing = params.diminishing;
    const wageIntercept = params.supplyIntercept;
    const wageSlope = params.supplySlope;
    const laborDemand = (labor: number) => p * Math.max(0, mp - diminishing * labor);
    const laborSupply = (labor: number) => wageIntercept + wageSlope * labor;
    const employment = Math.max(
      0,
      (p * mp - wageIntercept) / (p * diminishing + wageSlope)
    );
    const wage = laborSupply(employment);
    const vmp = laborDemand(employment);
    const xMax = Math.max(employment * 1.7, mp / Math.max(0.1, diminishing) * 1.05, 15);
    const yMax = Math.max(
      20,
      wage * 2.2,
      laborDemand(0) * 1.06,
      laborSupply(xMax) * 1.1
    );

    return {
      panels: [
        panel(
          "factor-main",
          "劳动 L",
          "工资 w",
          [0, xMax],
          [0, yMax],
          [
            series(
              "vmp",
              "边际产品价值 VMP",
              sample(0.1, xMax, 100, laborDemand),
              "var(--demand)",
              { width: 3 }
            ),
            series(
              "supply",
              "劳动供给",
              sample(0, xMax, 100, laborSupply),
              "var(--supply)",
              { width: 3 }
            )
          ],
          {
            points: [
              { id: "factor-equilibrium", x: employment, y: wage, label: "要素均衡" }
            ],
            guides: [
              {
                id: "factor-wage",
                kind: "y",
                value: wage,
                label: `w=${formatNumber(wage)}`,
                dashed: true
              },
              {
                id: "factor-employment",
                kind: "x",
                value: employment,
                label: `L=${formatNumber(employment)}`,
                dashed: true
              }
            ]
          }
        )
      ],
      metrics: [
        metric("均衡工资", wage, "元"),
        metric("均衡雇佣量", employment, "单位"),
        metric("边际产品价值 VMP", vmp, "元"),
        metric("产品价格", p, "元")
      ],
      explanation: [
        "完全竞争厂商对要素的需求来自边际产品价值，即产品价格乘以劳动边际产量。",
        "工资由劳动需求与劳动供给的交点决定。产品价格上升会提高 VMP，使劳动需求右移。"
      ],
      formulaIds: ["8-1", "8-3"],
      prediction: {
        question: "产品价格上升时，如果劳动供给不变，均衡工资和雇佣量通常怎样变化？",
        options: ["工资上升，雇佣量增加", "工资下降，雇佣量减少", "两者都不变", "工资上升，雇佣量减少"],
        correctIndex: 0,
        explanation: "VMP 上升使劳动需求右移，均衡工资与雇佣量同时提高。"
      },
      story: [
        {
          id: "base",
          title: "要素均衡",
          narration: "VMP 曲线与劳动供给曲线的交点决定工资和雇佣量。",
          values: { productPrice: 30 }
        },
        {
          id: "higher-product-price",
          title: "产品价格上涨",
          narration: "产品价格上涨提高 VMP，厂商愿意雇佣更多劳动。",
          values: { productPrice: 45 }
        }
      ]
    };
  }
};

export const lorenzGiniSpec: GenericSceneSpec = {
  id: "lorenz-gini",
  params: [
    {
      key: "curvature",
      label: "收入分配弯曲度",
      symbol: "g",
      min: 1,
      max: 3,
      step: 0.05,
      default: 1.7,
      precision: 2,
      hint: "等于 1 表示完全平等；数值越大表示收入分配越不平等。"
    }
  ],
  presets: [
    {
      id: "equal",
      label: "完全平等",
      description: "洛伦兹曲线与绝对平等线重合，基尼系数为零。",
      values: { curvature: 1 }
    },
    {
      id: "unequal",
      label: "较不平等",
      description: "曲线弯曲程度增加，基尼系数上升。",
      values: { curvature: 2.3 }
    }
  ],
  compute: (params) => {
    const g = params.curvature;
    const lorenz = (share: number) => share ** g;
    const gini = (g - 1) / (g + 1);
    const curve = sample(0, 1, 120, lorenz);
    const equality = [
      { x: 0, y: 0 },
      { x: 1, y: 1 }
    ];
    const upperCurve = sample(0, 1, 120, (x) => x);
    const lowerCurve = sample(0, 1, 120, lorenz).reverse();
    const areaA = [...upperCurve, ...lowerCurve];

    return {
      panels: [
        panel(
          "lorenz-main",
          "累计人口比例",
          "累计收入比例",
          [0, 1],
          [0, 1],
          [
            series("equality", "绝对平等线", equality, "var(--dwl)", {
              width: 2,
              dashed: true
            }),
            series("lorenz", "洛伦兹曲线", curve, "var(--forest)", {
              width: 3
            })
          ],
          {
            areas: [
              area(
                "gini-area-a",
                "A",
                areaA,
                "rgba(47, 111, 167, 0.16)",
                `G=${formatNumber(gini, 2)}`,
                "绝对平等线与洛伦兹曲线之间的面积越大，收入分配越不平等。",
                { formulaTex: "G=\\frac{A}{A+B}" }
              )
            ]
          }
        )
      ],
      metrics: [
        metric("基尼系数", formatNumber(gini, 2), "", gini > 0.4 ? "warning" : "positive"),
        metric("收入分配状态", gini === 0 ? "完全平等" : gini > 0.4 ? "不平等程度较高" : "不平等程度较低")
      ],
      explanation: [
        "洛伦兹曲线表示累计人口比例与累计收入比例的关系，曲线越弯曲，收入分配越不平等。",
        "基尼系数介于 0 与 1 之间，等于绝对平等线与洛伦兹曲线之间的面积除以绝对平等线以下的三角形面积。"
      ],
      formulaIds: ["8-4"],
      prediction: {
        question: "洛伦兹曲线越靠近右下角，基尼系数通常会怎样变化？",
        options: ["上升", "下降", "不变", "变为负数"],
        correctIndex: 0,
        explanation: "曲线越弯曲，A 的面积越大，基尼系数越高。"
      },
      story: [
        {
          id: "equal",
          title: "完全平等",
          narration: "每个人获得相同收入，洛伦兹曲线与绝对平等线重合。",
          values: { curvature: 1 }
        },
        {
          id: "unequal",
          title: "不平等扩大",
          narration: "曲线向下弯曲，基尼系数上升。",
          values: { curvature: 2.3 }
        }
      ]
    };
  }
};
