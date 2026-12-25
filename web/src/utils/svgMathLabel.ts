export interface SvgMathSegment {
  text: string;
  role: "plain" | "var" | "sub" | "sup";
  italic?: boolean;
  fontSize?: string;
  dy?: number;
  lineStart?: boolean;
}

export interface SvgMathOptions {
  subOffset?: number;
  supOffset?: number;
}

const MULTI_LETTER_ABBRS = new Set([
  "AVC",
  "AFC",
  "LAC",
  "SAC",
  "DWL",
  "VMP",
  "MRP",
  "MRS",
  "MRT",
  "MPC",
  "MSC",
  "MPB",
  "MSB",
  "MEC",
  "MEB",
  "MC",
  "AC",
  "MR",
  "AR",
  "TR",
  "TC",
  "TU",
  "MU",
  "MP",
  "AP",
  "TP",
  "CS",
  "PS"
]);

const DEFAULT_SUB_OFFSET = 3.2;
const DEFAULT_SUP_OFFSET = -4.2;

const ABBR_PATTERN = Array.from(MULTI_LETTER_ABBRS)
  .sort((a, b) => b.length - a.length)
  .join("|");

/**
 * Strip LaTeX-style braces/markers into readable plain text for text-width measurement and alt text.
 */
export function plainSvgMathText(raw: string): string {
  return raw
    .replace(/([A-Za-z\u03b1-\u03c9\u0391-\u03a9])_\{([^}]+)\}/g, "$1$2")
    .replace(/([A-Za-z\u03b1-\u03c9\u0391-\u03a9])_([A-Za-z0-9]+)/g, "$1$2")
    .replace(/([A-Za-z\u03b1-\u03c9\u0391-\u03a9])\^\{([^}]+)\}/g, "$1$2")
    .replace(/([A-Za-z\u03b1-\u03c9\u0391-\u03a9])\^([A-Za-z0-9*+\-]+)/g, "$1$2")
    .replace(/\s*=\s*/g, " = ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSource(raw: string): string {
  // Normalize tight equals (`X0=20.8` -> `X0 = 20.8`) while keeping spacing clean.
  return raw
    .replace(/\s*=\s*/g, " = ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function tokenizeLine(raw: string): Array<Omit<SvgMathSegment, "dy">> {
  const source = normalizeSource(raw);
  if (!source) {
    return [];
  }

  const out: Array<Omit<SvgMathSegment, "dy">> = [];
  const tokenRegex = new RegExp(
    [
      // 1. Multi-letter economics abbreviations (keep upright)
      `(?<![A-Za-z])(?:${ABBR_PATTERN})(?![A-Za-z0-9])`,
      // 2. Explicit LaTeX-style sub/sup (`P_{X0}`, `Q^*`, `X_0`, `|ε_d|`)
      `[A-Za-zεαβγλητ](?:_(?:\\{[^}]+\\}|[A-Za-z0-9]+)|\\^(?:\\{[^}]+\\}|[A-Za-z0-9*+\\-]+))+`,
      // 3. Implicit numeric/star shorthand (`X0`, `P1`, `Q*`, `q1`)
      `(?<![A-Za-z0-9])[PQXpqwLK](?:[0-9]+|\\*)(?![A-Za-z0-9])`,
      // 4. Implicit single-letter suffix before assignment (`Xs = 25.5`, `Xs=25.5`)
      `(?<![A-Za-z])[XQP][a-z](?=\\s*=)`,
      // 5. Standalone math variable (`Q`, `P`, `X`, `Y`, `q`, `p`, `w`, `L`, `K`, `t`, `U`, `I`, `G`, `D`, `S`, `x`, `y`, `ε`)
      `(?<![A-Za-z0-9])[XYPQqpwtKLIGDSUxyε](?![A-Za-z0-9])`
    ].join("|"),
    "g"
  );

  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(source)) !== null) {
    if (match.index > cursor) {
      out.push({
        text: source.slice(cursor, match.index),
        role: "plain"
      });
    }

    const token = match[0];
    const prevChar = match.index > 0 ? source[match.index - 1] : "";
    const nextChar = source[match.index + token.length] ?? "";

    if (MULTI_LETTER_ABBRS.has(token)) {
      out.push({
        text: token,
        role: "plain"
      });
    } else if (token.includes("_") || token.includes("^")) {
      const base = token[0] ?? "";
      out.push({
        text: base,
        role: "var",
        italic: true
      });
      const rest = token.slice(1);
      const subSupRegex = /([_^])(?:\{([^}]+)\}|([A-Za-z0-9*+\-]+))/g;
      let ssMatch: RegExpExecArray | null;
      while ((ssMatch = subSupRegex.exec(rest)) !== null) {
        const marker = ssMatch[1];
        const content = ssMatch[2] ?? ssMatch[3] ?? "";
        if (marker === "_") {
          // Split mixed alnum like `X0` into italic letters + upright digits if mixed
          const splitMixed = /^([A-Za-z]+)([0-9]+)$/.exec(content);
          if (splitMixed) {
            out.push({
              text: splitMixed[1] ?? "",
              role: "sub",
              italic: true,
              fontSize: "0.74em"
            });
            out.push({
              text: splitMixed[2] ?? "",
              role: "sub",
              italic: false,
              fontSize: "0.74em"
            });
          } else {
            out.push({
              text: content,
              role: "sub",
              italic: /^[A-Za-z]+$/.test(content),
              fontSize: "0.74em"
            });
          }
        } else {
          out.push({
            text: content,
            role: "sup",
            italic: /^[A-Za-z]+$/.test(content),
            fontSize: "0.76em"
          });
        }
      }
    } else if (/^[PQXpqwLK](?:[0-9]+|\*)$/.test(token)) {
      const base = token[0] ?? "";
      const suffix = token.slice(1);
      out.push({
        text: base,
        role: "var",
        italic: true
      });
      if (suffix === "*") {
        out.push({
          text: "*",
          role: "sup",
          italic: false,
          fontSize: "0.76em"
        });
      } else {
        out.push({
          text: suffix,
          role: "sub",
          italic: false,
          fontSize: "0.74em"
        });
      }
    } else if (/^[XQP][a-z]$/.test(token)) {
      out.push({
        text: token[0] ?? "",
        role: "var",
        italic: true
      });
      out.push({
        text: token[1] ?? "",
        role: "sub",
        italic: true,
        fontSize: "0.74em"
      });
    } else {
      // Single-letter math variable: italicize in mathematical contexts
      // (adjacent to operators/delimiters/whitespace around formula or at end of label).
      const isOperatorAdjacent =
        /[=<>\/|(\s,]/.test(prevChar || " ") && /[=<>\/|)\s,.]|^$/.test(nextChar);
      const isTrailingLabelVar =
        nextChar === "" && (prevChar === "" || /[\s\u4e00-\u9fff]/.test(prevChar));
      const isStandalone = source === token;
      if (isStandalone || isOperatorAdjacent || isTrailingLabelVar) {
        out.push({
          text: token,
          role: "var",
          italic: true
        });
      } else {
        out.push({
          text: token,
          role: "plain"
        });
      }
    }

    cursor = match.index + token.length;
  }

  if (cursor < source.length) {
    out.push({
      text: source.slice(cursor),
      role: "plain"
    });
  }

  // Merge consecutive plain tokens for cleaner DOM
  const merged: Array<Omit<SvgMathSegment, "dy">> = [];
  for (const seg of out) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === "plain" && seg.role === "plain") {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

function targetBaselineOffset(
  role: SvgMathSegment["role"],
  subOffset: number,
  supOffset: number
): number {
  if (role === "sub") return subOffset;
  if (role === "sup") return supOffset;
  return 0;
}

/**
 * Parse a single SVG label line into positioned <tspan> segments whose dy shifts
 * maintain an exact baseline sum across sub/sup/plain transitions.
 */
export function parseSvgMath(
  raw: string,
  options: SvgMathOptions = {}
): SvgMathSegment[] {
  const subOffset = options.subOffset ?? DEFAULT_SUB_OFFSET;
  const supOffset = options.supOffset ?? DEFAULT_SUP_OFFSET;
  const tokens = tokenizeLine(raw);
  let cursorOffset = 0;

  return tokens.map((token) => {
    const target = targetBaselineOffset(token.role, subOffset, supOffset);
    const dy = Number((target - cursorOffset).toFixed(2));
    cursorOffset = target;
    return {
      ...token,
      dy: dy !== 0 ? dy : undefined
    };
  });
}

/**
 * Parse multi-line SVG labels (e.g. point labels, annotations) into sequential
 * <tspan> segments where each subsequent line resets from the previous line's
 * ending sub/sup baseline offset and advances by lineHeight.
 */
export function parseSvgMathMultiline(
  lines: string[],
  lineHeight = 14,
  options: SvgMathOptions = {}
): SvgMathSegment[] {
  const subOffset = options.subOffset ?? DEFAULT_SUB_OFFSET;
  const supOffset = options.supOffset ?? DEFAULT_SUP_OFFSET;
  const all: SvgMathSegment[] = [];
  let prevLineEndOffset = 0;

  lines.forEach((line, lineIndex) => {
    const tokens = tokenizeLine(line);
    if (!tokens.length) {
      if (lineIndex > 0) {
        prevLineEndOffset -= lineHeight;
      }
      return;
    }

    let cursorOffset = 0;
    tokens.forEach((token, segIndex) => {
      const target = targetBaselineOffset(token.role, subOffset, supOffset);
      if (segIndex === 0) {
        const dy =
          lineIndex === 0
            ? Number(target.toFixed(2))
            : Number((lineHeight - prevLineEndOffset + target).toFixed(2));
        all.push({
          ...token,
          lineStart: true,
          dy: dy !== 0 ? dy : undefined
        });
      } else {
        const dy = Number((target - cursorOffset).toFixed(2));
        all.push({
          ...token,
          dy: dy !== 0 ? dy : undefined
        });
      }
      cursorOffset = target;
    });

    prevLineEndOffset = cursorOffset;
  });

  return all;
}
