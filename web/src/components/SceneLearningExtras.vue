<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import RichMathText from "@/components/RichMathText.vue";
import { catalogChapterById } from "@/data/contentCatalog";
import { flagshipExtras } from "@/data/flagshipExtras";
import { getChapterQuestions, getSceneQuestions } from "@/data/questions";
import { getScene } from "@/data/scenes";
import type { StoryStep } from "@/types/scene";

const props = defineProps<{
  sceneId: string;
}>();

const emit = defineEmits<{
  apply: [values: Record<string, number>];
  storyOpen: [];
}>();

const scene = computed(() => getScene(props.sceneId));
const chapter = computed(() =>
  catalogChapterById.get(scene.value.chapterId)
);
const extra = computed(() => flagshipExtras[props.sceneId]);
const selected = ref<number | null>(null);
const questions = computed(() => getSceneQuestions(props.sceneId));
const chapterQuestionCount = computed(
  () => getChapterQuestions(scene.value.chapterId).length
);
const currentStep = ref(-1);
const playing = ref(false);
const activeTab = ref<"story" | "prediction" | "pitfalls" | "questions">("story");
let timer: ReturnType<typeof setInterval> | undefined;

watch(
  () => props.sceneId,
  () => {
    stopPlayback();
    selected.value = null;
    currentStep.value = -1;
    activeTab.value = "story";
  }
);

function applyStep(step: StoryStep, index: number) {
  stopPlayback();
  currentStep.value = index;
  emit("apply", step.values as Record<string, number>);
}

function startPlayback() {
  stopPlayback();
  const story = extra.value?.story ?? [];
  if (!story.length) {
    return;
  }
  if (currentStep.value < 0 || currentStep.value >= story.length - 1) {
    currentStep.value = 0;
    emit("apply", story[0].values as Record<string, number>);
  }
  playing.value = true;
  timer = setInterval(() => {
    const next = currentStep.value + 1;
    if (!extra.value || next >= extra.value.story.length) {
      stopPlayback();
      return;
    }
    currentStep.value = next;
    emit("apply", extra.value.story[next].values as Record<string, number>);
  }, 2800);
}

function stopPlayback() {
  playing.value = false;
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}

function togglePlayback() {
  if (playing.value) {
    stopPlayback();
  } else {
    startPlayback();
  }
}

onBeforeUnmount(stopPlayback);
</script>

<template>
  <section v-if="extra" class="learning-extras" aria-label="图表配套学习">
    <header class="extras-header">
      <div class="extras-tablist" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'story'"
          :class="{ active: activeTab === 'story' }"
          @click="activeTab = 'story'"
        >
          分步演示
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'prediction'"
          :class="{ active: activeTab === 'prediction' }"
          @click="activeTab = 'prediction'"
        >
          概念预测
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'pitfalls'"
          :class="{ active: activeTab === 'pitfalls' }"
          @click="activeTab = 'pitfalls'"
        >
          常见误区
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'questions'"
          :class="{ active: activeTab === 'questions' }"
          @click="activeTab = 'questions'"
        >
          关联题目
        </button>
      </div>

      <p v-if="scene.concepts.length" class="extras-concepts-inline">
        {{ scene.concepts.join(" / ") }}
      </p>
    </header>

      <div
        v-if="activeTab === 'story'"
        key="story"
        class="extra-panel story-extra"
        role="tabpanel"
      >
        <div class="story-title-row">
          <h2>变化过程</h2>
          <button
            type="button"
            class="play-button"
            :class="{ playing }"
            @click="togglePlayback"
          >
            <span v-if="playing" class="play-pulse" aria-hidden="true" />
            <AppIcon v-else name="play" :size="13" />
            {{ playing ? "暂停" : "自动演示" }}
          </button>
        </div>

        <ol class="story-step-grid">
          <li v-for="(step, index) in extra.story" :key="step.id">
            <button
              type="button"
              class="step-card"
              :class="{ active: currentStep === index }"
              @click="applyStep(step, index)"
            >
              <div class="step-card-head">
                <span class="step-num mono-number">{{ index + 1 }}</span>
                <strong>{{ step.title }}</strong>
              </div>
              <p>{{ step.narration }}</p>
            </button>
          </li>
        </ol>
      </div>

      <div
        v-else-if="activeTab === 'prediction'"
        key="prediction"
        class="extra-panel prediction-extra"
        role="tabpanel"
      >
        <h2 id="scene-prediction-title">{{ extra.prediction.question }}</h2>
        <div class="prediction-options">
          <button
            v-for="(option, index) in extra.prediction.options"
            :key="option"
            type="button"
            :class="{
              selected: selected === index,
              correct:
                selected !== null && index === extra.prediction.correctIndex,
              wrong:
                selected === index && index !== extra.prediction.correctIndex
            }"
            @click="selected = index"
          >
            <span class="option-key mono-number">{{ String.fromCharCode(65 + index) }}</span>
            <span>{{ option }}</span>
          </button>
        </div>
        <p v-if="selected !== null" class="prediction-result" role="status">
          <RichMathText :text="extra.prediction.explanation" />
        </p>
      </div>

      <div
        v-else-if="activeTab === 'pitfalls'"
        key="pitfalls"
        class="extra-panel pitfall-extra"
        role="tabpanel"
      >
        <h2>本章常见误区</h2>
        <ul>
          <li v-for="pitfall in chapter?.pitfalls" :key="pitfall.id">
            <RichMathText :text="pitfall.text" />
          </li>
        </ul>
      </div>

      <div
        v-else
        key="questions"
        class="extra-panel questions-extra"
        role="tabpanel"
      >
        <div class="story-title-row">
          <h2>关联题目</h2>
          <RouterLink
            class="all-questions-link"
            :to="`/bank/${scene.chapterId}/questions`"
          >
            全部 {{ chapterQuestionCount }} 题
            <AppIcon name="arrow-right" :size="13" />
          </RouterLink>
        </div>
        <div v-if="questions.length" class="related-questions">
          <RouterLink
            v-for="question in questions.slice(0, 5)"
            :key="question.id"
            :to="`/bank/${scene.chapterId}/questions`"
          >
            <RichMathText :text="question.stem" />
          </RouterLink>
        </div>
      </div>
  </section>
