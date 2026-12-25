import { describe, expect, it } from "vitest";
import {
  DEFAULT_ELASTICITY_REVENUE_PARAMS,
  solveElasticityRevenue
} from "../src/engine/elasticityRevenue";

describe("elasticity and revenue engine", () => {
  it("reads price, revenue and elasticity at the selected quantity", () => {
    const solution = solveElasticityRevenue(DEFAULT_ELASTICITY_REVENUE_PARAMS);

    expect(solution.price).toBeCloseTo(70);
    expect(solution.totalRevenue).toBeCloseTo(2100);
    expect(solution.elasticity).toBeCloseTo(-7 / 3);
    expect(solution.absoluteElasticity).toBeCloseTo(7 / 3);
    expect(solution.regime).toBe("elastic");
  });

  it("has unit elasticity at the revenue maximum", () => {
    const base = DEFAULT_ELASTICITY_REVENUE_PARAMS;
    const solution = solveElasticityRevenue({
      ...base,
      quantity: base.demandIntercept / (2 * base.demandSlope)
    });

    expect(solution.absoluteElasticity).toBeCloseTo(1);
    expect(solution.regime).toBe("unit");
    expect(solution.totalRevenue).toBeCloseTo(solution.maximumRevenue);
    expect(solution.marginalRevenue).toBeCloseTo(0);
  });

  it("classifies points on either side of the midpoint", () => {
    const base = DEFAULT_ELASTICITY_REVENUE_PARAMS;
    const left = solveElasticityRevenue({
      ...base,
      quantity: base.demandIntercept / (4 * base.demandSlope)
    });
    const right = solveElasticityRevenue({
      ...base,
      quantity: (3 * base.demandIntercept) / (4 * base.demandSlope)
    });

    expect(left.regime).toBe("elastic");
    expect(right.regime).toBe("inelastic");
    expect(left.totalRevenue).toBeLessThan(left.maximumRevenue);
    expect(right.totalRevenue).toBeLessThan(right.maximumRevenue);
  });

  it("has zero revenue at both demand intercepts", () => {
    const base = DEFAULT_ELASTICITY_REVENUE_PARAMS;
    const zeroQuantity = solveElasticityRevenue({ ...base, quantity: 0 });
    const zeroPrice = solveElasticityRevenue({
      ...base,
      quantity: base.demandIntercept / base.demandSlope
    });

    expect(zeroQuantity.totalRevenue).toBe(0);
    expect(zeroPrice.totalRevenue).toBe(0);
  });
});
