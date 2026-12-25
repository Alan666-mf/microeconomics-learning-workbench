<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch
} from "vue";
import { useRoute, useRouter } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import BrandLogo from "@/components/BrandLogo.vue";
import { useProfileStore } from "@/stores/profile";
import { useUiStore } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";

const props = withDefaults(
  defineProps<{
    collapsed?: boolean;
    collapsible?: boolean;
  }>(),
  {
    collapsed: false,
    collapsible: true
  }
);

const emit = defineEmits<{
  navigate: [];
  toggleCollapse: [];
}>();

const profile = useProfileStore();
const ui = useUiStore();
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const generatedMenuId = useId();
const accountMenuId = computed(() =>
  props.collapsible ? "account-menu" : `mobile-account-menu-${generatedMenuId}`
);
const accountMenuOpen = ref(false);
const accountButton = ref<HTMLButtonElement>();
const accountMenu = ref<HTMLElement>();
const displayName = computed(
  () => auth.user?.displayName ?? profile.displayName
);
const accountSubtitle = computed(() =>
  auth.isAuthenticated
    ? auth.user?.className || `@${auth.user?.username ?? ""}`
    : "未登录"
);
const initial = computed(
  () => displayName.value.trim().slice(0, 1) || "学"
);

function isNavActive(path: string) {
  if (path === "/") {
    return route.path === "/";
  }
  if (path === "/practice") {
    return (
      route.path === "/practice" ||
      route.path.startsWith("/practice/") ||
      route.path === "/bank" ||
      route.path.startsWith("/bank/")
    );
  }
  return route.path === path || route.path.startsWith(`${path}/`);
}

function toggleAccountMenu() {
  accountMenuOpen.value = !accountMenuOpen.value;
}

function closeAccountMenu() {
  accountMenuOpen.value = false;
}

function handleAccountMenuNavigate() {
  closeAccountMenu();
  emit("navigate");
}

async function logout() {
  await auth.logout();
  closeAccountMenu();
  void router.push("/");
}

function closeAccountMenuOnOutside(event: PointerEvent) {
  if (!accountMenuOpen.value) {
    return;
  }
  const target = event.target;
  if (
    target instanceof Node &&
    !accountButton.value?.contains(target) &&
    !accountMenu.value?.contains(target)
  ) {
    closeAccountMenu();
  }
}

function closeAccountMenuOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && accountMenuOpen.value) {
    closeAccountMenu();
    accountButton.value?.focus();
  }
}

watch(
  () => route.fullPath,
  closeAccountMenu
);

watch(
  () => ui.railCollapsed,
  closeAccountMenu
);

onMounted(() => {
  window.addEventListener("pointerdown", closeAccountMenuOnOutside, true);
  window.addEventListener("keydown", closeAccountMenuOnEscape);
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", closeAccountMenuOnOutside, true);
  window.removeEventListener("keydown", closeAccountMenuOnEscape);
});
</script>

