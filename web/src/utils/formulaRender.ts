import katex from "katex";

export function renderFormulaTex(tex: string, displayMode = false): string {
  if (!tex.trim()) {
    throw new Error("Formula TeX cannot be empty");
  }

  return katex.renderToString(tex, {
    throwOnError: true,
    displayMode,
    strict: "ignore",
    trust: false,
    maxExpand: 100,
    maxSize: 20,
    output: "htmlAndMathml"
  });
}

export function safeFormulaHtml(tex: string, displayMode = false): string {
  try {
    return renderFormulaTex(tex, displayMode);
  } catch (error) {
    console.error("Formula rendering failed", error);
    return '<span class="formula-render-error" role="alert">公式渲染失败</span>';
  }
}
