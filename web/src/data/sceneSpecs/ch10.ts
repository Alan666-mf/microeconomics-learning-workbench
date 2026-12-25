import type { GenericSceneSpec, PayoffMatrix } from "@/types/scene";
import {
  formatNumber,
  metric,
  panel,
  sample,
  series
} from "./helpers";

export const payoffMatrixSpec: GenericSceneSpec = {
  id: "payoff-matrix",
  params: [
    {
      key: "temptation",
      label: "背叛诱惑 T",
      symbol: "T",
      min: 2,
      max: 8,
      step: 1,
      default: 5
    },
    {
      key: "reward",
      label: "共同合作收益 R",
      symbol: "R",
      min: 2,
      max: 6,
      step: 1,
      default: 3
    },
    {
      key: "punishment",
      label: "共同背叛收益 P",
      symbol: "P",
      min: 0,
      max: 3,
      step: 1,
      default: 1
    },
    {
      key: "sucker",
      label: "被背叛收益 S",
      symbol: "S",
      min: 0,
      max: 2,
      step: 1,
      default: 0
    }
  ],
  presets: [
    {
      id: "prisoner",
      label: "囚徒困境",
      description: "背叛是双方的占优策略，但共同合作更优。",
      values: { temptation: 5, reward: 3, punishment: 1, sucker: 0 }
    },
    {
      id: "coordination",
      label: "协调博弈",
      description: "共同合作与共同背叛都可能成为纳什均衡。",
      values: { temptation: 2, reward: 5, punishment: 1, sucker: 0 }
    }
  ],
  compute: (params) => {
    const T = params.temptation;
    const R = params.reward;
    const P = params.punishment;
    const S = params.sucker;
    const matrix: PayoffMatrix = {
      rowPlayer: "参与人 A",
      columnPlayer: "参与人 B",
      rowStrategies: ["合作", "背叛"],
      columnStrategies: ["合作", "背叛"],
      cells: [
        {
          row: 0,
          column: 0,
          rowPayoff: R,
          columnPayoff: R
        },
        {
          row: 0,
          column: 1,
          rowPayoff: S,
          columnPayoff: T
        },
        {
          row: 1,
          column: 0,
          rowPayoff: T,
          columnPayoff: S
        },
        {
          row: 1,
          column: 1,
          rowPayoff: P,
          columnPayoff: P
        }
      ]
    };
    for (const cell of matrix.cells) {
      const sameColumn = matrix.cells.filter(
        (candidate) => candidate.column === cell.column
      );
      const sameRow = matrix.cells.filter(
        (candidate) => candidate.row === cell.row
      );
      cell.rowBest =
        cell.rowPayoff >=
        Math.max(...sameColumn.map((candidate) => candidate.rowPayoff));
      cell.columnBest =
        cell.columnPayoff >=
        Math.max(...sameRow.map((candidate) => candidate.columnPayoff));
      cell.nash = Boolean(cell.rowBest && cell.columnBest);
    }
    const nashCells = matrix.cells.filter((cell) => cell.nash);
    const dominantStrategy =
      T > R && P > S
        ? "双方背叛"
        : R > T && S > P
          ? "双方合作"
          : "不存在严格占优策略";
    const socialOptimal = Math.max(R, P, (T + S) / 2) * 2;

    return {
      panels: [],
      matrix,
      metrics: [
        metric("纳什均衡数量", nashCells.length, "个"),
        metric("占优策略", dominantStrategy, "", "default"),
        metric("共同合作总收益", R * 2, "", "positive"),
        metric("共同背叛总收益", P * 2, "", "warning"),
        metric("社会福利上限参考", socialOptimal, "", "default")
      ],
      explanation: [
        "支付矩阵中，每个单元格的两个数字分别表示行参与人和列参与人的收益。",
        "若双方在给定对方策略时都没有偏离动机，该策略组合就是纯策略纳什均衡。"
      ],
      formulaIds: ["10-2"],
      prediction: {
        question: "囚徒困境中，双方都选择背叛构成什么？",
        options: ["纳什均衡，但可能不是集体最优", "帕累托最优", "没有均衡", "合作均衡"],
        correctIndex: 0,
        explanation: "给定对方背叛，任何一方单独合作都只会更差；但共同合作可能收益更高。"
      },
      story: [
        {
          id: "prisoner",
          title: "囚徒困境",
          narration: "自私理性使双方选择背叛，形成低收益的纳什均衡。",
          values: { temptation: 5, reward: 3, punishment: 1, sucker: 0 }
        },
        {
          id: "coordination",
          title: "协调博弈",
          narration: "改变支付结构后，双方合作也可能成为稳定结果。",
          values: { temptation: 2, reward: 5, punishment: 1, sucker: 0 }
        }
      ]
    };
  }
};