<template>
  <div class="workbench-nav" :class="{ collapsed }">
    <div class="brand-row">
      <RouterLink
        class="brand"
        to="/"
        aria-label="微观经济学学习工作台首页"
        @click="emit('navigate')"
      >
        <span class="brand-mark" aria-hidden="true">
          <BrandLogo />
        </span>
        <span class="brand-copy">
          <strong>微观经济学</strong>
          <small>学习工作台</small>
        </span>
      </RouterLink>
      <button
        v-if="collapsible"
        type="button"
        class="rail-toggle"
        :aria-label="collapsed ? '展开侧栏' : '收起侧栏'"
        :title="collapsed ? '展开侧栏' : '收起侧栏'"
        @click="emit('toggleCollapse')"
      >
        <AppIcon
          name="sidebar-toggle"
          :size="16"
        />
      </button>
    </div>

    <button
      type="button"
      class="search-trigger"
      aria-label="搜索图表、章节、术语和题目"
      title="搜索"
      @click="ui.openSearch"
    >
      <AppIcon class="search-icon" name="search" :size="15" />
      <span class="search-label">搜索</span>
      <kbd>Ctrl K</kbd>
    </button>

    <nav class="primary-nav" aria-label="学习导航">
      <p>学习</p>
      <RouterLink
        class="nav-link"
        to="/"
        :class="{ active: isNavActive('/') }"
        aria-label="总览"
        title="总览"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="overview" :size="17" />
        <span class="nav-label">总览</span>
      </RouterLink>
      <RouterLink
        class="nav-link"
        to="/book"
        :class="{ active: isNavActive('/book') }"
        aria-label="整书学习"
        title="整书学习"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="book" :size="17" />
        <span class="nav-label">整书学习</span>
      </RouterLink>
      <RouterLink
        class="nav-link"
        to="/lab"
        :class="{ active: isNavActive('/lab') }"
        aria-label="图表"
        title="图表"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="chart" :size="17" />
        <span class="nav-label">图表</span>
      </RouterLink>
      <RouterLink
        class="nav-link"
        to="/practice"
        :class="{ active: isNavActive('/practice') }"
        aria-label="练习"
        title="练习"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="practice" :size="17" />
        <span class="nav-label">练习</span>
      </RouterLink>
      <RouterLink
        class="nav-link"
        to="/glossary"
        :class="{ active: isNavActive('/glossary') }"
        aria-label="术语库"
        title="术语库"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="glossary" :size="17" />
        <span class="nav-label">术语库</span>
      </RouterLink>
      <RouterLink
        class="nav-link"
        to="/ask"
        :class="{ active: isNavActive('/ask') }"
        aria-label="AI 助教"
        title="AI 助教"
        @click="emit('navigate')"
      >
        <AppIcon class="link-icon" name="ask" :size="17" />
        <span class="nav-label">AI 助教</span>
      </RouterLink>
      <template v-if="auth.isAdmin">
        <div class="nav-divider" aria-hidden="true" />
        <p class="nav-admin-label">管理</p>
        <RouterLink
          class="nav-link"
          to="/admin/dashboard"
          :class="{ active: isNavActive('/admin') }"
          aria-label="教师工作台"
          title="教师工作台"
          @click="emit('navigate')"
        >
          <AppIcon class="link-icon" name="teacher" :size="17" />
          <span class="nav-label">教师工作台</span>
        </RouterLink>
      </template>
    </nav>

    <div class="nav-spacer" />

    <div class="account-menu-anchor">
      <button
        ref="accountButton"
        type="button"
        class="rail-profile"
        :class="{ active: accountMenuOpen }"
        :aria-expanded="accountMenuOpen"
        aria-haspopup="menu"
        :aria-controls="accountMenuId"
        :aria-label="`打开${displayName}的账号菜单`"
        title="账号菜单"
        @click="toggleAccountMenu"
      >
        <span class="profile-avatar" aria-hidden="true">{{ initial }}</span>
        <span class="profile-copy">
          <strong>{{ displayName }}</strong>
          <small>{{ accountSubtitle }}</small>
        </span>
        <AppIcon
          class="profile-arrow"
          :name="accountMenuOpen ? 'chevron-down' : 'chevron-up'"
          :size="14"
        />
      </button>

      <Transition name="account-menu">
        <div
          v-if="accountMenuOpen"
          :id="accountMenuId"
          ref="accountMenu"
          class="account-popover"
          role="menu"
          aria-label="账号菜单"
          @keydown.esc.stop="closeAccountMenu"
        >
          <header class="account-summary">
            <span class="account-avatar" aria-hidden="true">{{ initial }}</span>
            <span>
              <strong>{{ displayName }}</strong>
              <small>
                {{ auth.isAuthenticated ? `@${auth.user?.username}` : "本地学习档案" }}
              </small>
            </span>
          </header>

          <div class="account-menu-group">
            <p>账号</p>
            <RouterLink
              :to="auth.isAuthenticated ? '/account' : '/login'"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="account" :size="16" />
              {{ auth.isAuthenticated ? "账号中心" : "登录或注册" }}
            </RouterLink>
            <RouterLink
              to="/me"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="account" :size="16" />
              学习档案
            </RouterLink>
            <RouterLink
              to="/settings"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="settings" :size="16" />
              设置
            </RouterLink>
            <RouterLink
              v-if="auth.isAdmin"
              to="/admin/dashboard"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="teacher" :size="16" />
              教师工作台
            </RouterLink>
          </div>

          <div class="account-menu-group">
            <p>学习资源</p>
            <RouterLink
              to="/reference"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="formula" :size="16" />
              知识手册
            </RouterLink>
            <RouterLink
              to="/sources"
              role="menuitem"
              @click="handleAccountMenuNavigate"
            >
              <AppIcon name="file" :size="16" />
              内容来源
            </RouterLink>
          </div>

          <div class="account-sync-state">
            <span
              class="account-sync-dot"
              :class="{ synced: auth.isAuthenticated }"
              aria-hidden="true"
            />
            <span>
              <strong>
                {{
                  auth.isAuthenticated
                    ? "学习记录已同步"
                    : "学习记录保存在当前浏览器"
                }}
              </strong>
              <small>
                {{
                  auth.isAuthenticated
                    ? `账号 ${auth.user?.username}`
                    : "清除浏览器数据后将丢失"
                }}
              </small>
            </span>
          </div>

          <button
            v-if="auth.isAuthenticated"
            type="button"
            class="account-logout"
            role="menuitem"
            @click="logout"
          >
            退出登录
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.workbench-nav {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: visible;
  flex-direction: column;
  color: var(--ink);
}

