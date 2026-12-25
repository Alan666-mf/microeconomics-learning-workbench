import { describe, expect, it } from "vitest";
import { DEFAULT_MONOPOLY_PARAMS, solveMonopoly } from "../src/engine/monopoly";

describe("monopoly engine", () => {
  it("solves the standard linear monopoly case", () => {
    const solution = solveMonopoly(DEFAULT_MONOPOLY_PARAMS);

    expect(solution.monopolyQuantity).toBeCloseTo(40);
    expect(solution.monopolyPrice).toBeCloseTo(60);
    expect(solution.competitiveQuantity).toBeCloseTo(80);
    expect(solution.profit).toBeCloseTo(1600);
    expect(solution.consumerSurplus).toBeCloseTo(800);
    expect(solution.deadweightLoss).toBeCloseTo(800);
  });

  it("sets marginal revenue equal to marginal cost at the optimum", () => {
    const solution = solveMonopoly(DEFAULT_MONOPOLY_PARAMS);

    expect(solution.marginalRevenueAtQuantity).toBeCloseTo(
      DEFAULT_MONOPOLY_PARAMS.marginalCost
    );
  });

  it("produces less than the competitive quantity and creates deadweight loss", () => {
    const solution = solveMonopoly(DEFAULT_MONOPOLY_PARAMS);

    expect(solution.monopolyQuantity).toBeLessThan(solution.competitiveQuantity);
    expect(solution.monopolyPrice).toBeGreaterThan(solution.competitivePrice);
    expect(solution.deadweightLoss).toBeGreaterThan(0);
  });

  it("connects the Lerner index to demand elasticity", () => {
    const solution = solveMonopoly(DEFAULT_MONOPOLY_PARAMS);

    expect(solution.lernerIndex).toBeCloseTo(-1 / solution.demandElasticity);
  });
});