export const mixedStrategySpec: GenericSceneSpec = {
  id: "mixed-strategy",
  params: [
    {
      key: "headsProbability",
      label: "A 选择正面的概率",
      symbol: "p",
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.5,
      precision: 2
    },
    {
      key: "opponentHeads",
      label: "B 选择正面的概率",
      symbol: "q",
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.5,
      precision: 2
    }
  ],
  presets: [
    {
      id: "equilibrium",
      label: "混合均衡",
      description: "双方各以 50% 概率选择正面或反面。",
      values: { headsProbability: 0.5, opponentHeads: 0.5 }
    },
    {
      id: "biased",
      label: "对手偏向正面",
      description: "对手更常选择正面时，A 的最佳反应转向反面。",
      values: { headsProbability: 0.5, opponentHeads: 0.8 }
    }
  ],
  compute: (params) => {
    const p = params.headsProbability;
    const q = params.opponentHeads;
    const headPayoff = 1 - 2 * q;
    const tailPayoff = 2 * q - 1;
    const expected = p * headPayoff + (1 - p) * tailPayoff;
    const payoffCurve = sample(0, 1, 100, (heads) =>
      heads * headPayoff + (1 - heads) * tailPayoff
    );
    const opponentCurve = sample(0, 1, 100, (opponentHeads) =>
      p * (1 - 2 * opponentHeads) +
      (1 - p) * (2 * opponentHeads - 1)
    );

    return {
      panels: [
        panel(
          "mixed-player",
          "A 选择正面的概率 p",
          "期望支付",
          [0, 1],
          [-1.1, 1.1],
          [
            series("payoff-p", "A 的期望支付", payoffCurve, "var(--forest)", {
              width: 3
            })
          ],
          {
            points: [
              { id: "current-mix", x: p, y: expected, label: "当前混合策略" }
            ]
          }
        ),
        panel(
          "mixed-opponent",
          "B 选择正面的概率 q",
          "A 的期望支付",
          [0, 1],
          [-1.1, 1.1],
          [
            series(
              "payoff-q",
              "给定 B 混合时的 A 期望支付",
              opponentCurve,
              "var(--supply)",
              { width: 2, dashed: true }
            )
          ],
          {
            guides: [
              { id: "current-q", kind: "x", value: q, label: `q=${formatNumber(q, 2)}`, dashed: true }
            ]
          }
        )
      ],
      metrics: [
        metric("选择正面的期望支付", headPayoff, "", headPayoff >= tailPayoff ? "positive" : "negative"),
        metric("选择反面的期望支付", tailPayoff, "", tailPayoff >= headPayoff ? "positive" : "negative"),
        metric("当前期望支付", expected, "", expected >= 0 ? "positive" : "negative"),
        metric(
          "最佳纯策略",
          Math.abs(headPayoff - tailPayoff) < 1e-6
            ? "任意混合"
            : headPayoff > tailPayoff
              ? "正面"
              : "反面"
        )
      ],
      explanation: [
        "本模型设定为非匹配方胜出的零和硬币博弈：双方不同面时 A 得 +1、同面时 A 得 -1（因此 A 选正面的期望支付为 1-2q，选反面为 2q-1）。",
        "混合策略让对手无法通过观察固定选择获利。当对手正面概率偏离 0.5 时，A 会转向期望更高的最佳纯策略。"
      ],
      formulaIds: ["10-1", "10-2"],
      prediction: {
        question: "在“不同面则 A 胜”的匹配硬币博弈中，对手更常选择正面时，A 的最佳反应是什么？",
        options: ["选择反面", "选择正面", "停止参与", "无法判断"],
        correctIndex: 0,
        explanation: "当对手正面概率高于 0.5 时，选择反面（与对手不同面）的期望支付更高。"
      },
      story: [
        {
          id: "equilibrium",
          title: "均衡混合",
          narration: "双方各以 50% 概率随机化，任何纯策略都没有更高期望。",
          values: { headsProbability: 0.5, opponentHeads: 0.5 }
        },
        {
          id: "biased-opponent",
          title: "对手偏向正面",
          narration: "对手正面概率上升后，A 改选反面是更好的反应。",
          values: { headsProbability: 0.5, opponentHeads: 0.8 }
        }
      ]
    };
  }
};
