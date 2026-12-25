<script setup lang="ts">
import PageHeader from "@/components/PageHeader.vue";
import { bookChapters } from "@/data/book";
import { courseVideos } from "@/data/courseVideos";
import { bankQuestions } from "@/data/questions";
import { scenes } from "@/data/scenes";
</script>

<template>
  <main id="main-content" class="app-page sources-page">
    <PageHeader title="内容来源">
      <template #actions>
        <RouterLink class="button button-secondary" to="/lab">返回图表</RouterLink>
      </template>
    </PageHeader>

    <div class="sources-layout">
      <article class="source-article">
        <section aria-labelledby="source-content-title">
          <p>内容来源</p>
          <h2 id="source-content-title">当前内容来源</h2>
          <p>
            知识结构参考课程资料与高鸿业微观经济学教材。图表、计算模型和界面由本项目独立实现，
            未直接嵌入原文档中的静态图。
          </p>
          <p>
            当前题目用于验证练习与测试流程。正式使用前仍需逐题复核来源、教材章节范围和答案。
          </p>
        </section>

        <section aria-labelledby="source-review-title">
          <p>审校状态</p>
          <h2 id="source-review-title">已完成检查</h2>
          <ul>
            <li>全书 {{ bookChapters.length }} 章、{{ scenes.length }} 张图表的计算公式和图形关系已纳入自动测试。</li>
            <li>面积说明、公式与当前参数代入保持一致。</li>
            <li>{{ courseVideos.length }} 节课程精讲视频节点、{{ bankQuestions.length }} 道题目及练习测试流程已纳入回归检查。</li>
            <li>手机窄屏、键盘操作、登录数据同步与减少动画偏好已纳入实现。</li>
          </ul>
        </section>

        <section aria-labelledby="source-use-title">
          <p>授权与使用</p>
          <h2 id="source-use-title">仅用于课程与班级学习</h2>
          <p>
            仓库保持 private，仅面向课程学习与教学演示使用，不用于收费或公开商业传播。
            如需补充来源说明或反馈内容错误，可在对应题目和章节页面提交纠错。
          </p>
        </section>
      </article>

      <aside class="source-aside" aria-label="版本与审校说明">
        <section>
          <p>当前版本</p>
          <strong>教学运行版</strong>
          <span>当前提供整书学习、{{ scenes.length }} 张图表、{{ courseVideos.length }} 节课程精讲、章节练习与测试、知识检索和 AI 助教。</span>
        </section>
        <section>
          <p>待完成事项</p>
          <ul>
            <li>逐题确认答案与解析</li>
            <li>核对教材章节与术语</li>
            <li>记录内容授权范围</li>
          </ul>
        </section>
        <RouterLink to="/practice">进入练习 <span aria-hidden="true">→</span></RouterLink>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.sources-page {
  max-width: var(--content-max);
}

.sources-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 14px;
  align-items: start;
  margin-top: 20px;
}

.source-article,
.source-aside > section {
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.source-article {
  padding: 28px;
}

.source-article section + section {
  padding-top: 22px;
  margin-top: 22px;
  border-top: 1px solid var(--line);
}

.source-article section > p:first-child,
.source-aside section > p:first-child {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.source-article h2 {
  margin: 0 0 12px;
  font-family: var(--font-display);
  font-size: 26px;
  line-height: 1.3;
}

.source-article p:not(:first-child),
.source-article li {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.72;
}

.source-article p + p {
  margin-top: 10px;
}

.source-article ul {
  display: grid;
  gap: 7px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.source-article li {
  padding-left: 14px;
  position: relative;
}

.source-article li::before {
  position: absolute;
  top: 0.74em;
  left: 0;
  width: 5px;
  height: 5px;
  content: "";
  background: var(--forest);
  border-radius: 50%;
}

.source-aside {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-self: start;
  position: sticky;
  top: 18px;
}

.source-aside > section {
  display: grid;
  gap: 5px;
  padding: 18px;
}

.source-aside strong {
  font-family: var(--font-display);
  font-size: 21px;
}

.source-aside span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
}

.source-aside ul {
  display: grid;
  gap: 5px;
  padding: 0;
  margin: 0;
  color: var(--muted);
  list-style: none;
  font-size: 12px;
}

.source-aside > a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  font-size: 13px;
  grid-column: 1 / -1;
  font-weight: 700;
}

.source-aside > a span {
  color: var(--forest);
  font-size: 16px;
}

@media (max-width: 820px) {
  .sources-layout {
    grid-template-columns: 1fr;
  }

  .source-aside {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    position: static;
  }

  .source-aside > a {
    grid-column: 1 / -1;
  }
}

@media (max-width: 560px) {
  .source-article {
    padding: 20px;
  }

  .source-aside {
    grid-template-columns: 1fr;
  }

  .source-aside > a {
    grid-column: 1 / -1;
  }
}
</style>
