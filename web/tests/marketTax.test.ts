import { describe, expect, it } from "vitest";
import {
  DEFAULT_MARKET_TAX_PARAMS,
  revenueMaximizingTax,
  solveMarketTax,
  taxRevenueAt
} from "../src/engine/marketTax";

describe("market tax engine", () => {
  it("solves a standard linear-tax equilibrium", () => {
    const solution = solveMarketTax(DEFAULT_MARKET_TAX_PARAMS);

    expect(solution.feasible).toBe(true);
    expect(solution.quantityBeforeTax).toBeCloseTo(40);
    expect(solution.quantityAfterTax).toBeCloseTo(30);
    expect(solution.consumerPrice).toBeCloseTo(70);
    expect(solution.producerPrice).toBeCloseTo(50);
    expect(solution.taxRevenue).toBeCloseTo(600);
    expect(solution.deadweightLoss).toBeCloseTo(100);
  });

  it("satisfies the tax wedge and incidence identities", () => {
    const solution = solveMarketTax(DEFAULT_MARKET_TAX_PARAMS);

    expect(solution.consumerPrice - solution.producerPrice).toBeCloseTo(
      DEFAULT_MARKET_TAX_PARAMS.tax
    );
    expect(solution.consumerIncidenceShare + solution.producerIncidenceShare).toBeCloseTo(1);
  });

  it("reduces total welfare by exactly the deadweight loss", () => {
    const solution = solveMarketTax(DEFAULT_MARKET_TAX_PARAMS);
    const taxShift = 5;
    const shifted = solveMarketTax({ ...DEFAULT_MARKET_TAX_PARAMS, tax: taxShift });

    expect(solution.totalSurplusAfterTax).toBeCloseTo(
      solution.totalSurplusBeforeTax - solution.deadweightLoss
    );
    expect(shifted.totalSurplusAfterTax).toBeCloseTo(
      shifted.totalSurplusBeforeTax - shifted.deadweightLoss
    );
  });

  it("has zero revenue at both ends and a positive revenue peak", () => {
    expect(taxRevenueAt(DEFAULT_MARKET_TAX_PARAMS, 0)).toBe(0);
    expect(taxRevenueAt(DEFAULT_MARKET_TAX_PARAMS, 80)).toBe(0);

    const bestTax = revenueMaximizingTax(DEFAULT_MARKET_TAX_PARAMS);
    expect(taxRevenueAt(DEFAULT_MARKET_TAX_PARAMS, bestTax)).toBeGreaterThan(
      taxRevenueAt(DEFAULT_MARKET_TAX_PARAMS, 30)
    );
  });

  it("gives the less elastic side the larger incidence share", () => {
    const solution = solveMarketTax({
      ...DEFAULT_MARKET_TAX_PARAMS,
      demandSlope: 2,
      supplySlope: 0.5
    });

    expect(solution.consumerIncidenceShare).toBeGreaterThan(
      solution.producerIncidenceShare
    );
  });
});
