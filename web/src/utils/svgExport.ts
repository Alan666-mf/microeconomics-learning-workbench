function resolveCssVars(
  raw: string,
  rootStyles: CSSStyleDeclaration
): string {
  return raw.replace(
    /var\((--[^),]+)(?:,\s*([^)]+))?\)/g,
    (_match, name: string, fallback?: string) => {
      const resolved = rootStyles.getPropertyValue(name.trim()).trim();
      return resolved || fallback?.trim() || "#1c231f";
    }
  );
}

const HIT_OR_UI_ONLY_SELECTOR =
  ".series-hit, .point-hit, [data-chart-leader-anchor], .active-area-outline";

const VISUAL_SVG_TAGS = new Set([
  "svg",
  "g",
  "path",
  "line",
  "polyline",
  "polygon",
  "rect",
  "circle",
  "ellipse",
  "text",
  "tspan"
]);

/**
 * Serialize a rendered chart <svg> element into a standalone SVG string with all
 * CSS properties (fills, strokes, opacities, fonts, and CSS custom properties)
 * inlined onto the SVG DOM so standalone SVGs and PNG rasterizations render
 * identically to the live workbench UI.
 */
export function serializeStyledSvg(source: SVGSVGElement): string {
  const clone = source.cloneNode(true) as SVGSVGElement;
  const rootStyles = getComputedStyle(document.documentElement);
  const vb = source.viewBox.baseVal;
  const rect = source.getBoundingClientRect();
  const width =
    vb && vb.width > 0 ? vb.width : Math.max(1, Math.round(rect.width) || 760);
  const height =
    vb && vb.height > 0 ? vb.height : Math.max(1, Math.round(rect.height) || 390);

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  clone.style.background = "#ffffff";

  const srcNodes = [source, ...Array.from(source.querySelectorAll("*"))];
  const cloneNodes = [clone, ...Array.from(clone.querySelectorAll("*"))];
  const toRemove: Element[] = [];

  for (let index = 0; index < srcNodes.length; index += 1) {
    const srcEl = srcNodes[index];
    const cloneEl = cloneNodes[index];
    if (!srcEl || !cloneEl) {
      continue;
    }

    if (srcEl !== source && srcEl.matches(HIT_OR_UI_ONLY_SELECTOR)) {
      toRemove.push(cloneEl);
      continue;
    }

    // Resolve CSS variables on <defs> pattern shapes/lines without overriding SVG defaults
    if (cloneEl.closest("defs")) {
      for (const attr of ["stroke", "fill", "color"]) {
        const val = cloneEl.getAttribute(attr);
        if (val && val.includes("var(")) {
          cloneEl.setAttribute(attr, resolveCssVars(val, rootStyles));
        }
      }
      continue;
    }

    const tag = srcEl.tagName.toLowerCase();
    if (!VISUAL_SVG_TAGS.has(tag)) {
      continue;
    }

    const cs = getComputedStyle(srcEl);
    if (cs.display === "none") {
      cloneEl.setAttribute("display", "none");
      continue;
    }

    if (tag !== "svg" && tag !== "g") {
      const rawFillAttr = srcEl.getAttribute("fill")?.trim() ?? "";
      if (rawFillAttr.startsWith("url(")) {
        cloneEl.setAttribute("fill", rawFillAttr);
      } else {
        cloneEl.setAttribute("fill", cs.fill || "none");
      }

      if (cs.fillOpacity && cs.fillOpacity !== "1") {
        cloneEl.setAttribute("fill-opacity", cs.fillOpacity);
      }

      const strokeVal = cs.stroke && cs.stroke !== "none" ? cs.stroke : "none";
      cloneEl.setAttribute("stroke", strokeVal);
      if (strokeVal !== "none") {
        cloneEl.setAttribute("stroke-width", cs.strokeWidth || "1");
        if (cs.strokeOpacity && cs.strokeOpacity !== "1") {
          cloneEl.setAttribute("stroke-opacity", cs.strokeOpacity);
        }
        if (cs.strokeDasharray && cs.strokeDasharray !== "none") {
          cloneEl.setAttribute("stroke-dasharray", cs.strokeDasharray);
        }
        if (cs.strokeLinecap && cs.strokeLinecap !== "butt") {
          cloneEl.setAttribute("stroke-linecap", cs.strokeLinecap);
        }
        if (cs.strokeLinejoin && cs.strokeLinejoin !== "miter") {
          cloneEl.setAttribute("stroke-linejoin", cs.strokeLinejoin);
        }
      }

      if (cs.paintOrder && cs.paintOrder !== "normal") {
        cloneEl.setAttribute("paint-order", cs.paintOrder);
      }
    }

    if (cs.opacity && cs.opacity !== "1") {
      cloneEl.setAttribute("opacity", cs.opacity);
    }
    if (cs.visibility && cs.visibility !== "visible") {
      cloneEl.setAttribute("visibility", cs.visibility);
    }

    if (tag === "text" || tag === "tspan") {
      cloneEl.setAttribute("font-family", cs.fontFamily);
      cloneEl.setAttribute("font-size", cs.fontSize);
      cloneEl.setAttribute("font-weight", cs.fontWeight);
      if (cs.fontStyle && cs.fontStyle !== "normal") {
        cloneEl.setAttribute("font-style", cs.fontStyle);
      }
      if (cs.letterSpacing && cs.letterSpacing !== "normal") {
        cloneEl.setAttribute("letter-spacing", cs.letterSpacing);
      }
      const anchor = srcEl.getAttribute("text-anchor") ?? cs.textAnchor;
      if (anchor && anchor !== "start") {
        cloneEl.setAttribute("text-anchor", anchor);
      }
    }
  }

  for (const el of toRemove) {
    el.remove();
  }

  // Insert explicit white backdrop behind all chart geometry
  const bg = clone.ownerDocument.createElementNS(
    "http://www.w3.org/2000/svg",
    "rect"
  );
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "#ffffff");

  const defs = clone.querySelector("defs");
  const desc = clone.querySelector("desc");
  const title = clone.querySelector("title");
  const anchorNode = defs ?? desc ?? title;
  if (anchorNode && anchorNode.parentNode === clone) {
    anchorNode.after(bg);
  } else {
    clone.prepend(bg);
  }

  return clone.outerHTML;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportSvgElement(svg: SVGSVGElement, filename: string): void {
  const markup = serializeStyledSvg(svg);
  const blob = new Blob([markup], {
    type: "image/svg+xml;charset=utf-8"
  });
  downloadBlob(blob, filename);
}

export function exportPngElement(
  svg: SVGSVGElement,
  filename: string,
  targetWidth = 1600
): void {
  const vb = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  const vbWidth = vb && vb.width > 0 ? vb.width : rect.width || 760;
  const vbHeight = vb && vb.height > 0 ? vb.height : rect.height || 390;
  const widthRatio = vbWidth > 0 ? vbHeight / vbWidth : 0.52;

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = Math.max(200, Math.round(targetWidth * widthRatio));
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const image = new Image();
  const blob = new Blob([serializeStyledSvg(svg)], {
    type: "image/svg+xml;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  image.onload = () => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((result) => {
      if (result) {
        downloadBlob(result, filename);
      }
    }, "image/png");
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
  };
  image.src = url;
}
