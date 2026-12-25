<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { get, request } from "@/api/client";
import PageHeader from "@/components/PageHeader.vue";
import { useProfileStore } from "@/stores/profile";
import { useProgressStore } from "@/stores/progress";
import { useQuestionBankStore } from "@/stores/questionBank";
import { useVideoProgressStore } from "@/stores/videoProgress";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";

const profile = useProfileStore();
const progress = useProgressStore();
const bank = useQuestionBankStore();
const videoProgress = useVideoProgressStore();
const auth = useAuthStore();
const learningData = useLearningDataStore();

const displayName = ref(
  auth.user?.displayName ?? profile.profile?.displayName ?? ""
);
const className = ref(
  auth.user?.className ?? profile.profile?.className ?? ""
);
const showChartLabels = ref(
  auth.user?.preferences.showChartLabels ??
    profile.preferences.showChartLabels
);
const practiceFeedback = ref(
  auth.user?.preferences.practiceFeedback ??
    profile.preferences.practiceFeedback
);

watch(
  () => auth.user,
  (user) => {
    if (!user) {
      return;
    }
    displayName.value = user.displayName;
    className.value = user.className;
    showChartLabels.value = user.preferences.showChartLabels;
    practiceFeedback.value = user.preferences.practiceFeedback;
  }
);
const savedMessage = ref("");
const clearDialog = ref<HTMLDialogElement | null>(null);
const deletePassword = ref("");
const deleteError = ref("");
const identityStorageCopy = computed(() =>
  auth.user
    ? "显示名称与班级会同步到服务器账号，并用于学习档案和管理员识别。"
    : "显示名称与班级只保存在当前浏览器，不会上传到服务器。"
);
const dataStorageCopy = computed(() =>
  auth.user
    ? "登录状态下，练习记录、图表记录、视频观看进度、掌握状态和 AI 对话会同步到服务器。浏览器本地仍保留界面偏好。"
    : "学习档案、图表查看记录、视频观看进度、练习与测试记录均保存在当前浏览器。更换设备或清除浏览器数据后将无法恢复。"
);

async function saveSettings() {
  if (!displayName.value.trim()) {
    savedMessage.value = "显示名称不能为空。";
    return;
  }

  const preferences = {
    showChartLabels: showChartLabels.value,
    practiceFeedback: practiceFeedback.value
  };
  profile.saveProfile(displayName.value, className.value);
  profile.updatePreferences(preferences);
  if (auth.user) {
    const updated = await auth
      .updateProfile({
        displayName: displayName.value,
        className: className.value,
        preferences
      })
      .catch(() => null);
    if (!updated) {
      savedMessage.value = "服务器设置保存失败，本机设置已保留。";
      return;
    }
    await learningData.load(true);
  }
  savedMessage.value = "设置已保存。";
}

