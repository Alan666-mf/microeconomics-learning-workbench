<script setup lang="ts">
import { computed } from "vue";
import { scenes } from "@/data/scenes";
import AppIcon from "./AppIcon.vue";

const props = defineProps<{
  sceneId: string;
}>();

const currentIndex = computed(() => scenes.findIndex((scene) => scene.id === props.sceneId));
const nextScene = computed(() => scenes[(currentIndex.value + 1) % scenes.length]);
</script>

<template>
  <RouterLink class="next-scene" :to="nextScene.path">
    <span>
      <small>下一张图表</small>
      <strong>{{ nextScene.title }}</strong>
    </span>
    <AppIcon class="next-arrow" name="arrow-right" :size="20" />
  </RouterLink>
</template>

<style scoped>
.next-scene {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 18px;
  margin-top: 14px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    transform 160ms ease,
    box-shadow 160ms ease;
}

.next-scene:hover {
  background: var(--surface-muted);
  border-color: var(--line-strong);
  box-shadow: 0 6px 18px rgba(22, 30, 26, 0.06);
  transform: translateY(-2px);
}

.next-scene span:first-child {
  display: grid;
  gap: 3px;
}

.next-scene small {
  color: var(--muted);
  font-size: 12px;
}

.next-scene strong {
  font-size: 18px;
}

.next-arrow {
  color: var(--forest);
  font-size: 20px;
  transition: transform 160ms ease;
}

.next-scene:hover .next-arrow {
  transform: translateX(3px);
}
</style>
