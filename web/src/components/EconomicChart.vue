<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { ChartArea, ChartPanel, ChartSeries } from "@/types/scene";
import { chartAreaIsVisible } from "@/utils/chartGeometry";
import {
  parseSvgMath,
  parseSvgMathMultiline,
  plainSvgMathText
} from "@/utils/svgMathLabel";

const props = withDefaults(
  defineProps<{
    chartId: string;
    panels: ChartPanel[];
    activeAreaId?: string;
    activeObjectId?: string;
    showLabels?: boolean;
    showGhost?: boolean;
  }>(),
  {
    activeAreaId: "",
    activeObjectId: "",
    showLabels: true,
    showGhost: true
  }
);

const emit = defineEmits<{
  selectArea: [area: ChartArea, panelId: string];
  selectObject: [objectId: string, objectType: "line" | "point", panelId: string];
}>();

const host = ref<HTMLElement>();
const chartWidth = ref(760);
let resizeObserver: ResizeObserver | undefined;
const compact = computed(() => chartWidth.value < 620);
const chartHeight = computed(() =>
  compact.value
    ? Math.min(460, Math.max(290, Math.round(chartWidth.value * 0.88)))
    : 390
);
const margin = computed(() =>
  compact.value
    ? { top: 30, right: 18, bottom: 44, left: 48 }
    : { top: 36, right: 34, bottom: 54, left: 66 }
);
const plotRight = computed(() => chartWidth.value - margin.value.right);
const plotBottom = computed(() => chartHeight.value - margin.value.bottom);

type TextAnchor = "start" | "middle" | "end";

