import type { FormulaId } from "./formulas";

export type ChartObjectTone =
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

export type ChartObjectKind =
  | "area"
  | "interval"
  | "line"
  | "point"
  | "cell"
  | "formula";

export interface ObjectSymbol {
  symbolTex: string;
  meaning: string;
  valueText: string;
}

export interface FormulaWork {
  label: string;
  formulaId?: FormulaId;
  tex?: string;
  substitutionTex?: string;
  resultTex?: string;
  note?: string;
}

export interface ChartObjectExplanation {
  id: string;
  label: string;
  tone: ChartObjectTone;
  kind: ChartObjectKind;
  metricLabel: string;
  valueText: string;
  note: string;
  summary: string;
  boundaries: string[];
  formula?: FormulaWork;
  secondaryFormula?: FormulaWork;
  relatedFormulas?: FormulaWork[];
  symbols: ObjectSymbol[];
  insight: string;
  caveat?: string;
}
