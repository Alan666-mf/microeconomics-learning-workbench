<template>
  <main id="main-content" class="not-found">
    <div>
      <p class="error-code">404</p>
      <h1>页面不存在</h1>
      <p>访问的页面不存在，或链接已经失效。</p>
      <RouterLink class="button" to="/">返回总览</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.not-found {
  display: grid;
  width: min(var(--content-max), calc(100% - 48px));
  min-height: 72vh;
  align-content: center;
  justify-items: start;
  margin-inline: auto;
  padding-block: 80px;
}

.error-code {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}

h1 {
  max-width: 620px;
  margin-bottom: 12px;
  font-family: var(--font-display);
  font-size: clamp(28px, 3.6vw, 36px);
  letter-spacing: -0.025em;
  line-height: 1.15;
}

.not-found > div > p:not(.error-code) {
  margin-bottom: 24px;
  color: var(--muted);
  font-size: 16px;
}

@media (max-width: 680px) {
  .not-found {
    width: calc(100% - 32px);
  }
}
</style>
