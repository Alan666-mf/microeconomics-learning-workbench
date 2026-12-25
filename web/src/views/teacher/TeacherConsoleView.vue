<script setup lang="ts">
import { useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import BrandLogo from "@/components/BrandLogo.vue";
import { useAuthStore } from "@/stores/auth";

const route = useRoute();
const auth = useAuthStore();

const navigation = [
  { to: "/admin/dashboard", label: "教学总览", icon: "overview" as const },
  { to: "/admin/students", label: "学生管理", icon: "account" as const },
  { to: "/admin/logs", label: "日志", icon: "file" as const },
  { to: "/admin/learning", label: "学习分析", icon: "chart" as const },
  { to: "/admin/content", label: "题库管理", icon: "bank" as const },
  { to: "/admin/reports", label: "内容反馈", icon: "warning" as const },
  { to: "/admin/announcements", label: "公告", icon: "info" as const }
];

function isActive(path: string) {
  return route.path === path || route.path.startsWith(`${path}/`);
}
</script>

<template>
  <main id="main-content" class="teacher-console">
    <header class="teacher-console-head">
      <RouterLink class="teacher-console-brand" to="/admin/dashboard">
        <span aria-hidden="true">
          <BrandLogo />
        </span>
        <strong>教师工作台</strong>
      </RouterLink>
      <div class="teacher-console-account">
        <span>{{ auth.user?.displayName || auth.user?.username }}</span>
        <RouterLink to="/">返回学习工作台</RouterLink>
      </div>
    </header>

    <nav class="teacher-console-nav" aria-label="教师工作台导航">
      <RouterLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :class="{ active: isActive(item.to) }"
      >
        <AppIcon :name="item.icon" :size="16" />
        {{ item.label }}
      </RouterLink>
    </nav>

    <RouterView />
  </main>
</template>

<style scoped>
.teacher-console {
  width: min(var(--scene-max), calc(100% - 48px));
  margin-inline: auto;
  padding: 26px 0 72px;
}

.teacher-console-head {
  display: flex;
  min-height: 50px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.teacher-console-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--ink);
}

.teacher-console-brand > span {
  display: grid;
  width: 31px;
  height: 31px;
  place-items: center;
}

.teacher-console-brand strong {
  font-family: var(--font-display);
  font-size: 20px;
}

.teacher-console-account {
  display: flex;
  align-items: center;
  gap: 14px;
  color: var(--muted);
  font-size: 12px;
}

.teacher-console-account a {
  color: var(--forest);
  font-weight: 650;
}

.teacher-console-account a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.teacher-console-nav {
  display: flex;
  gap: 3px;
  padding: 6px;
  margin: 16px 0 24px;
  overflow-x: auto;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  scrollbar-width: none;
}

.teacher-console-nav::-webkit-scrollbar {
  display: none;
}

.teacher-console-nav a {
  display: inline-flex;
  min-height: 36px;
  flex: none;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  color: var(--muted);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  font-weight: 550;
  transition:
    color 140ms ease,
    background-color 140ms ease;
}

.teacher-console-nav a:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.teacher-console-nav a.active {
  color: var(--paper-strong);
  background: var(--forest);
  font-weight: 600;
}

.teacher-console-nav a.active :deep(.app-icon) {
  color: var(--paper-strong);
}

@media (max-width: 700px) {
  .teacher-console {
    width: min(100% - 32px, var(--scene-max));
    padding-top: 18px;
  }

  .teacher-console-account > span {
    display: none;
  }
}
</style>
