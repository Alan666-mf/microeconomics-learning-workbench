<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch,
  type CSSProperties
} from "vue";
import type { ChartObjectExplanation } from "@/content/chartObjects";
import AppIcon from "./AppIcon.vue";
import FormulaText from "./FormulaText.vue";
import RichMathText from "./RichMathText.vue";

const props = withDefaults(
  defineProps<{
    explanations: ChartObjectExplanation[];
    modelValue: string;
    id?: string;
    minimal?: boolean;
  }>(),
  {
    minimal: false
  }
);

const emit = defineEmits<{
  close: [];
}>();

const generatedId = useId();
const inspectorId = computed(() => props.id ?? `${generatedId}-inspector`);
const titleId = computed(() => `${inspectorId.value}-title`);
const active = computed(
  () =>
    props.explanations.find((item) => item.id === props.modelValue) ??
    props.explanations[0]
);
const kindLabel = computed(() => {
  if (active.value?.kind === "line") {
    return "曲线说明";
  }

  if (active.value?.kind === "point") {
    return "关键点说明";
  }

  if (active.value?.kind === "interval") {
    return "区间说明";
  }

  if (active.value?.kind === "formula") {
    return "公式说明";
  }

  if (active.value?.kind === "cell") {
    return "策略组合";
  }

  return "面积说明";
});
const inspectorElement = ref<HTMLElement>();
const position = ref<{ left: number; top: number } | null>(null);
const dragSize = ref<{ width: number; height: number } | null>(null);
const leaderPath = ref<{
  d: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
} | null>(null);
const inspectorStyle = computed<CSSProperties | undefined>(() =>
  position.value
    ? {
        position: "fixed",
        zIndex: 80,
        left: `${position.value.left}px`,
        top: `${position.value.top}px`,
        right: "auto",
        ...(dragSize.value
          ? {
              width: `${dragSize.value.width}px`,
              height: `${dragSize.value.height}px`,
              maxHeight: `${dragSize.value.height}px`
            }
          : {})
      }
    : undefined
);
let dragOffset = { x: 0, y: 0 };
let dragging = false;
let leaderFrame = 0;
let resizeObserver: ResizeObserver | undefined;
let mutationObserver: MutationObserver | undefined;

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape") {
    emit("close");
  }
}

function closeOnOutsidePointer(event: PointerEvent) {
  const target = event.target;
  if (target instanceof Node && !inspectorElement.value?.contains(target)) {
    emit("close");
  }
}

function startDrag(event: PointerEvent) {
  const target = event.target as HTMLElement;
  const element = inspectorElement.value;

  if (
    event.button !== 0 ||
    !element ||
    target.closest("button, a, input, select, textarea, summary")
  ) {
    return;
  }

  const elementBounds = element.getBoundingClientRect();
  position.value = {
    left: elementBounds.left,
    top: elementBounds.top
  };
  dragSize.value = {
    width: elementBounds.width,
    height: elementBounds.height
  };
  dragOffset = {
    x: event.clientX - elementBounds.left,
    y: event.clientY - elementBounds.top
  };
  dragging = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  scheduleLeaderUpdate();
  event.preventDefault();
}

function dragInspector(event: PointerEvent) {
  const element = inspectorElement.value;

  if (!dragging || !element) {
    return;
  }

  const elementBounds = element.getBoundingClientRect();
  const maxLeft = Math.max(8, window.innerWidth - elementBounds.width - 8);
  const maxTop = Math.max(8, window.innerHeight - elementBounds.height - 8);
  position.value = {
    left: Math.min(
      maxLeft,
      Math.max(8, event.clientX - dragOffset.x)
    ),
    top: Math.min(
      maxTop,
      Math.max(8, event.clientY - dragOffset.y)
    )
  };
  scheduleLeaderUpdate();
}

