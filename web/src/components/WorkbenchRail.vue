<script setup lang="ts">
import { ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import BrandLogo from "@/components/BrandLogo.vue";
import { useProfileStore } from "@/stores/profile";
import { useUiStore } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import WorkbenchNav from "./WorkbenchNav.vue";

const drawer = ref<HTMLDialogElement | null>(null);
const menuOpen = ref(false);
const profile = useProfileStore();
const ui = useUiStore();
const auth = useAuthStore();

function openMenu() {
  drawer.value?.showModal();
  menuOpen.value = true;
}

function closeMenu() {
  drawer.value?.close();
  menuOpen.value = false;
}

function dismissFromBackdrop(event: MouseEvent) {
  if (event.target === drawer.value) {
    closeMenu();
  }
}
</script>

<template>
  <aside
    class="desktop-rail"
    :class="{ collapsed: ui.railCollapsed }"
    aria-label="主导航"
  >
    <WorkbenchNav
      :collapsed="ui.railCollapsed"
      :collapsible="true"
      @toggle-collapse="ui.toggleRail"
    />
  </aside>

  <header class="mobile-bar">
    <RouterLink class="mobile-brand" to="/" aria-label="微观经济学学习工作台首页">
      <span class="mobile-mark" aria-hidden="true">
        <BrandLogo />
      </span>
      <span>微观经济学</span>
    </RouterLink>

    <div class="mobile-actions">
      <button type="button" class="icon-button" aria-label="打开搜索" @click="ui.openSearch">
        <AppIcon name="search" :size="18" />
      </button>
      <RouterLink
        class="mobile-profile"
        to="/me"
        :aria-label="`打开${auth.user?.displayName ?? profile.displayName}的学习档案`"
      >
        {{ (auth.user?.displayName ?? profile.displayName).trim().slice(0, 1) || "学" }}
      </RouterLink>
      <button
        type="button"
        class="menu-button"
        :aria-expanded="menuOpen"
        aria-controls="mobile-navigation"
        aria-label="打开导航"
        @click="openMenu"
      >
        <AppIcon name="menu" :size="20" />
      </button>
    </div>
  </header>

  <dialog
    id="mobile-navigation"
    ref="drawer"
    class="mobile-drawer"
    aria-label="学习导航"
    @close="menuOpen = false"
    @click="dismissFromBackdrop"
  >
    <div class="drawer-sheet">
      <div class="drawer-head">
        <strong>菜单</strong>
        <button type="button" class="drawer-close" aria-label="关闭导航" autofocus @click="closeMenu">
          关闭
        </button>
      </div>
      <div class="drawer-content">
        <WorkbenchNav
          :collapsed="false"
          :collapsible="false"
          @navigate="closeMenu"
        />
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.desktop-rail {
  position: sticky;
  z-index: 40;
  top: 0;
  display: flex;
  height: 100dvh;
  padding: 16px 12px 14px;
  background: var(--rail);
  border-right: 1px solid var(--line);
  transition: padding 180ms ease;
}

.desktop-rail.collapsed {
  padding-inline: 8px;
}

.mobile-bar {
  display: none;
}

.mobile-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.icon-button,
.menu-button {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  color: var(--ink);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    transform 160ms var(--ease-out);
}

.icon-button:hover,
.menu-button:hover {
  background: var(--paper);
  transform: translateY(-1px);
}

.icon-button:active,
.menu-button:active {
  transform: scale(0.94);
}

.mobile-profile {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  color: #ffffff;
  background: var(--accent-grad);
  border-radius: var(--radius-sm);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  transition:
    filter 140ms ease,
    transform 160ms var(--ease-out);
}

.mobile-profile:hover {
  filter: brightness(0.95);
  transform: translateY(-1px);
}

.mobile-drawer {
  position: fixed;
  inset: 0 auto 0 0;
  width: min(330px, 88dvw);
  max-width: none;
  height: 100dvh;
  max-height: none;
  padding: 0;
  margin: 0;
  color: var(--ink);
  background: var(--paper-strong);
  border: 0;
  border-right: 1px solid var(--line);
}

@media (prefers-reduced-motion: no-preference) {
  .mobile-drawer[open] {
    animation: drawer-in 230ms var(--ease-out) both;
  }
}

.mobile-drawer::backdrop {
  background: rgba(20, 28, 24, 0.48);
}

.drawer-sheet {
  display: flex;
  height: 100dvh;
  flex-direction: column;
}

.drawer-head {
  display: flex;
  min-height: 58px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px 10px 18px;
  border-bottom: 1px solid var(--line);
}

.drawer-head strong {
  font-size: 14px;
}

.drawer-close {
  min-height: 40px;
  padding: 7px 10px;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
}

.drawer-content {
  min-height: 0;
  flex: 1;
  padding: 16px 14px 14px;
}

@media (max-width: 1060px) {
  .desktop-rail {
    display: none;
  }

  .mobile-bar {
    position: sticky;
    z-index: 40;
    top: 0;
    display: flex;
    min-height: 56px;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 0 14px;
    color: var(--ink);
    background: var(--paper-strong);
    border-bottom: 1px solid var(--line);
  }

  .mobile-brand {
    display: inline-flex;
    min-width: 0;
    align-items: center;
    gap: 9px;
    font-size: 16px;
    font-weight: 650;
  }

  .mobile-mark {
    display: grid;
    width: 30px;
    height: 30px;
    flex: none;
    place-items: center;
    transition:
      border-radius 180ms var(--ease-out),
      transform 180ms var(--ease-out);
  }

  .mobile-brand:hover .mobile-mark {
    transform: rotate(-2deg);
  }
}

@keyframes drawer-in {
  from {
    opacity: 0;
    transform: translateX(-18px);
  }
}
</style>
