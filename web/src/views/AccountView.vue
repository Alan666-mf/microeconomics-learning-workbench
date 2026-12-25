<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ApiClientError, get, post } from "@/api/client";
import AppIcon from "@/components/AppIcon.vue";
import BrandLogo from "@/components/BrandLogo.vue";
import { bookChapters } from "@/data/book";
import { bankQuestions } from "@/data/questions";
import { scenes } from "@/data/scenes";
import { useAuthStore } from "@/stores/auth";
import { useLearningDataStore } from "@/stores/learningData";
import { useProgressStore } from "@/stores/progress";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const learningData = useLearningDataStore();
const progress = useProgressStore();
const isRegister = computed(() => route.name === "register");
const title = computed(() =>
  isRegister.value ? "创建账号" : "账号登录"
);
const username = ref("");
const password = ref("");
const displayName = ref("");
const className = ref("");
const email = ref("");
const captchaPrompt = ref("");
const captchaToken = ref("");
const captchaAnswer = ref("");
const ageConfirmed = ref(false);
const consentConfirmed = ref(false);
const formMessage = ref("");
const recoveryCode = ref("");
const recoveryMode = ref(false);
const recoveryNewPassword = ref("");
const recoveryInput = ref("");
const recoverySuccess = ref("");
const rotatedRecoveryCode = ref("");
const loading = ref(false);

const signedIn = computed(() => auth.user);
const nextPath = computed(() => {
  const candidate = route.query.next;
  return typeof candidate === "string" &&
    candidate.startsWith("/") &&
    !candidate.startsWith("//")
    ? candidate
    : "/account";
});

async function loadCaptcha() {
  const result = await get<{ token: string; prompt: string }>(
    "/auth/captcha"
  );
  captchaToken.value = result.token;
  captchaPrompt.value = result.prompt;
  captchaAnswer.value = "";
}

function messageFromError(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return "请求失败，请稍后重试。";
}

async function submitLogin() {
  formMessage.value = "";
  if (!username.value.trim() || !password.value) {
    formMessage.value = "请输入用户名和密码。";
    return;
  }
  loading.value = true;
  try {
    await auth.login(username.value, password.value);
    await progress.loadServerMastery();
    await learningData.load(true);
    await router.push(nextPath.value);
  } catch (error) {
    formMessage.value = messageFromError(error);
  } finally {
    loading.value = false;
  }
}

async function submitRegister() {
  formMessage.value = "";
  if (!username.value.trim()) {
    formMessage.value = "请输入用户名。";
    return;
  }
  if (password.value.length < 10) {
    formMessage.value = "密码至少需要 10 个字符。";
    return;
  }
  if (!displayName.value.trim()) {
    formMessage.value = "请输入显示名称。";
    return;
  }
  if (!captchaAnswer.value.trim()) {
    formMessage.value = "请输入验证码答案。";
    return;
  }
  if (!ageConfirmed.value || !consentConfirmed.value) {
    formMessage.value = "请确认年龄声明和用户协议。";
    return;
  }
  loading.value = true;
  try {
    const result = await auth.register({
      username: username.value,
      password: password.value,
      displayName: displayName.value,
      className: className.value,
      email: email.value,
      ageConfirmed: true,
      consentVersion: "2026-11-18-v1",
      captchaToken: captchaToken.value,
      captchaAnswer: captchaAnswer.value
    });
    recoveryCode.value = result.recoveryCode;
    await progress.loadServerMastery();
    await learningData.load(true);
  } catch (error) {
    formMessage.value = messageFromError(error);
    await loadCaptcha().catch(() => undefined);
  } finally {
    loading.value = false;
  }
}

