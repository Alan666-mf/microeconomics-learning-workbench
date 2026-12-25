import { describe, expect, it } from "vitest";
import {
  parseSvgMath,
  parseSvgMathMultiline,
  plainSvgMathText
} from "@/utils/svgMathLabel";

describe("svgMathLabel", () => {
  it("parses implicit subscript shorthand and normalizes equals spacing", () => {
    const x0 = parseSvgMath("X0=20.8");
    expect(x0.map((s) => [s.text, s.role, s.italic])).toEqual([
      ["X", "var", true],
      ["0", "sub", false],
      [" = 20.8", "plain", undefined]
    ]);
    // Sum of dy across entire line returns to nominal baseline 0
    const sumDy = x0.reduce((sum, s) => sum + (s.dy ?? 0), 0);
    expect(sumDy).toBeCloseTo(0, 2);

    const xs = parseSvgMath("Xs=25.5");
    expect(xs.map((s) => [s.text, s.role, s.italic])).toEqual([
      ["X", "var", true],
      ["s", "sub", true],
      [" = 25.5", "plain", undefined]
    ]);
    expect(xs.reduce((sum, s) => sum + (s.dy ?? 0), 0)).toBeCloseTo(0, 2);

    const x1 = parseSvgMath("X1=31.3");
    expect(x1.map((s) => [s.text, s.role, s.italic])).toEqual([
      ["X", "var", true],
      ["1", "sub", false],
      [" = 31.3", "plain", undefined]
    ]);
  });

  it("parses explicit subscripts and superscripts accurately", () => {
    const px = parseSvgMath("I / P_y = 60");
    expect(px.some((s) => s.text === "P" && s.role === "var" && s.italic)).toBe(true);
    expect(px.some((s) => s.text === "y" && s.role === "sub" && s.italic)).toBe(true);

    const pm = parseSvgMath("P_m=70");
    expect(pm.map((s) => [s.text, s.role])).toEqual([
      ["P", "var"],
      ["m", "sub"],
      [" = 70", "plain"]
    ]);

    const qc = parseSvgMath("Q_c=80");
    expect(qc.map((s) => [s.text, s.role])).toEqual([
      ["Q", "var"],
      ["c", "sub"],
      [" = 80", "plain"]
    ]);

    const qstar = parseSvgMath("Q^* = 15");
    expect(qstar.map((s) => [s.text, s.role])).toEqual([
      ["Q", "var"],
      ["*", "sup"],
      [" = 15", "plain"]
    ]);
    expect(qstar.reduce((sum, s) => sum + (s.dy ?? 0), 0)).toBeCloseTo(0, 2);
  });

  it("preserves upright multi-letter abbreviations while formatting trailing variables", () => {
    const avc = parseSvgMath("AVC 最低");
    expect(avc).toEqual([{ text: "AVC 最低", role: "plain", dy: undefined }]);

    const q1 = parseSvgMath("厂商 1 产量 q_1");
    expect(q1.map((s) => [s.text, s.role])).toEqual([
      ["厂商 1 产量 ", "plain"],
      ["q", "var"],
      ["1", "sub"]
    ]);

    const elastic = parseSvgMath("富有弹性 |ε| > 1");
    expect(elastic.some((s) => s.text === "ε" && s.role === "var" && s.italic)).toBe(true);
  });

  it("balances baseline offsets across multiline labels", () => {
    const segments = parseSvgMathMultiline(["X_0 = 20", "X_s = 25"], 13);
    expect(segments.filter((s) => s.lineStart)).toHaveLength(2);
    // Line 1 ended at 0 baseline because plain text returned baseline to 0;
    // Let's also test ending with a subscript on line 1:
    const endWithSub = parseSvgMathMultiline(["点 X_0", "下移 X_s"], 13);
    const secondLineStart = endWithSub.find((s, i) => i > 0 && s.lineStart);
    expect(secondLineStart?.dy).toBeCloseTo(13 - 3.2, 2);
  });

  it("strips markup cleanly in plainSvgMathText", () => {
    expect(plainSvgMathText("P_{X0}=3.0")).toBe("PX0 = 3.0");
    expect(plainSvgMathText("Q^*=15")).toBe("Q* = 15");
  });
});