const preparedPanels = computed(() =>
  props.panels.map((panel) => {
    const [xMin, xMax] = panel.xDomain;
    const [yMin, yMax] = panel.yDomain;
    const xSpan = xMax - xMin || 1;
    const ySpan = yMax - yMin || 1;
    const left = margin.value.left;
    const right = plotRight.value;
    const top = margin.value.top;
    const bottom = plotBottom.value;
    const x = (value: number) =>
      left + ((value - xMin) / xSpan) * (right - left);
    const y = (value: number) =>
      bottom - ((value - yMin) / ySpan) * (bottom - top);
    const xTicks = buildTicks(xMin, xMax, 6);
    const yTicks = buildTicks(yMin, yMax, 6);
    const placedGuideLabels: Array<{
      left: number;
      right: number;
      level: number;
    }> = [];
    const guideObjects = (panel.guides ?? []).map((guide) => {
      if (guide.kind === "y" || !guide.label) {
        return {
          ...guide,
          labelX: plotRight.value - 4,
          labelY: clamp(y(guide.value) - 5, top + 10, bottom - 4),
          labelAnchor: "end" as TextAnchor
        };
      }

      const labelWidth = estimateSvgTextWidth(guide.label);
      let labelAnchor: TextAnchor = "start";
      let labelX = clamp(x(guide.value) + 5, left + 5, right - 5);
      if (labelX + labelWidth > right - 4) {
        labelAnchor = "end";
        labelX = clamp(x(guide.value) - 5, left + 5, right - 5);
      }
      const labelLeft =
        labelAnchor === "end" ? labelX - labelWidth : labelX;
      const labelRight =
        labelAnchor === "end" ? labelX : labelX + labelWidth;
      let level = 0;
      while (
        level < 4 &&
        placedGuideLabels.some(
          (placed) =>
            placed.level === level &&
            labelLeft - 8 < placed.right &&
            labelRight + 8 > placed.left
        )
      ) {
        level += 1;
      }
      placedGuideLabels.push({
        left: labelLeft,
        right: labelRight,
        level
      });
      return {
        ...guide,
        labelX,
        labelY: top + 12 + level * 20,
        labelAnchor
      };
    });

    return {
      ...panel,
      x,
      y,
      xTicks,
      yTicks,
      clipId: `${props.chartId}-${panel.id}-clip`,
      seriesPaths: panel.series.map((seriesItem) => {
        const visiblePoints = seriesItem.points.filter(
          (point) =>
            point.x >= xMin &&
            point.x <= xMax &&
            point.y >= yMin &&
            point.y <= yMax
        );
        const middlePoint =
          visiblePoints[Math.floor(visiblePoints.length / 2)] ??
          seriesItem.points[Math.floor(seriesItem.points.length / 2)] ??
          { x: xMin, y: yMin };
        return {
          ...seriesItem,
          d: seriesPath(seriesItem, x, y),
          anchorX: clamp(x(middlePoint.x), left, right),
          anchorY: clamp(y(middlePoint.y), top, bottom)
        };
      }),
      areaPaths: avoidAreaLabelCollisions(
        (panel.areas ?? []).filter(chartAreaIsVisible).map((areaItem) => {
          const projected = areaItem.points.map((point) => ({
            x: x(point.x),
            y: y(point.y)
          }));
          const clipped = clipPolygonToRect(projected, {
            left,
            right,
            top,
            bottom
          });
          const visiblePolygon = clipped.length >= 3 ? clipped : projected;
          const center = polygonInteriorPoint(visiblePolygon);
          const minimumX = Math.min(...visiblePolygon.map((point) => point.x));
          const maximumX = Math.max(...visiblePolygon.map((point) => point.x));
          const minimumY = Math.min(...visiblePolygon.map((point) => point.y));
          const maximumY = Math.max(...visiblePolygon.map((point) => point.y));
          const width = Math.max(0, maximumX - minimumX);
          const height = Math.max(0, maximumY - minimumY);
          const isInterval =
            areaItem.presentation === "interval" ||
            (width > 6 && height < 3);
          const labelLines = wrapSvgText(
            areaItem.label,
            Math.max(7, Math.min(24, Math.floor(width / 6))),
            2
          );
          const valueLines = wrapSvgText(
            areaItem.valueText,
            Math.max(6, Math.min(20, Math.floor(width / 7))),
            2
          );
          const labelHalfWidth = Math.max(
            18,
            ...labelLines.map(
              (line) =>
                Array.from(line).reduce(
                  (units, character) => units + characterUnits(character),
                  0
                ) * 3.1
            )
          );
          const intervalCenterX = clamp(
            (minimumX + maximumX) / 2,
            left,
            right
          );
          const intervalCenterY = clamp(
            visiblePolygon.reduce((total, point) => total + point.y, 0) /
              Math.max(1, visiblePolygon.length),
            top + 8,
            bottom - 8
          );
          const computedCenter = isInterval
            ? { x: intervalCenterX, y: intervalCenterY }
            : center;
          const labelX = clamp(
            computedCenter.x,
            left + labelHalfWidth,
            right - labelHalfWidth
          );
          const labelY = isInterval
            ? clamp(intervalCenterY - 22, top + 18, bottom - 18)
            : clamp(computedCenter.y, top + 20, bottom - 20);
          return {
            ...areaItem,
            d: isInterval
              ? `M ${minimumX.toFixed(2)} ${(intervalCenterY - 6).toFixed(2)} H ${maximumX.toFixed(2)} V ${(intervalCenterY + 6).toFixed(2)} H ${minimumX.toFixed(2)} Z`
              : polygonPath(areaItem.points, x, y),
            anchorX: computedCenter.x,
            anchorY: computedCenter.y,
            labelX,
            labelY,
            width,
            height: isInterval ? 12 : height,
            isInterval,
            labelLines,
            valueLines
          };
        }),
        { left, right, top, bottom }
      ),
      pointObjects: avoidPointLabelCollisions(
        (panel.points ?? []).map((point, index) => {
          const objectId = point.id ?? `${panel.id}-point-${index}`;
          const px = clamp(x(point.x), left, right);
          const py = clamp(y(point.y), top, bottom);
          const labelAnchor: TextAnchor =
            px > (left + right) / 2 ? "end" : "start";
          const labelX =
            labelAnchor === "end" ? px - 9 : px + 9;
          const labelY = py < top + 34 ? py + 22 : py - 10;
          return {
            ...point,
            objectId,
            key: `${panel.id}::point::${objectId}`,
            px,
            py,
            anchorX: px,
            anchorY: py,
            labelX: clamp(labelX, left + 5, right - 5),
            labelY: clamp(labelY, top + 12, bottom - 8),
            labelAnchor,
            labelLines: wrapSvgText(point.label ?? "", 18, 2)
          };
        }),
        { left, right, top, bottom }
      ),
      annotationObjects: (panel.annotations ?? []).map((annotation) => {
        const rawX = clamp(x(annotation.x), left + 8, right - 8);
        const rawY = y(annotation.y);
        let anchor: TextAnchor = annotation.anchor ?? "start";
        if (anchor === "start" && rawX > right - 150) {
          anchor = "end";
        } else if (anchor === "end" && rawX < left + 150) {
          anchor = "start";
        }
        const labelX =
          anchor === "middle"
            ? rawX
            : anchor === "end"
              ? Math.min(rawX, right - 6)
              : Math.max(rawX, left + 6);
        const conflictsWithPoint = (panel.points ?? []).some(
          (point) =>
            Math.abs(x(point.x) - rawX) <= 72 &&
            Math.abs(y(point.y) - rawY) <= 30
        );
        return {
          ...annotation,
          x: labelX,
          y: clamp(
            rawY + (conflictsWithPoint ? 30 : 0),
            top + 14,
            bottom - 12
          ),
          anchor,
          lines: wrapSvgText(annotation.text, 24, 3)
        };
      }),
      guideObjects
    };
  })
);

function updateWidth(width: number) {
  chartWidth.value = width < 620 ? Math.max(280, Math.round(width)) : 760;
}

onMounted(() => {
  if (!host.value) {
    return;
  }
  updateWidth(host.value.getBoundingClientRect().width);
  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) {
      updateWidth(entry.contentRect.width);
    }
  });
  resizeObserver.observe(host.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function buildTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return [0];
  }
  const rough = (max - min) / Math.max(1, count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const factor =
    normalized >= 5 ? 5 : normalized >= 2 ? 2 : normalized >= 1 ? 1 : 0.5;
  const step = factor * magnitude;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max + step * 0.001; value += step) {
    ticks.push(Number(value.toFixed(8)));
  }
  return ticks;
}

