export interface SceneParamDefinition {
  key: string;
  label: string;
  symbol?: string;
  min: number;
  max: number;
  step: number;
  default: number;
  precision?: number;
  unit?: string;
  hint?: string;
}

export interface ScenePreset {
  id: string;
  label: string;
  description: string;
  values: Record<string, number>;
}

export type ChartTone =
  | "demand"
  | "supply"
  | "budget"
  | "cs"
  | "ps"
  | "profit"
  | "tax"
  | "dwl"
  | "mr"
  | "neutral";

export interface ChartObjectSymbol {
  symbolTex: string;
  meaning: string;
  valueText: string;
}

export interface ChartObjectDetail {
  tone?: ChartTone;
  metricLabel?: string;
  valueText?: string;
  summary?: string;
  formulaLabel?: string;
  formulaTex?: string;
  formulaNote?: string;
  insight?: string;
  caveat?: string;
  boundaries?: string[];
  symbols?: ChartObjectSymbol[];
}

export interface ChartPoint {
  id?: string;
  x: number;
  y: number;
  label?: string;
  color?: string;
  shape?: "circle" | "square" | "diamond";
  detail?: ChartObjectDetail;
}

export interface ChartSeries {
  id: string;
  label: string;
  points: Array<{ x: number; y: number }>;
  color?: string;
  width?: number;
  dashed?: boolean;
  kind?: "line" | "step";
  ghost?: boolean;
  detail?: ChartObjectDetail;
}

export interface ChartArea {
  id: string;
  label: string;
  points: Array<{ x: number; y: number }>;
  fill: string;
  stroke?: string;
  pattern?: "solid" | "diagonal" | "dots";
  valueText: string;
  description: string;
  formulaTex?: string;
  trendNote?: string;
  presentation?: "fill" | "interval";
  detail?: ChartObjectDetail;
}

export interface ChartGuide {
  id: string;
  kind: "x" | "y";
  value: number;
  label?: string;
  color?: string;
  dashed?: boolean;
}

export interface ChartAnnotation {
  id: string;
  x: number;
  y: number;
  text: string;
  color?: string;
  anchor?: "start" | "middle" | "end";
}

export interface ChartPanel {
  id: string;
  title?: string;
  xLabel: string;
  yLabel: string;
  xDomain: [number, number];
  yDomain: [number, number];
  series: ChartSeries[];
  areas?: ChartArea[];
  points?: ChartPoint[];
  guides?: ChartGuide[];
  annotations?: ChartAnnotation[];
}

export interface SceneMetric {
  label: string;
  value: string;
  unit?: string;
  tone?: "default" | "positive" | "warning" | "negative";
}

export interface ScenePrediction {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StoryStep {
  id: string;
  title: string;
  narration: string;
  values: Partial<Record<string, number>>;
  highlightIds?: string[];
}

export interface PayoffMatrix {
  rowPlayer: string;
  columnPlayer: string;
  rowStrategies: string[];
  columnStrategies: string[];
  cells: Array<{
    row: number;
    column: number;
    rowPayoff: number;
    columnPayoff: number;
    rowBest?: boolean;
    columnBest?: boolean;
    nash?: boolean;
  }>;
}

export interface SceneComputation {
  panels: ChartPanel[];
  metrics: SceneMetric[];
  explanation: string[];
  formulaIds: string[];
  prediction: ScenePrediction;
  story: StoryStep[];
  matrix?: PayoffMatrix;
  welfareRows?: Array<{
    label: string;
    before: string;
    after: string;
    change: string;
    tone?: "cs" | "ps" | "tax" | "dwl" | "profit" | "total";
  }>;
}

export interface GenericSceneSpec {
  id: string;
  params: SceneParamDefinition[];
  presets: ScenePreset[];
  compute: (params: Record<string, number>) => SceneComputation;
}