function stopDrag(event: PointerEvent) {
  if (!dragging) {
    return;
  }

  dragging = false;
  (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function nearestPointOnElement(element: HTMLElement, x: number, y: number) {
  const bounds = element.getBoundingClientRect();
  const insetX = Math.min(18, bounds.width / 3);
  const insetY = Math.min(18, bounds.height / 3);

  if (x < bounds.left) {
    return {
      x: bounds.left,
      y: clamp(y, bounds.top + insetY, bounds.bottom - insetY)
    };
  }

  if (x > bounds.right) {
    return {
      x: bounds.right,
      y: clamp(y, bounds.top + insetY, bounds.bottom - insetY)
    };
  }

  if (y < bounds.top) {
    return {
      x: clamp(x, bounds.left + insetX, bounds.right - insetX),
      y: bounds.top
    };
  }

  if (y > bounds.bottom) {
    return {
      x: clamp(x, bounds.left + insetX, bounds.right - insetX),
      y: bounds.bottom
    };
  }

  const distances = [
    { distance: x - bounds.left, x: bounds.left, y },
    { distance: bounds.right - x, x: bounds.right, y },
    { distance: y - bounds.top, x, y: bounds.top },
    { distance: bounds.bottom - y, x, y: bounds.bottom }
  ].sort((left, right) => left.distance - right.distance);

  return { x: distances[0].x, y: distances[0].y };
}

function geometryScreenPoint(
  svg: SVGSVGElement,
  x: number,
  y: number
): { x: number; y: number } {
  const matrix = svg.getScreenCTM();
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const screen = matrix ? point.matrixTransform(matrix) : point;
  return { x: screen.x, y: screen.y };
}

function pathInteriorPoint(
  path: SVGGeometryElement,
  svg: SVGSVGElement
): { x: number; y: number } | null {
  if (typeof path.isPointInFill !== "function") {
    return null;
  }
  const bounds = path.getBBox();
  if (bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }
  const center = {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2
  };
  let best: { x: number; y: number } | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let fallback: { x: number; y: number } | null = null;
  let fallbackDistance = Number.POSITIVE_INFINITY;
  const pad = Math.min(4, bounds.width * 0.08, bounds.height * 0.08);
  for (let row = 1; row < 12; row += 1) {
    for (let column = 1; column < 12; column += 1) {
      const candidate = {
        x: bounds.x + (bounds.width * column) / 12,
        y: bounds.y + (bounds.height * row) / 12
      };
      if (!path.isPointInFill(candidate as DOMPoint)) {
        continue;
      }
      const distance = Math.hypot(
        candidate.x - center.x,
        candidate.y - center.y
      );
      if (distance < fallbackDistance) {
        fallback = candidate;
        fallbackDistance = distance;
      }
      const strictlyInside =
        pad > 0 &&
        path.isPointInFill({ x: candidate.x - pad, y: candidate.y } as DOMPoint) &&
        path.isPointInFill({ x: candidate.x + pad, y: candidate.y } as DOMPoint) &&
        path.isPointInFill({ x: candidate.x, y: candidate.y - pad } as DOMPoint) &&
        path.isPointInFill({ x: candidate.x, y: candidate.y + pad } as DOMPoint);
      if (strictlyInside && distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
  }
  const chosen = best ?? fallback;
  return chosen ? geometryScreenPoint(svg, chosen.x, chosen.y) : null;
}

function sourceAnchorPoint(source: Element): { x: number; y: number } | null {
  const explicitAnchor = source.querySelector("[data-chart-leader-anchor]");
  const anchor = explicitAnchor ?? source;
  const bounds = anchor.getBoundingClientRect();
  if (explicitAnchor) {
    return {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2
    };
  }

  const svg =
    anchor instanceof SVGGraphicsElement ? anchor.ownerSVGElement : null;
  if (svg && anchor instanceof SVGCircleElement) {
    return geometryScreenPoint(
      svg,
      anchor.cx.baseVal.value,
      anchor.cy.baseVal.value
    );
  }
  if (
    svg &&
    typeof SVGGeometryElement !== "undefined" &&
    anchor instanceof SVGGeometryElement
  ) {
    const fill = window.getComputedStyle(anchor).fill;
    if (fill !== "none" && typeof anchor.isPointInFill === "function") {
      const interior = pathInteriorPoint(anchor, svg);
      if (interior) {
        return interior;
      }
    }
    if (typeof anchor.getTotalLength === "function") {
      const total = anchor.getTotalLength();
      if (total > 0) {
        const point = anchor.getPointAtLength(total / 2);
        return geometryScreenPoint(svg, point.x, point.y);
      }
    }
  }

  if (bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }
  return {
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2
  };
}

function updateLeader() {
  const inspector = inspectorElement.value;
  const objectId = active.value?.id;
  const frame =
    inspector?.closest(".chart-frame") ??
    inspector?.closest(".chart-stage, .chart-card")?.querySelector(".chart-frame");

  if (!inspector || !objectId || !frame) {
    leaderPath.value = null;
    return;
  }

  const source =
    frame.querySelector<SVGGraphicsElement>(
      `[data-chart-object="${objectId}"] [data-chart-leader-anchor]`
    ) ??
    frame.querySelector<SVGGraphicsElement>(
      `[data-chart-object="${objectId}"]`
    );
  if (!source) {
    leaderPath.value = null;
    return;
  }

  const anchor = sourceAnchorPoint(source);
  if (!anchor) {
    leaderPath.value = null;
    return;
  }
  const startX = anchor.x;
  const startY = anchor.y;
  const end = nearestPointOnElement(inspector, startX, startY);
  const horizontal = Math.abs(end.x - startX) >= Math.abs(end.y - startY);
  const span = horizontal ? end.x - startX : end.y - startY;
  const bend = Math.min(72, Math.max(20, Math.abs(span) * 0.45));
  const verticalOffset = !horizontal && Math.abs(end.x - startX) < 2 ? 4 : 0;
  const horizontalOffset = horizontal && Math.abs(end.y - startY) < 2 ? 4 : 0;
  const d = horizontal
    ? `M ${startX} ${startY} C ${startX + Math.sign(span) * bend} ${
        startY - horizontalOffset
      }, ${end.x - Math.sign(span) * bend} ${end.y + horizontalOffset}, ${end.x} ${end.y}`
    : `M ${startX} ${startY} C ${startX + verticalOffset} ${
        startY + Math.sign(span) * bend
      }, ${end.x - verticalOffset} ${end.y - Math.sign(span) * bend}, ${end.x} ${end.y}`;

  leaderPath.value = {
    d,
    startX,
    startY,
    endX: end.x,
    endY: end.y
  };
}

function scheduleLeaderUpdate() {
  window.cancelAnimationFrame(leaderFrame);
  leaderFrame = window.requestAnimationFrame(updateLeader);
}

onMounted(() => {
  void nextTick(() => {
    scheduleLeaderUpdate();
  });
  window.addEventListener("keydown", closeOnEscape);
  window.addEventListener("pointerdown", closeOnOutsidePointer, true);
  window.addEventListener("resize", scheduleLeaderUpdate);
  window.addEventListener("scroll", scheduleLeaderUpdate, { passive: true });
  resizeObserver = new ResizeObserver(scheduleLeaderUpdate);
  if (inspectorElement.value) {
    resizeObserver.observe(inspectorElement.value);
    const frame =
      inspectorElement.value.closest(".chart-stage, .chart-card")?.querySelector(".chart-frame") ??
      inspectorElement.value.closest(".chart-frame");
    if (frame) {
      resizeObserver.observe(frame);
      mutationObserver = new MutationObserver(scheduleLeaderUpdate);
      mutationObserver.observe(frame, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          "d",
          "cx",
          "cy",
          "x",
          "y",
          "points",
          "transform",
          "viewBox"
        ]
      });
    }
  }
});

onBeforeUnmount(() => {
  window.cancelAnimationFrame(leaderFrame);
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
  window.removeEventListener("keydown", closeOnEscape);
  window.removeEventListener("pointerdown", closeOnOutsidePointer, true);
  window.removeEventListener("resize", scheduleLeaderUpdate);
  window.removeEventListener("scroll", scheduleLeaderUpdate);
});

watch(
  () => active.value?.id,
  () => {
    void nextTick(() => {
      updateLeader();
      scheduleLeaderUpdate();
    });
  }
);
</script>

<template>
  <section
    v-if="active"
    ref="inspectorElement"
    :id="inspectorId"
    class="chart-inspector"
    :class="{ 'is-minimal': minimal }"
    :data-tone="active.tone"
    :data-active-object="active.id"
    :style="inspectorStyle"
    role="dialog"
    aria-modal="false"
    :aria-labelledby="titleId"
    tabindex="-1"
    @keydown.esc.stop="emit('close')"
    @click.stop
  >
    <header
      class="inspector-header"
      title="拖动标题栏移动说明窗口"
      @pointerdown="startDrag"
      @pointermove="dragInspector"
      @pointerup="stopDrag"
      @pointercancel="stopDrag"
    >
      <div class="title-row">
        <div>
          <p class="inspector-kicker">
            <span class="drag-grip" aria-hidden="true">
              <span /><span /><span /><span /><span /><span />
            </span>
            {{ kindLabel }}
          </p>
          <h3 :id="titleId">{{ active.label }}</h3>
        </div>
        <button
          type="button"
          class="close-button"
          :aria-label="`关闭${active.label}详情`"
          @click="emit('close')"
        >
          <AppIcon name="close" :size="16" />
        </button>
      </div>
      <div v-if="!minimal" class="metric-row" aria-live="polite">
        <span>{{ active.metricLabel }}</span>
        <strong><RichMathText :text="active.valueText" /></strong>
      </div>
    </header>

    <div class="inspector-body">
      <p class="summary"><RichMathText :text="active.summary" /></p>

      <section
        v-if="active.formula && !minimal"
        class="formula-block"
        :aria-label="`${active.label}公式`"
      >
        <div class="formula-label">
          <span>公式</span>
          <strong>{{ active.formula.label }}</strong>
        </div>
        <FormulaText
          class="formula-symbolic"
          :formula-id="active.formula.formulaId"
          :tex="active.formula.tex"
          :label="active.formula.label"
          display
        />
        <details v-if="active.formula.substitutionTex" class="inspector-details">
          <summary>
            <AppIcon class="summary-icon" name="chevron-right" :size="12" />
            代入当前参数
          </summary>
          <div class="details-body">
            <div class="formula-substitution">
              <FormulaText
                :tex="active.formula.substitutionTex"
                :label="`${active.label}的数值代入`"
                display
              />
              <FormulaText
                v-if="active.formula.resultTex"
                class="formula-result"
                :tex="active.formula.resultTex"
                :label="`${active.label}的计算结果`"
                display
              />
            </div>
          </div>
        </details>
        <p v-if="active.formula.note" class="formula-note">
          <RichMathText :text="active.formula.note" />
        </p>
      </section>

      <details v-if="!minimal && active.secondaryFormula" class="inspector-details">
        <summary>
          <AppIcon class="summary-icon" name="chevron-right" :size="12" />
          查看等价表达式
        </summary>
        <div class="details-body">
          <div class="formula-label">
            <span>等价表达式</span>
            <strong>{{ active.secondaryFormula.label }}</strong>
          </div>
          <FormulaText
            class="formula-symbolic"
            :formula-id="active.secondaryFormula.formulaId"
            :tex="active.secondaryFormula.tex"
            :label="active.secondaryFormula.label"
            display
          />
          <div
            v-if="active.secondaryFormula.substitutionTex"
            class="formula-substitution"
          >
            <FormulaText
              :tex="active.secondaryFormula.substitutionTex"
              :label="`${active.secondaryFormula.label}的数值代入`"
              display
            />
            <FormulaText
              v-if="active.secondaryFormula.resultTex"
              class="formula-result"
              :tex="active.secondaryFormula.resultTex"
              :label="`${active.secondaryFormula.label}的计算结果`"
              display
            />
          </div>
          <p v-if="active.secondaryFormula.note" class="formula-note">
            <RichMathText :text="active.secondaryFormula.note" />
          </p>
        </div>
      </details>

      <details v-if="!minimal && active.relatedFormulas?.length" class="inspector-details">
        <summary>
          <AppIcon class="summary-icon" name="chevron-right" :size="12" />
          本图相关公式
        </summary>
        <div class="details-body related-formula-list">
          <article
            v-for="formula in active.relatedFormulas"
            :key="`${formula.label}-${formula.formulaId ?? formula.tex}`"
            class="related-formula"
          >
            <strong>{{ formula.label }}</strong>
            <FormulaText
              :formula-id="formula.formulaId"
              :tex="formula.tex"
              :label="formula.label"
              display
            />
            <p v-if="formula.note"><RichMathText :text="formula.note" /></p>
          </article>
        </div>
      </details>

      <details v-if="!minimal && (active.boundaries.length || active.symbols.length)" class="inspector-details">
        <summary>
          <AppIcon class="summary-icon" name="chevron-right" :size="12" />
          边界与变量
        </summary>
        <div class="details-body">
          <template v-if="active.boundaries.length">
            <h4>边界定义</h4>
            <ol class="boundary-list">
              <li v-for="boundary in active.boundaries" :key="boundary">
                <RichMathText :text="boundary" />
              </li>
            </ol>
          </template>
          <template v-if="active.symbols.length">
            <h4>变量说明</h4>
            <dl class="symbol-list">
              <div v-for="symbol in active.symbols" :key="symbol.symbolTex">
                <dt>
                  <FormulaText :tex="symbol.symbolTex" :label="symbol.meaning" />
                </dt>
                <dd>
                  <span><RichMathText :text="symbol.meaning" /></span>
                  <strong><RichMathText :text="symbol.valueText" /></strong>
                </dd>
              </div>
            </dl>
          </template>
        </div>
      </details>

      <p v-if="!minimal" class="insight"><RichMathText :text="active.insight" /></p>

      <details v-if="!minimal && active.caveat" class="inspector-details">
        <summary>
          <AppIcon class="summary-icon" name="chevron-right" :size="12" />
          常见误区
        </summary>
        <div class="details-body">
          <p class="caveat"><RichMathText :text="active.caveat" /></p>
        </div>
      </details>
    </div>
  </section>
  <Teleport to="body">
    <svg
      v-if="leaderPath"
      class="inspector-leader"
      :data-tone="active.tone"
      aria-hidden="true"
    >
      <path class="inspector-leader-line" :d="leaderPath.d" />
      <circle
        class="inspector-leader-halo"
        :cx="leaderPath.startX"
        :cy="leaderPath.startY"
        r="9"
      />
      <circle
        class="inspector-leader-dot"
        :cx="leaderPath.startX"
        :cy="leaderPath.startY"
        r="4.5"
      />
      <circle
        class="inspector-leader-dot end"
        :cx="leaderPath.endX"
        :cy="leaderPath.endY"
        r="3.2"
      />
    </svg>
  </Teleport>
</template>

<style scoped>
.chart-inspector {
  --tone: var(--forest);
  --tone-soft: var(--mint-pale);
  position: absolute;
  z-index: 20;
  top: 14px;
  right: 14px;
  display: grid;
  width: min(352px, calc(100% - 28px));
  max-height: calc(100% - 28px);
  overflow: hidden;
  grid-template-rows: auto minmax(0, 1fr);
  color: var(--ink);
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(12px);
  border: 1px solid var(--line-strong);
  border-top: 3px solid var(--tone);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
}

.chart-inspector.is-minimal {
  width: min(296px, calc(100% - 28px));
}

.chart-inspector.is-minimal .inspector-body {
  padding-top: 10px;
}

.inspector-leader {
  --leader-tone: var(--forest);
  position: fixed;
  z-index: 79;
  inset: 0;
  overflow: visible;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
}

.inspector-leader[data-tone="cs"],
.inspector-leader[data-tone="demand"] {
  --leader-tone: var(--demand);
}

.inspector-leader[data-tone="ps"],
.inspector-leader[data-tone="supply"] {
  --leader-tone: var(--supply);
}

.inspector-leader[data-tone="profit"] {
  --leader-tone: var(--profit);
}

.inspector-leader[data-tone="tax"] {
  --leader-tone: var(--tax);
}

.inspector-leader[data-tone="dwl"] {
  --leader-tone: var(--dwl);
}

.inspector-leader[data-tone="mr"] {
  --leader-tone: var(--coral);
}

.inspector-leader-line {
  fill: none;
  stroke: var(--leader-tone);
  stroke-width: 2.2;
  stroke-dasharray: 4 4;
  stroke-linecap: round;
  stroke-opacity: 0.62;
  filter: drop-shadow(0 1px 2px rgba(24, 24, 27, 0.14));
}

.inspector-leader-halo {
  fill: var(--leader-tone);
  fill-opacity: 0.18;
}

.inspector-leader-dot {
  fill: var(--leader-tone);
  stroke: #ffffff;
  stroke-width: 2;
  filter: drop-shadow(0 1px 3px rgba(24, 24, 27, 0.24));
}

.inspector-leader-dot.end {
  opacity: 0.92;
}

@media (prefers-reduced-motion: no-preference) {
  .chart-inspector {
    transform-origin: top right;
    animation: inspector-in 160ms ease-out both;
  }
}

@keyframes inspector-in {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
}

.chart-inspector[data-tone="cs"],
.chart-inspector[data-tone="demand"] {
  --tone: var(--demand);
  --tone-soft: var(--demand-soft);
}

.chart-inspector[data-tone="ps"],
.chart-inspector[data-tone="supply"] {
  --tone: var(--supply);
  --tone-soft: var(--supply-soft);
}

.chart-inspector[data-tone="budget"],
.chart-inspector[data-tone="neutral"] {
  --tone: var(--forest);
  --tone-soft: var(--mint-pale);
}

.chart-inspector[data-tone="profit"] {
  --tone: var(--profit);
  --tone-soft: var(--profit-soft);
}

.chart-inspector[data-tone="tax"] {
  --tone: var(--tax);
  --tone-soft: var(--tax-soft);
}

.chart-inspector[data-tone="dwl"] {
  --tone: var(--dwl);
  --tone-soft: var(--dwl-soft);
}

.inspector-header {
  position: sticky;
  z-index: 2;
  top: 0;
  padding: 12px 13px 10px;
  background: var(--paper-strong);
  border-bottom: 1px solid var(--line);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.inspector-header:active {
  cursor: grabbing;
}

.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.inspector-kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 2px;
  color: var(--tone);
  font-size: 12px;
  font-weight: 600;
}

.drag-grip {
  display: grid;
  width: 10px;
  grid-template-columns: repeat(2, 2px);
  gap: 2px;
}

.drag-grip span {
  width: 2px;
  height: 2px;
  background: currentColor;
  border-radius: 50%;
  opacity: 0.65;
}

h3 {
  margin: 0;
  font-size: 20px;
  line-height: 1.2;
  letter-spacing: -0.015em;
}

.close-button {
  display: grid;
  width: 32px;
  height: 32px;
  flex: none;
  place-items: center;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 22px;
  line-height: 1;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    transform 140ms ease;
}

.close-button:hover {
  color: var(--ink);
  background: var(--surface-muted);
  transform: rotate(4deg);
}

.close-button:active {
  scale: 0.94;
}

.metric-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
}

.metric-row span {
  color: var(--muted);
  font-size: 12px;
}

.metric-row strong {
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}

.inspector-body {
  display: grid;
  overflow-y: auto;
  gap: 10px;
  padding: 12px 14px 14px;
  scrollbar-width: thin;
}

.summary,
.insight {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.65;
}

.insight {
  padding: 10px 12px;
  background: var(--surface-muted);
  border-left: 3px solid var(--tone);
  border-radius: var(--radius-sm);
}

.formula-block {
  display: grid;
  min-width: 0;
  gap: 8px;
  padding: 12px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.formula-label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: var(--muted);
  font-size: 12px;
}

.formula-label span {
  color: var(--tone);
  font-weight: 700;
}

.formula-label strong {
  color: var(--ink-soft);
  font-size: 12px;
}

.formula-symbolic {
  padding: 8px 10px;
  background: #ffffff;
  border-left: 2px solid var(--tone);
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.formula-substitution {
  display: grid;
  min-width: 0;
  gap: 4px;
  padding: 8px 10px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.formula-substitution > span {
  color: var(--muted);
  font-size: 12px;
}

.formula-result {
  color: var(--ink);
  font-weight: 600;
}

.formula-note {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

.related-formula-list {
  gap: 8px;
}

.related-formula {
  display: grid;
  min-width: 0;
  gap: 4px;
  padding: 10px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.related-formula > strong {
  color: var(--tone);
  font-size: 12px;
}

.related-formula > p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.inspector-details {
  border-top: 1px solid var(--line);
}

.inspector-details:last-child {
  border-bottom: 1px solid var(--line);
}

.inspector-details summary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 2px;
  color: var(--ink-soft);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  list-style: none;
}

.inspector-details summary::-webkit-details-marker {
  display: none;
}

.summary-icon {
  color: var(--tone);
  opacity: 0.72;
  transition: transform 160ms ease;
}

.inspector-details[open] .summary-icon {
  transform: rotate(90deg);
}

.details-body {
  display: grid;
  gap: 8px;
  padding: 2px 0 10px;
  animation: details-in 150ms ease-out both;
}

@keyframes details-in {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
}

.details-body h4 {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.boundary-list {
  display: grid;
  gap: 4px;
  padding-left: 16px;
  margin: 0;
}

.boundary-list li {
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.55;
}

.symbol-list {
  display: grid;
  gap: 6px;
  margin: 0;
}

.symbol-list > div {
  display: grid;
  grid-template-columns: minmax(42px, auto) minmax(0, 1fr);
  gap: 8px;
  align-items: baseline;
}

.symbol-list dt {
  color: var(--tone);
}

.symbol-list dt :deep(.formula-text) {
  overflow: visible;
  max-width: none;
}

.symbol-list dd {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
}

.symbol-list dd span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.symbol-list dd strong {
  flex: none;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.caveat {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 720px) {
  .chart-inspector,
  .chart-inspector.is-minimal {
    position: static;
    width: 100%;
    max-height: none;
    margin-top: 10px;
  }

  .inspector-header {
    padding: 12px;
  }

  .inspector-body {
    overflow: visible;
    padding: 10px 12px 12px;
  }
}
</style>
