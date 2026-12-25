import type { ScenePrediction, StoryStep } from "@/types/scene";

export interface FlagshipExtra {
  prediction: ScenePrediction;
  story: StoryStep[];
}

export const flagshipExtras: Record<string, FlagshipExtra> = {
  "tax-incidence": {
    prediction: {
      question: "如果需求比供给更缺乏弹性，消费者承担的税负通常会怎样？",
      options: ["增加", "减少", "不变", "变为零"],
      correctIndex: 0,
      explanation: "税负更多落在相对缺乏弹性的一方。"
    },
    story: [
      {
        id: "no-tax",
        title: "无税均衡",
        narration: "没有税收时，消费者价格与生产者价格相同。",
        values: { tax: 0 }
      },
      {
        id: "tax-20",
        title: "征收 20 元从量税",
        narration: "消费者价格上升，生产者价格下降，成交量减少。",
        values: { tax: 20 }
      },
      {
        id: "tax-30",
        title: "提高税率",
        narration: "税楔扩大，税收收入先增后转，无谓损失继续增加。",
        values: { tax: 30 }
      }
    ]
  },
  "elasticity-revenue": {
    prediction: {
      question: "线性需求曲线上，总收益在哪个弹性区间达到最大？",
      options: ["单位弹性处", "富有弹性区间", "缺乏弹性区间", "价格最高处"],
      correctIndex: 0,
      explanation: "总收益在单位弹性处达到最大值，此时边际收益为零。"
    },
    story: [
      {
        id: "elastic",
        title: "富有弹性区间",
        narration: "价格下降使需求量增加的比例更大，总收益上升。",
        values: { quantity: 12 }
      },
      {
        id: "unit",
        title: "单位弹性",
        narration: "总收益达到最大，继续降价不会再提高收入。",
        values: { quantity: 50 }
      },
      {
        id: "inelastic",
        title: "缺乏弹性区间",
        narration: "价格下降带来的数量增加不足以抵消价格下降。",
        values: { quantity: 75 }
      }
    ]
  },
  "consumer-choice": {
    prediction: {
      question: "其他条件不变时，商品 X 的价格上升，最优 X 消费量通常怎样变化？",
      options: ["减少", "增加", "不变", "先增加后减少"],
      correctIndex: 0,
      explanation: "预算线绕 Y 轴截距向内旋转，通常降低 X 的最优消费量。"
    },
    story: [
      {
        id: "base",
        title: "初始均衡",
        narration: "预算线与无差异曲线相切，消费者实现效用最大化。",
        values: { priceX: 3 }
      },
      {
        id: "cheaper-x",
        title: "X 价格下降",
        narration: "预算线向外旋转，最优组合增加 X 的消费。",
        values: { priceX: 2 }
      },
      {
        id: "income-up",
        title: "收入增加",
        narration: "预算线平行外移，两种正常品的消费都可能增加。",
        values: { income: 160, priceX: 2 }
      }
    ]
  },
  monopoly: {
    prediction: {
      question: "与相同需求下的完全竞争相比，垄断均衡产量通常怎样？",
      options: ["更低", "更高", "相同", "无法比较"],
      correctIndex: 0,
      explanation: "垄断者按 MR=MC 限制产量，并沿需求曲线收取更高价格。"
    },
    story: [
      {
        id: "high-cost",
        title: "高边际成本",
        narration: "边际成本较高时，垄断产量较低、价格较高。",
        values: { marginalCost: 40 }
      },
      {
        id: "lower-cost",
        title: "边际成本下降",
        narration: "MR=MC 的交点向右移动，垄断产量增加。",
        values: { marginalCost: 20 }
      },
      {
        id: "low-cost",
        title: "接近竞争结果",
        narration: "成本继续下降会提高产量，但价格仍高于边际成本。",
        values: { marginalCost: 12 }
      }
    ]
  }
};
