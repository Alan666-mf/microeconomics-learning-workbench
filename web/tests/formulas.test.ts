import { readFile, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type {
  ChartObjectExplanation,
  FormulaWork
} from "../src/content/chartObjects";
import { buildConsumerChoiceExplanations } from "../src/content/consumerChoiceExplanations";
import { buildElasticityRevenueExplanations } from "../src/content/elasticityRevenueExplanations";
import { formulaCatalog } from "../src/content/formulas";
import { libraryFormulas } from "../src/content/libraryFormulas";
import { buildMonopolyExplanations } from "../src/content/monopolyExplanations";
import { buildTaxExplanations } from "../src/content/taxExplanations";
import {
  DEFAULT_CONSUMER_CHOICE_PARAMS,
  solveConsumerChoice
} from "../src/engine/consumerChoice";
import {
  DEFAULT_ELASTICITY_REVENUE_PARAMS,
  solveElasticityRevenue
} from "../src/engine/elasticityRevenue";
import {
  DEFAULT_MARKET_TAX_PARAMS,
  solveMarketTax
} from "../src/engine/marketTax";
import { DEFAULT_MONOPOLY_PARAMS, solveMonopoly } from "../src/engine/monopoly";
import { renderFormulaTex } from "../src/utils/formulaRender";

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function expectRenderable(tex: string | undefined, label: string) {
  expect(tex?.trim(), `${label} must not be empty`).toBeTruthy();
  expect(
    () => renderFormulaTex(tex ?? "", true),
    `${label} must compile in KaTeX`
  ).not.toThrow();
}

function expectFormulaWork(work: FormulaWork) {
  expect(work.formulaId, `${work.label} must define a formula id`).toBeDefined();
  const formulaId = work.formulaId;
  if (!formulaId) {
    return;
  }
  expect(
    formulaCatalog[formulaId],
    `${formulaId} must exist in the formula catalog`
  ).toBeDefined();
  expectRenderable(formulaCatalog[formulaId].tex, work.label);
  expectRenderable(work.substitutionTex, `${work.label} substitution`);
  expectRenderable(work.resultTex, `${work.label} result`);
}

function expectExplanations(
  sceneName: string,
  explanations: ChartObjectExplanation[],
  expectedIds: string[]
) {
  expect(explanations.map((item) => item.id)).toEqual(expectedIds);

  for (const explanation of explanations) {
    expect(explanation.valueText, `${sceneName}/${explanation.id} value`).toMatch(
      /\S/
    );
    expect(
      explanation.boundaries.length,
      `${sceneName}/${explanation.id} needs boundary explanations`
    ).toBeGreaterThanOrEqual(3);
    expect(
      explanation.symbols.length,
      `${sceneName}/${explanation.id} needs current symbol values`
    ).toBeGreaterThanOrEqual(2);
    expect(explanation.formula, `${sceneName}/${explanation.id} formula`).toBeDefined();
    if (explanation.formula) {
      expectFormulaWork(explanation.formula);
    }

    if (explanation.secondaryFormula) {
      expectFormulaWork(explanation.secondaryFormula);
    }

    for (const symbol of explanation.symbols) {
      expectRenderable(symbol.symbolTex, `${explanation.id}/${symbol.meaning}`);
      expect(symbol.valueText).toMatch(/\S/);
    }
  }
}

describe("formula catalog", () => {
  it("compiles every registered formula in display mode", () => {
    for (const [formulaId, definition] of Object.entries(formulaCatalog)) {
      expect(definition.label).toMatch(/\S/);
      expect(() =>
        renderFormulaTex(definition.tex, true)
      ).not.toThrow(`${formulaId} failed to render`);
      expect(() =>
        renderFormulaTex(definition.tex, false)
      ).not.toThrow(`${formulaId} failed to render inline`);
    }
  });

  it("keeps static scene formulas out of ad hoc TeX props", async () => {
    const scenesDirectory = resolve(webRoot, "src", "scenes");
    const sceneFiles = await readdir(scenesDirectory);

    for (const fileName of sceneFiles.filter((name) => name.endsWith(".vue"))) {
      const source = await readFile(resolve(scenesDirectory, fileName), "utf8");
      expect(source, `${fileName} contains an ad hoc static TeX prop`).not.toMatch(
        /\btex="/i
      );
    }
  });

  it("renders all 60 numbered library formulas", () => {
    expect(libraryFormulas).toHaveLength(60);
    for (const formula of libraryFormulas) {
      expect(formula.title).toMatch(/\S/);
      expect(formula.note).toMatch(/\S/);
      expectRenderable(formula.tex, formula.id);
    }
  });
});

describe("scene formula inspections", () => {
  it("renders every tax formula and substitution", () => {
    const params = DEFAULT_MARKET_TAX_PARAMS;
    expectExplanations(
      "tax",
      buildTaxExplanations(params, solveMarketTax(params)),
      [
        "consumer-surplus",
        "producer-surplus",
        "tax-revenue",
        "deadweight-loss"
      ]
    );

    const noTradeParams = {
      ...params,
      maxWillingnessToPay: 70,
      supplyIntercept: 40,
      tax: 30
    };
    expectExplanations(
      "tax-no-trade",
      buildTaxExplanations(noTradeParams, solveMarketTax(noTradeParams)),
      [
        "consumer-surplus",
        "producer-surplus",
        "tax-revenue",
        "deadweight-loss"
      ]
    );
  });

  it("renders every monopoly formula and substitution", () => {
    const params = DEFAULT_MONOPOLY_PARAMS;
    expectExplanations(
      "monopoly",
      buildMonopolyExplanations(params, solveMonopoly(params)),
      ["consumer-surplus", "profit", "deadweight-loss"]
    );

    const steepParams = { ...params, demandSlope: 2, marginalCost: 40 };
    expectExplanations(
      "monopoly-steep",
      buildMonopolyExplanations(steepParams, solveMonopoly(steepParams)),
      ["consumer-surplus", "profit", "deadweight-loss"]
    );
  });

  it("renders every consumer-choice formula and keeps geometric area distinct", () => {
    const params = DEFAULT_CONSUMER_CHOICE_PARAMS;
    const explanations = buildConsumerChoiceExplanations(
      params,
      solveConsumerChoice(params)
    );
    expectExplanations("consumer", explanations, [
      "affordable-set",
      "budget-line",
      "indifference-curve",
      "tangency"
    ]);

    const affordableSet = explanations.find(
      (item) => item.id === "affordable-set"
    );
    expect(affordableSet?.secondaryFormula?.formulaId).toBe(
      "consumerAffordableArea"
    );
    expect(affordableSet?.secondaryFormula?.resultTex).toContain("单位");
    expect(affordableSet?.secondaryFormula?.resultTex).toContain("^2");
    expect(affordableSet?.caveat).toContain("不能与消费者剩余");

    const otherParams = {
      income: 70,
      priceX: 8,
      priceY: 1,
      alpha: 0.2
    };
    expectExplanations(
      "consumer-alternate",
      buildConsumerChoiceExplanations(
        otherParams,
        solveConsumerChoice(otherParams)
      ),
      ["affordable-set", "budget-line", "indifference-curve", "tangency"]
    );
  });

  it("renders every elasticity and revenue formula", () => {
    const params = DEFAULT_ELASTICITY_REVENUE_PARAMS;
    expectExplanations(
      "elasticity-revenue",
      buildElasticityRevenueExplanations(
        params,
        solveElasticityRevenue(params)
      ),
      [
        "elastic-region",
        "unit-elasticity",
        "inelastic-region",
        "revenue-area",
        "total-revenue",
        "elasticity-point"
      ]
    );

    const unitParams = {
      ...params,
      quantity: params.demandIntercept / (2 * params.demandSlope)
    };
    expectExplanations(
      "elasticity-revenue-unit",
      buildElasticityRevenueExplanations(
        unitParams,
        solveElasticityRevenue(unitParams)
      ),
      [
        "elastic-region",
        "unit-elasticity",
        "inelastic-region",
        "revenue-area",
        "total-revenue",
        "elasticity-point"
      ]
    );
  });
});