.brand-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.brand {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10px;
  padding: 4px;
}

.rail-toggle {
  display: grid;
  width: 30px;
  height: 30px;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 6px;
  cursor: pointer;
  font-size: 17px;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease,
    transform 160ms var(--ease-out);
}

.rail-toggle:hover {
  color: var(--forest);
  background: var(--paper);
  border-color: var(--line-strong);
  transform: translateX(-1px);
}

.rail-toggle:active {
  transform: scale(0.94);
}

.brand-mark {
  display: grid;
  overflow: hidden;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  transition:
    border-radius 180ms var(--ease-out),
    transform 180ms var(--ease-out);
}

.brand:hover .brand-mark {
  transform: rotate(-2deg);
}

.brand-copy {
  display: grid;
  min-width: 0;
  gap: 0;
}

.brand-copy strong {
  font-family: var(--font-display);
  font-size: 16.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.brand-copy small {
  color: var(--muted);
  font-size: 12px;
}

.search-trigger {
  display: flex;
  width: 100%;
  min-height: 44px;
  align-items: center;
  gap: 9px;
  padding: 0 11px;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  text-align: left;
  transition:
    color 130ms ease,
    background-color 130ms ease,
    border-color 130ms ease,
    box-shadow 130ms ease,
    transform 130ms var(--ease-out);
}

.brand-row {
  padding-bottom: 14px;
}

.search-trigger:hover {
  color: var(--ink);
  background: var(--paper-strong);
  border-color: var(--line-strong);
  box-shadow: 0 4px 12px rgba(15, 92, 66, 0.055);
  transform: translateY(-1px);
}

.search-trigger:hover .search-icon {
  color: var(--forest);
  transform: rotate(-5deg) scale(1.06);
}

.search-trigger kbd {
  padding: 2px 6px;
  margin-left: auto;
  color: var(--muted);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-sans);
  font-size: 12px;
}

.search-icon {
  transition:
    color 140ms ease,
    transform 160ms var(--ease-out);
}

.primary-nav {
  display: grid;
  gap: 2px;
  padding-top: 22px;
}

.primary-nav > p {
  padding: 0 10px 7px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.nav-divider {
  height: 1px;
  margin: 16px 10px 0;
  background: var(--line);
}

.primary-nav > .nav-admin-label {
  padding-top: 10px;
}

.nav-link {
  position: relative;
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  padding: 8px 11px;
  color: var(--muted);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 500;
  transition:
    color 130ms ease,
    background-color 130ms ease,
    border-color 130ms ease,
    box-shadow 130ms ease,
    transform 160ms var(--ease-out);
}

.nav-link:hover {
  color: var(--forest);
  background: var(--surface-muted);
  border-color: var(--line);
  box-shadow: var(--shadow-sm);
  transform: translateX(2px);
}

.nav-link.active {
  color: var(--forest);
  background: var(--mint-pale);
  border-color: var(--mint);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.55),
    0 2px 8px rgba(15, 118, 110, 0.08);
  font-weight: 650;
  transform: translateX(0);
}

.nav-link.active::before {
  position: absolute;
  left: -1px;
  width: 3px;
  height: 20px;
  content: "";
  background: var(--forest);
  border-radius: 99px;
  animation: nav-indicator-in 220ms var(--ease-out) both;
}

.nav-link.active .link-icon {
  color: var(--forest);
  opacity: 1;
  transform: scale(1.04);
}

.link-icon {
  flex: none;
  color: #7f8781;
  opacity: 0.86;
  transition:
    color 140ms ease,
    transform 160ms var(--ease-out);
}

.nav-link:hover .link-icon {
  color: var(--forest);
  opacity: 1;
  transform: translateX(1px) scale(1.04);
}

.nav-spacer {
  min-height: 24px;
  flex: 1;
}

.rail-profile {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  padding: 10px 9px;
  color: var(--ink);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  text-align: left;
  transition:
    color 130ms ease,
    background-color 130ms ease,
    border-color 130ms ease,
    box-shadow 130ms ease,
    transform 130ms var(--ease-out);
}

.rail-profile:hover,
.rail-profile.active {
  background: var(--paper-strong);
  border-color: var(--line);
}

