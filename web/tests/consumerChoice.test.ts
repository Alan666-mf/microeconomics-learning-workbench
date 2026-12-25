import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONSUMER_CHOICE_PARAMS,
  utilityAt,
  solveConsumerChoice
} from "../src/engine/consumerChoice";

describe("consumer choice engine", () => {
  it("spends the entire budget", () => {
    const solution = solveConsumerChoice(DEFAULT_CONSUMER_CHOICE_PARAMS);
    const expenditure =
      solution.optimalX * DEFAULT_CONSUMER_CHOICE_PARAMS.priceX +
      solution.optimalY * DEFAULT_CONSUMER_CHOICE_PARAMS.priceY;

    expect(expenditure).toBeCloseTo(DEFAULT_CONSUMER_CHOICE_PARAMS.income);
  });

  it("satisfies the tangency condition", () => {
    const solution = solveConsumerChoice(DEFAULT_CONSUMER_CHOICE_PARAMS);

    expect(solution.marginalRateOfSubstitution).toBeCloseTo(solution.priceRatio);
  });

  it("has constant Cobb-Douglas expenditure shares", () => {
    const solution = solveConsumerChoice(DEFAULT_CONSUMER_CHOICE_PARAMS);

    expect(solution.xBudgetShare).toBeCloseTo(DEFAULT_CONSUMER_CHOICE_PARAMS.alpha);
    expect(solution.yBudgetShare).toBeCloseTo(1 - DEFAULT_CONSUMER_CHOICE_PARAMS.alpha);
  });

  it("is homogeneous of degree zero in income and prices", () => {
    const base = solveConsumerChoice(DEFAULT_CONSUMER_CHOICE_PARAMS);
    const scaled = solveConsumerChoice({
      ...DEFAULT_CONSUMER_CHOICE_PARAMS,
      income: DEFAULT_CONSUMER_CHOICE_PARAMS.income * 2,
      priceX: DEFAULT_CONSUMER_CHOICE_PARAMS.priceX * 2,
      priceY: DEFAULT_CONSUMER_CHOICE_PARAMS.priceY * 2
    });

    expect(scaled.optimalX).toBeCloseTo(base.optimalX);
    expect(scaled.optimalY).toBeCloseTo(base.optimalY);
  });

  it("keeps utility monotone when both goods increase", () => {
    expect(utilityAt(4, 5, 0.5)).toBeGreaterThan(utilityAt(3, 5, 0.5));
  });
});