function seriesPath(
  seriesItem: ChartSeries,
  xScale: (value: number) => number,
  yScale: (value: number) => number
): string {
  if (!seriesItem.points.length) {
    return "";
  }

  return seriesItem.points
    .map((point, index) => {
      if (seriesItem.kind === "step" && index > 0) {
        return `H ${xScale(point.x).toFixed(2)} V ${yScale(point.y).toFixed(2)}`;
      }
      return `${index === 0 ? "M" : "L"} ${xScale(point.x).toFixed(2)} ${yScale(
        point.y
      ).toFixed(2)}`;
    })
    .join(" ");
}

function polygonPath(
  points: Array<{ x: number; y: number }>,
  xScale: (value: number) => number,
  yScale: (value: number) => number
): string {
  if (!points.length) {
    return "";
  }
  return `${points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${xScale(point.x).toFixed(2)} ${yScale(
          point.y
        ).toFixed(2)}`
    )
    .join(" ")} Z`;
}

function polygonCenter(points: Array<{ x: number; y: number }>) {
  if (!points.length) {
    return { x: 0, y: 0 };
  }
  const sum = points.reduce(
    (result, point) => ({ x: result.x + point.x, y: result.y + point.y }),
    { x: 0, y: 0 }
  );
  return {
    x: sum.x / points.length,
    y: sum.y / points.length
  };
}

function pointInPolygon(
  point: { x: number; y: number },
  polygon: Array<{ x: number; y: number }>
): boolean {
  let inside = false;
  for (
    let current = 0, previous = polygon.length - 1;
    current < polygon.length;
    previous = current, current += 1
  ) {
    const left = polygon[current];
    const right = polygon[previous];
    if (!left || !right) {
      continue;
    }
    const intersects =
      left.y > point.y !== right.y > point.y &&
      point.x <
        ((right.x - left.x) * (point.y - left.y)) /
          (right.y - left.y || 0.0001) +
          left.x;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function clipPolygonToBoundary(
  polygon: Array<{ x: number; y: number }>,
  axis: "x" | "y",
  limit: number,
  keepGreater: boolean
): Array<{ x: number; y: number }> {
  if (!polygon.length) {
    return [];
  }
  const inside = (point: { x: number; y: number }) =>
    keepGreater ? point[axis] >= limit : point[axis] <= limit;
  const intersection = (
    start: { x: number; y: number },
    end: { x: number; y: number }
  ) => {
    const difference = end[axis] - start[axis];
    const ratio = Math.abs(difference) < 0.00001
      ? 0
      : (limit - start[axis]) / difference;
    return {
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio
    };
  };

  const result: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const previous = polygon[(index + polygon.length - 1) % polygon.length];
    if (!current || !previous) {
      continue;
    }
    const currentInside = inside(current);
    const previousInside = inside(previous);
    if (currentInside) {
      if (!previousInside) {
        result.push(intersection(previous, current));
      }
      result.push(current);
    } else if (previousInside) {
      result.push(intersection(previous, current));
    }
  }
  return result;
}

function clipPolygonToRect(
  polygon: Array<{ x: number; y: number }>,
  bounds: { left: number; right: number; top: number; bottom: number }
): Array<{ x: number; y: number }> {
  let result = [...polygon];
  result = clipPolygonToBoundary(result, "x", bounds.left, true);
  result = clipPolygonToBoundary(result, "x", bounds.right, false);
  result = clipPolygonToBoundary(result, "y", bounds.top, true);
  result = clipPolygonToBoundary(result, "y", bounds.bottom, false);
  return result;
}

function distanceToSegment(
  point: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number }
): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 0.0001) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const projection = clamp(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) /
      lengthSquared,
    0,
    1
  );
  return Math.hypot(
    point.x - (start.x + projection * dx),
    point.y - (start.y + projection * dy)
  );
}

function polygonClearance(
  point: { x: number; y: number },
  polygon: Array<{ x: number; y: number }>
): number {
  let clearance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    if (!start || !end) {
      continue;
    }
    clearance = Math.min(clearance, distanceToSegment(point, start, end));
  }
  return Number.isFinite(clearance) ? clearance : 0;
}

function polygonInteriorPoint(
  polygon: Array<{ x: number; y: number }>
): { x: number; y: number } {
  if (!polygon.length) {
    return { x: 0, y: 0 };
  }
  const fallback = polygonCenter(polygon);
  if (
    pointInPolygon(fallback, polygon) &&
    polygonClearance(fallback, polygon) >= 3
  ) {
    return fallback;
  }

  const minimumX = Math.min(...polygon.map((point) => point.x));
  const maximumX = Math.max(...polygon.map((point) => point.x));
  const minimumY = Math.min(...polygon.map((point) => point.y));
  const maximumY = Math.max(...polygon.map((point) => point.y));
  let bestPoint: { x: number; y: number } | null = null;
  let bestClearance = -1;
  for (let row = 1; row < 22; row += 1) {
    for (let column = 1; column < 22; column += 1) {
      const candidate = {
        x: minimumX + ((maximumX - minimumX) * column) / 22,
        y: minimumY + ((maximumY - minimumY) * row) / 22
      };
      if (!pointInPolygon(candidate, polygon)) {
        continue;
      }
      const clearance = polygonClearance(candidate, polygon);
      if (clearance > bestClearance) {
        bestPoint = candidate;
        bestClearance = clearance;
      }
    }
  }
  return bestPoint ?? fallback;
}

function characterUnits(character: string): number {
  return /[\u0000-\u00ff]/.test(character) ? 1 : 2;
}

function estimateSvgTextWidth(value: string, fontSize = 12): number {
  const plain = plainSvgMathText(value);
  return (
    Array.from(plain).reduce(
      (total, character) => total + characterUnits(character),
      0
    ) *
    fontSize *
    0.56
  );
}

function avoidPointLabelCollisions<
  T extends {
    labelLines: string[];
    labelX: number;
    labelY: number;
    labelAnchor: TextAnchor;
  }
>(
  points: T[],
  bounds: { left: number; right: number; top: number; bottom: number }
): T[] {
  const placed: Array<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }> = [];

  return points.map((point) => {
    if (!point.labelLines.length) {
      return point;
    }
    const width = Math.max(
      ...point.labelLines.map((line) => estimateSvgTextWidth(line))
    );
    const labelLeft =
      point.labelAnchor === "end"
        ? point.labelX - width
        : point.labelAnchor === "middle"
          ? point.labelX - width / 2
          : point.labelX;
    const labelRight = labelLeft + width;
    const candidates = [
      point.labelY,
      point.labelY + 26,
      point.labelY - 26,
      point.labelY + 52,
      point.labelY - 52
    ].map((value) =>
      clamp(value, bounds.top + 12, bounds.bottom - 10)
    );
    let labelY = candidates[0] ?? point.labelY;
    for (const candidate of candidates) {
      const box = {
        left: labelLeft,
        right: labelRight,
        top: candidate - 12,
        bottom: candidate + 5
      };
      const overlaps = placed.some(
        (existing) =>
          box.left < existing.right + 6 &&
          box.right > existing.left - 6 &&
          box.top < existing.bottom + 4 &&
          box.bottom > existing.top - 4
      );
      if (!overlaps) {
        labelY = candidate;
        placed.push(box);
        break;
      }
    }
    return {
      ...point,
      labelY
    };
  });
}

function avoidAreaLabelCollisions<
  T extends {
    labelLines: string[];
    valueLines: string[];
    labelX: number;
    labelY: number;
    width: number;
    height: number;
    isInterval: boolean;
  }
>(
  areas: T[],
  bounds: { left: number; right: number; top: number; bottom: number }
): T[] {
  const placed: Array<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }> = [];

  return areas.map((area) => {
    if (
      area.isInterval ||
      !area.labelLines.length ||
      area.width < 34 ||
      area.height < 22
    ) {
      return area;
    }
    const lines = [
      ...area.labelLines,
      ...(area.height >= 46 ? area.valueLines : [])
    ];
    const lineWidth = Math.max(
      ...lines.map((line) => estimateSvgTextWidth(line))
    );
    const boxHeight = Math.max(16, lines.length * 16 + 4);
    const candidates: Array<[number, number]> = [
      [area.labelX, area.labelY],
      [area.labelX, area.labelY + 30],
      [area.labelX, area.labelY - 30],
      [area.labelX, area.labelY + 54],
      [area.labelX, area.labelY - 54]
    ];
    let labelX = area.labelX;
    let labelY = area.labelY;
    for (const [rawX, rawY] of candidates) {
      const candidateX = clamp(
        rawX,
        bounds.left + lineWidth / 2,
        bounds.right - lineWidth / 2
      );
      const candidateY = clamp(
        rawY,
        bounds.top + boxHeight / 2,
        bounds.bottom - boxHeight / 2
      );
      const box = {
        left: candidateX - lineWidth / 2,
        right: candidateX + lineWidth / 2,
        top: candidateY - boxHeight / 2,
        bottom: candidateY + boxHeight / 2
      };
      const overlaps = placed.some(
        (existing) =>
          box.left < existing.right + 8 &&
          box.right > existing.left - 8 &&
          box.top < existing.bottom + 5 &&
          box.bottom > existing.top - 5
      );
      if (!overlaps) {
        labelX = candidateX;
        labelY = candidateY;
        placed.push(box);
        break;
      }
    }
    return {
      ...area,
      labelX,
      labelY
    };
  });
}

function wrapSvgText(
  value: string,
  maxUnits: number,
  maxLines: number
): string[] {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) {
    return [];
  }
  const lines: string[] = [];
  let current = "";
  let units = 0;
  for (const character of Array.from(text)) {
    const nextUnits = characterUnits(character);
    if (current && units + nextUnits > maxUnits) {
      lines.push(current.trim());
      current = character;
      units = nextUnits;
      if (lines.length === maxLines) {
        break;
      }
    } else {
      current += character;
      units += nextUnits;
    }
  }
  if (lines.length < maxLines && current.trim()) {
    lines.push(current.trim());
  }
  return lines;
}

function axisLabel(value: number): string {
  if (Math.abs(value) >= 10000) {
    return `${(value / 1000).toFixed(0)}k`;
  }
  if (Math.abs(value) >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(Math.abs(value) < 10 ? 1 : 0);
}

function patternId(panel: ChartPanel, areaItem: ChartArea): string {
  return `${props.chartId}-${panel.id}-${areaItem.id}-pattern`;
}

function objectKey(panelId: string, type: "line" | "point", id: string): string {
  return `${panelId}::${type}::${id}`;
}

function isActiveObject(key: string): boolean {
  return props.activeObjectId === key;
}

function isActiveArea(areaId: string): boolean {
  return props.activeAreaId === areaId;
}
</script>

<template>
  <div ref="host" class="economic-chart">
    <figure
      v-for="panel in preparedPanels"
      :key="panel.id"
      class="chart-panel"
    >
      <figcaption v-if="panel.title">{{ panel.title }}</figcaption>
      <svg
        :viewBox="`0 0 ${chartWidth} ${chartHeight}`"
        role="img"
        :aria-labelledby="`${chartId}-${panel.id}-title`"
        preserveAspectRatio="xMidYMid meet"
      >
        <title :id="`${chartId}-${panel.id}-title`">
          {{ panel.title ?? "交互经济学图形" }}
        </title>
        <desc>
          {{ panel.xLabel }}与{{ panel.yLabel }}的关系图。可点击曲线、关键点或面积查看说明。
        </desc>

        <defs>
          <clipPath :id="panel.clipId" clipPathUnits="userSpaceOnUse">
            <rect
              :x="margin.left"
              :y="margin.top"
              :width="plotRight - margin.left"
              :height="plotBottom - margin.top"
            />
          </clipPath>
          <pattern
            v-for="areaItem in panel.areaPaths.filter((item) => item.pattern === 'diagonal')"
            :id="patternId(panel, areaItem)"
            :key="`${panel.id}-${areaItem.id}-diagonal`"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <rect width="8" height="8" :fill="areaItem.fill" fill-opacity="0.35" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              :stroke="areaItem.stroke ?? areaItem.fill"
              stroke-width="2"
            />
          </pattern>
          <pattern
            v-for="areaItem in panel.areaPaths.filter((item) => item.pattern === 'dots')"
            :id="patternId(panel, areaItem)"
            :key="`${panel.id}-${areaItem.id}-dots`"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="8" :fill="areaItem.fill" fill-opacity="0.3" />
            <circle cx="2" cy="2" r="1.4" :fill="areaItem.stroke ?? areaItem.fill" />
          </pattern>
        </defs>

        <g class="chart-grid" aria-hidden="true">
          <line
            v-for="tick in panel.yTicks"
            :key="`${panel.id}-yg-${tick}`"
            :x1="margin.left"
            :x2="plotRight"
            :y1="panel.y(tick)"
            :y2="panel.y(tick)"
          />
          <line
            v-for="tick in panel.xTicks"
            :key="`${panel.id}-xg-${tick}`"
            :x1="panel.x(tick)"
            :x2="panel.x(tick)"
            :y1="margin.top"
            :y2="plotBottom"
          />
        </g>

        <g class="chart-axes" aria-hidden="true">
          <line
            :x1="margin.left"
            :x2="plotRight"
            :y1="plotBottom"
            :y2="plotBottom"
          />
          <line
            :x1="margin.left"
            :x2="margin.left"
            :y1="margin.top"
            :y2="plotBottom"
          />
          <text
            v-for="tick in panel.xTicks"
            :key="`${panel.id}-xt-${tick}`"
            :x="panel.x(tick)"
            :y="plotBottom + 18"
            text-anchor="middle"
          >
            {{ axisLabel(tick) }}
          </text>
          <text
            v-for="tick in panel.yTicks"
            :key="`${panel.id}-yt-${tick}`"
            :x="margin.left - 12"
            :y="panel.y(tick) + 4"
            text-anchor="end"
          >
            {{ axisLabel(tick) }}
          </text>
          <text
            class="axis-name axis-name-x"
            :x="(margin.left + plotRight) / 2"
            :y="chartHeight - 5"
            text-anchor="middle"
          >
            <tspan
              v-for="(seg, idx) in parseSvgMath(panel.xLabel)"
              :key="`xl-${idx}`"
              :class="[
                seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                seg.role !== 'plain' && !seg.italic ? 'upright' : ''
              ]"
              :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
              :font-size="seg.fontSize"
              :dy="seg.dy"
            >{{ seg.text }}</tspan>
          </text>
          <text
            class="axis-name axis-name-y"
            x="10"
            y="14"
            text-anchor="start"
          >
            <tspan
              v-for="(seg, idx) in parseSvgMath(panel.yLabel)"
              :key="`yl-${idx}`"
              :class="[
                seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                seg.role !== 'plain' && !seg.italic ? 'upright' : ''
              ]"
              :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
              :font-size="seg.fontSize"
              :dy="seg.dy"
            >{{ seg.text }}</tspan>
          </text>
        </g>

        <g :clip-path="`url(#${panel.clipId})`" class="area-shape-layer">
          <g
            v-for="areaItem in panel.areaPaths"
            :key="`${panel.id}-${areaItem.id}`"
            class="area-object"
            :class="{ active: isActiveArea(areaItem.id) }"
            :data-chart-object="`${panel.id}::area::${areaItem.id}`"
            :data-chart-shape="areaItem.id"
            data-chart-object-kind="area"
            role="button"
            tabindex="0"
            :aria-label="`${areaItem.label}，${areaItem.valueText}`"
            :aria-pressed="isActiveArea(areaItem.id)"
            @click.stop="emit('selectArea', areaItem, panel.id)"
            @keydown.enter.prevent="emit('selectArea', areaItem, panel.id)"
            @keydown.space.prevent="emit('selectArea', areaItem, panel.id)"
          >
            <path
              :d="areaItem.d"
              class="area-shape"
              :fill="
                areaItem.pattern && areaItem.pattern !== 'solid'
                  ? `url(#${patternId(panel, areaItem)})`
                  : areaItem.fill
              "
              :stroke="areaItem.stroke ?? areaItem.fill"
            />
            <circle
              :cx="areaItem.anchorX"
              :cy="areaItem.anchorY"
              r="1.5"
              fill="transparent"
              pointer-events="none"
              data-chart-leader-anchor
            />
          </g>
        </g>

        <g class="guide-layer" :clip-path="`url(#${panel.clipId})`" aria-hidden="true">
          <template v-for="guide in panel.guideObjects" :key="`${panel.id}-${guide.id}`">
            <line
              v-if="guide.kind === 'x'"
              :x1="panel.x(guide.value)"
              :x2="panel.x(guide.value)"
              :y1="margin.top"
              :y2="plotBottom"
              :stroke="guide.color ?? 'currentColor'"
              :class="{ dashed: guide.dashed }"
            />
            <line
              v-else
              :x1="margin.left"
              :x2="plotRight"
              :y1="panel.y(guide.value)"
              :y2="panel.y(guide.value)"
              :stroke="guide.color ?? 'currentColor'"
              :class="{ dashed: guide.dashed }"
            />
            <text
              v-if="guide.label"
              :x="guide.labelX"
              :y="guide.labelY"
              :text-anchor="guide.labelAnchor"
              class="guide-label"
            >
              <tspan
                v-for="(seg, idx) in parseSvgMath(guide.label)"
                :key="`gl-${idx}`"
                :class="[
                  seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                  seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                ]"
                :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                :font-size="seg.fontSize"
                :dy="seg.dy"
              >{{ seg.text }}</tspan>
            </text>
          </template>
        </g>

        <g class="series-layer">
          <g
            v-for="series in panel.seriesPaths.filter((item) => showGhost || !item.ghost)"
            :key="`${panel.id}-${series.id}`"
            class="series-object"
            :class="{
              ghost: series.ghost,
              active: isActiveObject(objectKey(panel.id, 'line', series.id))
            }"
            :data-chart-object="objectKey(panel.id, 'line', series.id)"
            :data-chart-shape="series.id"
            :data-series-id="series.id"
            :data-chart-object-kind="series.ghost ? undefined : 'line'"
            :role="series.ghost ? undefined : 'button'"
            :tabindex="series.ghost ? undefined : 0"
            :aria-pressed="series.ghost ? undefined : isActiveObject(objectKey(panel.id, 'line', series.id))"
            :aria-label="
              series.ghost ? undefined : `${series.label}，点击查看曲线说明`
            "
            @click.stop="
              !series.ghost &&
                emit('selectObject', objectKey(panel.id, 'line', series.id), 'line', panel.id)
            "
            @keydown.enter.prevent="
              !series.ghost &&
                emit('selectObject', objectKey(panel.id, 'line', series.id), 'line', panel.id)
            "
            @keydown.space.prevent="
              !series.ghost &&
                emit('selectObject', objectKey(panel.id, 'line', series.id), 'line', panel.id)
            "
          >
            <path
              v-if="!series.ghost"
              :d="series.d"
              class="series-hit"
              :clip-path="`url(#${panel.clipId})`"
            />
            <circle
              v-if="!series.ghost"
              :cx="series.anchorX"
              :cy="series.anchorY"
              r="1.5"
              fill="transparent"
              pointer-events="none"
              data-chart-leader-anchor
            />
            <path
              :d="series.d"
              class="series-line"
              :class="{ ghost: series.ghost, dashed: series.dashed }"
              :stroke="series.color ?? 'var(--forest)'"
              :stroke-width="series.width ?? 2.6"
              :clip-path="`url(#${panel.clipId})`"
            />
          </g>
        </g>

        <g class="point-layer" :clip-path="`url(#${panel.clipId})`">
          <g
            v-for="point in panel.pointObjects"
            :key="point.key"
            class="point-object"
            :class="{ active: isActiveObject(point.key) }"
            :data-chart-object="point.key"
            :data-chart-shape="point.objectId"
            data-chart-object-kind="point"
            role="button"
            tabindex="0"
            :aria-pressed="isActiveObject(point.key)"
            :aria-label="`${point.label ?? '关键点'}，点击查看坐标说明`"
            @click.stop="
              emit('selectObject', point.key, 'point', panel.id)
            "
            @keydown.enter.prevent="
              emit('selectObject', point.key, 'point', panel.id)
            "
            @keydown.space.prevent="
              emit('selectObject', point.key, 'point', panel.id)
            "
          >
            <circle
              class="point-hit"
              :cx="point.px"
              :cy="point.py"
              r="13"
            />
            <circle
              :cx="point.anchorX"
              :cy="point.anchorY"
              r="1.5"
              fill="transparent"
              pointer-events="none"
              data-chart-leader-anchor
            />
            <rect
              v-if="point.shape === 'square'"
              class="point-mark"
              :x="point.px - 5"
              :y="point.py - 5"
              width="10"
              height="10"
              rx="1.5"
              :fill="point.color ?? 'var(--ink)'"
            />
            <polygon
              v-else-if="point.shape === 'diamond'"
              class="point-mark"
              :points="`${point.px},${point.py - 6} ${point.px + 6},${point.py} ${point.px},${point.py + 6} ${point.px - 6},${point.py}`"
              :fill="point.color ?? 'var(--ink)'"
            />
            <circle
              v-else
              class="point-mark"
              :cx="point.px"
              :cy="point.py"
              r="5.5"
              :fill="point.color ?? 'var(--ink)'"
            />
          </g>
        </g>

        <g v-if="showLabels" class="area-label-layer">
          <g
            v-for="areaItem in panel.areaPaths"
            :key="`${panel.id}-${areaItem.id}-label`"
            class="area-label"
            :class="{ active: isActiveArea(areaItem.id) }"
            :transform="`translate(${areaItem.labelX} ${areaItem.labelY})`"
          >
            <template v-if="areaItem.width >= 34 && areaItem.height >= 22">
              <text
                v-for="(line, index) in areaItem.labelLines"
                :key="`name-${index}`"
                :y="
                  -(
                    (areaItem.labelLines.length +
                      (areaItem.height >= 46 ? areaItem.valueLines.length : 0) -
                      1) *
                    8
                  ) +
                  index * 16
                "
                text-anchor="middle"
                class="area-name"
              >
                <tspan
                  v-for="(seg, idx) in parseSvgMath(line)"
                  :key="`al-${index}-${idx}`"
                  :class="[
                    seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                    seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                  ]"
                  :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                  :font-size="seg.fontSize"
                  :dy="seg.dy"
                >{{ seg.text }}</tspan>
              </text>
              <text
                v-for="(line, index) in areaItem.height >= 46 ? areaItem.valueLines : []"
                :key="`value-${index}`"
                :y="
                  -(
                    (areaItem.labelLines.length +
                      areaItem.valueLines.length -
                      1) *
                    8
                  ) +
                  (areaItem.labelLines.length + index) * 16
                "
                text-anchor="middle"
                class="area-value"
              >
                <tspan
                  v-for="(seg, idx) in parseSvgMath(line)"
                  :key="`av-${index}-${idx}`"
                  :class="[
                    seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                    seg.role !== 'plain' && !seg.italic ? 'upright' : ''
                  ]"
                  :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
                  :font-size="seg.fontSize"
                  :dy="seg.dy"
                >{{ seg.text }}</tspan>
              </text>
            </template>
          </g>
        </g>

        <g v-if="showLabels" class="point-label-layer" :clip-path="`url(#${panel.clipId})`">
          <text
            v-for="point in panel.pointObjects.filter(
              (item) =>
                item.labelLines.length &&
                (isActiveObject(item.key) ||
                  (panel.pointObjects.length <= 2 &&
                    panel.areaPaths.length === 0))
            )"
            :key="`${point.key}-label`"
            :x="point.labelX"
            :y="point.labelY"
            :text-anchor="point.labelAnchor"
            class="point-label"
          >
            <tspan
              v-for="(seg, idx) in parseSvgMathMultiline(point.labelLines, 13)"
              :key="`${point.key}-${idx}`"
              :x="seg.lineStart ? point.labelX : undefined"
              :dy="seg.dy"
              :class="[
                seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                seg.role !== 'plain' && !seg.italic ? 'upright' : ''
              ]"
              :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
              :font-size="seg.fontSize"
            >{{ seg.text }}</tspan>
          </text>
        </g>

        <g v-if="showLabels" class="annotation-layer" :clip-path="`url(#${panel.clipId})`">
          <text
            v-for="annotation in panel.annotationObjects"
            :key="`${panel.id}-${annotation.id}`"
            :x="annotation.x"
            :y="annotation.y"
            :text-anchor="annotation.anchor"
            :fill="annotation.color ?? 'var(--ink-soft)'"
          >
            <tspan
              v-for="(seg, idx) in parseSvgMathMultiline(annotation.lines, 13)"
              :key="`${annotation.id}-${idx}`"
              :x="seg.lineStart ? annotation.x : undefined"
              :dy="seg.dy"
              :class="[
                seg.role !== 'plain' ? `svg-math-${seg.role}` : '',
                seg.role !== 'plain' && !seg.italic ? 'upright' : ''
              ]"
              :font-style="seg.italic ? 'italic' : seg.role === 'plain' ? undefined : 'normal'"
              :font-size="seg.fontSize"
            >{{ seg.text }}</tspan>
          </text>
        </g>

        <g class="active-outline-layer" :clip-path="`url(#${panel.clipId})`">
          <path
            v-for="areaItem in panel.areaPaths.filter((item) => isActiveArea(item.id))"
            :key="`${panel.id}-${areaItem.id}-active`"
            :d="areaItem.d"
            class="active-area-outline"
          />
        </g>
      </svg>
    </figure>
  </div>
