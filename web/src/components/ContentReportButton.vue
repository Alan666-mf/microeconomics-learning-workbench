<script setup lang="ts">
import { ref, useId } from "vue";
import { post } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import AppIcon from "./AppIcon.vue";

const props = defineProps<{
  sceneId?: string;
  questionId?: string;
  compact?: boolean;
}>();

const auth = useAuthStore();
const titleId = useId();
const messageId = useId();
const dialog = ref<HTMLDialogElement | null>(null);
const message = ref("");
const status = ref("");
const submitting = ref(false);

function open() {
  status.value = "";
  if (!auth.isAuthenticated) {
    status.value = "登录后才能提交内容反馈。";
  }
  dialog.value?.showModal();
}

function close() {
  dialog.value?.close();
}

async function submit() {
  if (!auth.isAuthenticated) {
    status.value = "登录后才能提交内容反馈。";
    return;
  }
  if (message.value.trim().length < 5) {
    status.value = "请写明问题位置或错误内容。";
    return;
  }
  submitting.value = true;
  try {
    await post("/content-reports", {
      sceneId: props.sceneId,
      questionId: props.questionId,
      message: message.value.trim()
    });
    status.value = "反馈已提交。";
    message.value = "";
  } catch (error) {
    status.value =
      error instanceof Error ? error.message : "反馈提交失败。";
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <button
    type="button"
    :class="compact ? 'report-link' : 'copy-button'"
    aria-label="报告问题"
    title="报告问题"
    @click="open"
  >
    <AppIcon name="warning" :size="13" />
    <span class="action-label">报告问题</span>
  </button>
  <dialog ref="dialog" class="report-dialog" :aria-labelledby="titleId">
    <form method="dialog" @submit.prevent>
      <header>
        <div>
          <p>内容反馈</p>
          <h2 :id="titleId">报告错误或不清晰之处</h2>
        </div>
        <button type="button" class="close" aria-label="关闭" @click="close">
          <AppIcon name="close" :size="17" />
        </button>
      </header>
      <p class="report-context">
        反馈对象：{{ questionId || sceneId || "当前页面" }}
      </p>
      <label :for="messageId">问题说明</label>
      <textarea
        :id="messageId"
        v-model="message"
        rows="5"
        maxlength="1000"
        placeholder="说明错误内容、所在步骤或希望核对的知识点。"
      />
      <p class="report-status" role="status">{{ status }}</p>
      <div class="report-actions">
        <RouterLink v-if="!auth.isAuthenticated" class="text-link" to="/login">
          前往登录
        </RouterLink>
        <button type="button" class="button button-secondary" @click="close">
          关闭
        </button>
        <button
          type="button"
          class="button"
          :disabled="submitting || !auth.isAuthenticated"
          @click="submit"
        >
          {{ submitting ? "提交中" : "提交反馈" }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.copy-button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 10px;
  color: var(--ink-soft);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
}

.copy-button:hover,
.report-link:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.report-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
}

.report-dialog {
  width: min(500px, calc(100% - 28px));
  padding: 0;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.report-dialog::backdrop {
  background: rgba(9, 9, 11, 0.52);
}

.report-dialog form {
  display: grid;
  gap: 9px;
  padding: 20px;
}

.report-dialog header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-dialog header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.report-dialog h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
}

.close {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.report-context {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.report-dialog label {
  font-size: 12px;
  font-weight: 650;
}

.report-dialog textarea {
  width: 100%;
  padding: 9px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  outline: 0;
  resize: vertical;
  font-size: 13px;
  line-height: 1.55;
}

.report-dialog textarea:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 2px rgba(24, 24, 27, 0.1);
}

.report-status {
  min-height: 17px;
  margin: 0;
  color: var(--profit);
  font-size: 12px;
}

.report-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.report-actions .text-link {
  margin-right: auto;
}
</style>
