<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import {
  createTeacherAnnouncement,
  getTeacherAnnouncements,
  removeTeacherAnnouncement,
  updateTeacherAnnouncement
} from "@/api/teacher";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import type {
  TeacherAnnouncement,
  TeacherAnnouncementInput
} from "@/types/teacher";
import { formatDateTime } from "@/utils/adminFormat";

interface AnnouncementDraft {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  publishedAt: string;
  expiresAt: string;
}

const announcements = ref<TeacherAnnouncement[]>([]);
const loading = ref(true);
const message = ref("");
const saving = ref(false);
const deletingId = ref("");
const formMessage = ref("");
const dialog = ref<HTMLDialogElement | null>(null);
const draft = ref<AnnouncementDraft | null>(null);

const publishedCount = computed(
  () =>
    announcements.value.filter(
      (item) =>
        new Date(item.published_at) <= new Date() &&
        (!item.expires_at || new Date(item.expires_at) > new Date())
    ).length
);

function toLocalInput(value: string | null) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toIso(value: string) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function stateLabel(item: TeacherAnnouncement) {
  if (new Date(item.published_at) > new Date()) {
    return "计划发布";
  }
  if (item.expires_at && new Date(item.expires_at) <= new Date()) {
    return "已结束";
  }
  return "展示中";
}

async function load() {
  loading.value = true;
  message.value = "";
  try {
    announcements.value = await getTeacherAnnouncements();
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "公告加载失败。";
  } finally {
    loading.value = false;
  }
}

async function openNew() {
  draft.value = {
    id: "",
    title: "",
    body: "",
    pinned: false,
    publishedAt: toLocalInput(new Date().toISOString()),
    expiresAt: ""
  };
  formMessage.value = "";
  await nextTick();
  dialog.value?.showModal();
}

async function openEdit(item: TeacherAnnouncement) {
  draft.value = {
    id: item.id,
    title: item.title,
    body: item.body,
    pinned: item.pinned,
    publishedAt: toLocalInput(item.published_at),
    expiresAt: toLocalInput(item.expires_at)
  };
  formMessage.value = "";
  await nextTick();
  dialog.value?.showModal();
}

function closeDialog() {
  dialog.value?.close();
  draft.value = null;
  formMessage.value = "";
}

function dismissDialog(event: MouseEvent) {
  if (event.target === dialog.value) {
    closeDialog();
  }
}

async function saveAnnouncement() {
  if (!draft.value || saving.value) {
    return;
  }
  const value = draft.value;
  if (!value.title.trim() || !value.body.trim()) {
    formMessage.value = "请填写公告标题和正文。";
    return;
  }
  if (
    value.expiresAt &&
    value.publishedAt &&
    new Date(value.expiresAt) <= new Date(value.publishedAt)
  ) {
    formMessage.value = "结束时间必须晚于发布时间。";
    return;
  }
  const payload: TeacherAnnouncementInput = {
    title: value.title.trim(),
    body: value.body.trim(),
    pinned: value.pinned,
    publishedAt: toIso(value.publishedAt) || undefined,
    expiresAt: toIso(value.expiresAt) || null
  };
  saving.value = true;
  formMessage.value = "";
  try {
    if (value.id) {
      await updateTeacherAnnouncement(value.id, payload);
    } else {
      await createTeacherAnnouncement(payload);
    }
    closeDialog();
    await load();
    message.value = value.id ? "公告已更新。" : "公告已发布。";
  } catch (error) {
    formMessage.value =
      error instanceof Error ? error.message : "公告保存失败。";
  } finally {
    saving.value = false;
  }
}

function handleDialogClose() {
  draft.value = null;
  formMessage.value = "";
}

async function deleteAnnouncement(item: TeacherAnnouncement) {
  if (deletingId.value) {
    return;
  }
  const confirmed = window.confirm(
    `删除公告“${item.title}”？删除后学生端将不再显示。`
  );
  if (!confirmed) {
    return;
  }
  deletingId.value = item.id;
  message.value = "";
  try {
    await removeTeacherAnnouncement(item.id);
    await load();
    message.value = "公告已删除。";
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "公告删除失败。";
  } finally {
    deletingId.value = "";
  }
}

