<script setup lang="ts">
import BrandLogo from "@/components/BrandLogo.vue";
</script>

<template>
  <footer class="site-footer">
    <div class="footer-inner">
      <RouterLink class="footer-logo" to="/">
        <span aria-hidden="true">
          <BrandLogo />
        </span>
        <strong>微观经济学学习工作台</strong>
      </RouterLink>

      <nav class="footer-links" aria-label="页脚导航">
        <RouterLink to="/reference">知识手册</RouterLink>
        <RouterLink to="/sources">内容来源</RouterLink>
        <RouterLink to="/status">站点状态</RouterLink>
      </nav>

      <p class="footer-note">高鸿业微观经济学教学体系</p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  padding: 20px 0;
  margin-top: auto;
  color: var(--muted);
  border-top: 1px solid var(--line);
}

.footer-inner {
  display: flex;
  width: min(var(--content-max), calc(100% - 48px));
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin-inline: auto;
}

.footer-logo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink);
  font-size: 13px;
}

.footer-logo > span {
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
}

.footer-logo strong {
  font-weight: 600;
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
}

.footer-links a {
  color: var(--muted);
  font-size: 13px;
  transition: color 120ms ease;
}

.footer-links a:hover {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.footer-note {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 720px) {
  .footer-inner {
    width: min(100% - 32px, var(--content-max));
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
