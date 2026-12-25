<script setup lang="ts">
import { computed } from "vue";
import type { TrafficSample } from "@/types/status";
import { formatRate, formatStatusTime } from "@/utils/statusFormat";

const props = defineProps<{
  samples: TrafficSample[];
}>();

const width = 860;
const height = 280;
const margin = { top: 18, right: 18, bottom: 34, left: 58 };
const chartWidth = width - margin.left - margin.right;
const chartHeight = height - margin.top - margin.bottom;

const visibleSamples = computed(() => props.samples.slice(-48));
const hasData = computed(() => visibleSamples.value.length > 1);
const maxRate = computed(() =>
  Math.max(
    1024,
    ...visibleSamples.value.flatMap((sample) => [
      sample.rxBps,
      sample.txBps
    ])
  )
);

const yTicks = computed(() =>
  [0, 0.5, 1].map((ratio) => maxRate.value * ratio)
);

function pointFor(sample: TrafficSample, index: number) {
  const total = Math.max(1, visibleSamples.value.length - 1);
  return {
    x: margin.left + (index / total) * chartWidth,
    y:
      margin.top +
      chartHeight -
      (Math.max(0, sample.rxBps) / maxRate.value) * chartHeight
  };
}

function txPointFor(sample: TrafficSample, index: number) {
  const total = Math.max(1, visibleSamples.value.length - 1);
  return {
    x: margin.left + (index / total) * chartWidth,
    y:
      margin.top +
      chartHeight -
      (Math.max(0, sample.txBps) / maxRate.value) * chartHeight
  };
}

function lineFor(key: "rx" | "tx") {
  if (!visibleSamples.value.length) {
    return "";
  }
  return visibleSamples.value
    .map((sample, index) => {
      const point =
        key === "rx" ? pointFor(sample, index) : txPointFor(sample, index);
      return `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    })
    .join(" ");
}

function areaFor(key: "rx" | "tx") {
  const line = lineFor(key);
  if (!line || !visibleSamples.value.length) {
    return "";
  }
  const last =
    key === "rx"
      ? pointFor(visibleSamples.value.at(-1)!, visibleSamples.value.length - 1)
      : txPointFor(
          visibleSamples.value.at(-1)!,
          visibleSamples.value.length - 1
        );
  return `${line} L ${last.x.toFixed(2)} ${(margin.top + chartHeight).toFixed(2)} L ${margin.left} ${(margin.top + chartHeight).toFixed(2)} Z`;
}

const rxLine = computed(() => lineFor("rx"));
const txLine = computed(() => lineFor("tx"));
const rxArea = computed(() => areaFor("rx"));
const txArea = computed(() => areaFor("tx"));
const firstSample = computed(() => visibleSamples.value[0]);
const lastSample = computed(() => visibleSamples.value.at(-1));
</script>

<template>
  <section class="traffic-card">
    <header>
      <div>
        <p>网络吞吐</p>
        <h2>实时带宽</h2>
      </div>
      <div class="traffic-legend">
        <span class="rx">入站 {{ formatRate(lastSample?.rxBps ?? 0) }}</span>
        <span class="tx">出站 {{ formatRate(lastSample?.txBps ?? 0) }}</span>
      </div>
    </header>
    <div class="traffic-chart">
      <svg
        :viewBox="`0 0 ${width} ${height}`"
        role="img"
        aria-label="最近十分钟网络吞吐曲线"
      >
        <defs>
          <linearGradient id="status-rx-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3c9b77" stop-opacity=".24" />
            <stop offset="100%" stop-color="#3c9b77" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="status-tx-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#5b83be" stop-opacity=".17" />
            <stop offset="100%" stop-color="#5b83be" stop-opacity="0" />
          </linearGradient>
        </defs>
        <g class="traffic-grid">
          <line
            v-for="tick in yTicks"
            :key="tick"
            :x1="margin.left"
            :x2="width - margin.right"
            :y1="
              margin.top +
              chartHeight -
              (tick / maxRate) * chartHeight
            "
            :y2="
              margin.top +
              chartHeight -
              (tick / maxRate) * chartHeight
            "
          />
        </g>
        <g class="traffic-axis">
          <text
            v-for="tick in yTicks"
            :key="`label-${tick}`"
            :x="margin.left - 10"
            :y="
              margin.top +
              chartHeight -
              (tick / maxRate) * chartHeight +
              4
            "
            text-anchor="end"
          >
            {{ formatRate(tick) }}
          </text>
          <text
            v-if="firstSample"
            :x="margin.left"
            :y="height - 8"
            text-anchor="start"
          >
            {{ formatStatusTime(firstSample.at) }}
          </text>
          <text
            v-if="lastSample"
            :x="width - margin.right"
            :y="height - 8"
            text-anchor="end"
          >
            {{ formatStatusTime(lastSample.at) }}
          </text>
        </g>
        <path v-if="hasData && rxArea" :d="rxArea" fill="url(#status-rx-area)" />
        <path v-if="hasData && txArea" :d="txArea" fill="url(#status-tx-area)" />
        <path v-if="hasData && txLine" class="traffic-line tx" :d="txLine" />
        <path v-if="hasData && rxLine" class="traffic-line rx" :d="rxLine" />
        <g v-if="!hasData" class="traffic-empty">
          <circle :cx="width / 2" :cy="height / 2 - 10" r="4" />
          <text :x="width / 2" :y="height / 2 + 18" text-anchor="middle">
            正在建立流量采样
          </text>
        </g>
      </svg>
    </div>
  </section>
</template>

<style scoped>
.traffic-card {
  min-width: 0;
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

header p {
  margin: 0 0 4px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.06em;
}

header h2 {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
}

.traffic-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px 14px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.traffic-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.traffic-legend span::before {
  width: 18px;
  height: 2px;
  content: "";
  border-radius: 99px;
}

.traffic-legend .rx::before {
  background: #3c9b77;
}

.traffic-legend .tx::before {
  background: #5b83be;
}

.traffic-chart {
  margin-top: 12px;
}

.traffic-chart svg {
  width: 100%;
  height: auto;
}

.traffic-grid line {
  stroke: #e4e7e1;
  stroke-dasharray: 3 5;
}

.traffic-axis text {
  fill: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.traffic-line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.traffic-line.rx {
  stroke: #3c9b77;
}

.traffic-line.tx {
  stroke: #5b83be;
}

.traffic-empty circle {
  fill: var(--forest);
  animation: traffic-pulse 1.8s ease-in-out infinite;
}

.traffic-empty text {
  fill: var(--muted);
  font-size: 12px;
}

@keyframes traffic-pulse {
  50% {
    opacity: 0.3;
    transform: scale(1.8);
    transform-origin: center;
  }
}

@media (max-width: 720px) {
  header {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .traffic-legend {
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .traffic-empty circle {
    animation: none;
  }
}
</style>
