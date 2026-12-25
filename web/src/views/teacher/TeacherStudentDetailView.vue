<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { getTeacherUser, updateTeacherUser } from "@/api/teacher";
import AdminStatCard from "@/components/AdminStatCard.vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import { bankChapters } from "@/data/questions";
import { useAuthStore } from "@/stores/auth";
import type { TeacherUserDetail } from "@/types/teacher";
import {
  actionLabel,
  formatDateTime,
  formatDuration,
  percent,
  roleLabel,
  statusLabel
} from "@/utils/adminFormat";

const route = useRoute();
const auth = useAuthStore();
const detail = ref<TeacherUserDetail | null>(null);
const loading = ref(true);
const updating = ref(false);
const message = ref("");

const userId = computed(() => String(route.params.userId ?? ""));
const pageTitle = computed(
  () =>
    detail.value?.user.displayName ||
    detail.value?.user.username ||
    "学生详情"
);
const maxActivity = computed(() =>
  Math.max(1, ...(detail.value?.activity.map((day) => day.count) ?? []))
);
const masteredCount = computed(() => detail.value?.mastery.length ?? 0);
const isSelf = computed(() => auth.user?.id === detail.value?.user.id);

function chapterLabel(chapterId: string) {
  return (
    bankChapters.find((chapter) => chapter.id === chapterId)?.shortTitle ??
    chapterId
  );
}

function activityHeight(count: number) {
  return {
    height: `${Math.max(4, (count / maxActivity.value) * 100)}%`
  };
}

async function load() {
  loading.value = true;
  message.value = "";
  try {
    detail.value = await getTeacherUser(userId.value);
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "学生详情加载失败。";
  } finally {
    loading.value = false;
  }
}

async function updateAccount(
  input: { role?: "student" | "admin"; status?: "active" | "suspended" }
) {
  if (!detail.value || updating.value) {
    return;
  }
  const targetName = detail.value.user.displayName || detail.value.user.username;
  const promptText =
    input.role === "admin"
      ? `确认将“${targetName}”设为管理员？管理员拥有后台管理权限。`
      : input.role === "student"
        ? `确认将“${targetName}”设为普通学生？`
        : input.status === "suspended"
          ? `确认暂停账号“${targetName}”？暂停后该账号将立即无法使用。`
          : `确认恢复账号“${targetName}”？`;
  if (!window.confirm(promptText)) {
    return;
  }
  updating.value = true;
  message.value = "";
  try {
    await updateTeacherUser(detail.value.user.id, input);
    await load();
    message.value = "账号设置已更新。";
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "账号设置更新失败。";
  } finally {
    updating.value = false;
  }
}

watch(userId, () => {
  void load();
});

onMounted(load);
</script>

