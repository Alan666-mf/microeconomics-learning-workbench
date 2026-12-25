export interface ConsumerChoiceParams {
  income: number;
  priceX: number;
  priceY: number;
  alpha: number;
}

export interface ConsumerChoiceSolution {
  optimalX: number;
  optimalY: number;
  utility: number;
  marginalRateOfSubstitution: number;
  priceRatio: number;
  xBudgetShare: number;
  yBudgetShare: number;
  priceConsumptionSlope: number;
}

export const DEFAULT_CONSUMER_CHOICE_PARAMS: ConsumerChoiceParams = {
  income: 120,
  priceX: 3,
  priceY: 2,
  alpha: 0.55
};

export function solveConsumerChoice(params: ConsumerChoiceParams): ConsumerChoiceSolution {
  const { income, priceX, priceY, alpha } = params;
  const optimalX = (alpha * income) / priceX;
  const optimalY = ((1 - alpha) * income) / priceY;
  const marginalRateOfSubstitution =
    (alpha / (1 - alpha)) * (optimalY / optimalX);

  return {
    optimalX,
    optimalY,
    utility: utilityAt(optimalX, optimalY, alpha),
    marginalRateOfSubstitution,
    priceRatio: priceX / priceY,
    xBudgetShare: alpha,
    yBudgetShare: 1 - alpha,
    priceConsumptionSlope: -optimalX / priceX
  };
}

export function utilityAt(x: number, y: number, alpha: number): number {
  if (x <= 0 || y <= 0) {
    return 0;
  }

  return Math.pow(x, alpha) * Math.pow(y, 1 - alpha);
}

export function indifferenceY(x: number, utility: number, alpha: number): number {
  if (x <= 0 || utility <= 0) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.pow(utility / Math.pow(x, alpha), 1 / (1 - alpha));
}
