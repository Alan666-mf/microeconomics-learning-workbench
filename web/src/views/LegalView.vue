<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import PageHeader from "@/components/PageHeader.vue";

const route = useRoute();
const isPrivacy = computed(() => route.name === "privacy");
const title = computed(() => (isPrivacy.value ? "隐私说明" : "用户协议"));
const label = computed(() => (isPrivacy.value ? "数据处理" : "使用规则"));
const lead = computed(() =>
  isPrivacy.value
    ? "说明账号、学习记录和 AI 对话的数据范围、用途与用户权利。"
    : "说明账号使用、学习内容和 AI 功能的适用规则。"
);
</script>

<template>
  <main id="main-content" class="app-page legal-page">
    <PageHeader :label="label" :title="title" :lead="lead">
      <template #actions>
        <RouterLink class="button button-secondary" to="/login">返回登录</RouterLink>
      </template>
    </PageHeader>

    <article class="legal-article">
      <p class="effective-date">生效日期：2026 年 11 月 19 日</p>

      <template v-if="isPrivacy">
        <section>
          <h2>收集的数据</h2>
          <p>
            创建账号时保存用户名、密码哈希、显示名称、班级或专业，以及可选邮箱。
            不收集手机号、身份证号和支付信息。
          </p>
        </section>
        <section>
          <h2>学习记录</h2>
          <p>
            服务器会保存答题记录、错题知识点、保存的图表参数、登录审计信息、
            AI 对话和每日用量。游客模式下，学习档案和练习记录只保存在当前浏览器。
          </p>
        </section>
        <section>
          <h2>使用目的</h2>
          <p>
            这些数据用于登录、同步学习进度、生成练习结果和薄弱点提示、执行 AI 额度限制、
            处理内容纠错和维护服务安全。不会用于广告画像或出售给第三方。
          </p>
        </section>
        <section>
          <h2>AI 数据</h2>
          <p>
            使用 AI 问答时，问题、当前场景参数和必要的对话上下文会发送给 DeepSeek
            官方 API。不要在提问或上传文件中提交密码、身份号码或其他与学习无关的敏感信息。
          </p>
        </section>
        <section>
          <h2>保存期限与权利</h2>
          <p>
            账号和学习记录在账号存续期间保存。你可以在设置页导出服务器数据，
            也可以输入密码注销账号并删除关联记录。数据库备份会按运维轮转周期自然过期。
          </p>
        </section>
        <section>
          <h2>安全与年龄</h2>
          <p>
            密码使用 Argon2id 哈希保存，登录会话存储在 HttpOnly Cookie 中。
            注册要求确认已年满 14 周岁。未满 14 周岁的用户需要监护人同意后使用。
          </p>
        </section>
      </template>

      <template v-else>
        <section>
          <h2>服务范围</h2>
          <p>
            本工作台用于班级微观经济学学习，提供图表、章节练习与测试、
            学习档案和 AI 辅助解释。站点不提供收费、广告、公开评论或用户内容发布功能。
          </p>
        </section>
        <section>
          <h2>账号责任</h2>
          <p>
            用户应妥善保管密码和一次性恢复码，不得冒用他人账号、批量注册、
            绕过额度限制、攻击服务或上传违法和侵权内容。
          </p>
        </section>
        <section>
          <h2>学习内容</h2>
          <p>
            图形、公式和解析用于教学辅助。遇到教材版本、术语或答案差异时，
            应以任课教师确认的教材和课堂要求为准，并通过内容反馈入口报告问题。
          </p>
        </section>
        <section>
          <h2>AI 输出</h2>
          <p>
            AI 回答可能不完整或出现错误，页面会标明 AI 生成内容。AI 回答不能替代教师讲解、
            教材原文或正式考试答案。不得利用 AI 功能生成违法、侵权或与服务无关的内容。
          </p>
        </section>
        <section>
          <h2>服务变更</h2>
          <p>
            为修复错误、调整课程范围或满足安全要求，功能、额度和内容可能更新。
            重要变化会在站点内说明。
          </p>
        </section>
      </template>
    </article>
  </main>
</template>

<style scoped>
.legal-page {
  max-width: var(--content-max);
}

.legal-article {
  padding: 24px 27px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

.effective-date {
  margin: 0 0 17px;
  color: var(--muted);
  font-size: 12px;
}

.legal-article section + section {
  padding-top: 17px;
  margin-top: 17px;
  border-top: 1px solid var(--line);
}

.legal-article h2 {
  margin: 0 0 8px;
  font-family: var(--font-display);
  font-size: 20px;
}

.legal-article p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.75;
}

@media (max-width: 640px) {
  .legal-article {
    padding: 18px;
  }
}
</style>
