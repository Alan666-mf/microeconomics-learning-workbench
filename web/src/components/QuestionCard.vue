<script setup lang="ts">
import { computed } from "vue";
import { catalogQuestionTypeLabels } from "@/data/contentCatalog";
import type { BankQuestion, QuestionAnswer } from "@/data/questions";
import RichMathText from "./RichMathText.vue";

const props = withDefaults(
  defineProps<{
    question: BankQuestion;
    questionNumber: number;
    selected: QuestionAnswer;
    revealed?: boolean;
    flagged?: boolean;
    disabled?: boolean;
  }>(),
  {
    revealed: false,
    flagged: false,
    disabled: false
  }
);

const emit = defineEmits<{
  select: [value: string | boolean];
  "toggle-flag": [];
}>();

const typeLabel = computed(() => catalogQuestionTypeLabels[props.question.type]);

function optionState(index: number): "selected" | "correct" | "wrong" | "neutral" {
  const value = optionValue(index);
  if (props.revealed && value === props.question.answer) {
    return "correct";
  }

  if (props.revealed && value === props.selected) {
    return "wrong";
  }

  if (value === props.selected) {
    return "selected";
  }

  return "neutral";
}

function optionValue(index: number): string | boolean {
  if (props.question.type === "judge") {
    return index === 0;
  }
  return props.question.options[index]?.key ?? "";
}

function optionPrefix(index: number): string {
  if (props.question.type === "judge") {
    return "";
  }

  return String.fromCharCode(65 + index);
}
</script>

<template>
  <article class="question-card" :data-question-id="question.id">
    <header class="question-head">
      <div class="question-labels">
        <span>{{ typeLabel }}</span>
        <span>{{ question.difficulty }}</span>
      </div>
      <button
        type="button"
        class="flag-button"
        :class="{ flagged }"
        :aria-pressed="flagged"
        @click="emit('toggle-flag')"
      >
        {{ flagged ? "已标记" : "标记待检查" }}
      </button>
    </header>

    <p class="question-index">第 {{ questionNumber }} 题</p>
    <h2><RichMathText :text="question.stem" /></h2>

    <fieldset
      class="option-fieldset"
      :class="{ 'is-judge': question.type === 'judge' }"
      :disabled="disabled || revealed"
    >
      <legend class="visually-hidden">选择答案</legend>
      <label
        v-for="(option, index) in question.options"
        :key="option.key"
        class="option-row"
        :class="{ 'is-judge-option': question.type === 'judge' }"
        :data-state="optionState(index)"
      >
        <input
          type="radio"
          :name="`question-${question.id}`"
          :value="optionValue(index)"
          :checked="selected === optionValue(index)"
          @change="emit('select', optionValue(index))"
        >
        <span
          v-if="optionPrefix(index)"
          class="option-prefix"
          aria-hidden="true"
        >{{ optionPrefix(index) }}</span>
        <span class="option-copy"><RichMathText :text="option.text" /></span>
        <span
          v-if="optionState(index) === 'correct'"
          class="option-state"
          aria-label="正确答案"
        >
          正确
        </span>
        <span
          v-else-if="optionState(index) === 'wrong'"
          class="option-state"
          aria-label="所选答案错误"
        >
          所选
        </span>
      </label>
    </fieldset>

    <div
      v-if="revealed"
      class="answer-note"
      :class="{
        'is-correct': selected !== null && selected === question.answer,
        'is-wrong': selected !== null && selected !== question.answer
      }"
      role="status"
    >
      <strong class="answer-note-title">
        {{
          selected === null
            ? "答案与解析"
            : selected === question.answer
              ? "回答正确"
              : "回答有误，请对照解析"
        }}
      </strong>
      <p>答案：<RichMathText :text="question.answerText" /></p>
      <p><RichMathText :text="question.explanation" /></p>
      <div class="topic-row" aria-label="相关知识点">
        <span v-for="topic in question.topics" :key="topic">{{ topic }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.question-card {
  padding: 22px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-xs);
}

.question-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.question-labels {
  display: flex;
  gap: 6px;
}