</template>

<style scoped>
.economic-chart {
  display: grid;
  gap: 10px;
}

.chart-panel {
  min-width: 0;
  margin: 0;
  animation: chart-panel-in 280ms var(--ease-out) both;
}

@keyframes chart-panel-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}

.chart-panel figcaption {
  padding: 0 2px 6px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 650;
}

.chart-panel svg {
  overflow: hidden;
  width: 100%;
  height: auto;
  min-height: 250px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.chart-grid line {
  stroke: rgba(24, 24, 27, 0.075);
  stroke-width: 1;
}

.chart-axes line {
  stroke: var(--ink);
  stroke-width: 1.2;
}

.chart-axes text,
.guide-label,
.annotation-layer text {
  fill: var(--muted);
  font-family: var(--font-sans);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.axis-name {
  fill: var(--ink-soft);
  font-size: 12px;
  font-weight: 650;
}

.guide-layer line {
  stroke-width: 1.1;
  opacity: 0.68;
}

.guide-layer line.dashed {
  stroke-dasharray: 4 4;
}

.series-object {
  cursor: pointer;
  outline: none;
}

.series-object.ghost {
  cursor: default;
  pointer-events: none;
}

.series-line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition:
    stroke-width 140ms ease,
    opacity 140ms ease;
}

.series-line.dashed {
  stroke-dasharray: 6 5;
}

.series-line.ghost {
  opacity: 0.2;
}

.series-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 17;
  pointer-events: stroke;
}

