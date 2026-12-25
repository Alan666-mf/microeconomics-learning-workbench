<script setup lang="ts">
import { computed, useId } from "vue";
import { getSceneThumbnail } from "@/utils/sceneThumbnails";

const props = defineProps<{
  sceneId: string;
}>();

const clipId = `thumb-clip-${useId()}`;
const data = computed(() => getSceneThumbnail(props.sceneId));
</script>

<template>
  <div class="scene-thumbnail" aria-hidden="true">
    <svg viewBox="0 0 220 124" role="presentation">
      <defs>
        <clipPath :id="clipId">
          <rect
            :x="data.plotBox.x"
            :y="data.plotBox.y"
            :width="data.plotBox.width"
            :height="data.plotBox.height"
          />
        </clipPath>
      </defs>

      <template v-if="data.kind === 'matrix' && data.matrixCells">
        <g class="matrix-cells">
          <rect
            v-for="(cell, index) in data.matrixCells"
            :key="index"
            :x="cell.x"
            :y="cell.y"
            :width="cell.width"
            :height="cell.height"
            :fill="cell.fill"
            :stroke="cell.nash ? 'var(--profit)' : '#d4d4d8'"
            :stroke-width="cell.nash ? 1.5 : 1"
            rx="4"
          />
          <circle
            v-for="(cell, index) in data.matrixCells.filter((c) => c.nash)"
            :key="`nash-${index}`"
            :cx="cell.x + cell.width / 2"
            :cy="cell.y + cell.height / 2"
            r="4"
            fill="var(--profit)"
          />
        </g>
      </template>

      <template v-else>
        <g class="thumbnail-grid">
          <line
            :x1="data.plotBox.x"
            :y1="data.plotBox.y + data.plotBox.height * 0.33"
            :x2="data.plotBox.x + data.plotBox.width"
            :y2="data.plotBox.y + data.plotBox.height * 0.33"
          />
          <line
            :x1="data.plotBox.x"
            :y1="data.plotBox.y + data.plotBox.height * 0.66"
            :x2="data.plotBox.x + data.plotBox.width"
            :y2="data.plotBox.y + data.plotBox.height * 0.66"
          />
          <line
            :x1="data.plotBox.x + data.plotBox.width * 0.33"
            :y1="data.plotBox.y"
            :x2="data.plotBox.x + data.plotBox.width * 0.33"
            :y2="data.plotBox.y + data.plotBox.height"
          />
          <line
            :x1="data.plotBox.x + data.plotBox.width * 0.66"
            :y1="data.plotBox.y"
            :x2="data.plotBox.x + data.plotBox.width * 0.66"
            :y2="data.plotBox.y + data.plotBox.height"
          />
        </g>

        <g :clip-path="`url(#${clipId})`">
          <path
            v-for="(areaItem, index) in data.areas"
            :key="`area-${index}`"
            :d="areaItem.d"
            :fill="areaItem.fill"
            opacity="0.72"
          />
          <line
            v-for="(guide, index) in data.guides"
            :key="`guide-${index}`"
            class="thumb-guide"
            :x1="guide.x1"
            :y1="guide.y1"
            :x2="guide.x2"
            :y2="guide.y2"
          />
          <path
            v-for="(item, index) in data.series"
            :key="`series-${index}`"
            fill="none"
            :d="item.d"
            :stroke="item.color"
            :stroke-width="item.width ?? 2"
            :stroke-dasharray="item.dashed ? '4 3' : undefined"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>

        <path
          class="thumb-axes"
          :d="`M ${data.plotBox.x} ${data.plotBox.y} V ${data.plotBox.y + data.plotBox.height} H ${data.plotBox.x + data.plotBox.width}`"
        />

        <circle
          v-for="(pt, index) in data.points"
          :key="`pt-${index}`"
          class="thumb-point"
          :cx="pt.cx"
          :cy="pt.cy"
          r="3.2"
          :fill="pt.color ?? 'var(--ink)'"
        />
      </template>
    </svg>
  </div>
</template>

<style scoped>
.scene-thumbnail {
  overflow: hidden;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: var(--paper-strong);
}

svg {
  display: block;
  width: 100%;
  height: 100%;
}

.thumbnail-grid line {
  stroke: #f0f0f2;
  stroke-width: 1;
}

.thumb-axes {
  fill: none;
  stroke: #a1a1aa;
  stroke-width: 1.25;
  stroke-linecap: square;
}

.thumb-guide {
  stroke: #a1a1aa;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.thumb-point {
  stroke: #ffffff;
  stroke-width: 1.5;
}
</style>
