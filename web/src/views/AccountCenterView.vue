<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ApiClientError } from "@/api/client";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";
import { useProfileStore } from "@/stores/profile";
import { useProgressStore } from "@/stores/progress";

const auth = useAuthStore();
const learningData = useLearningDataStore();
const profile = useProfileStore();
const progress = useProgressStore();
const router = useRouter();

const displayName = ref(auth.user?.displayName ?? "");
const className = ref(auth.user?.className ?? "");

watch(
  () => auth.user,
  (user) => {
    if (user) {
      displayName.value = user.displayName;
      className.value = user.className;
    }
  },
  { immediate: true }
);
const currentPassword = ref("");
const newPassword = ref("");
const confirmPassword = ref("");
const profileMessage = ref("");
const passwordMessage = ref("");
const savingProfile = ref(false);
const savingPassword = ref(false);

const accountName = computed(
  () => auth.user?.displayName || profile.displayName || "学习档案"
);
const accountInitial = computed(
  () => accountName.value.trim().slice(0, 1) || "学"
);

async function saveProfile() {
  if (!auth.user) {
    return;
  }
  if (!displayName.value.trim()) {
    profileMessage.value = "显示名称不能为空。";
    return;
  }
  savingProfile.value = true;
  profileMessage.value = "";
  try {
    await auth.updateProfile({
      displayName: displayName.value.trim(),
      className: className.value.trim(),
      preferences: auth.user.preferences
    });
    profile.saveProfile(displayName.value, className.value);
    profileMessage.value = "账号资料已保存。";
  } catch {
    profileMessage.value = "资料保存失败，请稍后重试。";
  } finally {
    savingProfile.value = false;
  }
}

async function changePassword() {
  passwordMessage.value = "";
  if (!currentPassword.value || !newPassword.value) {
    passwordMessage.value = "请填写当前密码和新密码。";
    return;
  }
  if (newPassword.value.length < 10) {
    passwordMessage.value = "新密码至少需要 10 个字符。";
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordMessage.value = "两次输入的新密码不一致。";
    return;
  }

  savingPassword.value = true;
  try {
    await auth.changePassword(currentPassword.value, newPassword.value);
    progress.clearServerMastery();
    learningData.clear();
    await router.push({
      path: "/login",
      query: { changed: "1" }
    });
  } catch (error) {
    passwordMessage.value =
      error instanceof ApiClientError
        ? error.message
        : "密码修改失败，请稍后重试。";
  } finally {
    savingPassword.value = false;
  }
}

async function logout() {
  await auth.logout();
  progress.clearServerMastery();
  learningData.clear();
  await router.push("/login");
}
</script>

<template>
  <main id="main-content" class="app-page account-center-page">
    <PageHeader title="账号中心">
      <template #actions>
        <RouterLink class="button button-secondary" to="/me">
          <AppIcon name="account" :size="15" />
          查看学习档案
        </RouterLink>
        <RouterLink class="button" to="/settings">
          <AppIcon name="settings" :size="15" />
          数据设置
        </RouterLink>
      </template>
    </PageHeader>

    <template v-if="auth.user">
      <section class="account-hero" aria-labelledby="account-hero-title">
        <span class="account-avatar">{{ accountInitial }}</span>
        <div>
          <p>当前账号</p>
          <h2 id="account-hero-title">{{ accountName }}</h2>
          <span>@{{ auth.user.username }}</span>
        </div>
        <dl>
          <div>
            <dt>班级或专业</dt>
            <dd>{{ auth.user.className || "未填写" }}</dd>
          </div>
          <div>
            <dt>账号角色</dt>
            <dd>{{ auth.user.role === "admin" ? "管理员" : "学生" }}</dd>
          </div>
          <div>
            <dt>同步状态</dt>
            <dd class="synced">已启用</dd>
          </div>
        </dl>
      </section>

      <div class="account-layout">
        <div class="account-main">
          <form class="account-section" @submit.prevent="saveProfile">
            <header>
              <p>基本资料</p>
              <h2>显示名称与班级</h2>
              <span>这些信息用于学习档案、排行榜和管理员识别。</span>
            </header>
            <div class="field-grid">
              <label class="field">
                <span>显示名称</span>
                <input
                  v-model="displayName"
                  type="text"
                  maxlength="24"
                  autocomplete="nickname"
                  required
                >
              </label>
              <label class="field">
                <span>班级或专业</span>
                <input
                  v-model="className"
                  type="text"
                  maxlength="40"
                  autocomplete="organization-title"
                >
              </label>
            </div>
            <p v-if="profileMessage" class="form-message" role="status">
              {{ profileMessage }}
            </p>
            <button type="submit" class="button" :disabled="savingProfile">
              {{ savingProfile ? "保存中" : "保存资料" }}
            </button>
          </form>

          <form class="account-section" @submit.prevent="changePassword">
            <header>
              <p>账号安全</p>
              <h2>修改密码</h2>
              <span>修改成功后，其他设备上的登录会话将失效。</span>
            </header>
            <div class="field-grid">
              <label class="field field-full">
                <span>当前密码</span>
                <input
                  v-model="currentPassword"
                  type="password"
                  autocomplete="current-password"
                  required
                >
              </label>
              <label class="field">
                <span>新密码</span>
                <input
                  v-model="newPassword"
                  type="password"
                  minlength="10"
                  autocomplete="new-password"
                  required
                >
                <small>至少 10 个字符。</small>
              </label>
              <label class="field">
                <span>确认新密码</span>
                <input
                  v-model="confirmPassword"
                  type="password"
                  minlength="10"
                  autocomplete="new-password"
                  required
                >
              </label>
            </div>
            <p v-if="passwordMessage" class="form-message error" role="status">
              {{ passwordMessage }}
            </p>
            <button type="submit" class="button" :disabled="savingPassword">
              {{ savingPassword ? "修改中" : "修改密码" }}
            </button>
          </form>
        </div>

        <aside class="account-aside">
          <section>
            <p>学习记录</p>
            <h2>服务器同步</h2>
            <span>
              练习记录、图表记录、AI 对话、章节掌握状态和术语掌握状态会同步到服务器。
            </span>
            <RouterLink to="/settings">
              导出学习数据
              <AppIcon name="arrow-right" :size="12" />
            </RouterLink>
          </section>
          <section>
            <p>密码恢复</p>
            <h2>恢复码</h2>
            <span>
              注册时生成的恢复码只显示一次。忘记密码时，可在登录页使用用户名和恢复码重置密码。
            </span>
            <RouterLink to="/login">
              前往恢复密码
              <AppIcon name="arrow-right" :size="12" />
            </RouterLink>
          </section>
          <section v-if="auth.isAdmin">
            <p>管理权限</p>
            <h2>运营后台</h2>
            <span>管理用户状态、内容举报和题库导入导出。</span>
            <RouterLink to="/admin">
              打开管理后台
              <AppIcon name="arrow-right" :size="12" />
            </RouterLink>
          </section>
          <button type="button" class="logout-button" @click="logout">
            退出当前账号
          </button>
        </aside>
      </div>
    </template>

    <section v-else class="signed-out">
      <p>尚未登录</p>
      <h2>登录后启用学习同步</h2>
      <span>登录账号后，章节掌握状态、练习记录和图表记录可以跨设备保存。</span>
      <div>
        <RouterLink class="button" to="/login">登录账号</RouterLink>
        <RouterLink class="button button-secondary" to="/register">创建账号</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.account-center-page {
  max-width: var(--content-max);
}