async function exportData() {
  let data: unknown;
  if (auth.user) {
    try {
      data = await get("/me/export");
    } catch {
      savedMessage.value = "服务器导出失败，请稍后重试。";
      return;
    }
  } else {
    data = Object.fromEntries(
      Object.keys(window.localStorage)
        .filter((key) => key.startsWith("microecon-"))
        .map((key) => [key, window.localStorage.getItem(key)])
    );
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `microecon-learning-backup-${date}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  savedMessage.value = "学习数据已导出。";
}

function openClearDialog() {
  deletePassword.value = "";
  deleteError.value = "";
  clearDialog.value?.showModal();
}

async function clearAllData() {
  deleteError.value = "";
  if (auth.user) {
    if (!deletePassword.value) {
      deleteError.value = "请输入账号密码以确认注销。";
      return;
    }
    try {
      await request("/me", {
        method: "DELETE",
        body: JSON.stringify({ password: deletePassword.value })
      });
      auth.user = null;
    } catch {
      deleteError.value = "密码不正确或服务器暂时无法处理。";
      return;
    }
  }
  clearDialog.value?.close();
  profile.clearProfile();
  progress.resetProgress();
  bank.clearAttempts();
  bank.clearStarred();
  videoProgress.clearLocal();
  learningData.clear();
  window.location.assign("/");
}

async function logout() {
  await auth.logout();
  progress.clearServerMastery();
  learningData.clear();
  window.location.assign("/login");
}

onMounted(() => {
  if (auth.user) {
    void learningData.load();
  }
});
</script>

<template>
  <main id="main-content" class="app-page settings-page">
    <PageHeader title="设置">
      <template #actions>
        <RouterLink class="button button-secondary" to="/me">查看学习档案</RouterLink>
      </template>
    </PageHeader>

    <div class="settings-layout">
      <form class="settings-form" @submit.prevent="saveSettings">
        <section aria-labelledby="identity-title">
          <header class="section-heading">
            <p>学习档案</p>
            <h2 id="identity-title">显示名称与班级</h2>
            <span>{{ identityStorageCopy }}</span>
          </header>
          <div class="field-grid">
            <div class="field">
              <label for="settings-name">显示名称</label>
              <input
                id="settings-name"
                v-model="displayName"
                type="text"
                autocomplete="nickname"
                maxlength="24"
                required
                aria-describedby="settings-name-hint"
              >
              <small id="settings-name-hint">最多 24 个字符。</small>
            </div>
            <div class="field">
              <label for="settings-class">班级或专业</label>
              <input
                id="settings-class"
                v-model="className"
                type="text"
                autocomplete="organization-title"
                maxlength="40"
              >
            </div>
          </div>
        </section>

        <section aria-labelledby="preference-title">
          <header class="section-heading">
            <p>显示与练习</p>
            <h2 id="preference-title">图表显示与练习解析</h2>
            <span>设置将在下次打开图表或开始练习时生效。</span>
          </header>
          <label class="toggle-row" for="settings-labels">
            <span>
              <strong>图表默认显示文字信息</strong>
              <small>打开图表时显示面积名称、关键点标签和当前值，可在图表内切换。</small>
            </span>
            <input
              id="settings-labels"
              v-model="showChartLabels"
              type="checkbox"
              switch
            >
          </label>
          <div class="field select-field">
            <label for="settings-feedback">章节练习解析显示方式</label>
            <select id="settings-feedback" v-model="practiceFeedback">
              <option value="instant">选择答案后立即显示</option>
              <option value="after-submit">点击检查后显示</option>
            </select>
            <small>查看解析后，本题答案将不能修改。</small>
          </div>
        </section>

        <p class="save-status" role="status">{{ savedMessage }}</p>
        <div class="form-actions">
          <button type="submit" class="button">
            保存设置
            <span aria-hidden="true">→</span>
          </button>
          <RouterLink class="text-link" to="/me">放弃修改并返回学习档案</RouterLink>
        </div>
      </form>

      <aside class="data-aside" aria-labelledby="data-title">
        <section class="data-panel">
          <p>学习数据</p>
          <h2 id="data-title">管理学习数据</h2>
          <p>{{ dataStorageCopy }}</p>
          <dl>
            <div>
              <dt>已查看图表</dt>
              <dd>
                {{
                  auth.user && learningData.data
                    ? new Set(
                        learningData.data.chartRecords.map(
                          (record) => record.scene_id
                        )
                      ).size
                    : progress.visitedCount
                }}
                张
              </dd>
            </div>
            <div>
              <dt>练习与测试记录</dt>
              <dd>
                {{
                  auth.user && learningData.data
                    ? learningData.data.stats?.attempts ?? 0
                    : bank.attempts.length
                }}
                次
              </dd>
            </div>
            <div>
              <dt>学习档案</dt>
              <dd>{{ auth.user || profile.hasProfile ? "已创建" : "未创建" }}</dd>
            </div>
            <div>
              <dt>已掌握知识点</dt>
              <dd>{{ progress.masteredCountByType("section") }} 个</dd>
            </div>
            <div>
              <dt>已掌握图表</dt>
              <dd>{{ progress.masteredCountByType("chart") }} 张</dd>
            </div>
          </dl>
          <button type="button" class="button button-secondary data-button" @click="exportData">
            导出学习数据
          </button>
          <button type="button" class="danger-button" @click="openClearDialog">
            {{ auth.user ? "注销账号并清除数据" : "清除学习数据" }}
          </button>
        </section>

        <section class="account-panel">
          <p>{{ auth.user ? "服务器账号" : "在线账号" }}</p>
          <strong>{{ auth.user ? auth.user.username : "未登录" }}</strong>
          <span v-if="auth.user">
            练习、图表记录和 AI 对话同步到服务器。当前角色：
            {{ auth.user.role === "admin" ? "管理员" : "学生" }}。
          </span>
          <span v-else>
            登录后可跨设备同步学习记录。当前学习档案仍只保存在此浏览器。
          </span>
          <template v-if="auth.user">
            <RouterLink class="text-link" to="/account">
              打开账号中心
            </RouterLink>
            <RouterLink v-if="auth.isAdmin" class="text-link" to="/admin">
              打开管理后台
            </RouterLink>
            <button type="button" class="text-link" @click="logout">
              退出登录
            </button>
          </template>
          <RouterLink v-else class="text-link" to="/login">
            登录并启用同步
          </RouterLink>
        </section>
      </aside>
    </div>

    <dialog
      ref="clearDialog"
      class="clear-dialog"
      aria-labelledby="clear-dialog-title"
    >
      <form method="dialog">
        <p>清除数据</p>
        <h2 id="clear-dialog-title">清除全部学习数据？</h2>
        <p v-if="auth.user">
          将注销服务器账号并删除学习档案、图表记录、练习记录、本机收藏和 AI 对话。该操作无法撤销。
        </p>
        <p v-else>
          将删除当前浏览器的学习档案、图表查看记录、练习与测试记录、题目收藏和设置。该操作无法撤销。
        </p>
        <div v-if="auth.user" class="field delete-password">
          <label for="delete-password">账号密码</label>
          <input
            id="delete-password"
            v-model="deletePassword"
            type="password"
            autocomplete="current-password"
            @keydown.enter.prevent="clearAllData"
          >
        </div>
        <p v-if="deleteError" class="delete-error" role="status">
          {{ deleteError }}
        </p>
        <div class="dialog-actions">
          <button type="submit" value="cancel" class="button button-secondary">
            取消
          </button>
          <button type="button" class="danger-confirm" @click="clearAllData">
            清除数据
          </button>
        </div>
      </form>
    </dialog>
  </main>
</template>

<style scoped>
.settings-page {
  max-width: var(--content-max);
}

.settings-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 16px;
  align-items: start;
  margin-top: 20px;
}

.settings-form,
.data-panel,
.account-panel {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.settings-form {
  padding: 24px;
}

.settings-form > section {
  padding-bottom: 24px;
}

.settings-form > section + section {
  padding-top: 22px;
  border-top: 1px solid var(--line);
}

.section-heading {
  margin-bottom: 18px;
}

.section-heading p,
.data-panel > p:first-child,
.account-panel > p:first-child {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.section-heading h2,
.data-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.3;
}

.section-heading > span {
  display: block;
  margin-top: 5px;
  color: var(--muted);
  font-size: 13px;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.field {
  display: grid;
  gap: 6px;
}

.field label {
  font-size: 12.5px;
  font-weight: 600;
}

.field input,
.field select {
  width: 100%;
  min-height: 44px;
  padding: 9px 11px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  outline: 0;
  font-size: 14px;
}

.field input:focus-visible,
.field select:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 2px rgba(24, 24, 27, 0.1);
}

.field small {
  color: var(--muted);
  font-size: 12px;
}

.select-field {
  max-width: 460px;
  margin-top: 17px;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  padding: 14px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.toggle-row > span {
  display: grid;
  gap: 3px;
}

.toggle-row strong {
  font-size: 13.5px;
}

.toggle-row small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

.toggle-row input {
  width: 44px;
  height: 24px;
  flex: none;
  accent-color: var(--forest);
}

.save-status {
  min-height: 19px;
  margin: 0;
  color: var(--forest);
  font-size: 12px;
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 15px;
}

.data-aside {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-self: start;
  position: sticky;
  top: 18px;
}

.data-panel,
.account-panel {
  padding: 20px;
}

.data-panel > p:nth-of-type(2) {
  margin: 9px 0 14px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
}

.data-panel dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  padding: 0;
  margin: 0 0 14px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.data-panel dl div {
  padding: 10px 8px;
  background: var(--surface-muted);
}

.data-panel dt {
  color: var(--muted);
  font-size: 12px;
}

.data-panel dd {
  margin: 3px 0 0;
  font-size: 13px;
  font-weight: 700;
}

.data-button {
  width: 100%;
}

.danger-button {
  width: 100%;
  min-height: 38px;
  margin-top: 8px;
  color: var(--loss);
  background: var(--loss-soft);
  border: 1px solid var(--loss);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.account-panel {
  display: grid;
  gap: 5px;
  background: var(--paper-strong);
}

.account-panel strong {
  font-size: 17px;
}

.account-panel > span {
  margin-bottom: 5px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
}

.account-panel .text-link {
  width: max-content;
  padding: 0;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.delete-password {
  margin-top: 13px;
}

.delete-error {
  margin: 8px 0 0;
  color: var(--loss);
  font-size: 12px;
}

.clear-dialog {
  width: min(470px, calc(100% - 32px));
  padding: 0;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.clear-dialog::backdrop {
  background: rgba(9, 9, 11, 0.56);
  backdrop-filter: blur(3px);
}

.clear-dialog form {
  padding: 24px;
}

.clear-dialog form > p:first-child {
  margin: 0 0 6px;
  color: var(--loss);
  font-size: 12px;
  font-weight: 650;
}

.clear-dialog h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.3;
}

.clear-dialog form > p:nth-child(3) {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 13.5px;
  line-height: 1.7;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 22px;
}

.danger-confirm {
  min-height: 40px;
  padding: 9px 15px;
  color: #ffffff;
  background: var(--loss);
  border: 1px solid var(--loss);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  font-weight: 650;
}

@media (max-width: 980px) {
  .settings-layout {
    grid-template-columns: 1fr;
  }

  .data-aside {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    position: static;
  }
}

@media (max-width: 620px) {
  .settings-form {
    padding: 17px;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  .data-aside {
    grid-template-columns: 1fr;
  }
}
</style>