onMounted(load);
</script>

<template>
  <section>
    <PageHeader
      title="公告"
      lead="发布课程通知和学生端首页公告，支持置顶与定时结束。"
    >
      <template #actions>
        <button type="button" class="button button-small" @click="openNew">
          <AppIcon name="plus" :size="14" />
          新建公告
        </button>
      </template>
    </PageHeader>

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>
    <p v-if="loading" class="teacher-loading">正在加载公告</p>

    <section v-if="!loading" class="teacher-panel">
      <header class="teacher-panel-head">
        <div>
          <h2>公告列表</h2>
          <p>
            共 {{ announcements.length }} 条，{{ publishedCount }} 条正在学生端展示。
          </p>
        </div>
      </header>
      <div v-if="!announcements.length" class="teacher-empty">
        尚未发布公告。
      </div>
      <ol v-else class="teacher-announcement-list">
        <li v-for="item in announcements" :key="item.id">
          <div class="teacher-announcement-head">
            <span
              class="teacher-status"
              :class="{ published: stateLabel(item) === '展示中' }"
            >
              {{ stateLabel(item) }}
            </span>
            <span v-if="item.pinned" class="teacher-pin-badge">置顶</span>
            <time>{{ formatDateTime(item.published_at) }}</time>
            <time v-if="item.expires_at">
              至 {{ formatDateTime(item.expires_at) }}
            </time>
          </div>
          <h3>{{ item.title }}</h3>
          <p>{{ item.body }}</p>
          <footer>
            <small>
              {{ item.created_by_username || "教师账号" }}
            </small>
            <span>
              <button
                type="button"
                class="teacher-text-button"
                @click="openEdit(item)"
              >
                编辑
              </button>
              <button
                type="button"
                class="teacher-text-button danger"
                :disabled="deletingId === item.id"
                @click="deleteAnnouncement(item)"
              >
                {{ deletingId === item.id ? "删除中" : "删除" }}
              </button>
            </span>
          </footer>
        </li>
      </ol>
    </section>

    <dialog
      ref="dialog"
      class="teacher-dialog"
      aria-labelledby="announcement-dialog-title"
      @click="dismissDialog"
      @close="handleDialogClose"
    >
      <form
        v-if="draft"
        class="teacher-dialog-form"
        @submit.prevent="saveAnnouncement"
      >
        <header>
          <div>
            <span>学生端首页</span>
            <h2 id="announcement-dialog-title">
              {{ draft.id ? "编辑公告" : "新建公告" }}
            </h2>
          </div>
          <button
            type="button"
            class="teacher-icon-button"
            aria-label="关闭公告编辑"
            @click="closeDialog"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="teacher-form-grid">
          <label class="teacher-field teacher-field-wide">
            <span>标题</span>
            <input v-model="draft.title" type="text" maxlength="120" required>
          </label>
          <label class="teacher-field teacher-field-wide">
            <span>正文</span>
            <textarea v-model="draft.body" rows="8" maxlength="8000" required />
          </label>
          <label class="teacher-field">
            <span>发布时间</span>
            <input v-model="draft.publishedAt" type="datetime-local">
          </label>
          <label class="teacher-field">
            <span>结束时间</span>
            <input v-model="draft.expiresAt" type="datetime-local">
          </label>
          <label class="teacher-check-field teacher-field-wide">
            <input v-model="draft.pinned" type="checkbox">
            <span>在学生端公告区置顶显示</span>
          </label>
        </div>

        <p class="teacher-form-status" role="status">{{ formMessage }}</p>
        <footer>
          <button
            type="button"
            class="button button-secondary button-small"
            @click="closeDialog"
          >
            取消
          </button>
          <button
            type="submit"
            class="button button-small"
            :disabled="saving"
          >
            {{ saving ? "保存中" : "保存公告" }}
          </button>
        </footer>
      </form>
    </dialog>
  </section>
</template>
