export interface ElasticityRevenueParams {
  demandIntercept: number;
  demandSlope: number;
  quantity: number;
}

export type ElasticityRegime = "elastic" | "unit" | "inelastic";

export interface ElasticityRevenueSolution {
  price: number;
  totalRevenue: number;
  elasticity: number;
  absoluteElasticity: number;
  regime: ElasticityRegime;
  chokeQuantity: number;
  unitQuantity: number;
  unitPrice: number;
  maximumRevenue: number;
  marginalRevenue: number;
}

export const DEFAULT_ELASTICITY_REVENUE_PARAMS: ElasticityRevenueParams = {
  demandIntercept: 100,
  demandSlope: 1,
  quantity: 30
};

export function solveElasticityRevenue(
  params: ElasticityRevenueParams
): ElasticityRevenueSolution {
  const { demandIntercept, demandSlope, quantity } = params;
  const chokeQuantity = demandIntercept / demandSlope;
  const price = Math.max(0, demandIntercept - demandSlope * quantity);
  const totalRevenue = price * quantity;
  const elasticity =
    quantity > 0
      ? -price / (demandSlope * quantity)
      : price > 0
        ? Number.NEGATIVE_INFINITY
        : 0;
  const absoluteElasticity = Math.abs(elasticity);
  const tolerance = 1e-8;
  const regime: ElasticityRegime =
    Math.abs(absoluteElasticity - 1) <= tolerance
      ? "unit"
      : absoluteElasticity > 1
        ? "elastic"
        : "inelastic";
  const unitQuantity = demandIntercept / (2 * demandSlope);
  const unitPrice = demandIntercept / 2;
  const maximumRevenue = (demandIntercept * demandIntercept) / (4 * demandSlope);

  return {
    price,
    totalRevenue,
    elasticity,
    absoluteElasticity,
    regime,
    chokeQuantity,
    unitQuantity,
    unitPrice,
    maximumRevenue,
    marginalRevenue:
      quantity > chokeQuantity ? 0 : demandIntercept - 2 * demandSlope * quantity
  };
}