async function submitRecovery() {
  formMessage.value = "";
  recoverySuccess.value = "";
  if (!recoveryInput.value.trim() || !recoveryNewPassword.value) {
    formMessage.value = "请填写恢复码和新密码。";
    return;
  }
  loading.value = true;
  try {
    const result = await post<{ ok: boolean; recoveryCode?: string }>(
      "/auth/recover-password",
      {
        username: username.value,
        recoveryCode: recoveryInput.value,
        newPassword: recoveryNewPassword.value
      }
    );
    recoverySuccess.value = result.recoveryCode
      ? "密码已重置，请保存下方新的恢复码，并使用新密码登录。"
      : "密码已重置，请使用新密码登录。";
    rotatedRecoveryCode.value = result.recoveryCode ?? "";
    recoveryMode.value = false;
    recoveryInput.value = "";
    recoveryNewPassword.value = "";
    password.value = "";
  } catch (error) {
    formMessage.value = messageFromError(error);
  } finally {
    loading.value = false;
  }
}

async function logout() {
  await auth.logout();
  progress.clearServerMastery();
  learningData.clear();
  await router.push("/login");
}

watch(isRegister, (registerMode) => {
  formMessage.value = "";
  if (registerMode) {
    recoveryMode.value = false;
    void loadCaptcha().catch(() => undefined);
  }
});

onMounted(() => {
  if (isRegister.value) {
    void loadCaptcha().catch(() => undefined);
  }
  if (route.query.changed === "1") {
    formMessage.value = "密码已修改。请使用新密码重新登录。";
  }
});
</script>

