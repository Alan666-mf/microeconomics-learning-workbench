import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { genericSceneSpecs } from "@/data/sceneSpecs";
import { applyStableDomains } from "@/utils/genericSceneDomains";
import {
  DEFAULT_MARKET_TAX_PARAMS,
  solveMarketTax
} from "@/engine/marketTax";
import { DEFAULT_MONOPOLY_PARAMS, solveMonopoly } from "@/engine/monopoly";
import {
  DEFAULT_CONSUMER_CHOICE_PARAMS,
  indifferenceY,
  solveConsumerChoice
} from "@/engine/consumerChoice";
import {
  DEFAULT_ELASTICITY_REVENUE_PARAMS,
  solveElasticityRevenue
} from "@/engine/elasticityRevenue";

export interface ThumbnailPathItem {
  d: string;
  color: string;
  dashed?: boolean;
  width?: number;
  ghost?: boolean;
}

export interface ThumbnailAreaItem {
  d: string;
  fill: string;
}

export interface ThumbnailPointItem {
  cx: number;
  cy: number;
  color?: string;
}

export interface ThumbnailMatrixCell {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  nash: boolean;
}

export interface SceneThumbnailData {
  kind: "chart" | "matrix";
  plotBox: { x: number; y: number; width: number; height: number };
  areas: ThumbnailAreaItem[];
  guides: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  series: ThumbnailPathItem[];
  points: ThumbnailPointItem[];
  matrixCells?: ThumbnailMatrixCell[];
}

const WIDTH = 220;
const HEIGHT = 124;
const PAD = { left: 20, right: 14, top: 14, bottom: 18 };
const PLOT = {
  x: PAD.left,
  y: PAD.top,
  width: WIDTH - PAD.left - PAD.right,
  height: HEIGHT - PAD.top - PAD.bottom
};

const cache = new Map<string, SceneThumbnailData>();

function createMapper(
  xDomain: [number, number],
  yDomain: [number, number]
) {
  const xSpan = xDomain[1] - xDomain[0] || 1;
  const ySpan = yDomain[1] - yDomain[0] || 1;
  const xScale = scaleLinear()
    .domain([xDomain[0], xDomain[0] + xSpan])
    .range([PLOT.x, PLOT.x + PLOT.width]);
  const yScale = scaleLinear()
    .domain([yDomain[0], yDomain[0] + ySpan])
    .range([PLOT.y + PLOT.height, PLOT.y]);
  return { xScale, yScale };
}

