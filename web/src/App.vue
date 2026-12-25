<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AppFooter from "@/components/AppFooter.vue";
import GlobalSearchDialog from "@/components/GlobalSearchDialog.vue";
import WorkbenchRail from "@/components/WorkbenchRail.vue";
import WorkbenchTopbar from "@/components/WorkbenchTopbar.vue";
import { useUiStore } from "@/stores/ui";

const route = useRoute();
const ui = useUiStore();
const minimalLayout = computed(
  () => route.meta.layout === "auth" || route.meta.layout === "status"
);
</script>

<template>
  <a class="skip-link" href="#main-content">跳到主要内容</a>
  <div
    class="app-shell"
    :class="{
      'minimal-shell': minimalLayout,
      'rail-collapsed': ui.railCollapsed && !minimalLayout
    }"
  >
    <WorkbenchRail v-if="!minimalLayout" />
    <div class="app-main">
      <WorkbenchTopbar v-if="!minimalLayout" />
      <RouterView v-slot="{ Component }">
        <Transition name="route" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
      <AppFooter v-if="!minimalLayout" />
    </div>
  </div>
  <GlobalSearchDialog v-if="!minimalLayout" />
</template>

<style scoped>
.app-shell {
  display: grid;
  min-height: 100dvh;
  grid-template-columns: 240px minmax(0, 1fr);
  transition: grid-template-columns 200ms var(--ease-out);
}

.app-shell.rail-collapsed {
  grid-template-columns: 64px minmax(0, 1fr);
}

.app-main {
  display: flex;
  min-width: 0;
  min-height: 100dvh;
  flex-direction: column;
}

.minimal-shell {
  grid-template-columns: 1fr;
}

.app-main :deep(main) {
  flex: 1;
}

.route-enter-active {
  transition:
    opacity 180ms var(--ease-out),
    transform 180ms var(--ease-out);
}

.route-leave-active {
  transition: opacity 110ms ease;
}

.route-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.route-leave-to {
  opacity: 0;
}

@media (max-width: 1060px) {
  .app-shell,
  .app-shell.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .route-enter-active,
  .route-leave-active {
    transition: none;
  }
}
</style>
