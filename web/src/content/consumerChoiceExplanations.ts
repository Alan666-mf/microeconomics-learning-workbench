import type { ChartObjectExplanation } from "./chartObjects";
import type {
  ConsumerChoiceParams,
  ConsumerChoiceSolution
} from "@/engine/consumerChoice";
import { formatNumber, formatTexNumber } from "@/utils/format";

export function buildConsumerChoiceExplanations(
  params: ConsumerChoiceParams,
  solution: ConsumerChoiceSolution
): ChartObjectExplanation[] {
  const income = formatTexNumber(params.income);
  const priceX = formatTexNumber(params.priceX);
  const priceY = formatTexNumber(params.priceY);
  const alpha = formatTexNumber(params.alpha);
  const oneMinusAlpha = formatTexNumber(1 - params.alpha);
  const optimalX = formatTexNumber(solution.optimalX);
  const optimalY = formatTexNumber(solution.optimalY);
  const xIntercept = params.income / params.priceX;
  const yIntercept = params.income / params.priceY;
  const geometricArea =
    (params.income * params.income) / (2 * params.priceX * params.priceY);
  const budgetSlope = params.priceX / params.priceY;

  return [
    {
      id: "affordable-set",
      label: "可负担集合",
      tone: "neutral",
      kind: "area",
      metricLabel: "当前预算 I",
      valueText: `${formatNumber(params.income)} 元`,
      note: "预算线与坐标轴之间",
      summary:
        "在收入和价格给定后，消费者买得起的所有 x、y 商品组合。",
      boundaries: [
        "下边界与左边界：x=0、y=0 两条坐标轴。",
        "上边界：预算线本身；线上的组合恰好花完全部收入。",
        `x 截距为 $I/P_x=${formatNumber(xIntercept)}$，y 截距为 $I/P_y=${formatNumber(yIntercept)}$。`
      ],
      formula: {
        label: "预算约束",
        formulaId: "consumerBudgetConstraint",
        substitutionTex: `P_xx+P_yy=${priceX}x+${priceY}y`,
        resultTex: `${priceX}x+${priceY}y\\leq ${income}`,
        note: "支出不能超过收入；预算线对应等号成立的情况。"
      },
      secondaryFormula: {
        label: "几何面积",
        formulaId: "consumerAffordableArea",
        substitutionTex: `A_{\\text{几何}}=\\frac{${income}^2}{2\\times ${priceX}\\times ${priceY}}`,
        resultTex: `A_{\\text{几何}}\\approx ${formatTexNumber(geometricArea)}\\ \\text{单位}^2`,
        note: "数量相乘得到单位平方，不是货币金额，也不代表福利。"
      },
      symbols: [
        {
          symbolTex: "I",
          meaning: "消费者收入",
          valueText: `${formatNumber(params.income)} 元`
        },
        {
          symbolTex: "P_x",
          meaning: "商品 x 的价格",
          valueText: `${formatNumber(params.priceX, 2)} 元`
        },
        {
          symbolTex: "P_y",
          meaning: "商品 y 的价格",
          valueText: `${formatNumber(params.priceY, 2)} 元`
        }
      ],
      insight: `当前可负担集合由 ${priceX}x+${priceY}y≤${income} 界定。它的图形面积约 ${formatNumber(geometricArea)} 单位²，会随收入平方增长，但这不是经济福利金额。`,
      caveat:
        "可负担集合是可行域，不是剩余面积。其几何面积不能与消费者剩余、生产者剩余等货币面积直接比较。"
    },
    {
      id: "budget-line",
      label: "预算线",
      tone: "budget",
      kind: "line",
      metricLabel: "市场交换比 |斜率|",
      valueText: formatNumber(budgetSlope, 2),
      note: "全部收入刚好用完",
      summary:
        "全部收入刚好用完的商品组合，也表示按市场价格交换 x 与 y 的边界。",
      boundaries: [
        `x 截距：$I/P_x=${formatNumber(xIntercept)}$。`,
        `y 截距：$I/P_y=${formatNumber(yIntercept)}$。`,
        `斜率绝对值：$P_x/P_y=${formatNumber(budgetSlope, 2)}$。`
      ],
      formula: {
        label: "预算线方程",
        formulaId: "consumerBudgetLine",
        substitutionTex: `y=\\frac{${income}}{${priceY}}-\\frac{${priceX}}{${priceY}}x`,
        resultTex: `y\\approx ${formatTexNumber(yIntercept)}-${formatTexNumber(budgetSlope)}x`,
        note: "收入变化会平移预算线，单个价格变化会改变斜率。"
      },
      symbols: [
        {
          symbolTex: "I/P_y",
          meaning: "全部收入购买 y 时的数量",
          valueText: `${formatNumber(yIntercept)} 单位`
        },
        {
          symbolTex: "I/P_x",
          meaning: "全部收入购买 x 时的数量",
          valueText: `${formatNumber(xIntercept)} 单位`
        },
        {
          symbolTex: "P_x/P_y",
          meaning: "多买一单位 x 必须放弃的 y 数量",
          valueText: `${formatNumber(budgetSlope, 2)} 单位 y`
        }
      ],
      insight: `预算线为 y≈${formatNumber(yIntercept)}-${formatNumber(budgetSlope, 2)}x。收入变化会平移它；单个价格变化会绕另一截距旋转。`,
      caveat:
        "斜率的绝对值 P_x/P_y 是市场交换比，不是边际替代率。"
    },
    {
      id: "indifference-curve",
      label: "无差异曲线",
      tone: "ps",
      kind: "line",
      metricLabel: "当前效用水平",
      valueText: `U = ${formatNumber(solution.utility, 2)}`,
      note: "效用相同的组合",
      summary:
        "给消费者带来相同效用的所有组合。本图表使用 Cobb-Douglas 效用函数。",
      boundaries: [
        "曲线上的每个点都满足 $U_0=x^\\alpha y^{1-\\alpha}$。",
        "曲线向右下方倾斜，并凸向原点。",
        `当前最优点所在曲线为 $U_0=${formatNumber(solution.utility, 2)}$。`
      ],
      formula: {
        label: "效用水平方程",
        formulaId: "consumerUtilityLevel",
        substitutionTex: `U=(${optimalX})^{${alpha}}\\times(${optimalY})^{${oneMinusAlpha}}`,
        resultTex: `U_0\\approx ${formatTexNumber(solution.utility)}`,
        note: "固定 $U_0$，改变 $x$ 就能解出曲线上的对应 $y$。"
      },
      secondaryFormula: {
        label: "反函数形式",
        formulaId: "consumerIndifferenceInverse",
        substitutionTex: `y=\\left(\\frac{${formatTexNumber(solution.utility)}}{x^{${alpha}}}\\right)^{\\frac{1}{${oneMinusAlpha}}}`,
        resultTex: `y\\left(${optimalX}\\right)\\approx ${formatTexNumber(solution.optimalY)}`,
        note: "该式用于计算无差异曲线上的对应数量。"
      },
      symbols: [
        {
          symbolTex: "\\alpha",
          meaning: "x 的偏好权重，同时也是预算份额",
          valueText: formatNumber(params.alpha, 2)
        },
        {
          symbolTex: "x,\\,y",
          meaning: "两种商品的数量",
          valueText: `${formatNumber(solution.optimalX)}, ${formatNumber(solution.optimalY)}`
        },
        {
          symbolTex: "U_0",
          meaning: "曲线对应的效用水平",
          valueText: formatNumber(solution.utility, 2)
        }
      ],
      insight: `当前最优组合的效用为 ${formatNumber(solution.utility, 2)}。沿着同一条无差异曲线换组合，效用不变，但支出结构会改变。`,
      caveat:
        "效用数值不能进行跨人比较，仅表示同一消费者对不同组合的排序。"
    },
    {
      id: "tangency",
      label: "最优切点",
      tone: "profit",
      kind: "point",
      metricLabel: "最优组合",
      valueText: `(${formatNumber(solution.optimalX)}, ${formatNumber(solution.optimalY)})`,
      note: "MRS = Px / Py",
      summary:
        "预算约束下能达到的最高无差异曲线上的组合；主观替代率恰好等于市场交换比。",
      boundaries: [
        "该点同时落在预算线与一条无差异曲线上。",
        `$MRS=${formatNumber(solution.marginalRateOfSubstitution, 2)}$。`,
        `价格比 $P_x/P_y=${formatNumber(solution.priceRatio, 2)}$。`
      ],
      formula: {
        label: "相切条件",
        formulaId: "consumerMrs",
        substitutionTex: `MRS_{xy}=\\frac{${alpha}}{${oneMinusAlpha}}\\times\\frac{${optimalY}}{${optimalX}}`,
        resultTex: `MRS_{xy}\\approx ${formatTexNumber(solution.marginalRateOfSubstitution)}=\\frac{${priceX}}{${priceY}}`,
        note: "边际替代率与市场价格比相等。"
      },
      secondaryFormula: {
        label: "Cobb-Douglas 最优组合",
        formulaId: "consumerOptimalBundle",
        substitutionTex: `x^*=\\frac{${alpha}\\times ${income}}{${priceX}},\\qquad y^*=\\frac{${oneMinusAlpha}\\times ${income}}{${priceY}}`,
        resultTex: `x^*\\approx ${formatTexNumber(solution.optimalX)},\\qquad y^*\\approx ${formatTexNumber(solution.optimalY)}`,
        note: "把最优数量代回预算约束，支出恰好等于收入。"
      },
      symbols: [
        {
          symbolTex: "MRS_{xy}",
          meaning: "为保持效用不变，多一单位 x 愿意放弃多少 y",
          valueText: formatNumber(solution.marginalRateOfSubstitution, 2)
        },
        {
          symbolTex: "x^*",
          meaning: "效用最大化的 x 数量",
          valueText: `${formatNumber(solution.optimalX)} 单位`
        },
        {
          symbolTex: "y^*",
          meaning: "效用最大化的 y 数量",
          valueText: `${formatNumber(solution.optimalY)} 单位`
        }
      ],
      insight: `最优组合为 (${formatNumber(solution.optimalX)}, ${formatNumber(solution.optimalY)})。若 MRS 与价格比不等，消费者还能沿预算线交换并提高效用。`,
      caveat:
        "固定预算份额是 Cobb-Douglas 偏好的性质，不适用于所有偏好。"
    }
  ];
}
