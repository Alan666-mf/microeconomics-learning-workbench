<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { getTeacherReports, updateTeacherReport } from "@/api/teacher";
import PageHeader from "@/components/PageHeader.vue";
import type { TeacherReport } from "@/types/teacher";
import { formatDateTime } from "@/utils/adminFormat";

const reports = ref<TeacherReport[]>([]);
const loading = ref(true);
const message = ref("");
const statusFilter = ref<"" | TeacherReport["status"]>("");
const updatingId = ref("");

const filtered = computed(() =>
  statusFilter.value
    ? reports.value.filter((report) => report.status === statusFilter.value)
    : reports.value
);
const openCount = computed(
  () => reports.value.filter((report) => report.status === "open").length
);

function statusLabel(status: TeacherReport["status"]) {
  if (status === "reviewed") {
    return "已查看";
  }
  if (status === "closed") {
    return "已关闭";
  }
  return "待处理";
}

async function load() {
  loading.value = true;
  message.value = "";
  try {
    reports.value = await getTeacherReports();
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "反馈列表加载失败。";
  } finally {
    loading.value = false;
  }
}

async function changeStatus(
  report: TeacherReport,
  status: TeacherReport["status"]
) {
  updatingId.value = report.id;
  message.value = "";
  try {
    await updateTeacherReport(report.id, status);
    await load();
    message.value = "反馈状态已更新。";
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "反馈状态更新失败。";
  } finally {
    updatingId.value = "";
  }
}

onMounted(load);
</script>

<template>
  <section>
    <PageHeader
      title="内容反馈"
      lead="查看学生提交的图表与题目问题，并跟踪处理状态。"
    >
      <template #actions>
        <span class="teacher-count-badge">{{ openCount }} 条待处理</span>
      </template>
    </PageHeader>

    <div class="teacher-filter-bar compact">
      <label>
        <span>状态</span>
        <select v-model="statusFilter">
          <option value="">全部状态</option>
          <option value="open">待处理</option>
          <option value="reviewed">已查看</option>
          <option value="closed">已关闭</option>
        </select>
      </label>
    </div>

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>
    <p v-if="loading" class="teacher-loading">正在加载内容反馈</p>

    <section v-if="!loading" class="teacher-panel">
      <header class="teacher-panel-head">
        <div>
          <h2>反馈记录</h2>
          <p>当前显示 {{ filtered.length }} 条，共 {{ reports.length }} 条。</p>
        </div>
      </header>
      <div v-if="!filtered.length" class="teacher-empty">
        当前条件下没有内容反馈。
      </div>
      <ol v-else class="teacher-report-list">
        <li v-for="report in filtered" :key="report.id">
          <div class="teacher-report-meta">
            <span class="teacher-status" :class="report.status">
              {{ statusLabel(report.status) }}
            </span>
            <span>{{ report.username || "已删除账号" }}</span>
            <time>{{ formatDateTime(report.created_at) }}</time>
          </div>
          <div class="teacher-report-body">
            <strong>{{ report.scene_id || report.question_id || "站点反馈" }}</strong>
            <p>{{ report.message }}</p>
          </div>
          <div class="teacher-report-actions">
            <button
              type="button"
              :disabled="updatingId === report.id || report.status === 'reviewed'"
              @click="changeStatus(report, 'reviewed')"
            >
              标记已查看
            </button>
            <button
              type="button"
              :disabled="updatingId === report.id || report.status === 'closed'"
              @click="changeStatus(report, 'closed')"
            >
              关闭反馈
            </button>
          </div>
        </li>
      </ol>
    </section>
  </section>
</template>
