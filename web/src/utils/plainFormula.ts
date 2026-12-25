const SUBSCRIPT_DIGITS: Record<string, string> = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9"
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9"
};

const SUBSCRIPT_LETTERS: Record<string, string> = {
  ᵢ: "i",
  ⱼ: "j",
  ₖ: "k",
  ₗ: "l",
  ₘ: "m",
  ₙ: "n",
  ₚ: "p",
  ₛ: "s",
  ₜ: "t",
  ₓ: "x"
};

const GREEK: Record<string, string> = {
  α: "\\alpha ",
  β: "\\beta ",
  γ: "\\gamma ",
  δ: "\\delta ",
  ε: "\\varepsilon ",
  ζ: "\\zeta ",
  η: "\\eta ",
  θ: "\\theta ",
  ι: "\\iota ",
  κ: "\\kappa ",
  λ: "\\lambda ",
  μ: "\\mu ",
  ν: "\\nu ",
  ξ: "\\xi ",
  π: "\\pi ",
  ρ: "\\rho ",
  σ: "\\sigma ",
  τ: "\\tau ",
  υ: "\\upsilon ",
  φ: "\\varphi ",
  χ: "\\chi ",
  ψ: "\\psi ",
  ω: "\\omega ",
  Δ: "\\Delta ",
  Γ: "\\Gamma ",
  Θ: "\\Theta ",
  Λ: "\\Lambda ",
  Ξ: "\\Xi ",
  Π: "\\Pi ",
  Σ: "\\Sigma ",
  Φ: "\\Phi ",
  Ψ: "\\Psi ",
  Ω: "\\Omega "
};

const SYMBOLS: Record<string, string> = {
  "−": "-",
  "–": "-",
  "×": "\\times ",
  "÷": "\\div ",
  "\u00b7": "\\cdot ",
  "½": "\\frac12",
  "¼": "\\frac14",
  "¾": "\\frac34",
  "∞": "\\infty",
  "≤": "\\le ",
  "≥": "\\ge ",
  "≠": "\\ne ",
  "≈": "\\approx ",
  "≡": "\\equiv ",
  "→": "\\to ",
  "⇒": "\\Rightarrow ",
  "⇔": "\\Leftrightarrow ",
  "∈": "\\in ",
  "∉": "\\notin ",
  "∩": "\\cap ",
  "∪": "\\cup ",
  "∑": "\\sum ",
  "∫": "\\int ",
  "∂": "\\partial ",
  "′": "'",
  "″": "''",
  "√": "\\sqrt",
  "≻": "\\succ ",
  "≺": "\\prec ",
  "∧": "\\wedge ",
  "∨": "\\vee "
};

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([{}%#$&_])/g, "\\$1");
}

function wrapCjk(value: string): string {
  return value.replace(
    /[\u3400-\u9fff（）【】，。；：、“”‘’]+/g,
    (match) => `\\text{${escapeText(match)}}`
  );
}

function normalizeSubscripts(value: string): string {
  let next = value.replace(/[₀-₉]+/g, (match) => {
    const digits = Array.from(match, (character) => SUBSCRIPT_DIGITS[character] ?? "");
    return `_{${digits.join("")}}`;
  });
  next = next.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (match) => {
    const digits = Array.from(match, (character) => SUPERSCRIPT_DIGITS[character] ?? "");
    return `^{${digits.join("")}}`;
  });
  next = next
    .replace(
      /[ᵢⱼₖₗₘₙₚₛₜₓ]/g,
      (character) => `_{${SUBSCRIPT_LETTERS[character] ?? character}}`
    )
    .replace(/ᵈ/g, "^{d}")
    .replace(/ˢ/g, "^{s}")
    .replace(/ᴬ/g, "^{A}")
    .replace(/ᴮ/g, "^{B}");
  next = next.replace(/_([A-Za-z]{2,})(?![A-Za-z{])/g, "_{$1}");
  next = next.replace(/\^([A-Za-z]{2,})(?![A-Za-z{])/g, "^{$1}");
  next = next.replace(/([A-Za-z])\*/g, "$1^*");
  return next;
}

function normalizeRoots(value: string): string {
  return value.replace(/√\s*(\([^)]*\)|[A-Za-z0-9.]+)/g, (_match, inner: string) => {
    const body = inner.startsWith("(") && inner.endsWith(")")
      ? inner.slice(1, -1)
      : inner;
    return `\\sqrt{${body}}`;
  });
}

export function plainFormulaToTex(value: string): string {
  let result = normalizeRoots(value.trim());
  result = normalizeSubscripts(result);
  result = result.replace(
    /[₀-₉⁰-⁹α-ωΑ-Ω−–×÷\u00b7½¼¾∞≤≥≠≈≡→⇒⇔∈∉∩∪∑∫∂′″√≻≺∧∨]/g,
    (character) => SYMBOLS[character] ?? GREEK[character] ?? character
  );
  result = result
    .replace(/\.\.\./g, "\\ldots ")
    .replace(/\s+/g, " ")
    .trim();
  return wrapCjk(result);
}
