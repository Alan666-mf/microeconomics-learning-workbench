<script setup lang="ts">
import { computed, ref } from "vue";
import PageHeader from "@/components/PageHeader.vue";
import RichMathText from "@/components/RichMathText.vue";
import { bookChapterById } from "@/data/book";
import { courseVideoPath, courseVideos } from "@/data/courseVideos";
import { bankQuestions, type BankQuestion } from "@/data/questions";
import { scenes, type SceneMeta } from "@/data/scenes";

const query = ref("");
const submittedQuery = ref("");
const searched = ref(false);
const formMessage = ref("");
const recentQueries = ref<string[]>([]);

const suggestions = ["税收归宿", "无差异曲线", "勒纳指数", "总收益"];

const matchedScenes = computed<SceneMeta[]>(() => {
  const keyword = submittedQuery.value.trim().toLocaleLowerCase("zh-CN");
  if (!keyword) {
    return [];
  }

  return scenes.filter((scene) =>
    [scene.title, scene.summary, scene.kicker, scene.chapter, ...scene.concepts]
      .join(" ")
      .toLocaleLowerCase("zh-CN")
      .includes(keyword)
  );
});

const matchedQuestions = computed<BankQuestion[]>(() => {
  const keyword = submittedQuery.value.trim().toLocaleLowerCase("zh-CN");
  if (!keyword) {
    return [];
  }

  return bankQuestions
    .filter((question) =>
      [question.stem, question.explanation, ...question.topics]
        .join(" ")
        .toLocaleLowerCase("zh-CN")
        .includes(keyword)
    )
    .slice(0, 3);
});

const matchedVideos = computed(() => {
  const keyword = submittedQuery.value.trim().toLocaleLowerCase("zh-CN");
  if (!keyword) {
    return [];
  }
  return courseVideos.filter((video) =>
    [
      video.title,
      video.chapterTitle,
      ...video.nodeTitles,
      ...video.keywords
    ]
      .join(" ")
      .toLocaleLowerCase("zh-CN")
      .includes(keyword)
  );
});

const hasResults = computed(
  () =>
    matchedScenes.value.length > 0 ||
    matchedQuestions.value.length > 0 ||
    matchedVideos.value.length > 0
);

function submitSearch() {
  const value = query.value.trim();

  if (value.length < 2) {
    formMessage.value = "请输入至少 2 个字符。";
    return;
  }

  submittedQuery.value = value;
  searched.value = true;
  formMessage.value = "";
  recentQueries.value = [
    value,
    ...recentQueries.value.filter((item) => item !== value)
  ].slice(0, 4);
}

function useSuggestion(value: string) {
  query.value = value;
  submitSearch();
}

function clearSearch() {
  query.value = "";
  submittedQuery.value = "";
  searched.value = false;
  formMessage.value = "";
}
</script>