</template>

<style scoped>
.learning-extras {
  margin-top: 18px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.extras-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 20px;
  padding: 0 20px;
  background: var(--rail);
  border-bottom: 1px solid var(--line);
}

.extras-tablist {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.extras-tablist button {
  position: relative;
  min-height: 44px;
  min-block-size: 0;
  padding: 10px 14px;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 13.5px;
  font-weight: 550;
  transition: color 140ms ease;
}

.extras-tablist button:hover {
  color: var(--ink);
}

.extras-tablist button.active {
  color: var(--forest);
  font-weight: 700;
}

.extras-tablist button.active::after {
  position: absolute;
  right: 10px;
  bottom: 0;
  left: 10px;
  height: 2px;
  content: "";
  background: var(--forest);
  border-radius: 99px 99px 0 0;
}

.extras-concepts-inline {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.extra-panel {
  padding: 18px 20px 20px;
  animation: extras-panel-enter 160ms var(--ease-out);
}

.extra-panel h2 {
  margin: 0 0 12px;
  font-family: var(--font-display);
  font-size: 16.5px;
  font-weight: 700;
  line-height: 1.4;
}

.story-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.story-title-row h2 {
  margin: 0;
}

.play-button {
  display: inline-flex;
  min-height: 32px;
  min-block-size: 0;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
  transition:
    color 140ms ease,
    border-color 140ms ease,
    background-color 140ms ease;
}

.play-button:hover,
.play-button.playing {
  color: var(--forest);
  background: var(--mint-pale);
  border-color: var(--mint);
}

.play-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--forest);
  animation: pulse-dot 1.2s ease-in-out infinite;
}

@keyframes pulse-dot {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.8);
  }
}

.story-step-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.story-step-grid li {
  display: flex;
  min-width: 0;
}

.step-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-block-size: 0;
  gap: 8px;
  padding: 13px 14px;
  color: var(--ink-soft);
  background: var(--paper);
  border: 1px solid var(--line);
  border-top: 2.5px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease,
    transform 150ms var(--ease-out);
}

.step-card:hover {
  border-color: var(--line-strong);
  background: var(--paper-strong);
  transform: translateY(-1px);
}

.step-card.active {
  color: var(--ink);
  background: var(--mint-pale);
  border-color: var(--mint);
  border-top-color: var(--forest);
  box-shadow: var(--shadow-sm);
}

.step-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.step-num {
  display: grid;
  width: 22px;
  height: 22px;
  min-height: 0;
  min-block-size: 0;
  aspect-ratio: 1;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  font-size: 12px;
  font-weight: 700;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease;
}

.step-card.active .step-num {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.step-card-head strong {
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.3;
}

.step-card p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.step-card.active p {
  color: var(--ink-soft);
}

.prediction-options {
  display: grid;
  gap: 8px;
}

.prediction-options button {
  display: flex;
  min-height: 40px;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  color: var(--ink-soft);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  text-align: left;
  transition:
    color 130ms ease,
    background-color 130ms ease,
    border-color 130ms ease;
}

.option-key {
  display: grid;
  width: 22px;
  height: 22px;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.prediction-options button:hover,
.prediction-options button.selected {
  border-color: var(--forest);
}

.prediction-options button.correct {
  color: var(--profit);
  background: var(--profit-soft);
  border-color: var(--profit);
}

.prediction-options button.wrong {
  color: var(--loss);
  background: var(--loss-soft);
  border-color: #fecaca;
}

.prediction-result {
  padding: 10px 12px;
  margin: 10px 0 0;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  font-size: 13px;
  line-height: 1.6;
}

.pitfall-extra ul {
  display: grid;
  gap: 0;
  padding: 0;
  margin: 0;
  list-style: none;
}

.pitfall-extra li {
  position: relative;
  padding: 10px 0 10px 16px;
  color: var(--ink-soft);
  border-top: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.6;
}

.pitfall-extra li::before {
  position: absolute;
  top: 18px;
  left: 0;
  width: 6px;
  height: 6px;
  content: "";
  background: var(--loss);
  border-radius: 50%;
}

.related-questions {
  display: grid;
  gap: 0;
}

.related-questions a {
  overflow: hidden;
  padding: 10px 0;
  color: var(--ink-soft);
  border-top: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.55;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-questions a:hover {
  color: var(--forest);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.all-questions-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--forest);
  font-size: 13px;
  font-weight: 600;
}

@keyframes extras-panel-enter {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 820px) {
  .extras-concepts-inline {
    display: none;
  }

  .extras-header {
    padding: 0 14px;
  }

  .extra-panel {
    padding: 14px 16px 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .extra-panel,
  .step-card,
  .play-pulse {
    animation: none;
    transition: none;
  }
}
</style>
