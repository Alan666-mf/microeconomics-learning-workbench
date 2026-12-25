import type {
  ChartObjectExplanation,
  ChartObjectTone,
  FormulaWork,
  ObjectSymbol
} from "./chartObjects";
import type { LibraryFormula } from "./libraryFormulas";
import { seriesFormulaFor } from "./seriesFormulas";
import type {
  ChartArea,
  ChartObjectDetail,
  ChartPanel,
  ChartPoint,
  ChartSeries,
  GenericSceneSpec,
  PayoffMatrix
} from "@/types/scene";
import { formatNumber } from "@/utils/format";
import { chartAreaIsVisible } from "@/utils/chartGeometry";

export interface GenericChartObject extends ChartObjectExplanation {
  key: string;
  panelId: string;
  objectId: string;
}

export function inferChartTone(...values: string[]): ChartObjectTone {
  const text = values.join(" ").toLowerCase();
  if (
    text.includes("税") ||
    text.includes("tax") ||
    text.includes("补贴") ||
    text.includes("subsidy")
  ) {
    return "tax";
  }
  if (
    text.includes("无谓损失") ||
    text.includes("deadweight") ||
    text.includes("dwl")
  ) {
    return "dwl";
  }
  if (text.includes("消费者") || text.includes("consumer") || text.includes("cs")) {
    return "cs";
  }
  if (text.includes("生产者") || text.includes("producer") || text.includes("ps")) {
    return "ps";
  }
  if (text.includes("预算") || text.includes("budget")) {
    return "budget";
  }
  if (
    text.includes("边际收益") ||
    text.includes("marginal revenue") ||
    /\bmr\b/.test(text)
  ) {
    return "mr";
  }
  if (
    text.includes("利润") ||
    text.includes("profit") ||
    text.includes("收益")
  ) {
    return "profit";
  }
  if (text.includes("需求") || text.includes("demand")) {
    return "demand";
  }
  if (text.includes("供给") || text.includes("supply")) {
    return "supply";
  }
  return "neutral";
}

function resolveTone(
  detail: ChartObjectDetail | undefined,
  id: string,
  label: string
): ChartObjectTone {
  return detail?.tone ?? inferChartTone(id, label);
}