<template>
  <main id="main-content" class="app-page ask-page">
    <PageHeader title="知识检索">
      <template #actions>
        <span class="module-state">
          <span aria-hidden="true" />
          仅检索已发布内容
        </span>
      </template>
    </PageHeader>

    <div class="ask-layout">
      <section class="ask-main" aria-labelledby="ask-form-title">
        <div class="ask-intro">
          <p>内容检索</p>
          <h2 id="ask-form-title">查找概念、图表或题目</h2>
          <p>输入概念、图表名称或题目关键词。</p>
        </div>

        <form class="ask-form" @submit.prevent="submitSearch">
          <label for="knowledge-query">检索关键词</label>
          <textarea
            id="knowledge-query"
            v-model="query"
            rows="4"
            maxlength="300"
            placeholder="例如：税收归宿、无差异曲线、勒纳指数"
            aria-describedby="query-hint query-message"
            required
            @input="formMessage = ''"
          />
          <div class="form-foot">
            <span id="query-hint">{{ query.length }} / 300 字符。检索在当前浏览器中完成。</span>
            <button type="submit" class="button">
              检索内容
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <p id="query-message" class="form-message" role="status">{{ formMessage }}</p>
        </form>

        <section class="suggestion-block" aria-labelledby="suggestion-title">
          <p id="suggestion-title">常用关键词</p>
          <div class="suggestion-list">
            <button
              v-for="suggestion in suggestions"
              :key="suggestion"
              type="button"
              @click="useSuggestion(suggestion)"
            >
              {{ suggestion }}
            </button>
          </div>
        </section>

        <section v-if="searched" class="search-results" aria-labelledby="result-title">
          <header class="result-head">
            <div>
              <p>检索结果</p>
              <h2 id="result-title">{{ submittedQuery }}</h2>
            </div>
            <button type="button" class="text-button" @click="clearSearch">清除</button>
          </header>

          <template v-if="hasResults">
            <div v-if="matchedScenes.length" class="result-group">
              <h3>相关图表</h3>
              <ul class="scene-results">
                <li v-for="scene in matchedScenes" :key="scene.id">
                  <RouterLink
                    :to="scene.path"
                    :style="{
                      '--result-accent': scene.accent,
                      '--result-soft': scene.accentSoft
                    }"
                  >
                    <span>{{ scene.chapter }}</span>
                    <strong>{{ scene.title }}</strong>
                    <p>{{ scene.summary }}</p>
                    <span class="result-link">打开图表 <span aria-hidden="true">→</span></span>
                  </RouterLink>
                </li>
              </ul>
            </div>

            <div v-if="matchedQuestions.length" class="result-group">
              <h3>相关题目与解析</h3>
              <ul class="question-results">
                <li v-for="question in matchedQuestions" :key="question.id">
                  <span>{{ question.topics.join("、") }}</span>
                  <strong><RichMathText :text="question.stem" /></strong>
                  <p><RichMathText :text="question.explanation" /></p>
                </li>
              </ul>
            </div>

            <div v-if="matchedVideos.length" class="result-group">
              <h3>课程视频</h3>
              <ul class="scene-results">
                <li v-for="video in matchedVideos" :key="video.videoId">
                  <RouterLink :to="courseVideoPath(video.videoId)">
                    <span>
                      第 {{ bookChapterById.get(video.chapterId)?.number }} 章
                      {{ video.chapterTitle }}
                    </span>
                    <strong>{{ video.title }}</strong>
                    <p>
                      {{ video.nodeCount }} 个知识节点，视频内可跳转到对应知识点。
                    </p>
                    <span class="result-link">
                      打开视频
                      <span aria-hidden="true">→</span>
                    </span>
                  </RouterLink>
                </li>
              </ul>
            </div>
          </template>

          <div v-else class="no-result">
            <strong>未找到匹配内容</strong>
            <p>尝试输入更短的关键词或章节名称。</p>
            <div>
              <RouterLink class="button button-secondary" to="/lab">浏览图表</RouterLink>
              <RouterLink class="button" to="/bank">前往题库</RouterLink>
            </div>
          </div>
        </section>
      </section>

      <aside class="ask-aside" aria-label="知识检索说明">
        <section class="mode-panel">
          <p>检索说明</p>
          <h2>检索范围</h2>
          <ol>
            <li>
              <span>1</span>
              <p>检索范围包括图表、课程视频、知识点和题目解析。</p>
            </li>
            <li>
              <span>2</span>
              <p>打开图表后可调整参数并核对结论。</p>
            </li>
            <li>
              <span>3</span>
              <p>当前版本不提供 AI 问答。</p>
            </li>
          </ol>
        </section>

        <section class="privacy-panel">
          <p>数据说明</p>
          <strong>检索在浏览器中完成</strong>
          <span>
            关键词不会上传到服务器，也不会发送给第三方模型。
          </span>
        </section>

        <section v-if="recentQueries.length" class="recent-panel">
          <p>本次检索记录</p>
          <button
            v-for="item in recentQueries"
            :key="item"
            type="button"
            @click="useSuggestion(item)"
          >
            <span>{{ item }}</span>
            <span aria-hidden="true">→</span>
          </button>
        </section>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.ask-page {
  max-width: var(--content-max);
}

.module-state {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.module-state > span {
  width: 6px;
  height: 6px;
  background: var(--supply);
  border-radius: 50%;
}

.ask-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 28px;
  align-items: start;
  margin-top: 0;
}

.ask-main {
  min-width: 0;
}

.ask-intro {
  padding: 4px 0 18px;
}

.ask-intro > p:first-child,
.result-head p,
.mode-panel > p,
.privacy-panel > p,
.recent-panel > p {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.ask-intro h2,
.result-head h2,
.mode-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.3;
}