<template>
  <main id="main-content" class="auth-page">
    <div class="auth-split">
      <aside class="auth-showcase" aria-hidden="true">
        <RouterLink class="showcase-brand" to="/" tabindex="-1">
          <span class="auth-mark">
            <BrandLogo />
          </span>
          <span>
            <strong>微观经济学</strong>
            <small>学习工作台</small>
          </span>
        </RouterLink>

        <div class="showcase-copy">
          <p class="showcase-kicker">高鸿业微观经济学教学体系</p>
          <h2>把每一条曲线、公式与习题，连接成可验证的直觉</h2>
          <p>
            同步你的章节掌握进度、{{ scenes.length }} 张实时参数图表记录与 {{ bankQuestions.length }} 道分章练习错题本。
          </p>
        </div>

        <svg class="showcase-diagram" viewBox="0 0 360 190" fill="none">
          <line x1="32" y1="20" x2="32" y2="162" stroke="rgba(255,255,255,0.34)" stroke-width="1.2" />
          <line x1="32" y1="162" x2="332" y2="162" stroke="rgba(255,255,255,0.34)" stroke-width="1.2" />
          <path d="M 32 34 L 182 98 L 32 98 Z" fill="rgba(255,255,255,0.12)" />
          <path d="M 32 146 L 182 98 L 32 98 Z" fill="rgba(255,255,255,0.07)" />
          <line x1="32" y1="34" x2="318" y2="156" stroke="#99F6E4" stroke-width="2.4" stroke-linecap="round" />
          <line x1="32" y1="146" x2="318" y2="54" stroke="#FCD34D" stroke-width="2.4" stroke-linecap="round" />
          <line x1="182" y1="98" x2="182" y2="162" stroke="rgba(255,255,255,0.4)" stroke-dasharray="4 4" />
          <line x1="32" y1="98" x2="182" y2="98" stroke="rgba(255,255,255,0.4)" stroke-dasharray="4 4" />
          <circle cx="182" cy="98" r="5.5" fill="#FFFFFF" stroke="#0F766E" stroke-width="2.5" />
          <text x="20" y="26" fill="rgba(255,255,255,0.72)" font-size="12" font-family="monospace">P</text>
          <text x="336" y="166" fill="rgba(255,255,255,0.72)" font-size="12" font-family="monospace">Q</text>
          <text x="308" y="46" fill="#FCD34D" font-size="12" font-weight="700" font-family="monospace">S</text>
          <text x="308" y="144" fill="#99F6E4" font-size="12" font-weight="700" font-family="monospace">D</text>
        </svg>

        <ul class="showcase-facts">
          <li><strong>{{ bookChapters.length }} 章</strong><span>教材精讲与课程视频</span></li>
          <li><strong>{{ scenes.length }} 张</strong><span>实时参数图表</span></li>
          <li><strong>{{ bankQuestions.length }} 题</strong><span>分章练习与自选组卷</span></li>
        </ul>
      </aside>

      <div class="auth-shell">
        <RouterLink class="auth-brand" to="/" aria-label="返回微观经济学学习工作台">
          <span class="auth-mark" aria-hidden="true">
            <BrandLogo />
          </span>
          <span>
            <strong>微观经济学</strong>
            <small>学习工作台</small>
          </span>
        </RouterLink>

      <section class="auth-card" aria-labelledby="account-title">
        <template v-if="recoveryCode">
          <header class="auth-head">
            <p>账号已创建</p>
            <h1 id="account-title">保存恢复码</h1>
            <span>
              恢复码只显示一次。它用于忘记密码时重置账号，请立即保存到安全位置。
            </span>
          </header>
          <code class="recovery-code">{{ recoveryCode }}</code>
          <button
            type="button"
            class="button account-submit"
            @click="recoveryCode = ''; router.push('/account')"
          >
            我已保存，进入学习档案
          </button>
        </template>

        <template v-else-if="signedIn">
          <header class="auth-head">
            <p>服务器学习档案</p>
            <h1 id="account-title">已登录</h1>
            <span>
              当前账号 {{ signedIn.username }}。学习记录会同步到服务器。
            </span>
          </header>
          <div class="signed-in-row">
            <span class="signed-avatar">{{ signedIn.displayName.slice(0, 1) }}</span>
            <span>
              <strong>{{ signedIn.displayName }}</strong>
              <small>{{ signedIn.className || "未填写班级" }}</small>
            </span>
          </div>
          <div class="account-actions">
            <RouterLink class="button" to="/account">进入账号中心</RouterLink>
            <button type="button" class="button button-secondary" @click="logout">
              退出登录
            </button>
          </div>
        </template>

        <template v-else>
          <header class="auth-head">
            <p>服务器同步</p>
            <h1 id="account-title">{{ title }}</h1>
            <span>
              {{
                isRegister
                  ? "账号用于跨设备保存练习、图表和学习记录。密码通过安全连接提交。"
                  : "登录后可同步练习记录、AI 对话和保存的图表。"
              }}
            </span>
          </header>

          <form
            v-if="!recoveryMode"
            @submit.prevent="isRegister ? submitRegister() : submitLogin()"
          >
            <div class="field">
              <label for="username">用户名</label>
              <input
                id="username"
                v-model="username"
                type="text"
                name="username"
                autocomplete="username"
                minlength="3"
                maxlength="24"
                required
                autofocus
              >
              <small>3 至 24 个字符，可使用中文、字母、数字和下划线。</small>
            </div>

            <div class="field">
              <label for="password">密码</label>
              <input
                id="password"
                v-model="password"
                type="password"
                name="password"
                autocomplete="current-password"
                minlength="10"
                required
              >
              <small>至少 10 个字符。</small>
            </div>

            <template v-if="isRegister">
              <div class="field">
                <label for="display-name">显示名称</label>
                <input
                  id="display-name"
                  v-model="displayName"
                  type="text"
                  autocomplete="nickname"
                  maxlength="24"
                  required
                >
              </div>
              <div class="field">
                <label for="class-name">班级或专业</label>
                <input
                  id="class-name"
                  v-model="className"
                  type="text"
                  autocomplete="organization-title"
                  maxlength="40"
                >
              </div>
              <div class="field">
                <label for="email">邮箱</label>
                <input
                  id="email"
                  v-model="email"
                  type="email"
                  autocomplete="email"
                  maxlength="120"
                >
                <small>可选。当前版本不发送验证邮件。</small>
              </div>
              <div class="captcha-row">
                <span>
                  <small>验证码</small>
                  <strong>{{ captchaPrompt || "加载中" }}</strong>
                </span>
                <input
                  id="captcha-answer"
                  v-model="captchaAnswer"
                  type="text"
                  inputmode="numeric"
                  aria-label="验证码答案"
                  required
                >
                <button type="button" class="text-link" @click="loadCaptcha">
                  <AppIcon name="reset" :size="12" />
                  换一题
                </button>
              </div>
              <label class="check-row">
                <input v-model="ageConfirmed" type="checkbox">
                <span>我确认已年满 14 周岁。</span>
              </label>
              <label class="check-row">
                <input v-model="consentConfirmed" type="checkbox">
                <span>
                  我已阅读并同意
                  <RouterLink to="/terms">用户协议</RouterLink>
                  与
                  <RouterLink to="/privacy">隐私说明</RouterLink>。
                </span>
              </label>
            </template>

            <div v-if="recoverySuccess && !isRegister" class="recovery-banner" role="status">
              <p class="form-success">{{ recoverySuccess }}</p>
              <code v-if="rotatedRecoveryCode" class="recovery-code">{{ rotatedRecoveryCode }}</code>
            </div>
            <p class="form-status" role="status">{{ formMessage }}</p>
            <button type="submit" class="button account-submit" :disabled="loading">
              {{
                loading
                  ? "提交中"
                  : isRegister
                    ? "创建并登录"
                    : "登录"
              }}
              <AppIcon name="arrow-right" :size="14" />
            </button>
          </form>

          <form v-else @submit.prevent="submitRecovery">
            <div class="field">
              <label for="recovery-username">用户名</label>
              <input id="recovery-username" v-model="username" type="text" required>
            </div>
            <div class="field">
              <label for="recovery-code">恢复码</label>
              <input id="recovery-code" v-model="recoveryInput" type="text" required>
            </div>
            <div class="field">
              <label for="recovery-password">新密码</label>
              <input
                id="recovery-password"
                v-model="recoveryNewPassword"
                type="password"
                minlength="10"
                required
              >
            </div>
            <p v-if="recoverySuccess" class="form-success" role="status">
              {{ recoverySuccess }}
            </p>
            <p v-if="formMessage" class="form-status" role="status">
              {{ formMessage }}
            </p>
            <button type="submit" class="button account-submit" :disabled="loading">
              重置密码
            </button>
          </form>

          <div class="form-footer">
            <template v-if="isRegister">
              <span>已有账号？</span>
              <RouterLink to="/login">返回登录</RouterLink>
            </template>
            <template v-else>
              <button
                type="button"
                class="text-link"
                @click="recoveryMode = !recoveryMode"
              >
                {{ recoveryMode ? "返回登录" : "忘记密码" }}
              </button>
              <RouterLink to="/register">创建账号</RouterLink>
            </template>
          </div>

          <p class="guest-note">
            也可以继续使用
            <RouterLink to="/me">本机学习档案</RouterLink>，
            数据只保存在当前浏览器。
          </p>
        </template>
      </section>

      <RouterLink class="back-link" to="/">
        返回总览
        <AppIcon name="arrow-right" :size="14" />
      </RouterLink>
      </div>
    </div>
  </main>