<template>
  <section>
    <PageHeader
      label="学生详情"
      :title="pageTitle"
      :lead="
        detail
          ? `${detail.user.username}，${detail.user.className || '未填写班级'}。`
          : '查看账号信息、练习记录与登录活动。'
      "
    >
      <template #actions>
        <RouterLink class="button button-secondary button-small" to="/admin/students">
          <AppIcon name="chevron-left" :size="14" />
          返回学生列表
        </RouterLink>
      </template>
    </PageHeader>

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>
    <p v-if="loading" class="teacher-loading">正在加载学生详情</p>

    <template v-if="detail">
      <div class="teacher-stat-grid">
        <AdminStatCard
          label="已作答"
          :value="detail.practiceSummary.answered"
          :note="`自动评分题共 ${detail.practiceSummary.total} 道`"
          tone="green"
        />
        <AdminStatCard
          label="正确率"
          :value="percent(detail.practiceSummary.accuracy)"
          :note="`答对 ${detail.practiceSummary.correct} 道`"
          tone="blue"
        />
        <AdminStatCard
          label="待巩固"
          :value="detail.practiceSummary.wrong"
          note="最近一次作答仍然错误"
          tone="amber"
        />
        <AdminStatCard
          label="已掌握"
          :value="masteredCount"
          note="知识点、图表与术语合计"
        />
      </div>

      <div class="teacher-detail-grid">
        <section class="teacher-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>账号信息</h2>
              <p>账号状态与角色调整会写入管理审计日志。</p>
            </div>
          </header>
          <dl class="teacher-detail-list">
            <div>
              <dt>用户名</dt>
              <dd>{{ detail.user.username }}</dd>
            </div>
            <div>
              <dt>邮箱</dt>
              <dd>{{ detail.user.email || "未填写" }}</dd>
            </div>
            <div>
              <dt>班级</dt>
              <dd>{{ detail.user.className || "未填写" }}</dd>
            </div>
            <div>
              <dt>角色</dt>
              <dd>{{ roleLabel(detail.user.role) }}</dd>
            </div>
            <div>
              <dt>状态</dt>
              <dd>{{ statusLabel(detail.user.status) }}</dd>
            </div>
            <div>
              <dt>注册时间</dt>
              <dd>{{ formatDateTime(detail.user.createdAt) }}</dd>
            </div>
          </dl>
          <div v-if="!isSelf" class="teacher-account-actions">
            <button
              type="button"
              class="button button-small"
              :disabled="updating"
              @click="
                updateAccount({
                  role: detail.user.role === 'admin' ? 'student' : 'admin'
                })
              "
            >
              {{ detail.user.role === "admin" ? "设为普通学生" : "设为管理员" }}
            </button>
            <button
              type="button"
              class="button button-secondary button-small"
              :disabled="updating"
              @click="
                updateAccount({
                  status:
                    detail.user.status === 'active' ? 'suspended' : 'active'
                })
              "
            >
              {{
                detail.user.status === "active" ? "暂停账号" : "恢复账号"
              }}
            </button>
          </div>
          <p v-else class="teacher-inline-note">
            当前登录账号不能在此修改自身角色或状态。
          </p>
        </section>

        <section class="teacher-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>近 30 日活跃</h2>
              <p>练习提交与图表保存记录合计。</p>
            </div>
          </header>
          <div class="teacher-activity-chart" aria-label="近 30 日活跃图">
            <span
              v-for="day in detail.activity"
              :key="day.date"
              :title="`${day.date}：${day.count} 次`"
            >
              <i :style="activityHeight(day.count)" />
            </span>
          </div>
          <div class="teacher-chart-caption">
            <span>{{ detail.activity[0]?.date }}</span>
            <span>{{ detail.activity.at(-1)?.date }}</span>
          </div>
        </section>

        <section class="teacher-panel teacher-detail-wide">
          <header class="teacher-panel-head">
            <div>
              <h2>章节正确率</h2>
              <p>每道题按最近一次作答结果统计。</p>
            </div>
          </header>
          <div class="teacher-table-wrap">
            <table class="teacher-table">
              <thead>
                <tr>
                  <th scope="col">章节</th>
                  <th scope="col">已作答</th>
                  <th scope="col">答对</th>
                  <th scope="col">正确率</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="chapter in detail.practiceSummary.chapters"
                  :key="chapter.chapterId"
                >
                  <td>{{ chapterLabel(chapter.chapterId) }}</td>
                  <td class="mono-number">{{ chapter.answered }} / {{ chapter.total }}</td>
                  <td class="mono-number">{{ chapter.correct }}</td>
                  <td>
                    <div class="teacher-progress-cell">
                      <span><i :style="{ width: `${chapter.accuracy}%` }" /></span>
                      <strong>{{ percent(chapter.accuracy) }}</strong>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="teacher-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>薄弱知识点</h2>
              <p>近 90 日错误记录较多的内容。</p>
            </div>
          </header>
          <ol v-if="detail.weakPoints.length" class="teacher-weak-list">
            <li v-for="point in detail.weakPoints" :key="point.topic">
              <span>{{ point.topic }}</span>
              <small>错误 {{ point.wrong_count }} 次，共作答 {{ point.attempts }} 次</small>
            </li>
          </ol>
          <p v-else class="teacher-empty">暂无错误记录。</p>
        </section>

        <section class="teacher-panel">
          <header class="teacher-panel-head">
            <div>
              <h2>最近答题</h2>
              <p>最近 20 次练习或测试记录。</p>
            </div>
          </header>
          <div
            v-if="detail.recentAttempts.length"
            class="teacher-table-wrap"
          >
            <table class="teacher-table compact">
              <thead>
                <tr>
                  <th scope="col">章节</th>
                  <th scope="col">模式</th>
                  <th scope="col">结果</th>
                  <th scope="col">时间</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="attempt in detail.recentAttempts"
                  :key="attempt.id"
                >
                  <td>{{ chapterLabel(attempt.chapter_id) }}</td>
                  <td>{{ attempt.mode === "exam" ? "章节测试" : "章节练习" }}</td>
                  <td class="mono-number">
                    {{ attempt.correct_count }} / {{ attempt.total }}
                  </td>
                  <td>
                    {{ formatDateTime(attempt.finished_at) }}
                    <small>{{ formatDuration(attempt.duration_seconds) }}</small>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="teacher-empty">暂无答题记录。</p>
        </section>

        <section class="teacher-panel teacher-detail-wide">
          <header class="teacher-panel-head">
            <div>
              <h2>账号活动记录</h2>
              <p>显示最近 30 条登录与管理动作，包含 IP 与客户端。</p>
            </div>
          </header>
          <div v-if="detail.loginRecords.length" class="teacher-table-wrap">
            <table class="teacher-table">
              <thead>
                <tr>
                  <th scope="col">动作</th>
                  <th scope="col">IP</th>
                  <th scope="col">客户端</th>
                  <th scope="col">时间</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="record in detail.loginRecords"
                  :key="record.id"
                >
                  <td>{{ actionLabel(record.action) }}</td>
                  <td class="mono-number">{{ record.ip || "未记录" }}</td>
                  <td class="teacher-ua">{{ record.userAgent || "未记录" }}</td>
                  <td>{{ formatDateTime(record.createdAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="teacher-empty">暂无账号活动记录。</p>
        </section>
      </div>
    </template>
  </section>
</template>