.account-hero {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) minmax(300px, 0.9fr);
  gap: 18px;
  align-items: center;
  padding: 20px;
  margin-top: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.account-avatar {
  display: grid;
  width: 60px;
  height: 60px;
  place-items: center;
  color: #ffffff;
  background: var(--accent-grad);
  border-radius: var(--radius-md);
  font-family: var(--font-display);
  font-size: 24px;
}

.account-hero p,
.account-section header p,
.account-aside section > p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.account-hero h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
}

.account-hero > div > span {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.account-hero dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 0;
  margin: 0;
}

.account-hero dl div {
  padding: 9px 10px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.account-hero dt {
  color: var(--muted);
  font-size: 12px;
}

.account-hero dd {
  margin: 3px 0 0;
  font-size: 13px;
  font-weight: 650;
}

.account-hero dd.synced {
  color: var(--profit);
}

.account-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 16px;
  align-items: start;
  margin-top: 16px;
}

.account-main {
  display: grid;
  gap: 12px;
}

.account-section,
.account-aside section {
  padding: 20px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition: border-color 150ms ease;
}

.account-section:hover,
.account-aside section:hover {
  border-color: var(--line-strong);
}

.account-section header h2,
.account-aside section h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
}

.account-section header > span,
.account-aside section > span {
  display: block;
  margin-top: 5px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
  margin-top: 15px;
}

.field {
  display: grid;
  gap: 5px;
}

.field-full {
  grid-column: 1 / -1;
}

.field > span {
  font-size: 12.5px;
  font-weight: 600;
}

.field input {
  width: 100%;
  min-height: 44px;
  padding: 8px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
}

.field input:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  outline: 0;
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.field small {
  color: var(--muted);
  font-size: 12px;
}

.account-section > .button {
  margin-top: 13px;
}

.form-message {
  margin: 10px 0 0;
  color: var(--profit);
  font-size: 12px;
}

.form-message.error {
  color: var(--loss);
}

.account-aside {
  display: grid;
  gap: 10px;
}

.account-aside section > a {
  display: inline-flex;
  gap: 5px;
  margin-top: 10px;
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 600;
}

.account-aside section > a :deep(.app-icon) {
  transition: transform 150ms var(--ease-out);
}

.account-aside section > a:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.logout-button {
  min-height: 42px;
  color: var(--loss);
  background: var(--loss-soft);
  border: 1px solid var(--loss);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
}

.logout-button:hover {
  opacity: 0.9;
}

.signed-out {
  display: grid;
  max-width: 660px;
  justify-items: start;
  gap: 9px;
  padding: 50px 0;
}

.signed-out > p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.signed-out h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 35px;
}

.signed-out > span {
  color: var(--muted);
  font-size: 13px;
}

.signed-out > div {
  display: flex;
  gap: 8px;
  margin-top: 5px;
}

@media (max-width: 860px) {
  .account-hero {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .account-hero dl {
    grid-column: 1 / -1;
  }

  .account-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .account-hero {
    grid-template-columns: 1fr;
    justify-items: start;
  }

  .account-hero dl {
    width: 100%;
    grid-template-columns: 1fr;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  .field-full {
    grid-column: auto;
  }
}
</style>
