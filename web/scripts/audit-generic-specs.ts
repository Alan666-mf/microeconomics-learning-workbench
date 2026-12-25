import { genericSceneSpecs } from "@/data/sceneSpecs";
import type { SceneComputation } from "@/types/scene";
import {
  applyStableDomains,
  stablePanelDomains
} from "@/utils/genericSceneDomains";

function valuesFor(spec: (typeof genericSceneSpecs)[number]) {
  return Object.fromEntries(spec.params.map((param) => [param.key, param.default]));
}

function domains(computation: SceneComputation) {
  return computation.panels.map((panel) => ({
    id: panel.id,
    x: panel.xDomain,
    y: panel.yDomain
  }));
}

const summary = genericSceneSpecs.map((spec) => {
  const defaults = valuesFor(spec);
  const base = spec.compute(defaults);
  const paramByKey = new Map(spec.params.map((param) => [param.key, param]));
  const variants = spec.params.flatMap((param) =>
    [param.min, param.max].map((value) => ({
      key: param.key,
      value,
      computation: spec.compute({ ...defaults, [param.key]: value })
    }))
  );
  const domainChanges = variants
    .filter(
      (variant) =>
        JSON.stringify(domains(variant.computation)) !== JSON.stringify(domains(base))
    )
    .map((variant) => `${variant.key}=${variant.value}`);
  const emptyExtremes = spec.params.flatMap((param) =>
    [param.min, param.max].flatMap((value) => {
      const panels = applyStableDomains(
        spec.compute({ ...defaults, [param.key]: value }).panels,
        spec
      );
      const visible = panels.some((panel) => {
        const [xMin, xMax] = panel.xDomain;
        const [yMin, yMax] = panel.yDomain;
        return panel.series.some((seriesItem) =>
          seriesItem.points.some(
            (point) =>
              point.x >= xMin &&
              point.x <= xMax &&
              point.y >= yMin &&
              point.y <= yMax
          )
        );
      });
      return visible ? [] : [`${param.key}=${value}`];
    })
  );
  const invalidValues = [
    ...spec.presets.flatMap((preset) =>
      Object.entries(preset.values).flatMap(([key, value]) => {
        const param = paramByKey.get(key);
        if (!param) {
          return [`${preset.id}.${key}=unknown`];
        }
        return value < param.min || value > param.max
          ? [`${preset.id}.${key}=${value}`]
          : [];
      })
    ),
    ...base.story.flatMap((step) =>
      Object.entries(step.values).flatMap(([key, value]) => {
        const param = paramByKey.get(key);
        if (!param) {
          return [`${step.id}.${key}=unknown`];
        }
        return value < param.min || value > param.max
          ? [`${step.id}.${key}=${value}`]
          : [];
      })
    )
  ];
  const objectIds = base.panels.flatMap((panel) => [
    ...panel.series.map((seriesItem) => seriesItem.id),
    ...(panel.points ?? []).map(
      (point, index) => point.id ?? `${panel.id}-point-${index}`
    ),
    ...(panel.areas ?? []).map((areaItem) => areaItem.id)
  ]);
  const outsideDomain = base.panels.flatMap((panel) => {
    const [xMin, xMax] = panel.xDomain;
    const [yMin, yMax] = panel.yDomain;
    const isOutside = (point: { x: number; y: number }) =>
      point.x < xMin ||
      point.x > xMax ||
      point.y < yMin ||
      point.y > yMax;
    return [
      ...panel.series.flatMap((seriesItem) =>
        seriesItem.points.some(isOutside) ? [`series:${seriesItem.id}`] : []
      ),
      ...(panel.points ?? []).flatMap((point) =>
        isOutside(point) ? [`point:${point.id ?? "unnamed"}`] : []
      ),
      ...(panel.areas ?? []).flatMap((areaItem) =>
        areaItem.points.some(isOutside) ? [`area:${areaItem.id}`] : []
      ),
      ...(panel.guides ?? []).flatMap((guide) =>
        (guide.kind === "x"
          ? guide.value < xMin || guide.value > xMax
          : guide.value < yMin || guide.value > yMax)
          ? [`guide:${guide.id}`]
          : []
      )
    ];
  });

  return {
    id: spec.id,
    params: spec.params.length,
    presets: spec.presets.length,
    panels: base.panels.length,
    series: base.panels.reduce((count, panel) => count + panel.series.length, 0),
    areas: base.panels.reduce(
      (count, panel) => count + (panel.areas?.length ?? 0),
      0
    ),
    points: base.panels.reduce(
      (count, panel) => count + (panel.points?.length ?? 0),
      0
    ),
    annotations: base.panels.reduce(
      (count, panel) => count + (panel.annotations?.length ?? 0),
      0
    ),
    matrix: Boolean(base.matrix),
    formulaIds: base.formulaIds,
    domainChanges,
    invalidValues,
    emptyExtremes,
    duplicateObjectIds: objectIds.filter(
      (id, index) => objectIds.indexOf(id) !== index
    ),
    outsideDomain,
    stableDomains: Array.from(stablePanelDomains(spec).entries()).map(
      ([panelId, domain]) => ({
        panelId,
        x: domain.xDomain,
        y: domain.yDomain
      })
    ),
    areaFormulas: base.panels.flatMap((panel) =>
      (panel.areas ?? []).map((area) => ({
        id: area.id,
        hasFormula: Boolean(area.formulaTex)
      }))
    )
  };
});

console.log(JSON.stringify(summary, null, 2));