.series-object:hover .series-line,
.series-object:focus-visible .series-line,
.series-object.active .series-line {
  stroke-width: 4.2;
  filter: drop-shadow(0 2px 3px rgba(22, 30, 26, 0.14));
}

.series-object:focus-visible .series-line {
  filter: drop-shadow(0 0 3px rgba(24, 24, 27, 0.35));
}

.area-object {
  cursor: pointer;
  outline: none;
}

.area-shape {
  stroke-opacity: 0.55;
  stroke-width: 1.2;
  transition:
    fill-opacity 120ms ease,
    stroke 120ms ease,
    stroke-width 120ms ease;
}

.area-object:hover .area-shape,
.area-object:focus-visible .area-shape,
.area-object.active .area-shape {
  stroke: var(--ink);
  stroke-opacity: 1;
  stroke-width: 2.8;
  filter: drop-shadow(0 2px 4px rgba(22, 30, 26, 0.12));
}

.area-object:focus-visible .area-shape {
  filter: drop-shadow(0 0 3px rgba(24, 35, 31, 0.3));
}

.active-area-outline {
  fill: none;
  stroke: var(--ink);
  stroke-linejoin: round;
  stroke-width: 3;
  pointer-events: none;
}

.area-label {
  pointer-events: none;
}

.area-label text {
  paint-order: stroke;
  stroke: rgba(255, 254, 253, 0.94);
  stroke-linejoin: round;
  stroke-width: 3px;
}