.account-menu-anchor {
  position: relative;
  margin-top: 3px;
}

.account-popover {
  position: absolute;
  z-index: 120;
  bottom: calc(100% + 8px);
  left: 0;
  display: grid;
  width: min(286px, calc(100vw - 24px));
  max-height: min(540px, calc(100dvh - 24px));
  overflow-y: auto;
  gap: 8px;
  padding: 10px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  scrollbar-width: thin;
}

.account-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 8px 11px;
  border-bottom: 1px solid var(--line);
}

.account-avatar {
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  color: #ffffff;
  background: var(--accent-grad);
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 600;
}

.account-summary > span:last-child {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.account-summary strong {
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary small {
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-menu-group {
  display: grid;
  gap: 1px;
  padding: 2px 0;
}

.account-menu-group + .account-menu-group {
  padding-top: 7px;
  border-top: 1px solid var(--line);
}

.account-menu-group > p {
  padding: 3px 8px 4px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.account-menu-group a {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  color: var(--ink-soft);
  border-radius: var(--radius-sm);
  font-size: 13px;
  transition:
    color 120ms ease,
    background-color 120ms ease;
}

.account-menu-group a:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.account-menu-group :deep(.app-icon) {
  color: var(--muted);
}

.account-menu-group a:hover :deep(.app-icon) {
  color: var(--ink);
}

.account-sync-state {
  display: grid;
  grid-template-columns: 9px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
  padding: 10px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
}

.account-sync-dot {
  width: 7px;
  height: 7px;
  margin-top: 5px;
  background: var(--ochre);
  border-radius: 50%;
}

.account-sync-dot.synced {
  background: var(--profit);
}

.account-sync-state > span:last-child {
  display: grid;
  gap: 2px;
}

.account-sync-state strong {
  font-size: 12px;
  line-height: 1.45;
}

.account-sync-state small {
  color: var(--muted);
  font-size: 12px;
}

.account-logout {
  width: 100%;
  min-height: 36px;
  padding: 7px 9px;
  color: var(--loss);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  text-align: left;
}

.account-logout:hover {
  background: color-mix(in srgb, var(--loss) 7%, transparent);
}

.account-menu-enter-active,
.account-menu-leave-active {
  transition:
    opacity 150ms ease,
    transform 170ms var(--ease-out);
}

.account-menu-enter-from,
.account-menu-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}

.rail-profile.active {
  background: var(--paper-strong);
  border-color: var(--line-strong);
}

.profile-avatar {
  display: grid;
  width: 30px;
  height: 30px;
  flex: none;
  place-items: center;
  color: #ffffff;
  background: var(--accent-grad);
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 600;
}

.profile-copy {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.profile-copy strong,
.profile-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-copy strong {
  font-size: 13px;
  font-weight: 600;
}

.profile-copy small {
  color: var(--muted);
  font-size: 12px;
}

.profile-arrow {
  margin-left: auto;
  color: var(--muted);
  font-size: 12px;
}

.rail-profile:hover .profile-arrow {
  color: var(--ink);
}

.workbench-nav.collapsed .brand-row {
  display: grid;
  justify-items: center;
  gap: 5px;
  padding-bottom: 13px;
}

.workbench-nav.collapsed .brand {
  justify-content: center;
  padding: 0;
}

.workbench-nav.collapsed .brand-copy,
.workbench-nav.collapsed .search-label,
.workbench-nav.collapsed .search-trigger kbd,
.workbench-nav.collapsed .primary-nav > p,
.workbench-nav.collapsed .nav-divider,
.workbench-nav.collapsed .nav-label,
.workbench-nav.collapsed .profile-copy,
.workbench-nav.collapsed .profile-arrow {
  display: none;
}

.workbench-nav.collapsed .search-trigger {
  justify-content: center;
  padding: 0;
}

.workbench-nav.collapsed .primary-nav {
  padding-top: 17px;
}

.workbench-nav.collapsed .nav-link {
  justify-content: center;
  padding-inline: 0;
}

.workbench-nav.collapsed .nav-link.active::before {
  left: 2px;
}

.workbench-nav.collapsed .nav-link.active::after {
  display: none;
}

.workbench-nav.collapsed .rail-profile {
  justify-content: center;
  padding-inline: 0;
}

.workbench-nav.collapsed .nav-spacer {
  min-height: 10px;
}

@keyframes nav-indicator-in {
  from {
    opacity: 0;
    transform: scaleY(0.2);
  }
}

@keyframes nav-selected-dot {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-link.active::before {
    animation: none;
  }

  .nav-link.active::after {
    animation: none;
  }
}
</style>
