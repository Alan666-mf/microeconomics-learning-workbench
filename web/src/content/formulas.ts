export interface FormulaDefinition {
  tex: string;
  label: string;
}

const definitions = {
  taxDemand: {
    tex: "P_d=a-bQ",
    label: "反需求函数"
  },
  taxSupply: {
    tex: "P_s=c+sQ",
    label: "反供给函数"
  },
  taxWedge: {
    tex: "P_c-P_p=t",
    label: "税楔"
  },
  taxQuantity: {
    tex: "Q_t=\\frac{a-c-t}{b+s}",
    label: "税后成交量"
  },
  taxEquilibriumQuantity: {
    tex: "Q_0=\\frac{a-c}{b+s}",
    label: "税前成交量"
  },
  taxConsumerPrice: {
    tex: "P_c=a-bQ_t",
    label: "消费者价格"
  },
  taxProducerPrice: {
    tex: "P_p=P_c-t",
    label: "生产者价格"
  },
  taxConsumerSurplus: {
    tex: "CS=\\frac12(a-P_c)Q_t",
    label: "消费者剩余"
  },
  taxProducerSurplus: {
    tex: "PS=\\frac12(P_p-c)Q_t",
    label: "生产者剩余"
  },
  taxRevenue: {
    tex: "R=tQ_t",
    label: "税收收入"
  },
  taxRevenueWedge: {
    tex: "R=(P_c-P_p)Q_t",
    label: "用税楔计算税收收入"
  },
  taxDeadweightLoss: {
    tex: "DWL=\\frac12t(Q_0-Q_t)",
    label: "无谓损失"
  },
  taxDeadweightLossSlope: {
    tex: "DWL=\\frac{t^2}{2(b+s)}",
    label: "斜率闭式解"
  },
  taxIncidenceShares: {
    tex:
      "\\begin{aligned}\\text{消费者份额}&=\\frac{b}{b+s}\\\\\\text{生产者份额}&=\\frac{s}{b+s}\\end{aligned}",
    label: "税负分担份额"
  },
  monopolyDemand: {
    tex: "P=a-bQ",
    label: "反需求函数"
  },
  monopolyTotalRevenue: {
    tex: "TR=aQ-bQ^2",
    label: "总收益"
  },
  monopolyMarginalRevenue: {
    tex: "MR=a-2bQ",
    label: "边际收益"
  },
  monopolyProfitMaximum: {
    tex: "MR=MC",
    label: "利润最大化条件"
  },
  monopolyQuantity: {
    tex: "Q_m=\\frac{a-c}{2b}",
    label: "垄断产量"
  },
  monopolyPrice: {
    tex: "P_m=\\frac{a+c}{2}",
    label: "垄断价格"
  },
  monopolyCompetitiveQuantity: {
    tex: "Q_c=\\frac{a-c}{b}",
    label: "竞争基准产量"
  },
  monopolyConsumerSurplus: {
    tex: "CS=\\frac12(a-P_m)Q_m",
    label: "消费者剩余"
  },
  monopolyProfit: {
    tex: "\\pi=(P_m-MC)Q_m",
    label: "经济利润"
  },
  monopolyDeadweightLoss: {
    tex: "DWL=\\frac12(P_m-MC)(Q_c-Q_m)",
    label: "无谓损失"
  },
  monopolyDeadweightLossClosedForm: {
    tex: "DWL=\\frac{(a-c)^2}{8b}",
    label: "线性模型闭式解"
  },
  monopolyLerner: {
    tex: "L=\\frac{P_m-MC}{P_m}=-\\frac{1}{\\varepsilon_D}",
    label: "勒纳指数"
  },
  consumerBudgetConstraint: {
    tex: "P_xx+P_yy\\leq I",
    label: "预算约束"
  },
  consumerBudgetLine: {
    tex: "y=\\frac{I}{P_y}-\\frac{P_x}{P_y}x",
    label: "预算线"
  },
  consumerUtility: {
    tex: "U=x^{\\alpha}y^{1-\\alpha}",
    label: "Cobb-Douglas 效用"
  },
  consumerUtilityLevel: {
    tex: "x^{\\alpha}y^{1-\\alpha}=U_0",
    label: "无差异曲线"
  },
  consumerIndifferenceInverse: {
    tex: "y=\\left(\\frac{U_0}{x^{\\alpha}}\\right)^{\\frac{1}{1-\\alpha}}",
    label: "无差异曲线反函数"
  },
  consumerPriceRatio: {
    tex: "\\frac{P_x}{P_y}",
    label: "市场价格比"
  },
  consumerMrs: {
    tex: "MRS_{xy}=\\frac{MU_x}{MU_y}=\\frac{P_x}{P_y}",
    label: "相切条件"
  },
  consumerMrsExpanded: {
    tex: "MRS_{xy}=\\frac{\\alpha}{1-\\alpha}\\cdot\\frac{y}{x}",
    label: "Cobb-Douglas 边际替代率"
  },
  consumerDemandX: {
    tex: "x^*=\\frac{\\alpha I}{P_x}",
    label: "x 的最优需求"
  },
  consumerDemandY: {
    tex: "y^*=\\frac{(1-\\alpha)I}{P_y}",
    label: "y 的最优需求"
  },
  consumerOptimalBundle: {
    tex:
      "x^*=\\frac{\\alpha I}{P_x},\\qquad y^*=\\frac{(1-\\alpha)I}{P_y}",
    label: "Cobb-Douglas 最优组合"
  },
  consumerAffordableArea: {
    tex: "A_{\\text{几何}}=\\frac{I^2}{2P_xP_y}",
    label: "可负担集合的几何面积"
  },
  elasticityDemandInverse: {
    tex: "P=a-bQ",
    label: "线性反需求函数"
  },
  elasticityPoint: {
    tex: "\\varepsilon_d=-\\frac{1}{b}\\frac{P}{Q}",
    label: "点价格弹性"
  },
  elasticityTotalRevenue: {
    tex: "TR=PQ=aQ-bQ^2",
    label: "总收益"
  },
  elasticityMarginalRevenue: {
    tex: "MR=\\frac{dTR}{dQ}=a-2bQ",
    label: "边际收益"
  },
  elasticityRevenueRectangle: {
    tex: "TR=P(Q)Q=(a-bQ)Q",
    label: "总收益矩形"
  },
  elasticityUnitPoint: {
    tex: "Q^*=\\frac{a}{2b},\\qquad P^*=\\frac{a}{2}",
    label: "单位弹性点"
  },
  elasticityMaximumRevenue: {
    tex: "TR_{\\max}=\\frac{a^2}{4b}",
    label: "最大总收益"
  }
} as const satisfies Record<string, FormulaDefinition>;

export type FormulaId = keyof typeof definitions;

export const formulaCatalog: Record<FormulaId, FormulaDefinition> = definitions;

export function getFormula(formulaId: FormulaId): FormulaDefinition {
  return formulaCatalog[formulaId];
}