.area-label .area-name {
  fill: var(--ink-soft);
  font-size: 12px;
  font-weight: 700;
}

.area-label .area-value {
  fill: var(--ink);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.area-label.active .area-name,
.area-label.active .area-value {
  fill: var(--ink);
}

.point-object {
  cursor: pointer;
  outline: none;
}

.point-hit {
  fill: transparent;
}

.point-mark {
  stroke: #ffffff;
  stroke-width: 1.8;
  transition:
    r 120ms ease,
    stroke-width 120ms ease;
}

.point-object:hover .point-mark,
.point-object:focus-visible .point-mark,
.point-object.active .point-mark {
  stroke: var(--ink);
  stroke-width: 2.6;
  filter: drop-shadow(0 2px 5px rgba(22, 30, 26, 0.18));
}

.point-label {
  fill: var(--ink-soft);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 650;
  paint-order: stroke;
  pointer-events: none;
  stroke: rgba(255, 255, 255, 0.94);
  stroke-linejoin: round;
  stroke-width: 3px;
}

.annotation-layer text {
  fill: var(--ink-soft);
  font-size: 12px;
}

.svg-math-var,
.svg-math-sub,
.svg-math-sup {
  font-family: "KaTeX_Math", "Cambria Math", "Times New Roman", Georgia, serif;
}

.svg-math-sub.upright,
.svg-math-sup.upright {
  font-family: "KaTeX_Main", "Cambria Math", "Times New Roman", Georgia, serif;
}

@media (max-width: 720px) {
  .chart-panel svg {
    min-height: 0;
  }
}
</style>
