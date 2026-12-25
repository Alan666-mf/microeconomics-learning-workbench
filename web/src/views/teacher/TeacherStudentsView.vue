<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { getTeacherUsers, updateTeacherUser } from "@/api/teacher";
import AdminPagination from "@/components/AdminPagination.vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import { useAuthStore } from "@/stores/auth";
import type { Paged, TeacherUser } from "@/types/teacher";
import {
  formatDateTime,
  roleLabel,
  statusLabel
} from "@/utils/adminFormat";

const auth = useAuthStore();
const filters = reactive({
  search: "",
  className: "",
  role: "",
  status: ""
});
const page = ref(1);
const pageSize = 20;
const result = ref<Paged<TeacherUser>>({
  items: [],
  total: 0,
  page: 1,
  pageSize
});
const loading = ref(true);
const updatingId = ref("");
const message = ref("");

async function load(nextPage = page.value) {
  page.value = nextPage;
  loading.value = true;
  message.value = "";
  try {
    result.value = await getTeacherUsers({
      ...filters,
      page: page.value,
      pageSize
    });
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "学生列表加载失败。";
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.search = "";
  filters.className = "";
  filters.role = "";
  filters.status = "";
  void load(1);
}

async function toggleStatus(user: TeacherUser) {
  const nextStatus = user.status === "active" ? "suspended" : "active";
  const label = user.displayName || user.username;
  const confirmed = window.confirm(
    nextStatus === "suspended"
      ? `确认暂停账号“${label}”？暂停后该账号将立即无法使用。`
      : `确认恢复账号“${label}”？`
  );
  if (!confirmed) {
    return;
  }
  updatingId.value = user.id;
  message.value = "";
  try {
    await updateTeacherUser(user.id, {
      status: nextStatus
    });
    await load();
    message.value =
      user.status === "active" ? "账号已暂停。" : "账号已恢复。";
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "账号状态更新失败。";
  } finally {
    updatingId.value = "";
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <section>
    <PageHeader
      title="学生管理"
      lead="按账号、班级和状态查找学生，并查看练习与登录活动。"
    />

    <form class="teacher-filter-bar" @submit.prevent="load(1)">
      <label>
        <span>搜索</span>
        <input
          v-model="filters.search"
          type="search"
          placeholder="账号、显示名称或班级"
        >
      </label>
      <label>
        <span>班级</span>
        <input v-model="filters.className" type="text" placeholder="完整班级名称">
      </label>
      <label>
        <span>角色</span>
        <select v-model="filters.role">
          <option value="">全部角色</option>
          <option value="student">学生</option>
          <option value="admin">管理员</option>
        </select>
      </label>
      <label>
        <span>状态</span>
        <select v-model="filters.status">
          <option value="">全部状态</option>
          <option value="active">正常</option>
          <option value="suspended">已暂停</option>
        </select>
      </label>
      <div class="teacher-filter-actions">
        <button type="submit" class="button button-small">筛选</button>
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
          <h2>学生账号</h2>
          <p>共 {{ result.total }} 个账号。</p>
        </div>
      </header>
      <p v-if="loading" class="teacher-loading">正在加载学生账号</p>
      <div v-else-if="!result.items.length" class="teacher-empty">
        当前条件下没有学生账号。
      </div>
      <div v-else class="teacher-table-wrap">
        <table class="teacher-table">
          <thead>
            <tr>
              <th scope="col">学生</th>
              <th scope="col">班级</th>
              <th scope="col">角色</th>
              <th scope="col">状态</th>
              <th scope="col">做题</th>
              <th scope="col">最近活跃</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in result.items" :key="user.id">
              <td>
                <div class="teacher-person">
                  <span class="teacher-avatar">
                    {{ (user.displayName || user.username).slice(0, 1) }}
                  </span>
                  <span>
                    <strong>{{ user.displayName || user.username }}</strong>
                    <small>{{ user.username }}</small>
                  </span>
                </div>
              </td>
              <td>{{ user.className || "未填写" }}</td>
              <td>{{ roleLabel(user.role) }}</td>
              <td>
                <span
                  class="teacher-status"
                  :class="user.status"
                >
                  {{ statusLabel(user.status) }}
                </span>
              </td>
              <td class="mono-number">{{ user.attemptCount }}</td>
              <td>{{ formatDateTime(user.lastActiveAt) }}</td>
              <td>
                <div class="teacher-row-actions">
                  <RouterLink :to="`/admin/students/${user.id}`">
                    详情
                    <AppIcon name="chevron-right" :size="13" />
                  </RouterLink>
                  <button
                    v-if="auth.user?.id !== user.id"
                    type="button"
                    :disabled="updatingId === user.id"
                    @click="toggleStatus(user)"
                  >
                    {{ user.status === "active" ? "暂停" : "恢复" }}
                  </button>
                </div>
              </td>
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