</template>

<style scoped>
.auth-page {
  display: grid;
  min-height: 100dvh;
  place-items: center;
  padding: 28px 20px;
  background: var(--paper);
}

.auth-split {
  display: grid;
  width: min(920px, 100%);
  grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
  gap: 28px;
  align-items: center;
}

.auth-showcase {
  display: grid;
  gap: 24px;
  padding: 32px;
  color: #ffffff;
  background: linear-gradient(155deg, #0f766e 0%, #094a45 100%);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.showcase-brand {
  display: inline-flex;
  width: max-content;
  align-items: center;
  gap: 11px;
  color: #ffffff;
}

.showcase-brand > span:last-child {
  display: grid;
}

.showcase-brand strong {
  font-family: var(--font-display);
  font-size: 18px;
  line-height: 1.2;
}

.showcase-brand small {
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
}

.showcase-copy {
  display: grid;
  gap: 10px;
}

.showcase-kicker {
  margin: 0;
  color: #99f6e4;
  font-size: 12px;
  font-weight: 650;
}

.showcase-copy h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.35;
}

.showcase-copy p:last-child {
  margin: 0;
  color: rgba(255, 255, 255, 0.84);
  font-size: 13.5px;
  line-height: 1.65;
}

.showcase-diagram {
  width: 100%;
  height: auto;
  padding: 8px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-md);
}

