<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { getTeacherAuditLogs } from "@/api/teacher";
import AdminPagination from "@/components/AdminPagination.vue";
import PageHeader from "@/components/PageHeader.vue";
import type { Paged, TeacherAuditLog } from "@/types/teacher";
import { actionLabel, formatDateTime } from "@/utils/adminFormat";

const filters = reactive({
  username: "",
  action: "",
  ip: "",
  dateFrom: "",
  dateTo: ""
});
const page = ref(1);
const pageSize = 25;
const result = ref<Paged<TeacherAuditLog>>({
  items: [],
  total: 0,
  page: 1,
  pageSize
});
const loading = ref(true);
const message = ref("");

async function load(nextPage = page.value) {
  page.value = nextPage;
  loading.value = true;
  message.value = "";
  try {
    result.value = await getTeacherAuditLogs({
      ...filters,
      page: page.value,
      pageSize
    });
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "日志加载失败。";
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.username = "";
  filters.action = "";
  filters.ip = "";
  filters.dateFrom = "";
  filters.dateTo = "";
  void load(1);
}

onMounted(() => {
  void load();
});
</script>

<template>
  <section>
    <PageHeader
      title="日志"
      lead="查询账号登录与管理员操作记录。"
    />

    <form class="teacher-filter-bar" @submit.prevent="load(1)">
      <label>
        <span>用户</span>
        <input v-model="filters.username" type="search" placeholder="账号或显示名称">
      </label>
      <label>
        <span>动作</span>
        <input
          v-model="filters.action"
          type="search"
          placeholder="如 admin.user_updated"
        >
      </label>
      <label>
        <span>IP</span>
        <input v-model="filters.ip" type="search" placeholder="完整或部分 IP">
      </label>
      <label>
        <span>开始日期</span>
        <input v-model="filters.dateFrom" type="date">
      </label>
      <label>
        <span>结束日期</span>
        <input v-model="filters.dateTo" type="date">
      </label>
      <div class="teacher-filter-actions">
        <button type="submit" class="button button-small">查询</button>
        <button
          type="button"
          class="button button-secondary button-small"
          @click="resetFilters"
        >
          重置
        </button>
      </div>
    </form>

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>

    <section class="teacher-panel">
      <header class="teacher-panel-head">
        <div>
          <h2>操作与登录日志</h2>
          <p>共 {{ result.total }} 条记录，按时间倒序排列。</p>
        </div>
      </header>
      <p v-if="loading" class="teacher-loading">正在加载日志</p>
      <div v-else-if="!result.items.length" class="teacher-empty">
        当前条件下没有日志记录。
      </div>
      <div v-else class="teacher-table-wrap">
        <table class="teacher-table">
          <thead>
            <tr>
              <th scope="col">时间</th>
              <th scope="col">用户</th>
              <th scope="col">动作</th>
              <th scope="col">IP</th>
              <th scope="col">客户端</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in result.items" :key="log.id">
              <td>{{ formatDateTime(log.createdAt) }}</td>
              <td>
                <strong>{{ log.displayName || log.username || "未知用户" }}</strong>
                <small>{{ log.username || "账号已删除" }}</small>
              </td>
              <td>
                {{ actionLabel(log.action) }}
                <small>{{ log.action }}</small>
              </td>
              <td class="mono-number">{{ log.ip || "未记录" }}</td>
              <td class="teacher-ua">{{ log.userAgent || "未记录" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminPagination
        :page="result.page"
        :page-size="result.pageSize"
        :total="result.total"
        :busy="loading"
        @change="load"
      />
    </section>
  </section>
</template>