.question-labels span {
  padding: 2px 8px;
  color: var(--muted);
  background: var(--surface-muted);
  border: 0;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
}

.flag-button {
  min-height: 36px;
  padding: 6px 10px;
  color: var(--muted);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
}

.flag-button:hover,
.flag-button.flagged {
  color: var(--ink);
  background: var(--surface-muted);
  border-color: var(--forest);
}

.question-index {
  margin: 22px 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

h2 {
  max-width: 700px;
  margin: 0;
  font-family: var(--font-sans);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.62;
}

.option-fieldset {
  display: grid;
  gap: 9px;
  min-width: 0;
  padding: 0;
  margin: 22px 0 0;
  border: 0;
}

.option-fieldset.is-judge {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.option-row {
  display: grid;
  min-height: 54px;
  grid-template-columns: 30px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 11px 14px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    box-shadow 150ms ease,
    transform 160ms var(--ease-out);
}

.option-row.is-judge-option {
  grid-template-columns: minmax(0, 1fr) auto;
  justify-items: center;
  min-height: 58px;
  font-weight: 600;
}

.option-row:hover {
  background: var(--mint-pale);
  border-color: var(--mint);
  transform: translateX(3px);
}

.option-row.is-judge-option:hover {
  transform: translateY(-2px);
}

.option-row:active {
  transform: scale(0.99);
}

.option-row[data-state="selected"] {
  color: var(--ink);
  background: var(--mint-pale);
  border-color: var(--forest);
  box-shadow: 0 0 0 1px var(--forest);
}

.option-row[data-state="correct"] {
  color: var(--profit);
  background: var(--profit-soft);
  border-color: var(--profit);
  transform: none;
}

.option-row[data-state="wrong"] {
  color: var(--loss);
  background: var(--loss-soft);
  border-color: var(--loss);
  transform: none;
}

.option-row input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.option-prefix {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: var(--muted);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease;
}

.option-row:hover .option-prefix {
  color: var(--forest);
  background: var(--paper-strong);
  border-color: var(--mint);
}

.option-row[data-state="selected"] .option-prefix {
  color: #ffffff;
  background: var(--forest);
  border-color: var(--forest);
}

.option-row[data-state="correct"] .option-prefix {
  color: #ffffff;
  background: var(--profit);
  border-color: var(--profit);
}

.option-row[data-state="wrong"] .option-prefix {
  color: #ffffff;
  background: var(--loss);
  border-color: var(--loss);
}

.option-row:has(input:focus-visible) {
  outline: 2px solid var(--demand);
  outline-offset: 2px;
}

.option-copy {
  font-size: 15px;
  line-height: 1.5;
}

.option-state {
  font-size: 12px;
  font-weight: 600;
}

.answer-note {
  padding: 16px 17px;
  margin-top: 18px;
  color: var(--ink-soft);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-left: 3px solid var(--forest);
  border-radius: var(--radius-md);
  animation: answer-pop 200ms var(--ease-out) both;
}

.answer-note.is-correct {
  background: var(--profit-soft);
  border-color: rgba(5, 150, 105, 0.3);
  border-left-color: var(--profit);
}

.answer-note.is-correct .answer-note-title {
  color: var(--profit);
}

.answer-note.is-wrong {
  background: var(--loss-soft);
  border-color: rgba(220, 38, 38, 0.28);
  border-left-color: var(--loss);
}

.answer-note.is-wrong .answer-note-title {
  color: var(--loss);
}

@keyframes answer-pop {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

.answer-note strong {
  font-size: 14px;
}

.answer-note p {
  margin: 7px 0 0;
  font-size: 14px;
  line-height: 1.75;
}

.topic-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 11px;
}

.topic-row span {
  padding: 3px 8px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-size: 12px;
}

@media (max-width: 620px) {
  .question-card {
    padding: 17px;
    border-radius: var(--radius-md);
  }

  .option-row {
    grid-template-columns: 26px minmax(0, 1fr) auto;
    gap: 9px;
    padding: 9px 10px;
  }

  .option-copy {
    font-size: 14px;
  }
}
</style>