function plainTexText(value: string): string {
  return value.replace(/[\\{}%#&$^~_]/g, " ").trim();
}

function parameterSymbols(
  spec: GenericSceneSpec,
  params: Record<string, number>
): ObjectSymbol[] {
  return spec.params.map((param) => ({
    symbolTex: param.symbol
      ? param.symbol
      : `\\text{${plainTexText(param.label)}}`,
    meaning: param.label,
    valueText: `${formatNumber(params[param.key], param.precision ?? 0)}${
      param.unit ? ` ${param.unit}` : ""
    }`
  }));
}

function formulaFromDetail(
  detail: ChartObjectDetail | undefined
): FormulaWork | undefined {
  if (!detail?.formulaTex) {
    return undefined;
  }
  return {
    label: detail.formulaLabel ?? "图形关系",
    tex: detail.formulaTex,
    note: detail.formulaNote
  };
}

function panelBoundaries(
  panel: ChartPanel,
  objectPoint: { x: number; y: number }
): string[] {
  return [
    `横轴为${panel.xLabel}，当前显示范围为 ${formatNumber(panel.xDomain[0])} 至 ${formatNumber(panel.xDomain[1])}。`,
    `纵轴为${panel.yLabel}，当前显示范围为 ${formatNumber(panel.yDomain[0])} 至 ${formatNumber(panel.yDomain[1])}。`,
    `对象位置为 (${formatNumber(objectPoint.x)}, ${formatNumber(objectPoint.y)})。`
  ];
}

function seriesObject(
  panel: ChartPanel,
  seriesItem: ChartSeries,
  symbols: ObjectSymbol[],
  sceneId: string
): GenericChartObject {
  const detail = seriesItem.detail;
  const relation = seriesFormulaFor(sceneId, seriesItem.id);
  const last = seriesItem.points.at(-1) ?? { x: 0, y: 0 };
  const first = seriesItem.points[0] ?? { x: 0, y: 0 };
  const label = seriesItem.label;
  return {
    key: `${panel.id}::line::${seriesItem.id}`,
    panelId: panel.id,
    objectId: seriesItem.id,
    id: `${panel.id}::line::${seriesItem.id}`,
    label,
    tone: resolveTone(detail, seriesItem.id, label),
    kind: "line",
    metricLabel: detail?.metricLabel ?? "当前曲线终点",
    valueText:
      detail?.valueText ??
      `${panel.xLabel} ${formatNumber(last.x)}，${panel.yLabel} ${formatNumber(last.y)}`,
    note: "",
    summary:
      detail?.summary ??
      relation?.note ??
      `${label}描述${panel.xLabel}与${panel.yLabel}之间的对应关系。`,
    boundaries:
      detail?.boundaries ??
      [
        ...panelBoundaries(panel, last),
        `曲线起点为 (${formatNumber(first.x)}, ${formatNumber(first.y)})。`
      ],
    formula: formulaFromDetail(detail) ?? relation,
    symbols: detail?.symbols ?? symbols,
    insight:
      detail?.insight ??
      "调整参数时，曲线位置或形状会同步变化。可结合关键点和面积理解经济关系。",
    caveat: detail?.caveat
  };
}

function pointObject(
  panel: ChartPanel,
  point: ChartPoint,
  index: number,
  symbols: ObjectSymbol[]
): GenericChartObject {
  const detail = point.detail;
  const objectId = point.id ?? `${panel.id}-point-${index}`;
  const label = point.label ?? "关键点";
  return {
    key: `${panel.id}::point::${objectId}`,
    panelId: panel.id,
    objectId,
    id: `${panel.id}::point::${objectId}`,
    label,
    tone: resolveTone(detail, objectId, label),
    kind: "point",
    metricLabel: detail?.metricLabel ?? "当前坐标",
    valueText:
      detail?.valueText ??
      `${panel.xLabel} ${formatNumber(point.x)}，${panel.yLabel} ${formatNumber(point.y)}`,
    note: "",
    summary:
      detail?.summary ??
      `${label}标出当前参数下的关键位置。`,
    boundaries: detail?.boundaries ?? panelBoundaries(panel, point),
    formula: formulaFromDetail(detail),
    symbols: detail?.symbols ?? symbols,
    insight:
      detail?.insight ??
      "该点由当前参数决定。与附近曲线、面积和坐标辅助线联合阅读。",
    caveat: detail?.caveat
  };
}

function areaObject(
  panel: ChartPanel,
  areaItem: ChartArea,
  symbols: ObjectSymbol[]
): GenericChartObject {
  const detail = areaItem.detail;
  const points = areaItem.points;
  const center = points.length
    ? {
        x: points.reduce((total, point) => total + point.x, 0) / points.length,
        y: points.reduce((total, point) => total + point.y, 0) / points.length
      }
    : { x: 0, y: 0 };
  const tone = resolveTone(detail, areaItem.id, areaItem.label);
  const maximumY = Math.max(...points.map((point) => point.y));
  const minimumY = Math.min(...points.map((point) => point.y));
  const maximumX = Math.max(...points.map((point) => point.x));
  const minimumX = Math.min(...points.map((point) => point.x));
  const isInterval =
    areaItem.presentation === "interval" ||
    (points.length < 3 && maximumX > minimumX) ||
    (maximumY - minimumY < 0.0001 && maximumX > minimumX);
  return {
    key: `${panel.id}::area::${areaItem.id}`,
    panelId: panel.id,
    objectId: areaItem.id,
    id: `${panel.id}::area::${areaItem.id}`,
    label: areaItem.label,
    tone,
    kind: isInterval ? "interval" : "area",
    metricLabel:
      detail?.metricLabel ?? (isInterval ? "当前区间值" : "当前面积值"),
    valueText: detail?.valueText ?? areaItem.valueText,
    note: "",
    summary: detail?.summary ?? areaItem.description,
    boundaries:
      detail?.boundaries ??
      [
        ...panelBoundaries(panel, center),
        `面积由 ${points.length} 个边界点围成。`
      ],
    formula:
      formulaFromDetail(detail) ??
      (areaItem.formulaTex
        ? {
            label: "面积公式",
            tex: areaItem.formulaTex,
            note: areaItem.trendNote
          }
        : undefined),
    symbols: detail?.symbols ?? symbols,
    insight:
      detail?.insight ??
      areaItem.description,
    caveat: detail?.caveat ?? areaItem.trendNote
  };
}

export function buildGenericChartObjects(
  panels: ChartPanel[],
  spec: GenericSceneSpec,
  params: Record<string, number>
): GenericChartObject[] {
  const symbols = parameterSymbols(spec, params);
  return panels.flatMap((panel) => [
    ...panel.series.map((seriesItem) =>
      seriesObject(panel, seriesItem, symbols, spec.id)
    ),
    ...(panel.points ?? []).map((point, index) =>
      pointObject(panel, point, index, symbols)
    ),
    ...(panel.areas ?? []).filter(chartAreaIsVisible).map((areaItem) =>
      areaObject(panel, areaItem, symbols)
    )
  ]);
}

export function buildFormulaObject(
  formula: LibraryFormula,
  spec: GenericSceneSpec,
  params: Record<string, number>
): GenericChartObject {
  return {
    key: `formula::${formula.id}`,
    panelId: "formula",
    objectId: formula.id,
    id: `formula::${formula.id}`,
    label: formula.title,
    tone: "neutral",
    kind: "formula",
    metricLabel: "公式编号",
    valueText: formula.id,
    note: "",
    summary: formula.note,
    boundaries: [],
    formula: {
      label: formula.title,
      tex: formula.tex,
      note: formula.note
    },
    symbols: parameterSymbols(spec, params),
    insight: "公式中的变量值随当前参数同步更新。可对照图形和计算结果阅读。"
  };
}

export function buildMatrixObjects(
  matrix: PayoffMatrix | undefined
): GenericChartObject[] {
  if (!matrix) {
    return [];
  }
  return matrix.cells.map((cell) => {
    const row = matrix.rowStrategies[cell.row] ?? "";
    const column = matrix.columnStrategies[cell.column] ?? "";
    const best = [
      cell.rowBest ? `${matrix.rowPlayer}的最佳反应` : "",
      cell.columnBest ? `${matrix.columnPlayer}的最佳反应` : "",
      cell.nash ? "纯策略纳什均衡" : ""
    ].filter(Boolean);
    return {
      key: `matrix::${cell.row}-${cell.column}`,
      panelId: "matrix",
      objectId: `${cell.row}-${cell.column}`,
      id: `matrix::${cell.row}-${cell.column}`,
      label: `${row}与${column}`,
      tone: cell.nash ? "profit" : "neutral",
      kind: "cell",
      metricLabel: "双方支付",
      valueText: `${matrix.rowPlayer} ${formatNumber(cell.rowPayoff)}，${matrix.columnPlayer} ${formatNumber(cell.columnPayoff)}`,
      note: "",
      summary: `${matrix.rowPlayer}选择${row}，${matrix.columnPlayer}选择${column}。`,
      boundaries: [
        `行策略为${row}。`,
        `列策略为${column}。`,
        cell.nash
          ? "双方都没有单方面偏离动机。"
          : "当前组合仍需检查是否存在单方偏离动机。"
      ],
      symbols: [],
      insight:
        best.length > 0
          ? best.join("，") + "。"
          : "当前策略组合不是纯策略纳什均衡。",
      caveat: "支付矩阵中的数字表示效用或收益，不直接等同于货币金额。"
    };
  });
}
