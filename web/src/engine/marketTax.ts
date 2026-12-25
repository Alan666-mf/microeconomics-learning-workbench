export interface MarketTaxParams {
  maxWillingnessToPay: number;
  demandSlope: number;
  supplyIntercept: number;
  supplySlope: number;
  tax: number;
}

export interface MarketTaxSolution {
  feasible: boolean;
  quantityBeforeTax: number;
  priceBeforeTax: number;
  quantityAfterTax: number;
  consumerPrice: number;
  producerPrice: number;
  consumerSurplus: number;
  producerSurplus: number;
  taxRevenue: number;
  deadweightLoss: number;
  totalSurplusBeforeTax: number;
  totalSurplusAfterTax: number;
  consumerIncidenceShare: number;
  producerIncidenceShare: number;
  demandElasticity: number;
  supplyElasticity: number;
}

export const DEFAULT_MARKET_TAX_PARAMS: MarketTaxParams = {
  maxWillingnessToPay: 100,
  demandSlope: 1,
  supplyIntercept: 20,
  supplySlope: 1,
  tax: 20
};

export function solveMarketTax(params: MarketTaxParams): MarketTaxSolution {
  const { maxWillingnessToPay: a, demandSlope: b, supplyIntercept: c, supplySlope: s, tax } = params;
  const combinedSlope = b + s;
  const excess = a - c;
  const quantityBeforeTax = Math.max(0, excess / combinedSlope);
  const priceBeforeTax = a - b * quantityBeforeTax;
  const feasible = excess > 0 && tax >= 0 && tax < excess;
  const quantityAfterTax = feasible ? (excess - tax) / combinedSlope : 0;
  const consumerPrice = feasible ? a - b * quantityAfterTax : a;
  const producerPrice = feasible ? consumerPrice - tax : Math.max(c, a - tax);
  const consumerSurplus = feasible ? 0.5 * (a - consumerPrice) * quantityAfterTax : 0;
  const producerSurplus = feasible ? 0.5 * (producerPrice - c) * quantityAfterTax : 0;
  const taxRevenue = feasible ? tax * quantityAfterTax : 0;
  const consumerSurplusBeforeTax = 0.5 * (a - priceBeforeTax) * quantityBeforeTax;
  const producerSurplusBeforeTax = 0.5 * (priceBeforeTax - c) * quantityBeforeTax;
  const totalSurplusBeforeTax = consumerSurplusBeforeTax + producerSurplusBeforeTax;
  const deadweightLoss = feasible
    ? 0.5 * tax * (quantityBeforeTax - quantityAfterTax)
    : excess > 0 && tax >= excess
      ? totalSurplusBeforeTax
      : 0;

  return {
    feasible,
    quantityBeforeTax,
    priceBeforeTax,
    quantityAfterTax,
    consumerPrice,
    producerPrice,
    consumerSurplus,
    producerSurplus,
    taxRevenue,
    deadweightLoss,
    totalSurplusBeforeTax,
    totalSurplusAfterTax: consumerSurplus + producerSurplus + taxRevenue,
    consumerIncidenceShare: b / combinedSlope,
    producerIncidenceShare: s / combinedSlope,
    demandElasticity:
      quantityBeforeTax > 0 ? -(1 / b) * (priceBeforeTax / quantityBeforeTax) : 0,
    supplyElasticity:
      quantityBeforeTax > 0 ? (1 / s) * (priceBeforeTax / quantityBeforeTax) : 0
  };
}

export function taxRevenueAt(params: MarketTaxParams, tax: number): number {
  const excess = params.maxWillingnessToPay - params.supplyIntercept - tax;
  if (excess <= 0) {
    return 0;
  }

  return (tax * excess) / (params.demandSlope + params.supplySlope);
}

export function revenueMaximizingTax(params: MarketTaxParams): number {
  return Math.max(0, (params.maxWillingnessToPay - params.supplyIntercept) / 2);
}
