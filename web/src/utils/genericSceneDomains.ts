import type { ChartPanel, GenericSceneSpec } from "@/types/scene";

interface PanelDomain {
  xDomain: [number, number];
  yDomain: [number, number];
}

const domainCache = new Map<string, Map<string, PanelDomain>>();

function combine(minimum: number, maximum: number, value: number): {
  minimum: number;
  maximum: number;
} {
  if (!Number.isFinite(value)) {
    return { minimum, maximum };
  }
  return {
    minimum: Math.min(minimum, value),
    maximum: Math.max(maximum, value)
  };
}

function expandDomain(
  minimum: number,
  maximum: number,
  includeZero: boolean
): [number, number] {
  // Keep exact unit [0, 1] and Edgeworth box [0, 100] boundaries crisp without distortion
  if (minimum === 0 && (maximum === 1 || maximum === 100)) {
    return [0, maximum];
  }
  const low = includeZero ? Math.min(0, minimum) : minimum;
  const high = includeZero ? Math.max(0, maximum) : maximum;
  const span = high - low;
  const padding = Math.max(span * 0.07, Math.abs(high) * 0.015, 0.05);
  return [
    includeZero && minimum >= 0 ? 0 : low - padding,
    high + padding
  ];
}

function mergeParams(
  base: Record<string, number>,
  values: Partial<Record<string, number>>
): Record<string, number> {
  return {
    ...base,
    ...(Object.fromEntries(
      Object.entries(values).filter(
        (entry): entry is [string, number] => typeof entry[1] === "number"
      )
    ) as Record<string, number>)
  };
}

export function stablePanelDomains(
  spec: GenericSceneSpec
): Map<string, PanelDomain> {
  const cached = domainCache.get(spec.id);
  if (cached) {
    return cached;
  }

  const aggregations = new Map<
    string,
    {
      xMinimum: number;
      xMaximum: number;
      yMinimum: number;
      yMaximum: number;
    }
  >();
  const defaults: Record<string, number> = Object.fromEntries(
    spec.params.map((param) => [param.key, param.default])
  );
  const baseComputation = spec.compute(defaults);
  const inputVariants = [
    defaults,
    ...spec.presets.map((preset) => mergeParams(defaults, preset.values)),
    ...baseComputation.story.map((step) => mergeParams(defaults, step.values))
  ];

  for (const values of inputVariants) {
    const computation = spec.compute(values);
    for (const panel of computation.panels) {
      const current = aggregations.get(panel.id) ?? {
        xMinimum: Number.POSITIVE_INFINITY,
        xMaximum: Number.NEGATIVE_INFINITY,
        yMinimum: Number.POSITIVE_INFINITY,
        yMaximum: Number.NEGATIVE_INFINITY
      };
      const xValues = [panel.xDomain[0], panel.xDomain[1]];
      const yValues = [panel.yDomain[0], panel.yDomain[1]];
      const xBounds = xValues.reduce(
        (bounds, value) => combine(bounds.minimum, bounds.maximum, value),
        { minimum: current.xMinimum, maximum: current.xMaximum }
      );
      const yBounds = yValues.reduce(
        (bounds, value) => combine(bounds.minimum, bounds.maximum, value),
        { minimum: current.yMinimum, maximum: current.yMaximum }
      );
      aggregations.set(panel.id, {
        xMinimum: xBounds.minimum,
        xMaximum: xBounds.maximum,
        yMinimum: yBounds.minimum,
        yMaximum: yBounds.maximum
      });
    }
  }

  const domains = new Map<string, PanelDomain>();
  for (const [panelId, aggregate] of aggregations) {
    domains.set(panelId, {
      xDomain: expandDomain(
        aggregate.xMinimum,
        aggregate.xMaximum,
        aggregate.xMinimum <= 0
      ),
      yDomain: expandDomain(
        aggregate.yMinimum,
        aggregate.yMaximum,
        aggregate.yMinimum <= 0
      )
    });
  }
  domainCache.set(spec.id, domains);
  return domains;
}

export function applyStableDomains(
  panels: ChartPanel[],
  spec: GenericSceneSpec
): ChartPanel[] {
  const domains = stablePanelDomains(spec);
  return panels.map((panel) => {
    const domain = domains.get(panel.id);
    return domain
      ? {
          ...panel,
          xDomain: [...domain.xDomain],
          yDomain: [...domain.yDomain]
        }
      : panel;
  });
}
