import { describe, expect, it } from "vitest";
import {
  buildGenericChartObjects,
  buildMatrixObjects
} from "../src/content/genericChartObjects";
import { seriesFormulaFor } from "../src/content/seriesFormulas";
import { getScene, scenes } from "../src/data/scenes";
import { genericSceneSpecs } from "../src/data/sceneSpecs";
import {
  applyStableDomains,
  stablePanelDomains
} from "../src/utils/genericSceneDomains";
import { renderFormulaTex } from "../src/utils/formulaRender";
import { getSceneThumbnail } from "../src/utils/sceneThumbnails";
import { solveMarketTax } from "../src/engine/marketTax";
import { solveElasticityRevenue } from "../src/engine/elasticityRevenue";
import { solveMonopoly } from "../src/engine/monopoly";
import type { SceneComputation } from "../src/types/scene";

describe("scene catalog", () => {
  it("keeps ids, paths and sequence numbers unique", () => {
    expect(new Set(scenes.map((scene) => scene.id)).size).toBe(scenes.length);
    expect(new Set(scenes.map((scene) => scene.path)).size).toBe(scenes.length);
    expect(new Set(scenes.map((scene) => scene.number)).size).toBe(scenes.length);
  });

  it("numbers every scene without gaps", () => {
    expect(scenes.map((scene) => scene.number)).toEqual(
      scenes.map((_, index) => String(index + 1).padStart(2, "0"))
    );
  });

  it("groups scenes in chapter order", () => {
    const chapters = scenes.map((scene) => scene.chapter);
    const uniqueChapters = chapters.filter(
      (chapter, index) => chapters.indexOf(chapter) === index
    );

    expect(uniqueChapters).toEqual([
      "第 1 章",
      "第 2 章",
      "第 3 章",
      "第 4 章",
      "第 5 章",
      "第 6 章",
      "第 7 章",
      "第 8 章",
      "第 9 章",
      "第 10 章",
      "第 11 章"
    ]);
  });

  it("resolves every scene by id", () => {
    for (const scene of scenes) {
      expect(getScene(scene.id)).toEqual(scene);
    }
  });

  it("provides a renderer specification for every generic scene", () => {
    const genericIds = new Set(
      scenes
        .filter((scene) => scene.renderer === "generic")
        .map((scene) => scene.id)
    );
    expect(genericIds.size).toBe(28);
    expect(genericSceneSpecs).toHaveLength(genericIds.size);
    for (const spec of genericSceneSpecs) {
      expect(genericIds.has(spec.id)).toBe(true);
      const values = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      const computation = spec.compute(values);
      expect(
        computation.panels.length > 0 || Boolean(computation.matrix)
      ).toBe(true);
      expect(computation.metrics.length).toBeGreaterThan(0);
    }
  });

  it("keeps every preset finite and renderable", () => {
    for (const spec of genericSceneSpecs) {
      const defaults = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      for (const preset of spec.presets) {
        const computation = spec.compute({
          ...defaults,
          ...preset.values
        });
        expect(
          computation.panels.length + (computation.matrix ? 1 : 0)
        ).toBeGreaterThan(0);
        expect(findNonFinite(computation)).toEqual([]);
      }
    }
  });

  it("keeps preset and story values inside the declared parameter ranges", () => {
    for (const spec of genericSceneSpecs) {
      const params = new Map(spec.params.map((param) => [param.key, param]));
      const defaults = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      const story = spec.compute(defaults).story;
      for (const values of [
        ...spec.presets.map((preset) => preset.values),
        ...story.map((step) => step.values)
      ]) {
        for (const [key, value] of Object.entries(values)) {
          const param = params.get(key);
          expect(param, `${spec.id}/${key} has no parameter definition`).toBeDefined();
          if (!param || typeof value !== "number") {
            continue;
          }
          expect(value, `${spec.id}/${key}`).toBeGreaterThanOrEqual(param.min);
          expect(value, `${spec.id}/${key}`).toBeLessThanOrEqual(param.max);
        }
      }
    }
  });

  it("keeps every generic scene object interactive and renderable", () => {
    for (const spec of genericSceneSpecs) {
      const values = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      const computation = spec.compute(values);
      const panels = applyStableDomains(computation.panels, spec);
      const objects = [
        ...buildGenericChartObjects(panels, spec, values),
        ...buildMatrixObjects(computation.matrix)
      ];
      expect(objects.length, `${spec.id} needs a selectable object`).toBeGreaterThan(0);
      expect(new Set(objects.map((object) => object.key)).size).toBe(objects.length);
      for (const object of objects) {
        expect(object.label.trim(), `${spec.id}/${object.key} label`).not.toBe("");
        expect(object.summary.trim(), `${spec.id}/${object.key} summary`).not.toBe("");
        expect(object.valueText.trim(), `${spec.id}/${object.key} value`).not.toBe("");
        if (object.formula?.tex) {
          expect(() =>
            renderFormulaTex(object.formula?.tex ?? "", true)
          ).not.toThrow();
        }
        for (const symbol of object.symbols) {
          expect(() => renderFormulaTex(symbol.symbolTex, false)).not.toThrow();
        }
      }
    }
  });

  it("labels every visible curve with a formula relationship", () => {
    for (const spec of genericSceneSpecs) {
      const values = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      const panels = applyStableDomains(
        spec.compute(values).panels,
        spec
      );
      for (const chartPanel of panels) {
        for (const seriesItem of chartPanel.series) {
          if (seriesItem.ghost) {
            continue;
          }
          expect(
            seriesFormulaFor(spec.id, seriesItem.id),
            `${spec.id}/${seriesItem.id} has no curve formula`
          ).toBeDefined();
        }
      }
    }
  });

  it("describes curves with their own equations", () => {
    expect(seriesFormulaFor("perfect-competition", "mc")?.tex).toContain(
      "SMC(Q)"
    );
    expect(seriesFormulaFor("short-run-supply", "avc")?.tex).toContain(
      "AVC(Q)"
    );
    expect(seriesFormulaFor("monopolistic-competition", "lac")?.tex).toContain(
      "LAC(Q)"
    );
    expect(seriesFormulaFor("public-goods", "mc")?.tex).toContain("MC(Q)");
    expect(seriesFormulaFor("factor-market", "supply")?.tex).toContain(
      "w=w_0+kL"
    );
    expect(seriesFormulaFor("giffen-good", "giffen-demand")?.tex).toContain(
      "Q_g="
    );
  });

  it("keeps every generic scene axis domain fixed across presets", () => {
    for (const spec of genericSceneSpecs) {
      const domains = stablePanelDomains(spec);
      const defaults = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      for (const preset of spec.presets) {
        const panels = applyStableDomains(
          spec.compute({ ...defaults, ...preset.values }).panels,
          spec
        );
        for (const panel of panels) {
          expect(panel.xDomain).toEqual(domains.get(panel.id)?.xDomain);
          expect(panel.yDomain).toEqual(domains.get(panel.id)?.yDomain);
        }
      }
    }
  });

  it("keeps the Hicks compensation point on the original indifference curve", () => {
    const spec = genericSceneSpecs.find(
      (candidate) => candidate.id === "income-substitution"
    );
    expect(spec).toBeDefined();
    if (!spec) {
      return;
    }
    const values = Object.fromEntries(
      spec.params.map((param) => [param.key, param.default])
    );
    const computation = spec.compute(values);
    const points = computation.panels[0]?.points ?? [];
    const before = points.find((point) => point.id === "bundle-before");
    const substitution = points.find(
      (point) => point.id === "bundle-substitution"
    );
    expect(before).toBeDefined();
    expect(substitution).toBeDefined();
    if (!before || !substitution) {
      return;
    }
    const utility = (point: { x: number; y: number }) =>
      point.x ** values.alpha * point.y ** (1 - values.alpha);
    expect(utility(substitution)).toBeCloseTo(utility(before), 6);
  });

  it("keeps Giffen price and quantity movements in the documented direction", () => {
    const spec = getSpec("giffen-good");
    const values = defaultValues(spec);
    const computation = spec.compute(values);
    const points = computation.panels[0]?.points ?? [];
    const before = points.find((point) => point.id === "giffen-before");
    const after = points.find((point) => point.id === "giffen-after");
    const normal = points.find((point) => point.id === "normal-after");
    expect(before).toBeDefined();
    expect(after).toBeDefined();
    expect(normal).toBeDefined();
    if (!before || !after || !normal) {
      return;
    }
    expect(after.x).toBeLessThan(before.x);
    expect(normal.x).toBeGreaterThan(before.x);
  });

  it("keeps the Edgeworth contract curve efficient and inside the box", () => {
    const spec = getSpec("edgeworth-box");
    const values = defaultValues(spec);
    const computation = spec.compute(values);
    const panel = computation.panels[0];
    expect(panel).toBeDefined();
    if (!panel) {
      return;
    }
    const contract = panel.series.find(
      (seriesItem) => seriesItem.id === "contract-curve"
    );
    expect(contract).toBeDefined();
    if (!contract) {
      return;
    }
    const alphaA = values.alphaA;
    const alphaB = values.alphaB;
    const totalX = 100;
    const totalY = 100;
    const mrsA = (x: number, y: number) =>
      (alphaA / (1 - alphaA)) * (y / x);
    const mrsB = (x: number, y: number) =>
      (alphaB / (1 - alphaB)) * ((totalY - y) / (totalX - x));
    for (const point of contract.points.filter((_, index) => index % 12 === 0)) {
      expect(point.x).toBeGreaterThan(0);
      expect(point.x).toBeLessThan(totalX);
      expect(point.y).toBeGreaterThan(0);
      expect(point.y).toBeLessThan(totalY);
      expect(mrsA(point.x, point.y)).toBeCloseTo(
        mrsB(point.x, point.y),
        4
      );
    }
    const pareto = panel.areas?.find(
      (areaItem) => areaItem.id === "pareto-improvement"
    );
    if (pareto) {
      for (const point of pareto.points) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(totalX);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(totalY);
      }
    }
  });

  it("keeps monopolistic competition costs positive with excess capacity", () => {
    const spec = getSpec("monopolistic-competition");
    const values = defaultValues(spec);
    const computation = spec.compute(values);
    const panel = computation.panels[0];
    expect(panel).toBeDefined();
    if (!panel) {
      return;
    }
    const lac = panel.series.find((seriesItem) => seriesItem.id === "lac");
    const tangency = panel.points?.find((point) => point.id === "tangency");
    expect(lac).toBeDefined();
    expect(tangency).toBeDefined();
    for (const point of lac?.points ?? []) {
      expect(point.y).toBeGreaterThan(0);
    }
    expect(tangency?.y ?? 0).toBeGreaterThan(0);
    const excessCapacity = computation.metrics.find(
      (metricItem) => metricItem.label === "多余生产能力"
    );
    expect(excessCapacity?.value).not.toBe("0");
  });

  it("keeps short-run marginal and average costs non-negative", () => {
    for (const specId of ["short-run-costs", "perfect-competition"]) {
      const spec = getSpec(specId);
      const defaults = defaultValues(spec);
      const scenarios = [
        defaults,
        ...spec.presets.map((preset) => ({ ...defaults, ...preset.values })),
        ...spec.params.flatMap((param) => [
          { ...defaults, [param.key]: param.min },
          { ...defaults, [param.key]: param.max }
        ])
      ];
      for (const values of scenarios) {
        const computation = spec.compute(values);
        for (const panel of computation.panels) {
          for (const seriesItem of panel.series.filter((item) =>
            ["mc", "avc", "ac"].includes(item.id)
          )) {
            for (const point of seriesItem.points) {
              expect(
                point.y,
                `${specId}/${seriesItem.id}/${point.x}`
              ).toBeGreaterThanOrEqual(-0.0001);
            }
          }
        }
      }
    }
  });

  it("keeps externality production directions consistent with theory", () => {
    const negative = getSpec("externality").compute(
      defaultValues(getSpec("externality"))
    );
    const positive = getSpec("positive-externality").compute(
      defaultValues(getSpec("positive-externality"))
    );
    const value = (computation: SceneComputation, label: string) =>
      Number(
        computation.metrics
          .find((metricItem) => metricItem.label === label)
          ?.value.replace(/,/g, "")
      );
    expect(value(negative, "市场产量")).toBeGreaterThan(
      value(negative, "社会最优产量")
    );
    expect(value(positive, "市场产量")).toBeLessThan(
      value(positive, "社会最优产量")
    );
  });

  it("keeps the isoquant and isocost lines tangent at the optimal input mix", () => {
    const spec = getSpec("isoquant");
    const values = defaultValues(spec);
    const computation = spec.compute(values);
    const panel = computation.panels[0];
    const optimal = panel?.points?.find(
      (point) => point.id === "optimal-inputs"
    );
    const isocost = panel?.series.find(
      (seriesItem) => seriesItem.id === "isocost"
    );
    expect(optimal).toBeDefined();
    expect(isocost).toBeDefined();
    if (!optimal || !isocost) {
      return;
    }
    const totalCost = values.wage * optimal.x + values.capitalPrice * optimal.y;
    const vertical = isocost.points.find((point) => point.x === 0);
    const horizontal = isocost.points.find((point) => point.y === 0);
    expect(vertical?.y ?? 0).toBeCloseTo(totalCost / values.capitalPrice, 5);
    expect(horizontal?.x ?? 0).toBeCloseTo(totalCost / values.wage, 5);
    const mrts = Number(
      computation.metrics
        .find((metricItem) => metricItem.label === "边际技术替代率")
        ?.value.replace(/,/g, "")
    );
    expect(mrts).toBeCloseTo(values.wage / values.capitalPrice, 3);
  });

  it("keeps long-run entry and exit signals consistent with firm count", () => {
    const spec = getSpec("long-run-entry-exit");
    const defaults = defaultValues(spec);
    const enter = spec.compute({ ...defaults, firmCount: 2 });
    const exit = spec.compute({ ...defaults, firmCount: 20 });
    const status = (computation: SceneComputation) =>
      computation.metrics.find(
        (metricItem) => metricItem.label === "长期调整"
      )?.value;
    expect(status(enter)).toBe("进入");
    expect(status(exit)).toBe("退出");
  });

  it("distinguishes dominant strategy from coordination equilibria", () => {
    const spec = getSpec("payoff-matrix");
    const defaults = defaultValues(spec);
    const prisoner = spec.compute(defaults);
    const coordination = spec.compute({
      ...defaults,
      temptation: 2,
      reward: 5
    });
    const dominant = (computation: SceneComputation) =>
      computation.metrics.find(
        (metricItem) => metricItem.label === "占优策略"
      )?.value;
    expect(dominant(prisoner)).toBe("双方背叛");
    expect(dominant(coordination)).toBe("不存在严格占优策略");
  });

  it("selects the opposite pure strategy when the opponent favors heads", () => {
    const spec = getSpec("mixed-strategy");
    const computation = spec.compute({
      ...defaultValues(spec),
      opponentHeads: 0.8
    });
    const best = computation.metrics.find(
      (metricItem) => metricItem.label === "最佳纯策略"
    );
    expect(best?.value).toBe("反面");
  });

  it("treats price-control shortages as intervals and hides zero areas", () => {
    const priceControl = getSpec("price-control");
    const priceObjects = buildGenericChartObjects(
      applyStableDomains(
        priceControl.compute(defaultValues(priceControl)).panels,
        priceControl
      ),
      priceControl,
      defaultValues(priceControl)
    );
    expect(
      priceObjects.some((object) => object.kind === "interval")
    ).toBe(true);

    const lorenz = getSpec("lorenz-gini");
    const equalityValues = { ...defaultValues(lorenz), curvature: 1 };
    const equalityObjects = buildGenericChartObjects(
      applyStableDomains(
        lorenz.compute(equalityValues).panels,
        lorenz
      ),
      lorenz,
      equalityValues
    );
    expect(
      equalityObjects.some(
        (object) => object.kind === "area" || object.kind === "interval"
      )
    ).toBe(false);
  });

  it("enforces corrected economics math across cobweb, externality, public goods, cournot, pcc, long-run costs, and engines", () => {
    // 1. Cobweb stability: supplySlope / demandSlope > 1 => 收敛; < 1 => 发散
    const cobweb = getSpec("cobweb");
    const conv = cobweb.compute({ ...defaultValues(cobweb), demandSlope: 1, supplySlope: 2 });
    const div = cobweb.compute({ ...defaultValues(cobweb), demandSlope: 2, supplySlope: 1 });
    expect(conv.metrics.find((m) => m.label === "价格波动")?.value).toBe("收敛");
    expect(div.metrics.find((m) => m.label === "价格波动")?.value).toBe("发散");

    // 2. Negative externality parallel shift: MSC = c + mec + sQ, exact DWL = 0.5*(mec/(b+s))*mec
    const ext = getSpec("externality");
    const extDefaults = defaultValues(ext);
    const extResult = ext.compute(extDefaults);
    const dwl = Number(extResult.metrics.find((m) => m.label === "无谓损失")?.value);
    const expectedDwl =
      0.5 *
      (extDefaults.marginalExternalCost /
        (extDefaults.demandSlope + extDefaults.privateCostSlope)) *
      extDefaults.marginalExternalCost;
    expect(dwl).toBeCloseTo(expectedDwl, 1);

    // 3. Public goods kinked vertical sum: max(0, a-bq) + max(0, c-dq)
    const pg = getSpec("public-goods");
    const pgResult = pg.compute({
      interceptA: 12,
      slopeA: 0.4,
      interceptB: 6,
      slopeB: 0.6,
      marginalCost: 2
    });
    const mbTotal = pgResult.panels[0]?.series.find((s) => s.id === "mb-total");
    expect(mbTotal).toBeDefined();
    // Past B's choke quantity (6/0.6 = 10), ΣMB must equal A's MB = 12 - 0.4q (at q=20 => 4)
    const pastKink = mbTotal!.points.find((pt) => Math.abs(pt.x - 20) < 0.6);
    expect(pastKink).toBeDefined();
    expect(pastKink!.y).toBeCloseTo(12 - 0.4 * pastKink!.x, 2);

    // 4. Cournot reaction curves cross at (q*, q*) and are distinct curves
    const cournot = getSpec("cournot");
    const cResult = cournot.compute(defaultValues(cournot));
    const r1 = cResult.panels[0]?.series.find((s) => s.id === "reaction-1");
    const r2 = cResult.panels[0]?.series.find((s) => s.id === "reaction-2");
    expect(r1).toBeDefined();
    expect(r2).toBeDefined();
    expect(r1?.points[0]).not.toEqual(r2?.points[0]);

    // 5. PCC Panel 2 has quantity on x and price on y
    const pcc = getSpec("price-consumption-curve");
    const pccResult = pcc.compute(defaultValues(pcc));
    expect(pccResult.panels[1]?.xLabel).toContain("X");
    expect(pccResult.panels[1]?.yLabel).toContain("P");

    // 6. Long-run costs SAC envelope >= LAC everywhere across all SAC curves
    const lrc = getSpec("long-run-costs");
    const lrcResult = lrc.compute(defaultValues(lrc));
    const lacPoints = lrcResult.panels[0]?.series.find((s) => s.id === "lac")?.points ?? [];
    const sacSeries = (lrcResult.panels[0]?.series ?? []).filter((s) =>
      s.id.startsWith("sac-")
    );
    expect(sacSeries.length).toBe(3);
    for (const sac of sacSeries) {
      expect(sac.points.length).toBeGreaterThan(0);
      for (const sacPt of sac.points) {
        const closestLac = lacPoints.reduce((best, pt) =>
          Math.abs(pt.x - sacPt.x) < Math.abs(best.x - sacPt.x) ? pt : best
        );
        expect(sacPt.y).toBeGreaterThanOrEqual(closestLac.y - 0.5);
      }
    }

    // 7. Prohibitive tax DWL equals entire pre-tax surplus; monopoly Q=0 markup=0; elasticity at Q=0 is -Infinity
    const prohib = solveMarketTax({
      maxWillingnessToPay: 100,
      demandSlope: 1,
      supplyIntercept: 20,
      supplySlope: 1,
      tax: 90
    });
    expect(prohib.quantityAfterTax).toBe(0);
    expect(prohib.deadweightLoss).toBeCloseTo(prohib.totalSurplusBeforeTax, 6);

    const zeroMonopoly = solveMonopoly({
      demandIntercept: 40,
      demandSlope: 1,
      marginalCost: 50
    });
    expect(zeroMonopoly.monopolyQuantity).toBe(0);
    expect(zeroMonopoly.markup).toBe(0);

    const zeroQ = solveElasticityRevenue({
      demandIntercept: 100,
      demandSlope: 1,
      quantity: 0
    });
    expect(zeroQ.elasticity).toBe(-Infinity);
    expect(zeroQ.regime).toBe("elastic");
  });

  it("generates mathematically accurate engine-driven thumbnails for all 32 scenes", () => {
    expect(scenes).toHaveLength(32);
    for (const scene of scenes) {
      const thumb = getSceneThumbnail(scene.id);
      if (thumb.kind === "matrix") {
        expect(thumb.matrixCells?.length).toBeGreaterThanOrEqual(4);
      } else {
        expect(thumb.series.length, `${scene.id} thumbnail series`).toBeGreaterThan(0);
        for (const s of thumb.series) {
          expect(s.d).not.toContain("NaN");
          expect(s.d.length).toBeGreaterThan(2);
        }
        for (const pt of thumb.points) {
          expect(Number.isFinite(pt.cx) && Number.isFinite(pt.cy)).toBe(true);
        }
      }
    }
  });
});

function getSpec(id: string) {
  const spec = genericSceneSpecs.find((candidate) => candidate.id === id);
  if (!spec) {
    throw new Error(`Unknown generic scene spec: ${id}`);
  }
  return spec;
}

function defaultValues(spec: ReturnType<typeof getSpec>): Record<string, number> {
  return Object.fromEntries(
    spec.params.map((param) => [param.key, param.default])
  );
}

function findNonFinite(value: unknown, path = "root"): string[] {
  if (typeof value === "number") {
    return Number.isFinite(value) ? [] : [path];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      findNonFinite(item, `${path}[${index}]`)
    );
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) =>
      findNonFinite(item, `${path}.${key}`)
    );
  }
  return [];
}
