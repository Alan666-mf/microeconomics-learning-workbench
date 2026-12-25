<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { getTeacherOverview } from "@/api/teacher";
import AdminStatCard from "@/components/AdminStatCard.vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import type { TeacherOverview } from "@/types/teacher";
import { formatDateTime } from "@/utils/adminFormat";

const overview = ref<TeacherOverview | null>(null);
const loading = ref(true);
const message = ref("");

const maxTrend = computed(() =>
  Math.max(1, ...(overview.value?.attemptTrend.map((item) => item.count) ?? []))
);

function weekday(value: string) {
  return new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(
    new Date(`${value}T00:00:00`)
  );
}

function barStyle(count: number) {
  return {
    height: `${Math.max(5, (count / maxTrend.value) * 100)}%`
  };
}

onMounted(async () => {
  try {
    overview.value = await getTeacherOverview();
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "教学总览加载失败。";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section>
    <PageHeader
      title="教学总览"
      lead="查看学生活跃、登录活动与待处理事项。"
    />

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>
    <p v-if="loading" class="teacher-loading">正在加载教学数据</p>

    <template v-if="overview">
      <div class="teacher-stat-grid">
        <AdminStatCard
          label="学生总数"
          :value="overview.students"
          note="不含管理员与已删除账号"
          tone="green"
        />
        <AdminStatCard
          label="近 7 日活跃"
          :value="overview.active7d"
          note="登录、练习或保存图表"
          tone="blue"
        />
        <AdminStatCard
          label="今日登录"
          :value="overview.todayLogins"
          note="按登录成功记录统计"
        />
        <AdminStatCard
          label="待处理反馈"
          :value="overview.openReports"
          note="状态为待处理的内容反馈"
          tone="amber"
        />
      </div>

      <div class="teacher-dashboard-grid">
        <section class="teacher-panel teacher-trend-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>近 7 日答题量</h2>
              <p>按练习提交时间统计每日完成的答题记录。</p>
            </div>
          </header>
          <div v-if="overview.attemptTrend.length" class="teacher-trend">
            <div
              v-for="item in overview.attemptTrend"
              :key="item.date"
              class="teacher-trend-item"
            >
              <strong>{{ item.count }}</strong>
              <span class="teacher-trend-track">
                <span :style="barStyle(item.count)" />
              </span>
              <small>{{ weekday(item.date) }}</small>
            </div>
          </div>
          <p v-else class="teacher-empty">过去 7 日没有答题记录。</p>
        </section>

        <section class="teacher-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>最近登录</h2>
              <p>显示最近 8 次登录时间与来源 IP。</p>
            </div>
            <RouterLink class="teacher-inline-link" to="/admin/logs">
              全部日志
              <AppIcon name="arrow-right" :size="13" />
            </RouterLink>
          </header>
          <ol v-if="overview.recentLogins.length" class="teacher-compact-list">
            <li v-for="login in overview.recentLogins" :key="login.id">
              <span class="teacher-avatar">
                {{ (login.displayName || login.username || "访").slice(0, 1) }}
              </span>
              <span>
                <strong>{{ login.displayName || login.username || "已删除账号" }}</strong>
                <small>
                  {{
                    login.username
                      ? `${login.username}，${login.ip || "未记录 IP"}`
                      : `登录记录保留，${login.ip || "未记录 IP"}`
                  }}
                </small>
              </span>
              <time>{{ formatDateTime(login.createdAt) }}</time>
            </li>
          </ol>
          <p v-else class="teacher-empty">暂无登录记录。</p>
        </section>

        <section class="teacher-panel teacher-dashboard-wide">
          <header class="teacher-panel-head">
            <div>
              <h2>最近注册</h2>
              <p>显示最近创建的学生账号。</p>
            </div>
            <RouterLink class="teacher-inline-link" to="/admin/students">
              学生管理
              <AppIcon name="arrow-right" :size="13" />
            </RouterLink>
          </header>
          <div v-if="overview.recentUsers.length" class="teacher-recent-users">
            <RouterLink
              v-for="user in overview.recentUsers"
              :key="user.id"
              :to="`/admin/students/${user.id}`"
            >
              <span class="teacher-avatar">
                {{ (user.displayName || user.username).slice(0, 1) }}
              </span>
              <span>
                <strong>{{ user.displayName || user.username }}</strong>
                <small>{{ user.className || "未填写班级" }}，{{ user.username }}</small>
              </span>
              <time>{{ formatDateTime(user.createdAt) }}</time>
            </RouterLink>
          </div>
          <p v-else class="teacher-empty">暂无学生账号。</p>
        </section>
      </div>
    </template>
  </section>
</template>