.showcase-facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 0 0;
  margin: 0;
  list-style: none;
  border-top: 1px solid rgba(255, 255, 255, 0.16);
}

.showcase-facts li {
  display: grid;
  gap: 2px;
}

.showcase-facts strong {
  font-family: var(--font-mono);
  font-size: 16px;
}

.showcase-facts span {
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
}

.auth-shell {
  display: grid;
  width: min(440px, 100%);
  justify-self: center;
  justify-items: stretch;
  gap: 14px;
}

.auth-brand {
  display: none;
  width: max-content;
  align-items: center;
  gap: 11px;
  justify-self: center;
  margin-bottom: 4px;
}

@media (max-width: 840px) {
  .auth-split {
    width: min(460px, 100%);
    grid-template-columns: 1fr;
  }

  .auth-showcase {
    display: none;
  }

  .auth-brand {
    display: flex;
  }
}

.auth-mark {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  transition:
    border-radius 180ms var(--ease-out),
    transform 180ms var(--ease-out);
}

.auth-brand:hover .auth-mark {
  transform: rotate(-2deg);
}

.auth-brand > span:last-child {
  display: grid;
}

.auth-brand strong {
  font-size: 18px;
  line-height: 1.25;
}

.auth-brand small {
  color: var(--muted);
  font-size: 12px;
}

.auth-card {
  padding: 27px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  animation: auth-card-in 360ms var(--ease-out) both;
}

@keyframes auth-card-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.992);
  }
}

.auth-head > p {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 26px;
  letter-spacing: -0.015em;
  line-height: 1.22;
}

.auth-head > span {
  display: block;
  margin-top: 9px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.65;
}

form {
  display: grid;
  gap: 14px;
  margin-top: 21px;
}

.field {
  display: grid;
  gap: 5px;
}

.field label {
  font-size: 12px;
  font-weight: 650;
}

.field input,
.captcha-row input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  outline: 0;
  font-size: 14px;
}

.field input:focus-visible,
.captcha-row input:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.field small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.captcha-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 90px auto;
  gap: 8px;
  align-items: center;
}

.captcha-row > span {
  display: grid;
  gap: 1px;
}

.captcha-row small {
  color: var(--muted);
  font-size: 12px;
}

.captcha-row strong {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.check-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.5;
}

.check-row input {
  margin-top: 2px;
  accent-color: var(--forest);
}

.check-row a,
.guest-note a {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.form-status,
.form-success {
  min-height: 18px;
  margin: -3px 0 0;
  font-size: 12px;
}

.form-status {
  color: var(--loss);
}

.form-success {
  color: var(--profit);
}

.account-submit {
  width: 100%;
  min-height: 44px;
}

.form-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  margin-top: 16px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.form-footer a,
.form-footer button {
  color: var(--ink);
  font-weight: 650;
}

.form-footer button {
  min-height: 28px;
  padding: 0;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.guest-note {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.55;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: max-content;
  justify-self: center;
  color: var(--muted);
  font-size: 12px;
}

.back-link :deep(.app-icon) {
  transition: transform 150ms var(--ease-out);
}

.back-link:hover :deep(.app-icon) {
  transform: translateX(3px);
}

.signed-in-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 13px;
  margin-top: 18px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.signed-avatar {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  color: #ffffff;
  background: var(--forest);
  border-radius: var(--radius-md);
  font-family: var(--font-display);
}

.signed-in-row > span:last-child {
  display: grid;
  gap: 1px;
}

.signed-in-row small {
  color: var(--muted);
  font-size: 12px;
}

.account-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 16px;
}

.recovery-code {
  display: block;
  padding: 17px;
  margin-top: 18px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  font-family: var(--font-mono);
  font-size: 20px;
  letter-spacing: 0.08em;
  text-align: center;
}

@media (max-width: 520px) {
  .auth-page {
    align-items: start;
    padding: 26px 16px;
  }

  .auth-card {
    padding: 20px;
  }

  h1 {
    font-size: 26px;
  }

  .captcha-row {
    grid-template-columns: 1fr 82px;
  }

  .captcha-row .text-link {
    grid-column: 1 / -1;
  }
}
</style>