function pointsToLineD(
  points: Array<{ x: number; y: number }>,
  xScale: (value: number) => number,
  yScale: (value: number) => number
): string {
  const clean = points.filter(
    (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
  );
  if (clean.length < 2) {
    return "";
  }
  return (
    line<{ x: number; y: number }>()
      .x((point) => xScale(point.x))
      .y((point) => yScale(point.y))(clean) ?? ""
  );
}

function pointsToAreaD(
  points: Array<{ x: number; y: number }>,
  xScale: (value: number) => number,
  yScale: (value: number) => number
): string {
  const clean = points.filter(
    (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
  );
  if (clean.length < 3) {
    return "";
  }
  return `${clean
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${xScale(point.x).toFixed(1)} ${yScale(point.y).toFixed(1)}`
    )
    .join(" ")} Z`;
}

function buildFlagshipThumbnail(sceneId: string): SceneThumbnailData | null {
  if (sceneId === "tax-incidence") {
    const p = DEFAULT_MARKET_TAX_PARAMS;
    const s = solveMarketTax(p);
    const { xScale, yScale } = createMapper([0, 100], [0, 120]);
    const qt = s.quantityAfterTax;
    const q0 = s.quantityBeforeTax;
    return {
      kind: "chart",
      plotBox: PLOT,
      areas: [
        {
          d: pointsToAreaD(
            [
              { x: 0, y: s.consumerPrice },
              { x: 0, y: p.maxWillingnessToPay },
              { x: qt, y: s.consumerPrice }
            ],
            xScale,
            yScale
          ),
          fill: "var(--demand-soft)"
        },
        {
          d: pointsToAreaD(
            [
              { x: 0, y: p.supplyIntercept },
              { x: 0, y: s.producerPrice },
              { x: qt, y: s.producerPrice }
            ],
            xScale,
            yScale
          ),
          fill: "var(--supply-soft)"
        },
        {
          d: pointsToAreaD(
            [
              { x: 0, y: s.producerPrice },
              { x: 0, y: s.consumerPrice },
              { x: qt, y: s.consumerPrice },
              { x: qt, y: s.producerPrice }
            ],
            xScale,
            yScale
          ),
          fill: "var(--tax-soft)"
        },
        {
          d: pointsToAreaD(
            [
              { x: qt, y: s.consumerPrice },
              { x: q0, y: s.priceBeforeTax },
              { x: qt, y: s.producerPrice }
            ],
            xScale,
            yScale
          ),
          fill: "var(--dwl-soft)"
        }
      ],
      guides: [
        {
          x1: xScale(qt),
          y1: yScale(s.consumerPrice),
          x2: xScale(qt),
          y2: yScale(0)
        }
      ],
      series: [
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.maxWillingnessToPay },
              { x: 100, y: Math.max(0, p.maxWillingnessToPay - p.demandSlope * 100) }
            ],
            xScale,
            yScale
          ),
          color: "var(--demand)",
          width: 2.2
        },
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.supplyIntercept },
              { x: 95, y: p.supplyIntercept + p.supplySlope * 95 }
            ],
            xScale,
            yScale
          ),
          color: "var(--supply)",
          width: 2.2
        }
      ],
      points: [
        { cx: xScale(qt), cy: yScale(s.consumerPrice), color: "var(--demand)" },
        { cx: xScale(qt), cy: yScale(s.producerPrice), color: "var(--supply)" },
        { cx: xScale(q0), cy: yScale(s.priceBeforeTax), color: "var(--ink)" }
      ]
    };
  }

  if (sceneId === "monopoly") {
    const p = DEFAULT_MONOPOLY_PARAMS;
    const s = solveMonopoly(p);
    const { xScale, yScale } = createMapper([0, 100], [0, 115]);
    const qm = s.monopolyQuantity;
    const qc = s.competitiveQuantity;
    return {
      kind: "chart",
      plotBox: PLOT,
      areas: [
        {
          d: pointsToAreaD(
            [
              { x: 0, y: s.monopolyPrice },
              { x: 0, y: p.demandIntercept },
              { x: qm, y: s.monopolyPrice }
            ],
            xScale,
            yScale
          ),
          fill: "var(--demand-soft)"
        },
        {
          d: pointsToAreaD(
            [
              { x: 0, y: p.marginalCost },
              { x: 0, y: s.monopolyPrice },
              { x: qm, y: s.monopolyPrice },
              { x: qm, y: p.marginalCost }
            ],
            xScale,
            yScale
          ),
          fill: "var(--profit-soft)"
        },
        {
          d: pointsToAreaD(
            [
              { x: qm, y: s.monopolyPrice },
              { x: qc, y: p.marginalCost },
              { x: qm, y: p.marginalCost }
            ],
            xScale,
            yScale
          ),
          fill: "var(--dwl-soft)"
        }
      ],
      guides: [
        {
          x1: xScale(qm),
          y1: yScale(s.monopolyPrice),
          x2: xScale(qm),
          y2: yScale(0)
        }
      ],
      series: [
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.demandIntercept },
              { x: 100, y: 0 }
            ],
            xScale,
            yScale
          ),
          color: "var(--demand)",
          width: 2.2
        },
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.demandIntercept },
              { x: 50, y: 0 }
            ],
            xScale,
            yScale
          ),
          color: "var(--coral)",
          width: 1.8
        },
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.marginalCost },
              { x: 100, y: p.marginalCost }
            ],
            xScale,
            yScale
          ),
          color: "var(--supply)",
          width: 2
        }
      ],
      points: [
        { cx: xScale(qm), cy: yScale(s.monopolyPrice), color: "var(--ink)" },
        { cx: xScale(qm), cy: yScale(p.marginalCost), color: "var(--coral)" },
        { cx: xScale(qc), cy: yScale(p.marginalCost), color: "var(--muted)" }
      ]
    };
  }

  if (sceneId === "consumer-choice") {
    const p = DEFAULT_CONSUMER_CHOICE_PARAMS;
    const s = solveConsumerChoice(p);
    const xMax = Math.max(80, (p.income / p.priceX) * 1.15);
    const yMax = Math.max(80, (p.income / p.priceY) * 1.15);
    const { xScale, yScale } = createMapper([0, xMax], [0, yMax]);
    const icPoints = Array.from({ length: 48 }, (_, index) => {
      const x = 1 + (xMax * 0.9 * index) / 47;
      return { x, y: indifferenceY(x, s.utility, p.alpha) };
    }).filter((pt) => Number.isFinite(pt.y) && pt.y >= 0 && pt.y <= yMax);
    const bx = p.income / p.priceX;
    const by = p.income / p.priceY;
    return {
      kind: "chart",
      plotBox: PLOT,
      areas: [
        {
          d: pointsToAreaD(
            [
              { x: 0, y: 0 },
              { x: bx, y: 0 },
              { x: 0, y: by }
            ],
            xScale,
            yScale
          ),
          fill: "var(--profit-soft)"
        }
      ],
      guides: [
        {
          x1: xScale(s.optimalX),
          y1: yScale(s.optimalY),
          x2: xScale(s.optimalX),
          y2: yScale(0)
        },
        {
          x1: xScale(s.optimalX),
          y1: yScale(s.optimalY),
          x2: xScale(0),
          y2: yScale(s.optimalY)
        }
      ],
      series: [
        {
          d: pointsToLineD(
            [
              { x: 0, y: by },
              { x: bx, y: 0 }
            ],
            xScale,
            yScale
          ),
          color: "var(--profit)",
          width: 2.2
        },
        {
          d: pointsToLineD(icPoints, xScale, yScale),
          color: "var(--demand)",
          width: 2.2
        }
      ],
      points: [{ cx: xScale(s.optimalX), cy: yScale(s.optimalY), color: "var(--ink)" }]
    };
  }

  if (sceneId === "elasticity-revenue") {
    const p = DEFAULT_ELASTICITY_REVENUE_PARAMS;
    const s = solveElasticityRevenue(p);
    const { xScale, yScale } = createMapper([0, 120], [0, 3000]);
    const trPoints = Array.from({ length: 50 }, (_, index) => {
      const q = (100 * index) / 49;
      return {
        x: q,
        y: Math.max(0, (p.demandIntercept - p.demandSlope * q) * q)
      };
    });
    const { yScale: priceY } = createMapper([0, 120], [0, 120]);
    return {
      kind: "chart",
      plotBox: PLOT,
      areas: [],
      guides: [
        {
          x1: xScale(s.unitQuantity),
          y1: yScale(s.maximumRevenue),
          x2: xScale(s.unitQuantity),
          y2: yScale(0)
        }
      ],
      series: [
        {
          d: pointsToLineD(
            [
              { x: 0, y: p.demandIntercept },
              { x: s.chokeQuantity, y: 0 }
            ],
            xScale,
            priceY
          ),
          color: "var(--demand)",
          width: 2
        },
        {
          d: pointsToLineD(trPoints, xScale, yScale),
          color: "var(--profit)",
          width: 2.2
        }
      ],
      points: [
        {
          cx: xScale(s.unitQuantity),
          cy: yScale(s.maximumRevenue),
          color: "var(--profit)"
        },
        {
          cx: xScale(p.quantity),
          cy: yScale(s.totalRevenue),
          color: "var(--ink)"
        }
      ]
    };
  }

  return null;
}

function buildGenericThumbnail(sceneId: string): SceneThumbnailData | null {
  const spec = genericSceneSpecs.find((candidate) => candidate.id === sceneId);
  if (!spec) {
    return null;
  }
  const defaults = Object.fromEntries(
    spec.params.map((param) => [param.key, param.default])
  );
  const computation = spec.compute(defaults);

  if (computation.matrix) {
    const cells = computation.matrix.cells;
    const cellW = 58;
    const cellH = 38;
    const startX = (WIDTH - cellW * 2) / 2;
    const startY = (HEIGHT - cellH * 2) / 2;
    return {
      kind: "matrix",
      plotBox: PLOT,
      areas: [],
      guides: [],
      series: [],
      points: [],
      matrixCells: cells.slice(0, 4).map((cell, index) => ({
        x: startX + (index % 2) * cellW,
        y: startY + Math.floor(index / 2) * cellH,
        width: cellW,
        height: cellH,
        fill: cell.nash ? "var(--profit-soft)" : "var(--surface-muted)",
        nash: Boolean(cell.nash)
      }))
    };
  }

  const panels = applyStableDomains(computation.panels, spec);
  const primary = panels[0];
  if (!primary) {
    return null;
  }
  const { xScale, yScale } = createMapper(primary.xDomain, primary.yDomain);

  return {
    kind: "chart",
    plotBox: PLOT,
    areas: (primary.areas ?? [])
      .filter((area) => area.presentation !== "interval")
      .slice(0, 4)
      .map((area) => ({
        d: pointsToAreaD(area.points, xScale, yScale),
        fill: area.fill
      }))
      .filter((area) => area.d.length > 0),
    guides: (primary.guides ?? []).slice(0, 3).map((guide) =>
      guide.kind === "x"
        ? {
            x1: xScale(guide.value),
            y1: PLOT.y,
            x2: xScale(guide.value),
            y2: PLOT.y + PLOT.height
          }
        : {
            x1: PLOT.x,
            y1: yScale(guide.value),
            x2: PLOT.x + PLOT.width,
            y2: yScale(guide.value)
          }
    ),
    series: primary.series
      .filter((item) => !item.ghost)
      .slice(0, 6)
      .map((item) => ({
        d: pointsToLineD(item.points, xScale, yScale),
        color: item.color ?? "var(--demand)",
        dashed: item.dashed,
        width: Math.min(2.4, Math.max(1.6, (item.width ?? 2) * 0.8))
      }))
      .filter((item) => item.d.length > 0),
    points: (primary.points ?? [])
      .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
      .slice(0, 6)
      .map((pt) => ({
        cx: xScale(pt.x),
        cy: yScale(pt.y),
        color: pt.color ?? "var(--ink)"
      }))
  };
}

export function getSceneThumbnail(sceneId: string): SceneThumbnailData {
  const existing = cache.get(sceneId);
  if (existing) {
    return existing;
  }
  const built =
    buildFlagshipThumbnail(sceneId) ??
    buildGenericThumbnail(sceneId) ?? {
      kind: "chart",
      plotBox: PLOT,
      areas: [],
      guides: [],
      series: [],
      points: []
    };
  cache.set(sceneId, built);
  return built;
}
