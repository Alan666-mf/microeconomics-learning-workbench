import type {
  ChartArea,
  ChartPanel,
  ChartSeries,
  SceneMetric,
  SceneParamDefinition
} from "@/types/scene";

export function sample(
  xMin: number,
  xMax: number,
  count: number,
  fn: (x: number) => number
): Array<{ x: number; y: number }> {
  if (xMax <= xMin) {
    return [];
  }
  return Array.from({ length: count }, (_, index) => {
    const x = xMin + ((xMax - xMin) * index) / Math.max(1, count - 1);
    return { x, y: fn(x) };
  }).filter((point) => Number.isFinite(point.y));
}

export function series(
  id: string,
  label: string,
  points: Array<{ x: number; y: number }>,
  color?: string,
  options: Partial<ChartSeries> = {}
): ChartSeries {
  return {
    id,
    label,
    points,
    color,
    ...options
  };
}

export function area(
  id: string,
  label: string,
  points: Array<{ x: number; y: number }>,
  fill: string,
  valueText: string,
  description: string,
  options: Partial<ChartArea> = {}
): ChartArea {
  return {
    id,
    label,
    points,
    fill,
    valueText,
    description,
    ...options
  };
}

export function metric(
  label: string,
  value: number | string,
  unit = "",
  tone: SceneMetric["tone"] = "default"
): SceneMetric {
  return {
    label,
    value: typeof value === "number" ? formatNumber(value) : value,
    unit,
    tone
  };
}

export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0
  }).format(value);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function defaultValues(
  params: SceneParamDefinition[]
): Record<string, number> {
  return Object.fromEntries(params.map((param) => [param.key, param.default]));
}

export function panel(
  id: string,
  xLabel: string,
  yLabel: string,
  xDomain: [number, number],
  yDomain: [number, number],
  seriesList: ChartSeries[],
  options: Partial<ChartPanel> = {}
): ChartPanel {
  return {
    id,
    xLabel,
    yLabel,
    xDomain,
    yDomain,
    series: seriesList,
    ...options
  };
}

export function triangleArea(
  apexX: number,
  lowY: number,
  apexY: number,
  baseX: number
): Array<{ x: number; y: number }> {
  return [
    { x: apexX, y: lowY },
    { x: apexX, y: apexY },
    { x: baseX, y: lowY }
  ];
}