.ask-intro > p:last-child {
  max-width: 700px;
  margin: 9px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.68;
}

.ask-form {
  padding: 20px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.ask-form label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 700;
}

.ask-form textarea {
  width: 100%;
  min-height: 108px;
  padding: 13px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  outline: 0;
  font-size: 14px;
  line-height: 1.7;
  resize: vertical;
}

.ask-form textarea:focus-visible {
  background: var(--paper-strong);
  border-color: var(--forest);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.ask-form textarea::placeholder {
  color: var(--muted-light);
}

.form-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-top: 10px;
}

.form-foot > span {
  color: var(--muted);
  font-size: 12px;
}

.form-message {
  min-height: 17px;
  margin: 7px 0 0;
  color: var(--loss);
  font-size: 12px;
}

.suggestion-block {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 13px 2px 0;
}

.suggestion-block > p {
  margin: 0 4px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.suggestion-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.suggestion-list button {
  min-height: 38px;
  padding: 6px 12px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
}

.suggestion-list button:hover {
  background: var(--surface-muted);
  border-color: var(--forest);
}

.search-results {
  margin-top: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.result-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  padding: 19px 20px 15px;
  border-bottom: 1px solid var(--line);
}

.text-button {
  padding: 4px;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 12px;
}

.result-group {
  padding: 17px 20px;
}

.result-group + .result-group {
  border-top: 1px solid var(--line);
}

.result-group h3 {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 750;
}

.scene-results,
.question-results {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.scene-results a {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 15px;
  padding: 15px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  transition:
    border-color 140ms ease,
    background-color 140ms ease,
    transform 140ms ease;
}

.scene-results a:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
  transform: translateY(-1px);
}

.scene-results a > span:first-child {
  color: var(--result-accent);
  font-size: 12px;
  font-weight: 650;
}

.scene-results strong {
  font-size: 15px;
}

.scene-results p {
  grid-column: 1;
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.result-link {
  grid-column: 2;
  grid-row: 1 / span 3;
  align-self: center;
  color: var(--ink);
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
}

.question-results li {
  padding: 14px 15px;
  background: var(--surface-muted);
  border-radius: var(--radius-md);
}

.question-results li > span {
  color: var(--muted);
  font-size: 12px;
}

.question-results strong {
  display: block;
  margin-top: 3px;
  font-size: 13px;
  line-height: 1.6;
}

.question-results p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
}

.no-result {
  padding: 28px 20px;
}

.no-result strong {
  font-size: 17px;
}

.no-result p {
  margin: 5px 0 15px;
  color: var(--muted);
  font-size: 13px;
}

.no-result > div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ask-aside {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 13px;
}

.mode-panel,
.privacy-panel,
.recent-panel {
  padding: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.mode-panel ol {
  display: grid;
  padding: 0;
  margin: 13px 0 0;
  list-style: none;
}

.mode-panel li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: 9px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
}

.mode-panel li > span {
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  color: var(--ink);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 650;
}

.mode-panel li p {
  margin: 1px 0 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.privacy-panel {
  display: grid;
  gap: 5px;
  background: var(--paper-strong);
}

.privacy-panel strong {
  font-size: 16px;
}

.privacy-panel span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.65;
}

.recent-panel {
  display: grid;
  gap: 3px;
}

.recent-panel > p {
  margin-bottom: 7px;
}

.recent-panel button {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  color: var(--ink-soft);
  background: transparent;
  border: 0;
  border-top: 1px solid var(--line);
  cursor: pointer;
  font-size: 12px;
  text-align: left;
}

.recent-panel button span:last-child {
  color: var(--forest);
}

@media (max-width: 920px) {
  .ask-aside {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .recent-panel {
    grid-column: 1 / -1;
  }
}

@media (max-width: 620px) {
  .ask-form {
    padding: 16px;
  }

  .form-foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .form-foot .button {
    width: 100%;
  }

  .ask-aside {
    grid-template-columns: 1fr;
  }

  .scene-results,
  .question-results {
    grid-template-columns: 1fr;
  }

  .recent-panel {
    grid-column: auto;
  }

  .scene-results a {
    grid-template-columns: 1fr;
  }

  .result-link {
    grid-column: 1;
    grid-row: auto;
    margin-top: 7px;
  }
}
</style>
