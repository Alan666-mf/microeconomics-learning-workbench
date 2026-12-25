export interface MonopolyParams {
  demandIntercept: number;
  demandSlope: number;
  marginalCost: number;
}

export interface MonopolySolution {
  monopolyQuantity: number;
  monopolyPrice: number;
  marginalRevenueAtQuantity: number;
  competitiveQuantity: number;
  competitivePrice: number;
  consumerSurplus: number;
  profit: number;
  deadweightLoss: number;
  totalSurplus: number;
  competitiveTotalSurplus: number;
  markup: number;
  lernerIndex: number;
  demandElasticity: number;
}

export const DEFAULT_MONOPOLY_PARAMS: MonopolyParams = {
  demandIntercept: 100,
  demandSlope: 1,
  marginalCost: 20
};

export function solveMonopoly(params: MonopolyParams): MonopolySolution {
  const { demandIntercept: a, demandSlope: b, marginalCost: c } = params;
  const monopolyQuantity = Math.max(0, (a - c) / (2 * b));
  const monopolyPrice = a - b * monopolyQuantity;
  const competitiveQuantity = Math.max(0, (a - c) / b);
  const competitivePrice = c;
  const consumerSurplus = 0.5 * (a - monopolyPrice) * monopolyQuantity;
  const profit = (monopolyPrice - c) * monopolyQuantity;
  const deadweightLoss = 0.5 * (monopolyPrice - c) * (competitiveQuantity - monopolyQuantity);
  const competitiveConsumerSurplus = 0.5 * (a - competitivePrice) * competitiveQuantity;
  const markup = monopolyQuantity > 0 ? monopolyPrice - c : 0;
  const demandElasticity =
    monopolyQuantity > 0 ? -(1 / b) * (monopolyPrice / monopolyQuantity) : 0;

  return {
    monopolyQuantity,
    monopolyPrice,
    marginalRevenueAtQuantity: a - 2 * b * monopolyQuantity,
    competitiveQuantity,
    competitivePrice,
    consumerSurplus,
    profit,
    deadweightLoss,
    totalSurplus: consumerSurplus + profit,
    competitiveTotalSurplus: competitiveConsumerSurplus,
    markup,
    lernerIndex: monopolyPrice > 0 ? markup / monopolyPrice : 0,
    demandElasticity
  };
}
